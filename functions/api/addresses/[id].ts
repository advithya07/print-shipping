import type { Env } from '../_lib/db';
import { getCurrentUser } from '../_lib/auth';
import { json, notFound, unauthorized } from '../_lib/db';

export const onRequestDelete: PagesFunction<Env> = async ({ request, params, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  const id = String(params.id || '');
  const res = await env.DB.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')
    .bind(id, user.id)
    .run();
  if ((res.meta?.changes ?? 0) === 0) return notFound('Address not found.');
  return json({ ok: true });
};

export const onRequestPatch: PagesFunction<Env> = async ({ request, params, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  const id = String(params.id || '');
  const row = await env.DB.prepare('SELECT id FROM addresses WHERE id = ? AND user_id = ? LIMIT 1')
    .bind(id, user.id)
    .first<{ id: string }>();
  if (!row) return notFound('Address not found.');

  await env.DB.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?')
    .bind(id, user.id)
    .run();
  return json({ ok: true });
};
