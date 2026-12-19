import type { Env } from './_lib/db';
import { json } from './_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const row = await env.DB.prepare('SELECT COUNT(*) AS products FROM products').first<{ products: number }>();
  return json({ ok: true, database: 'd1', products: row?.products ?? 0 });
};
