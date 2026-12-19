import type { Env } from './_lib/db';
import { badRequest, isValidEmail, json, newId } from './_lib/db';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const email = String(body.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) return badRequest('Enter a valid email address.');

  await env.DB.prepare(
    'INSERT OR IGNORE INTO newsletter_subscribers (id, email) VALUES (?, ?)'
  )
    .bind(newId('sub'), email)
    .run();

  return json({ ok: true, message: 'Added to new edition drops.' }, 201);
};
