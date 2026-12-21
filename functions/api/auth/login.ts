import type { Env, UserRow } from '../_lib/db';
import { buildSessionCookie, createSession, verifyPassword } from '../_lib/auth';
import { badRequest, isValidEmail, json, publicUser } from '../_lib/db';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!isValidEmail(email) || !password) {
    return badRequest('Enter your email and password.');
  }

  const row = await env.DB.prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
    .bind(email)
    .first<UserRow>();
  if (!row) return json({ error: 'Email or password is incorrect.' }, 401);

  if (!row.password_hash || row.password_hash.startsWith('!')) {
    return json({ error: 'This account uses Google Sign-In. Click Continue with Google.' }, 401);
  }

  const ok = await verifyPassword(password, row.password_salt, row.password_hash);
  if (!ok) return json({ error: 'Email or password is incorrect.' }, 401);

  const session = await createSession(env, row.id);
  return json(
    { user: publicUser(row) },
    200,
    { 'Set-Cookie': buildSessionCookie(session.token, request) }
  );
};
