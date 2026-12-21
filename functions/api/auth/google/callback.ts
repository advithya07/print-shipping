import type { Env, UserRow } from '../../_lib/db';
import { buildSessionCookie, createSession, getCookie } from '../../_lib/auth';
import { isValidEmail, newId } from '../../_lib/db';

const OAUTH_COOKIE = 'ps_google_oauth';

interface OAuthStatePayload {
  state: string;
  verifier: string;
  returnTo: string;
  redirectUri: string;
}

interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  return atob(padded);
}

function randomHex(byteCount: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteCount));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function safeReturnTo(raw?: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  return raw;
}

function clearOAuthCookie(request: Request): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const attrs = [
    `${OAUTH_COOKIE}=`,
    'Path=/api/auth/google',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) attrs.push('Secure');
  return attrs.join('; ');
}

function redirectWith(
  origin: string,
  returnTo: string,
  params: Record<string, string>,
  request: Request,
  extraCookies: string[] = []
): Response {
  const dest = new URL(safeReturnTo(returnTo), origin);
  for (const [k, v] of Object.entries(params)) {
    dest.searchParams.set(k, v);
  }
  const headers = new Headers({
    Location: dest.toString(),
    'Cache-Control': 'no-store',
  });
  headers.append('Set-Cookie', clearOAuthCookie(request));
  for (const c of extraCookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const rawStateCookie = getCookie(request, OAUTH_COOKIE);

  let saved: OAuthStatePayload | null = null;
  if (rawStateCookie) {
    try {
      saved = JSON.parse(fromBase64Url(rawStateCookie)) as OAuthStatePayload;
    } catch {
      saved = null;
    }
  }
  const returnTo = safeReturnTo(saved?.returnTo);

  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    return redirectWith(url.origin, returnTo, { auth_error: 'google_cancelled' }, request);
  }

  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return redirectWith(url.origin, returnTo, { auth_error: 'google_not_configured' }, request);
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (!code || !state || !saved?.state || !saved?.verifier || !timingSafeEqual(state, saved.state)) {
    return redirectWith(url.origin, returnTo, { auth_error: 'google_failed' }, request);
  }

  const redirectUri = saved.redirectUri || env.GOOGLE_REDIRECT_URI?.trim() || `${url.origin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: saved.verifier,
      }),
    });

    if (!tokenRes.ok) {
      return redirectWith(url.origin, returnTo, { auth_error: 'google_failed' }, request);
    }

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return redirectWith(url.origin, returnTo, { auth_error: 'google_failed' }, request);
    }

    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!infoRes.ok) {
      return redirectWith(url.origin, returnTo, { auth_error: 'google_failed' }, request);
    }

    const info = (await infoRes.json()) as GoogleUserInfo;
    const sub = String(info.sub || '').trim();
    const email = String(info.email || '').trim().toLowerCase();
    const picture = String(info.picture || '').trim().slice(0, 500);
    const rawName = String(info.name || '').trim();

    if (!sub || !isValidEmail(email)) {
      return redirectWith(url.origin, returnTo, { auth_error: 'google_failed' }, request);
    }
    if (info.email_verified !== true) {
      return redirectWith(url.origin, returnTo, { auth_error: 'google_unverified' }, request);
    }

    // Look up by Google subject first, then verified email for safe account linking
    let userRow = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ? LIMIT 1')
      .bind(sub)
      .first<UserRow>();

    let userId: string;
    if (userRow) {
      userId = userRow.id;
      if (picture && picture !== userRow.avatar_url) {
        await env.DB.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').bind(picture, userId).run();
      }
    } else {
      const byEmail = await env.DB.prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
        .bind(email)
        .first<UserRow>();

      if (byEmail) {
        if (byEmail.google_sub && byEmail.google_sub !== sub) {
          return redirectWith(url.origin, returnTo, { auth_error: 'google_conflict' }, request);
        }
        userId = byEmail.id;
        const nextProvider = byEmail.password_hash.startsWith('!') ? 'google' : 'both';
        await env.DB.prepare(
          'UPDATE users SET google_sub = ?, avatar_url = ?, auth_provider = ? WHERE id = ?'
        )
          .bind(sub, picture || byEmail.avatar_url || '', nextProvider, userId)
          .run();
      } else {
        userId = newId('usr');
        const fallbackName = email.split('@')[0].slice(0, 60) || 'Customer';
        const displayName = (rawName.length >= 2 ? rawName : fallbackName).slice(0, 80);
        // Non-hex sentinel guarantees password login can never match a Google-only account
        const sentinelHash = `!google:${randomHex(24)}`;
        const randomSalt = randomHex(16);

        await env.DB.prepare(
          `INSERT INTO users (id, name, email, phone, password_hash, password_salt, role, google_sub, avatar_url, auth_provider)
           VALUES (?, ?, ?, '', ?, ?, 'customer', ?, ?, 'google')`
        )
          .bind(userId, displayName, email, sentinelHash, randomSalt, sub, picture)
          .run();
      }
    }

    const session = await createSession(env, userId);
    return redirectWith(
      url.origin,
      returnTo,
      { auth: 'google_success' },
      request,
      [buildSessionCookie(session.token, request)]
    );
  } catch {
    return redirectWith(url.origin, returnTo, { auth_error: 'google_failed' }, request);
  }
};
