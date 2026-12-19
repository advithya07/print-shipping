import type { Env } from '../_lib/db';
import { formatProduct, json, notFound } from '../_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ params, env }) => {
  const slug = String(params.slug || '').trim();
  if (!slug) return notFound('Product not found.');

  const row = await env.DB.prepare(
    `SELECT p.*,
      (SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id) AS avg_rating,
      (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
     FROM products p
     WHERE p.slug = ?
     LIMIT 1`
  )
    .bind(slug)
    .first<Record<string, unknown>>();

  if (!row) return notFound('Product not found.');

  const reviewsRes = await env.DB.prepare(
    `SELECT id, author_name, rating, title, body, verified, created_at
     FROM reviews
     WHERE product_id = ?
     ORDER BY created_at DESC`
  )
    .bind(String(row.id))
    .all<Record<string, unknown>>();

  return json({
    product: formatProduct(row),
    reviews: (reviewsRes.results || []).map((r) => ({
      id: String(r.id),
      authorName: String(r.author_name),
      rating: Number(r.rating),
      title: String(r.title),
      body: String(r.body),
      verified: Boolean(r.verified),
      createdAt: String(r.created_at),
    })),
  });
};
