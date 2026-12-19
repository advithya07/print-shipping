import type { Env } from './_lib/db';
import { formatProduct, json } from './_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const category = url.searchParams.get('category')?.trim() || '';
  const material = url.searchParams.get('material')?.trim() || '';
  const sort = url.searchParams.get('sort')?.trim() || 'featured';
  const query = url.searchParams.get('q')?.trim().toLowerCase() || '';

  const where: string[] = [];
  const params: unknown[] = [];

  if (category && category !== 'All') {
    where.push('p.category = ?');
    params.push(category);
  }
  if (material && material !== 'All') {
    where.push('p.material LIKE ?');
    params.push(`%${material}%`);
  }
  if (query) {
    where.push('(LOWER(p.name) LIKE ? OR LOWER(p.short_desc) LIKE ? OR LOWER(p.category) LIKE ?)');
    params.push(`%${query}%`, `%${query}%`, `%${query}%`);
  }

  let orderBy = 'COALESCE(p.showcase_slot, 99) ASC, p.featured DESC, p.price_inr ASC';
  if (sort === 'price_asc') orderBy = 'p.price_inr ASC';
  if (sort === 'price_desc') orderBy = 'p.price_inr DESC';
  if (sort === 'print_time') orderBy = 'p.print_hours ASC';

  const sql = `
    SELECT p.*,
      (SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id) AS avg_rating,
      (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
    FROM products p
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY ${orderBy}
  `;

  const result = await env.DB.prepare(sql).bind(...params).all<Record<string, unknown>>();
  return json({ products: (result.results || []).map(formatProduct) });
};
