import type { Env } from './_lib/db';
import { getCurrentUser } from './_lib/auth';
import { badRequest, formatProduct, json, unauthorized } from './_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  const res = await env.DB.prepare(
    `SELECT p.*,
      (SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id) AS avg_rating,
      (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
     FROM wishlist w
     JOIN products p ON p.id = w.product_id
     WHERE w.user_id = ?
     ORDER BY w.created_at DESC`
  )
    .bind(user.id)
    .all<Record<string, unknown>>();
  return json({ items: (res.results || []).map(formatProduct) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized('Sign in to save items to your wishlist.');
  const body = (await request.json().catch(() => ({}))) as { productId?: string };
  const productId = String(body.productId || '').trim();
  if (!productId) return badRequest('Product ID is required.');

  const existing = await env.DB.prepare(
    'SELECT 1 AS hit FROM wishlist WHERE user_id = ? AND product_id = ? LIMIT 1'
  )
    .bind(user.id, productId)
    .first<{ hit: number }>();

  if (existing) {
    await env.DB.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?')
      .bind(user.id, productId)
      .run();
    return json({ saved: false });
  }

  const product = await env.DB.prepare('SELECT id FROM products WHERE id = ? LIMIT 1')
    .bind(productId)
    .first<{ id: string }>();
  if (!product) return badRequest('Product not found.');

  await env.DB.prepare('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)')
    .bind(user.id, productId)
    .run();
  return json({ saved: true });
};
