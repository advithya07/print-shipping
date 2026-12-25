import type { Env } from '../_lib/db';
import { getCurrentUser } from '../_lib/auth';
import { forbidden, json, safeJsonParse, unauthorized } from '../_lib/db';
import { isShopifyConfigured } from '../_lib/shopify';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  if (user.role !== 'admin') return forbidden('Studio owner access required.');

  const ordersRes = await env.DB.prepare(
    `SELECT o.*,
            COALESCE(u.name, NULLIF(o.customer_name, ''), 'Guest') AS customer_name,
            COALESCE(u.email, NULLIF(o.customer_email, ''), '') AS customer_email
     FROM orders o
     LEFT JOIN users u ON u.id = o.user_id
     ORDER BY o.created_at DESC
     LIMIT 100`
  ).all<Record<string, unknown>>();

  const orders = (ordersRes.results || []).map((row) => ({
    id: String(row.id),
    orderCode: String(row.order_code),
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    status: String(row.status),
    paymentMethod: String(row.payment_method),
    paymentStatus: String(row.payment_status),
    totalInr: Number(row.total_inr),
    shippingAddress: safeJsonParse(String(row.shipping_address_json || '{}'), {}),
    shopifyOrderId: row.shopify_order_id ? String(row.shopify_order_id) : null,
    shopifyOrderName: row.shopify_order_name ? String(row.shopify_order_name) : null,
    shopifySyncStatus: row.shopify_sync_status ? String(row.shopify_sync_status) : 'pending',
    shopifySyncError: row.shopify_sync_error ? String(row.shopify_sync_error) : null,
    createdAt: String(row.created_at),
  }));

  const quotesRes = await env.DB.prepare(
    'SELECT * FROM custom_quotes ORDER BY created_at DESC LIMIT 50'
  ).all<Record<string, unknown>>();

  return json({
    shopifyConfigured: isShopifyConfigured(env),
    orders,
    quotes: (quotesRes.results || []).map((q) => ({
      id: String(q.id),
      quoteCode: String(q.quote_code),
      name: String(q.name),
      email: String(q.email),
      material: String(q.material),
      weightGrams: Number(q.weight_grams),
      quantity: Number(q.quantity),
      estimatedInr: Number(q.estimated_inr),
      status: String(q.status),
      createdAt: String(q.created_at),
    })),
  });
};
