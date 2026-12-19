import type { Env } from './_lib/db';
import { getCurrentUser } from './_lib/auth';
import { badRequest, formatProduct, json, newId, unauthorized } from './_lib/db';

async function readCart(env: Env, userId: string) {
  const res = await env.DB.prepare(
    `SELECT c.id AS cart_id, c.variant, c.quantity, p.*
     FROM cart_items c
     JOIN products p ON p.id = c.product_id
     WHERE c.user_id = ?
     ORDER BY c.updated_at DESC`
  )
    .bind(userId)
    .all<Record<string, unknown>>();
  return (res.results || []).map((row) => ({
    id: String(row.cart_id),
    productId: String(row.id),
    variant: String(row.variant),
    quantity: Number(row.quantity),
    product: formatProduct(row),
  }));
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  return json({ items: await readCart(env, user.id) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();

  const body = (await request.json().catch(() => ({}))) as {
    items?: { productId: string; variant: string; quantity: number }[];
  };
  const items = Array.isArray(body.items) ? body.items.slice(0, 40) : [];

  for (const raw of items) {
    const productId = String(raw.productId || '').trim();
    const variant = String(raw.variant || 'Default').trim().slice(0, 40);
    const qty = Math.max(1, Math.min(20, Math.round(Number(raw.quantity) || 1)));
    if (!productId) continue;

    const product = await env.DB.prepare('SELECT id, stock FROM products WHERE id = ? LIMIT 1')
      .bind(productId)
      .first<{ id: string; stock: number }>();
    if (!product || product.stock <= 0) continue;

    const cappedQty = Math.min(qty, product.stock);
    await env.DB.prepare(
      `INSERT INTO cart_items (id, user_id, product_id, variant, quantity, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, product_id, variant)
       DO UPDATE SET quantity = MIN(20, MAX(cart_items.quantity, excluded.quantity)), updated_at = datetime('now')`
    )
      .bind(newId('crt'), user.id, productId, variant, cappedQty)
      .run();
  }

  return json({ items: await readCart(env, user.id) });
};

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();

  const body = (await request.json().catch(() => ({}))) as {
    productId?: string;
    variant?: string;
    quantity?: number;
  };
  const productId = String(body.productId || '').trim();
  const variant = String(body.variant || 'Default').trim().slice(0, 40);
  const qty = Math.round(Number(body.quantity ?? 0));

  if (!productId) return badRequest('Product ID is required.');

  if (qty <= 0) {
    await env.DB.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND variant = ?')
      .bind(user.id, productId, variant)
      .run();
  } else {
    const product = await env.DB.prepare('SELECT stock FROM products WHERE id = ? LIMIT 1')
      .bind(productId)
      .first<{ stock: number }>();
    if (!product) return badRequest('Product not found.');
    const cappedQty = Math.min(20, Math.min(Math.max(1, product.stock), qty));
    await env.DB.prepare(
      `INSERT INTO cart_items (id, user_id, product_id, variant, quantity, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, product_id, variant)
       DO UPDATE SET quantity = excluded.quantity, updated_at = datetime('now')`
    )
      .bind(newId('crt'), user.id, productId, variant, cappedQty)
      .run();
  }

  return json({ items: await readCart(env, user.id) });
};
