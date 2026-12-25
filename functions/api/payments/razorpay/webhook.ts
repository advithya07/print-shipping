import type { Env } from '../../_lib/db';
import { json, newId } from '../../_lib/db';
import {
  decrementStockAtomically,
  hmacSha256Hex,
  timingSafeEqualHex,
} from '../../_lib/order-helpers';
import { syncOrderToShopify } from '../../_lib/shopify';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
  if (!webhookSecret) {
    return json({ ok: false, error: 'Webhook secret not configured.' }, 503);
  }

  const signature = (request.headers.get('X-Razorpay-Signature') || '').trim().toLowerCase();
  const rawBody = await request.text();
  if (!signature || !rawBody) {
    return json({ ok: false, error: 'Missing webhook signature or body.' }, 400);
  }

  const expected = await hmacSha256Hex(webhookSecret, rawBody);
  if (!timingSafeEqualHex(expected, signature)) {
    return json({ ok: false, error: 'Invalid webhook signature.' }, 400);
  }

  let event: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          status?: string;
        };
      };
    };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: 'Malformed JSON.' }, 400);
  }

  if (event.event !== 'payment.captured') {
    return json({ ok: true, ignored: event.event || 'unknown' });
  }

  const payment = event.payload?.payment?.entity;
  const rzpOrderId = payment?.order_id?.trim() || '';
  const rzpPaymentId = payment?.id?.trim() || '';
  if (!rzpOrderId || !rzpPaymentId) {
    return json({ ok: true, ignored: 'missing_ids' });
  }

  const orderRow = await env.DB.prepare(
    'SELECT id, user_id, payment_status, shopify_order_id FROM orders WHERE razorpay_order_id = ? LIMIT 1'
  )
    .bind(rzpOrderId)
    .first<{ id: string; user_id: string | null; payment_status: string; shopify_order_id: string | null }>();

  if (!orderRow) return json({ ok: true, ignored: 'order_not_found' });
  if (orderRow.payment_status === 'paid' || orderRow.payment_status === 'paid_stock_review') {
    if (!orderRow.shopify_order_id) {
      await syncOrderToShopify(env, orderRow.id);
    }
    return json({ ok: true, alreadyPaid: true });
  }

  const itemsRes = await env.DB.prepare('SELECT * FROM order_items WHERE order_id = ?')
    .bind(orderRow.id)
    .all<Record<string, unknown>>();
  const items = (itemsRes.results || []).map((i) => ({
    productId: String(i.product_id),
    productName: String(i.product_name),
    quantity: Number(i.quantity),
  }));

  const stockRes = await decrementStockAtomically(env, items);
  const finalStatus = stockRes.ok ? 'paid' : 'paid_stock_review';

  const updateStmts = [
    env.DB.prepare(
      `UPDATE orders
       SET payment_status = ?, razorpay_payment_id = ?, paid_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    ).bind(finalStatus, rzpPaymentId, orderRow.id),
    env.DB.prepare('INSERT INTO order_events (id, order_id, status, note) VALUES (?, ?, ?, ?)').bind(
      newId('oe'),
      orderRow.id,
      'placed',
      stockRes.ok
        ? `Payment captured via Razorpay webhook (${rzpPaymentId}).`
        : `Payment captured via Razorpay webhook (${rzpPaymentId}), flagged for studio stock review.`
    ),
  ];
  if (orderRow.user_id) {
    updateStmts.push(env.DB.prepare('DELETE FROM cart_items WHERE user_id = ?').bind(orderRow.user_id));
  }
  await env.DB.batch(updateStmts);
  const shopifySync = await syncOrderToShopify(env, orderRow.id);

  return json({ ok: true, paymentStatus: finalStatus, shopifySync: shopifySync.skipped ? undefined : shopifySync });
};
