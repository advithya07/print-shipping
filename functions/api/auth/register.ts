import type { Env, UserRow } from '../_lib/db';
import { buildSessionCookie, createSession, hashPassword } from '../_lib/auth';
import { badRequest, isValidEmail, json, newId, publicUser } from '../_lib/db';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
  };
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const phone = String(body.phone || '').trim().slice(0, 20);
  const password = String(body.password || '');

  if (name.length < 2 || name.length > 80) return badRequest('Please enter your full name.');
  if (!isValidEmail(email)) return badRequest('Please enter a valid email address.');
  if (password.length < 8) return badRequest('Password must be at least 8 characters.');

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
    .bind(email)
    .first<{ id: string }>();
  if (existing) return json({ error: 'An account with this email already exists. Try signing in.' }, 409);

  const { hash, salt } = await hashPassword(password);
  const id = newId('usr');
  await env.DB.prepare(
    `INSERT INTO users (id, name, email, phone, password_hash, password_salt, role)
     VALUES (?, ?, ?, ?, ?, ?, 'customer')`
  )
    .bind(id, name, email, phone, hash, salt)
    .run();

  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').bind(id).first<UserRow>();
  if (!row) return json({ error: 'Could not load created account.' }, 500);

  const session = await createSession(env, id);
  return json(
    { user: publicUser(row) },
    201,
    { 'Set-Cookie': buildSessionCookie(session.token, request) }
  );
};
