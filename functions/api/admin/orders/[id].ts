import type { Env } from '../../_lib/db';
import { getCurrentUser } from '../../_lib/auth';
import { badRequest, forbidden, json, newId, notFound, unauthorized } from '../../_lib/db';

const ALLOWED_STATUSES = new Set(['placed', 'printing', 'packed', 'shipped', 'delivered', 'cancelled']);

export const onRequestPatch: PagesFunction<Env> = async ({ request, params, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  if (user.role !== 'admin') return forbidden('Studio owner access required.');

  const id = String(params.id || '');
  const body = (await request.json().catch(() => ({}))) as { status?: string; note?: string };
  const status = String(body.status || '').trim();
  if (!ALLOWED_STATUSES.has(status)) return badRequest('Invalid order status.');

  const existing = await env.DB.prepare('SELECT id FROM orders WHERE id = ? LIMIT 1')
    .bind(id)
    .first<{ id: string }>();
  if (!existing) return notFound('Order not found.');

  await env.DB.batch([
    env.DB.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(status, id),
    env.DB.prepare('INSERT INTO order_events (id, order_id, status, note) VALUES (?, ?, ?, ?)').bind(
      newId('oe'),
      id,
      status,
      String(body.note || `Order moved to ${status}.`).trim().slice(0, 200)
    ),
  ]);

  return json({ ok: true, status });
};
