import type { Env } from '../../_lib/db';

const OAUTH_COOKIE = 'ps_google_oauth';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomHex(byteCount: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteCount));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeReturnTo(raw: string | null): string {
  if (!raw) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  return raw;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const returnTo = safeReturnTo(url.searchParams.get('returnTo'));
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    const dest = new URL(returnTo, url.origin);
    dest.searchParams.set('auth_error', 'google_not_configured');
    return Response.redirect(dest.toString(), 302);
  }

  const redirectUri = env.GOOGLE_REDIRECT_URI?.trim() || `${url.origin}/api/auth/google/callback`;
  const state = randomHex(20);
  const verifier = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const challengeDigest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const codeChallenge = toBase64Url(new Uint8Array(challengeDigest));

  const payload = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ state, verifier, returnTo, redirectUri }))
  );

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');

  const isHttps = url.protocol === 'https:';
  const cookieAttrs = [
    `${OAUTH_COOKIE}=${payload}`,
    'Path=/api/auth/google',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=600',
  ];
  if (isHttps) cookieAttrs.push('Secure');

  return new Response(null, {
    status: 302,
    headers: {
      Location: authUrl.toString(),
      'Set-Cookie': cookieAttrs.join('; '),
      'Cache-Control': 'no-store',
    },
  });
};
