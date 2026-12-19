import type { Env } from '../../_lib/db';
import { getCurrentUser } from '../../_lib/auth';
import { badRequest, json, newId, notFound, unauthorized } from '../../_lib/db';

export const onRequestPost: PagesFunction<Env> = async ({ request, params, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized('Sign in to leave a review.');

  const slug = String(params.slug || '').trim();
  const product = await env.DB.prepare('SELECT id FROM products WHERE slug = ? LIMIT 1')
    .bind(slug)
    .first<{ id: string }>();
  if (!product) return notFound('Product not found.');

  const body = (await request.json().catch(() => ({}))) as {
    rating?: number;
    title?: string;
    body?: string;
  };
  const rating = Math.round(Number(body.rating));
  const title = String(body.title || '').trim();
  const reviewBody = String(body.body || '').trim();

  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return badRequest('Rating must be between 1 and 5.');
  }
  if (title.length < 2 || title.length > 80) {
    return badRequest('Review title must be 2 to 80 characters.');
  }
  if (reviewBody.length < 8 || reviewBody.length > 600) {
    return badRequest('Review note must be 8 to 600 characters.');
  }

  const verifiedRow = await env.DB.prepare(
    `SELECT 1 AS hit FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'cancelled'
     LIMIT 1`
  )
    .bind(user.id, product.id)
    .first<{ hit: number }>();

  const id = newId('rev');
  await env.DB.prepare(
    `INSERT INTO reviews (id, product_id, user_id, author_name, rating, title, body, verified)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, product.id, user.id, user.name, rating, title, reviewBody, verifiedRow ? 1 : 0)
    .run();

  return json(
    {
      review: {
        id,
        authorName: user.name,
        rating,
        title,
        body: reviewBody,
        verified: Boolean(verifiedRow),
        createdAt: new Date().toISOString(),
      },
    },
    201
  );
};
