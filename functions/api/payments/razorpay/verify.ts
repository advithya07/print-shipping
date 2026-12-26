import type { Env } from '../../_lib/db';
import { getCurrentUser } from '../../_lib/auth';
import { badRequest, json, notFound, safeJsonParse, unauthorized } from '../../_lib/db';
import {
  finalizeRazorpayOrderPayment,
  hmacSha256Hex,
  timingSafeEqualHex,
  verifyRazorpayPaymentViaApi,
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

  if (!orderId || !rzpPaymentId) {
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

  const expectedAmountPaise = Math.round(Number(orderRow.total_inr) * 100);
  let verifiedVia: 'signature' | 'api_fallback' | null = null;

  if (rzpSignature) {
    const expectedSig = await hmacSha256Hex(keySecret, `${storedRzpOrderId}|${rzpPaymentId}`);
    if (timingSafeEqualHex(expectedSig, rzpSignature)) {
      verifiedVia = 'signature';
    } else {
      console.warn('Razorpay signature mismatch; trying server-side API check', {
        orderId,
        orderCode: String(orderRow.order_code || ''),
        storedRzpOrderId,
        hasClientOrderId: Boolean(rzpOrderId),
        rzpPaymentId,
        sigLen: rzpSignature.length,
        sigIsHex: /^[0-9a-f]+$/.test(rzpSignature),
      });
    }
  } else {
    console.warn('Razorpay signature missing; trying server-side API check', {
      orderId,
      orderCode: String(orderRow.order_code || ''),
      storedRzpOrderId,
      rzpPaymentId,
    });
  }

  if (!verifiedVia) {
    const apiCheck = await verifyRazorpayPaymentViaApi(env, {
      expectedOrderId: storedRzpOrderId,
      paymentId: rzpPaymentId,
      expectedAmountPaise,
    });
    if (!apiCheck.ok) {
      console.warn('Razorpay server-side API fallback rejected payment', {
        orderId,
        storedRzpOrderId,
        rzpPaymentId,
        reason: apiCheck.reason,
      });
      return json(
        {
          error:
            'Payment could not be verified yet. If money was deducted, do not pay again and contact studio support with your payment ID.',
        },
        400
      );
    }
    verifiedVia = 'api_fallback';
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
  let storedPaymentId = orderRow.razorpay_payment_id ? String(orderRow.razorpay_payment_id) : rzpPaymentId;

  if (currentPaymentStatus !== 'paid' && currentPaymentStatus !== 'paid_stock_review') {
    const finalized = await finalizeRazorpayOrderPayment(env, {
      orderId,
      orderUserId,
      items,
      rzpPaymentId,
      rzpSignature: verifiedVia === 'signature' ? rzpSignature : null,
      eventNoteOk:
        verifiedVia === 'signature'
          ? `Payment verified via Razorpay (${rzpPaymentId}). Queued for studio printing.`
          : `Payment verified via Razorpay API fallback (${rzpPaymentId}) after client signature check failed. Queued for studio printing.`,
      eventNoteStockReview:
        verifiedVia === 'signature'
          ? `Payment verified via Razorpay (${rzpPaymentId}), flagged for studio stock review.`
          : `Payment verified via Razorpay API fallback (${rzpPaymentId}) after client signature check failed, flagged for studio stock review.`,
    });

    finalPaymentStatus = finalized.paymentStatus;

    if (!finalized.claimed && finalPaymentStatus === 'verifying_razorpay') {
      await new Promise((r) => setTimeout(r, 300));
      const refreshed = await env.DB.prepare(
        'SELECT payment_status, razorpay_payment_id FROM orders WHERE id = ? LIMIT 1'
      )
        .bind(orderId)
        .first<{ payment_status: string; razorpay_payment_id: string | null }>();
      finalPaymentStatus = String(refreshed?.payment_status || finalPaymentStatus);
      if (refreshed?.razorpay_payment_id) storedPaymentId = refreshed.razorpay_payment_id;
    }

    if (finalPaymentStatus === 'verifying_razorpay') {
      return json(
        { error: 'Payment verification is already in progress. Please wait a few seconds and retry.' },
        409
      );
    }

    if (finalPaymentStatus !== 'paid' && finalPaymentStatus !== 'paid_stock_review') {
      return json(
        { error: 'Payment status could not be finalized. Contact studio support with your payment ID.' },
        409
      );
    }
  }

  // Mirror paid orders into Shopify Admin without ever failing payment confirmation.
  const shopifySync = await syncOrderToShopify(env, orderId);

  return json({
    ok: true,
    verifiedVia,
    shopifySync: shopifySync.skipped ? undefined : shopifySync,
    order: {
      id: orderId,
      orderCode: String(orderRow.order_code),
      status: String(orderRow.status),
      paymentMethod: String(orderRow.payment_method),
      paymentStatus: finalPaymentStatus,
      razorpayOrderId: storedRzpOrderId,
      razorpayPaymentId: storedPaymentId,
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
