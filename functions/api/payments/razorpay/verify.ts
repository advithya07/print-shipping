import type { Env } from '../../_lib/db';
import { getCurrentUser } from '../../_lib/auth';
import { badRequest, json, newId, notFound, safeJsonParse, unauthorized } from '../../_lib/db';
import {
  decrementStockAtomically,
  hmacSha256Hex,
  timingSafeEqualHex,
} from '../../_lib/order-helpers';
import { syncOrderToShopify } from '../../_lib/shopify';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);

  const keySecret = env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!keySecret) {
    return json({ error: 'Razorpay is not configured on the server.' }, 503);
  }

  const body = (await request.json().catch(() => ({}))) as {
    orderId?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  };

  const orderId = String(body.orderId || '').trim();
  const rzpOrderId = String(body.razorpayOrderId || '').trim();
  const rzpPaymentId = String(body.razorpayPaymentId || '').trim();
  const rzpSignature = String(body.razorpaySignature || '').trim().toLowerCase();

  if (!orderId || !rzpPaymentId || !rzpSignature) {
    return badRequest('Missing payment verification fields.');
  }

  const orderRow = await env.DB.prepare('SELECT * FROM orders WHERE id = ? LIMIT 1')
    .bind(orderId)
    .first<Record<string, unknown>>();

  if (!orderRow) return notFound('Order not found.');

  const orderUserId = orderRow.user_id ? String(orderRow.user_id) : null;
  if (orderUserId) {
    if (!user) return unauthorized('Please sign in to verify this order payment.');
    if (user.id !== orderUserId) return notFound('Order not found.');
  }

  const storedRzpOrderId = String(orderRow.razorpay_order_id || '');
  if (!storedRzpOrderId) {
    return badRequest('This order was not created for Razorpay payment.');
  }
  if (rzpOrderId && rzpOrderId !== storedRzpOrderId) {
    return badRequest('Payment order reference does not match.');
  }

  const expectedSig = await hmacSha256Hex(keySecret, `${storedRzpOrderId}|${rzpPaymentId}`);
  if (!timingSafeEqualHex(expectedSig, rzpSignature)) {
    return json({ error: 'Payment signature could not be verified. Contact studio support if charged.' }, 400);
  }

  const itemsRes = await env.DB.prepare('SELECT * FROM order_items WHERE order_id = ?')
    .bind(orderId)
    .all<Record<string, unknown>>();
  const items = (itemsRes.results || []).map((i) => ({
    productId: String(i.product_id),
    productName: String(i.product_name),
    variant: String(i.variant),
    unitPriceInr: Number(i.unit_price_inr),
    quantity: Number(i.quantity),
    imageUrl: String(i.image_url),
  }));

  const currentPaymentStatus = String(orderRow.payment_status || '');
  let finalPaymentStatus = currentPaymentStatus;

  if (currentPaymentStatus !== 'paid' && currentPaymentStatus !== 'paid_stock_review') {
    const stockRes = await decrementStockAtomically(env, items);
    finalPaymentStatus = stockRes.ok ? 'paid' : 'paid_stock_review';

    const updateStmts = [
      env.DB.prepare(
        `UPDATE orders
         SET payment_status = ?, razorpay_payment_id = ?, razorpay_signature = ?,
             paid_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).bind(finalPaymentStatus, rzpPaymentId, rzpSignature, orderId),
      env.DB.prepare('INSERT INTO order_events (id, order_id, status, note) VALUES (?, ?, ?, ?)').bind(
        newId('oe'),
        orderId,
        'placed',
        stockRes.ok
          ? `Payment verified via Razorpay (${rzpPaymentId}). Queued for studio printing.`
          : `Payment verified via Razorpay (${rzpPaymentId}), flagged for studio stock review.`
      ),
    ];
    if (orderUserId) {
      updateStmts.push(env.DB.prepare('DELETE FROM cart_items WHERE user_id = ?').bind(orderUserId));
    }
    await env.DB.batch(updateStmts);
  }

  // Mirror paid orders into Shopify Admin without ever failing payment confirmation.
  const shopifySync = await syncOrderToShopify(env, orderId);

  return json({
    ok: true,
    shopifySync: shopifySync.skipped ? undefined : shopifySync,
    order: {
      id: orderId,
      orderCode: String(orderRow.order_code),
      status: String(orderRow.status),
      paymentMethod: String(orderRow.payment_method),
      paymentStatus: finalPaymentStatus,
      razorpayOrderId: storedRzpOrderId,
      razorpayPaymentId: rzpPaymentId,
      subtotalInr: Number(orderRow.subtotal_inr),
      discountInr: Number(orderRow.discount_inr),
      shippingInr: Number(orderRow.shipping_inr),
      codFeeInr: Number(orderRow.cod_fee_inr),
      totalInr: Number(orderRow.total_inr),
      promoCode: orderRow.promo_code ? String(orderRow.promo_code) : null,
      shippingAddress: safeJsonParse(String(orderRow.shipping_address_json || '{}'), {}),
      notes: String(orderRow.notes || ''),
      items,
    },
  });
};
