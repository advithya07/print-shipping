import type { Env } from '../_lib/db';
import { getCurrentUser } from '../_lib/auth';
import { badRequest, json, newId, notFound, unauthorized } from '../_lib/db';

export const onRequestPatch: PagesFunction<Env> = async ({ request, params, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  const id = String(params.id || '');
  const order = await env.DB.prepare(
    'SELECT id, status FROM orders WHERE id = ? AND user_id = ? LIMIT 1'
  )
    .bind(id, user.id)
    .first<{ id: string; status: string }>();
  if (!order) return notFound('Order not found.');
  if (order.status !== 'placed') {
    return badRequest('Only orders not yet in printing can be cancelled.');
  }

  const itemsRes = await env.DB.prepare(
    'SELECT product_id, quantity FROM order_items WHERE order_id = ?'
  )
    .bind(id)
    .all<{ product_id: string; quantity: number }>();

  const stmts = [
    env.DB.prepare("UPDATE orders SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").bind(id),
    env.DB.prepare('INSERT INTO order_events (id, order_id, status, note) VALUES (?, ?, ?, ?)').bind(
      newId('oe'),
      id,
      'cancelled',
      'Cancelled by customer before printing began.'
    ),
    ...(itemsRes.results || []).map((it) =>
      env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').bind(it.quantity, it.product_id)
    ),
  ];
  await env.DB.batch(stmts);
  return json({ ok: true, status: 'cancelled' });
};
