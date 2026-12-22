import type { Env } from '../../_lib/db';
import { getCurrentUser } from '../../_lib/auth';
import { badRequest, isValidEmail, json, newId, orderCode } from '../../_lib/db';
import {
  normalizePaymentMethod,
  prepareOrderTotals,
  type OrderAddressInput,
} from '../../_lib/order-helpers';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);

  const keyId = env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!keyId || !keySecret) {
    return json(
      { error: 'Online payments via Razorpay are not configured yet. Please choose Cash on Delivery or try again shortly.' },
      503
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    items?: { productId: string; variant: string; quantity: number }[];
    paymentMethod?: 'upi' | 'card' | 'cod';
    promoCode?: string | null;
    notes?: string;
    customerEmail?: string;
    address?: OrderAddressInput;
  };

  const customerEmail = (user?.email || String(body.customerEmail || '')).trim().toLowerCase();
  if (!isValidEmail(customerEmail)) {
    return badRequest('Enter a valid email address for order confirmation and payment receipt.');
  }

  const paymentMethod = normalizePaymentMethod(body.paymentMethod);
  if (paymentMethod === 'cod') {
    return badRequest('Cash on Delivery does not require Razorpay checkout.');
  }

  const prepared = await prepareOrderTotals(
    env,
    user?.id || null,
    customerEmail,
    body.items || [],
    paymentMethod,
    body.promoCode,
    body.address || {}
  );
  if (!prepared.ok) return badRequest(prepared.error);

  const data = prepared.data;
  const id = newId('ord');
  const codeStr = orderCode('PS');
  const amountPaise = Math.round(data.totalInr * 100);
  const customerName = (user?.name || data.address.recipientName).trim();

  if (amountPaise < 100) {
    return badRequest('Order total must be at least Rs 1 for online payment.');
  }

  const authHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: codeStr,
      notes: {
        order_id: id,
        order_code: codeStr,
        customer_type: user ? 'account' : 'guest',
        customer_email: customerEmail,
        preferred_method: paymentMethod,
      },
    }),
  });

  const rzpPayload = (await rzpRes.json().catch(() => ({}))) as {
    id?: string;
    amount?: number;
    currency?: string;
    error?: { description?: string };
  };

  if (!rzpRes.ok || !rzpPayload.id) {
    console.error('Razorpay order creation failed', rzpRes.status, rzpPayload);
    return json(
      { error: rzpPayload.error?.description || 'Could not initiate payment with Razorpay. Please try again.' },
      502
    );
  }

  await env.DB.prepare(
    `INSERT INTO orders (
      id, order_code, user_id, customer_name, customer_email, status, payment_method, payment_status,
      subtotal_inr, discount_inr, shipping_inr, cod_fee_inr, total_inr,
      promo_code, shipping_address_json, notes, razorpay_order_id
    ) VALUES (?, ?, ?, ?, ?, 'placed', ?, 'pending_razorpay', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      codeStr,
      user?.id || null,
      customerName,
      customerEmail,
      paymentMethod,
      data.subtotalInr,
      data.discountInr,
      data.shippingInr,
      data.codFeeInr,
      data.totalInr,
      data.appliedPromo,
      JSON.stringify(data.address),
      String(body.notes || '').trim().slice(0, 300),
      rzpPayload.id
    )
    .run();

  const itemStmts = data.items.map((i) =>
    env.DB.prepare(
      `INSERT INTO order_items (id, order_id, product_id, product_name, variant, unit_price_inr, quantity, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(newId('oit'), id, i.productId, i.productName, i.variant, i.unitPriceInr, i.quantity, i.imageUrl)
  );
  itemStmts.push(
    env.DB.prepare('INSERT INTO order_events (id, order_id, status, note) VALUES (?, ?, ?, ?)').bind(
      newId('oe'),
      id,
      'placed',
      `Razorpay checkout initiated (${rzpPayload.id}${user ? '' : ', guest'}). Awaiting payment verification.`
    )
  );

  await env.DB.batch(itemStmts);

  return json(
    {
      order: {
        id,
        orderCode: codeStr,
        status: 'placed',
        paymentMethod,
        paymentStatus: 'pending_razorpay',
        subtotalInr: data.subtotalInr,
        discountInr: data.discountInr,
        shippingInr: data.shippingInr,
        codFeeInr: data.codFeeInr,
        totalInr: data.totalInr,
        promoCode: data.appliedPromo,
        shippingAddress: data.address,
        items: data.items,
      },
      razorpay: {
        keyId,
        orderId: rzpPayload.id,
        amount: rzpPayload.amount ?? amountPaise,
        currency: rzpPayload.currency || 'INR',
        name: 'Print Shipping',
        description: `Order ${codeStr}`,
        prefill: {
          name: data.address.recipientName || customerName,
          email: customerEmail,
          contact: data.address.phone || user?.phone || '',
        },
      },
    },
    201
  );
};
