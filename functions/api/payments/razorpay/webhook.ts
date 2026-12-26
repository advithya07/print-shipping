import type { Env } from '../../_lib/db';
import { json } from '../../_lib/db';
import {
  finalizeRazorpayOrderPayment,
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
          amount?: number;
          currency?: string;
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
    'SELECT id, user_id, payment_status, total_inr, shopify_order_id FROM orders WHERE razorpay_order_id = ? LIMIT 1'
  )
    .bind(rzpOrderId)
    .first<{
      id: string;
      user_id: string | null;
      payment_status: string;
      total_inr: number;
      shopify_order_id: string | null;
    }>();

  if (!orderRow) return json({ ok: true, ignored: 'order_not_found' });

  const expectedPaise = Math.round(Number(orderRow.total_inr) * 100);
  if (
    payment?.currency &&
    String(payment.currency).toUpperCase() !== 'INR'
  ) {
    console.warn('Razorpay webhook currency mismatch', { rzpOrderId, rzpPaymentId, currency: payment.currency });
    return json({ ok: false, error: 'Currency mismatch.' }, 400);
  }
  if (
    payment?.amount != null &&
    Math.round(Number(payment.amount)) !== expectedPaise
  ) {
    console.warn('Razorpay webhook amount mismatch', { rzpOrderId, rzpPaymentId, amount: payment.amount, expectedPaise });
    return json({ ok: false, error: 'Amount mismatch.' }, 400);
  }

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

  const finalized = await finalizeRazorpayOrderPayment(env, {
    orderId: orderRow.id,
    orderUserId: orderRow.user_id,
    items,
    rzpPaymentId,
    rzpSignature: null,
    eventNoteOk: `Payment captured via Razorpay webhook (${rzpPaymentId}).`,
    eventNoteStockReview: `Payment captured via Razorpay webhook (${rzpPaymentId}), flagged for studio stock review.`,
  });

  if (!finalized.claimed) {
    if (
      (finalized.paymentStatus === 'paid' || finalized.paymentStatus === 'paid_stock_review') &&
      !orderRow.shopify_order_id
    ) {
      await syncOrderToShopify(env, orderRow.id);
    }
    return json({ ok: true, alreadyPaid: true, paymentStatus: finalized.paymentStatus });
  }

  const shopifySync = await syncOrderToShopify(env, orderRow.id);

  return json({
    ok: true,
    paymentStatus: finalized.paymentStatus,
    shopifySync: shopifySync.skipped ? undefined : shopifySync,
  });
};
