import type { Env } from '../../../_lib/db';
import { getCurrentUser } from '../../../_lib/auth';
import { forbidden, json, notFound, unauthorized } from '../../../_lib/db';
import { isShopifyConfigured, syncOrderToShopify } from '../../../_lib/shopify';

export const onRequestPost: PagesFunction<Env> = async ({ request, params, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  if (user.role !== 'admin') return forbidden('Studio owner access required.');

  if (!isShopifyConfigured(env)) {
    return json({ error: 'Shopify credentials are not configured on the server.' }, 503);
  }

  const id = String(params.id || '');
  const existing = await env.DB.prepare('SELECT id FROM orders WHERE id = ? LIMIT 1')
    .bind(id)
    .first<{ id: string }>();
  if (!existing) return notFound('Order not found.');

  const result = await syncOrderToShopify(env, id);
  if (!result.synced) {
    return json({ error: result.error || result.reason || 'Shopify sync failed.', result }, 502);
  }

  return json({ ok: true, ...result });
};
