import type { Env } from './db';
import { calculateShipping, isValidPincode, newId } from './db';

export interface OrderAddressInput {
  recipientName?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface VerifiedOrderItem {
  productId: string;
  productName: string;
  variant: string;
  unitPriceInr: number;
  quantity: number;
  imageUrl: string;
}

export interface PreparedOrderTotals {
  items: VerifiedOrderItem[];
  subtotalInr: number;
  appliedPromo: string | null;
  discountInr: number;
  shippingInr: number;
  codFeeInr: number;
  totalInr: number;
  address: {
    recipientName: string;
    phone: string;
    line1: string;
    line2: string;
    city: string;
    state: string;
    pincode: string;
  };
}

export function normalizePaymentMethod(raw?: string): 'upi' | 'card' | 'cod' {
  return raw === 'cod' || raw === 'card' ? raw : 'upi';
}

export function validateAddress(addr?: OrderAddressInput): string | null {
  if (
    !addr ||
    String(addr.recipientName || '').trim().length < 2 ||
    String(addr.phone || '').replace(/\D/g, '').length < 10 ||
    String(addr.line1 || '').trim().length < 5 ||
    String(addr.city || '').trim().length < 2 ||
    String(addr.state || '').trim().length < 2 ||
    !isValidPincode(String(addr.pincode || ''))
  ) {
    return 'Complete a valid Indian shipping address with a 6-digit PIN code.';
  }
  return null;
}

export async function prepareOrderTotals(
  env: Env,
  userId: string | null,
  customerEmail: string,
  rawItems: { productId: string; variant: string; quantity: number }[],
  paymentMethod: 'upi' | 'card' | 'cod',
  promoCode: string | null | undefined,
  addr: OrderAddressInput
): Promise<{ ok: true; data: PreparedOrderTotals } | { ok: false; error: string }> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Your bag is empty.' };
  }

  const addrError = validateAddress(addr);
  if (addrError) return { ok: false, error: addrError };

  const verifiedItems: VerifiedOrderItem[] = [];
  let subtotalInr = 0;

  for (const raw of rawItems) {
    const productId = String(raw.productId || '').trim();
    const variant = String(raw.variant || 'Default').trim().slice(0, 40);
    const quantity = Math.max(1, Math.min(20, Math.round(Number(raw.quantity) || 1)));
    const product = await env.DB.prepare(
      'SELECT id, name, price_inr, image_url, stock FROM products WHERE id = ? LIMIT 1'
    )
      .bind(productId)
      .first<{ id: string; name: string; price_inr: number; image_url: string; stock: number }>();

    if (!product) {
      return { ok: false, error: 'One of the items in your bag is no longer available.' };
    }
    if (product.stock < quantity) {
      return {
        ok: false,
        error: `${product.name} has only ${product.stock} unit(s) available right now.`,
      };
    }

    subtotalInr += product.price_inr * quantity;
    verifiedItems.push({
      productId: product.id,
      productName: product.name,
      variant,
      unitPriceInr: product.price_inr,
      quantity,
      imageUrl: product.image_url,
    });
  }

  let appliedPromo: string | null = null;
  let discountInr = 0;
  let fixedTotalInr: number | null = null;
  const code = String(promoCode || '').trim().toUpperCase();
  if (code) {
    const promo = await env.DB.prepare(
      'SELECT code, discount_type, value, min_order_inr, active, first_order_only, fixed_total_inr FROM promo_codes WHERE code = ? LIMIT 1'
    )
      .bind(code)
      .first<{
        code: string;
        discount_type: 'percent' | 'flat';
        value: number;
        min_order_inr: number;
        active: number;
        first_order_only: number;
        fixed_total_inr: number | null;
      }>();
    if (promo && promo.active && subtotalInr >= promo.min_order_inr) {
      let eligible = true;
      if (promo.first_order_only) {
        const prior = userId
          ? await env.DB.prepare(
              "SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ? AND status != 'cancelled' AND payment_status != 'pending_razorpay'"
            )
              .bind(userId)
              .first<{ cnt: number }>()
          : await env.DB.prepare(
              "SELECT COUNT(*) AS cnt FROM orders WHERE LOWER(customer_email) = ? AND status != 'cancelled' AND payment_status != 'pending_razorpay'"
            )
              .bind(customerEmail.trim().toLowerCase())
              .first<{ cnt: number }>();
        if ((prior?.cnt ?? 0) > 0) eligible = false;
      }
      if (eligible) {
        appliedPromo = promo.code;
        if (promo.fixed_total_inr != null && Number(promo.fixed_total_inr) > 0) {
          fixedTotalInr = Math.round(Number(promo.fixed_total_inr));
          discountInr = Math.max(0, subtotalInr - fixedTotalInr);
        } else {
          discountInr =
            promo.discount_type === 'percent'
              ? Math.round((subtotalInr * promo.value) / 100)
              : Math.min(subtotalInr, promo.value);
        }
      }
    }
  }

  const netSubtotal =
    fixedTotalInr != null
      ? Math.min(subtotalInr, fixedTotalInr)
      : Math.max(0, subtotalInr - discountInr);
  const { shippingInr, codFeeInr } =
    fixedTotalInr != null
      ? { shippingInr: 0, codFeeInr: 0 }
      : calculateShipping(netSubtotal, paymentMethod);
  const totalInr = netSubtotal + shippingInr + codFeeInr;

  return {
    ok: true,
    data: {
      items: verifiedItems,
      subtotalInr,
      appliedPromo,
      discountInr,
      shippingInr,
      codFeeInr,
      totalInr,
      address: {
        recipientName: String(addr.recipientName || '').trim(),
        phone: String(addr.phone || '').trim(),
        line1: String(addr.line1 || '').trim(),
        line2: String(addr.line2 || '').trim(),
        city: String(addr.city || '').trim(),
        state: String(addr.state || '').trim(),
        pincode: String(addr.pincode || '').trim(),
      },
    },
  };
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function decrementStockAtomically(
  env: Env,
  items: { productId: string; productName: string; quantity: number }[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  const decremented: { productId: string; quantity: number }[] = [];
  for (const item of items) {
    const res = await env.DB.prepare(
      'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
    )
      .bind(item.quantity, item.productId, item.quantity)
      .run();
    if ((res.meta?.changes ?? 0) === 0) {
      for (const prev of decremented) {
        await env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?')
          .bind(prev.quantity, prev.productId)
          .run();
      }
      return { ok: false, error: `${item.productName} just sold out. Adjust your bag and try again.` };
    }
    decremented.push({ productId: item.productId, quantity: item.quantity });
  }
  return { ok: true };
}

export interface RazorpayApiVerifyResult {
  ok: true;
  paymentId: string;
  orderId: string;
  amountPaise: number;
  currency: string;
  method: string;
}

export async function verifyRazorpayPaymentViaApi(
  env: Env,
  params: { expectedOrderId: string; paymentId: string; expectedAmountPaise: number }
): Promise<RazorpayApiVerifyResult | { ok: false; reason: string; status?: number }> {
  const keyId = env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!keyId || !keySecret) {
    return { ok: false, reason: 'missing_razorpay_credentials' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const authHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.paymentId)}`,
      {
        method: 'GET',
        headers: { Authorization: authHeader },
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      return { ok: false, reason: `razorpay_api_http_${res.status}`, status: res.status };
    }

    const payment = (await res.json().catch(() => ({}))) as {
      id?: string;
      order_id?: string;
      status?: string;
      captured?: boolean;
      amount?: number;
      currency?: string;
      method?: string;
    };

    if (payment.id !== params.paymentId) {
      return { ok: false, reason: 'payment_id_mismatch' };
    }
    if (payment.order_id !== params.expectedOrderId) {
      return { ok: false, reason: 'order_id_mismatch' };
    }
    if (String(payment.currency || '').toUpperCase() !== 'INR') {
      return { ok: false, reason: 'currency_mismatch' };
    }
    if (Math.round(Number(payment.amount)) !== Math.round(params.expectedAmountPaise)) {
      return { ok: false, reason: 'amount_mismatch' };
    }
    if (payment.status !== 'captured' || payment.captured === false) {
      return { ok: false, reason: `payment_status_${String(payment.status || 'unknown')}` };
    }

    return {
      ok: true,
      paymentId: payment.id,
      orderId: payment.order_id,
      amountPaise: Math.round(Number(payment.amount)),
      currency: String(payment.currency).toUpperCase(),
      method: String(payment.method || ''),
    };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'razorpay_api_error' };
  } finally {
    clearTimeout(timer);
  }
}

export async function finalizeRazorpayOrderPayment(
  env: Env,
  params: {
    orderId: string;
    orderUserId: string | null;
    items: { productId: string; productName: string; quantity: number }[];
    rzpPaymentId: string;
    rzpSignature: string | null;
    eventNoteOk: string;
    eventNoteStockReview: string;
  }
): Promise<{ claimed: true; paymentStatus: 'paid' | 'paid_stock_review' } | { claimed: false; paymentStatus: string }> {
  const claim = await env.DB.prepare(
    `UPDATE orders
     SET payment_status = 'verifying_razorpay',
         razorpay_payment_id = COALESCE(NULLIF(razorpay_payment_id, ''), ?),
         updated_at = datetime('now')
     WHERE id = ? AND payment_status = 'pending_razorpay'`
  )
    .bind(params.rzpPaymentId, params.orderId)
    .run();

  if ((claim.meta?.changes ?? 0) === 0) {
    const latest = await env.DB.prepare('SELECT payment_status FROM orders WHERE id = ? LIMIT 1')
      .bind(params.orderId)
      .first<{ payment_status: string }>();
    return { claimed: false, paymentStatus: String(latest?.payment_status || '') };
  }

  try {
    const stockRes = await decrementStockAtomically(env, params.items);
    const finalPaymentStatus: 'paid' | 'paid_stock_review' = stockRes.ok ? 'paid' : 'paid_stock_review';

    const updateStmts = [
      env.DB.prepare(
        `UPDATE orders
         SET payment_status = ?, razorpay_payment_id = ?, razorpay_signature = ?,
             paid_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).bind(finalPaymentStatus, params.rzpPaymentId, params.rzpSignature, params.orderId),
      env.DB.prepare('INSERT INTO order_events (id, order_id, status, note) VALUES (?, ?, ?, ?)').bind(
        newId('oe'),
        params.orderId,
        'placed',
        stockRes.ok ? params.eventNoteOk : params.eventNoteStockReview
      ),
    ];
    if (params.orderUserId) {
      updateStmts.push(env.DB.prepare('DELETE FROM cart_items WHERE user_id = ?').bind(params.orderUserId));
    }
    await env.DB.batch(updateStmts);
    return { claimed: true, paymentStatus: finalPaymentStatus };
  } catch (err) {
    await env.DB.prepare(
      `UPDATE orders
       SET payment_status = 'pending_razorpay', updated_at = datetime('now')
       WHERE id = ? AND payment_status = 'verifying_razorpay'`
    )
      .bind(params.orderId)
      .run()
      .catch(() => {});
    throw err;
  }
}
