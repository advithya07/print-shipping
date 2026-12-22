import type { Env } from './_lib/db';
import { getCurrentUser } from './_lib/auth';
import {
  badRequest,
  isValidEmail,
  json,
  newId,
  orderCode,
  safeJsonParse,
  unauthorized,
} from './_lib/db';
import {
  decrementStockAtomically,
  normalizePaymentMethod,
  prepareOrderTotals,
  type OrderAddressInput,
} from './_lib/order-helpers';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();

  const ordersRes = await env.DB.prepare(
    "SELECT * FROM orders WHERE user_id = ? AND payment_status != 'pending_razorpay' ORDER BY created_at DESC LIMIT 50"
  )
    .bind(user.id)
    .all<Record<string, unknown>>();

  const orders = [];
  for (const row of ordersRes.results || []) {
    const itemsRes = await env.DB.prepare('SELECT * FROM order_items WHERE order_id = ?')
      .bind(String(row.id))
      .all<Record<string, unknown>>();
    const eventsRes = await env.DB.prepare(
      'SELECT status, note, created_at FROM order_events WHERE order_id = ? ORDER BY created_at ASC'
    )
      .bind(String(row.id))
      .all<Record<string, unknown>>();

    orders.push({
      id: String(row.id),
      orderCode: String(row.order_code),
      status: String(row.status),
      paymentMethod: String(row.payment_method),
      paymentStatus: String(row.payment_status),
      razorpayOrderId: row.razorpay_order_id ? String(row.razorpay_order_id) : null,
      razorpayPaymentId: row.razorpay_payment_id ? String(row.razorpay_payment_id) : null,
      subtotalInr: Number(row.subtotal_inr),
      discountInr: Number(row.discount_inr),
      shippingInr: Number(row.shipping_inr),
      codFeeInr: Number(row.cod_fee_inr),
      totalInr: Number(row.total_inr),
      promoCode: row.promo_code ? String(row.promo_code) : null,
      shippingAddress: safeJsonParse(String(row.shipping_address_json || '{}'), {}),
      notes: String(row.notes || ''),
      createdAt: String(row.created_at),
      items: (itemsRes.results || []).map((i) => ({
        productId: String(i.product_id),
        productName: String(i.product_name),
        variant: String(i.variant),
        unitPriceInr: Number(i.unit_price_inr),
        quantity: Number(i.quantity),
        imageUrl: String(i.image_url),
      })),
      events: (eventsRes.results || []).map((e) => ({
        status: String(e.status),
        note: String(e.note),
        createdAt: String(e.created_at),
      })),
    });
  }

  return json({ orders });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);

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
    return badRequest('Enter a valid email address for order confirmation and updates.');
  }

  const paymentMethod = normalizePaymentMethod(body.paymentMethod);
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
  const stockRes = await decrementStockAtomically(env, data.items);
  if (!stockRes.ok) return badRequest(stockRes.error);

  const id = newId('ord');
  const codeStr = orderCode('PS');
  const paymentStatus = paymentMethod === 'cod' ? 'cod_due_on_delivery' : 'awaiting_confirmation';
  const customerName = (user?.name || data.address.recipientName).trim();

  await env.DB.prepare(
    `INSERT INTO orders (
      id, order_code, user_id, customer_name, customer_email, status, payment_method, payment_status,
      subtotal_inr, discount_inr, shipping_inr, cod_fee_inr, total_inr,
      promo_code, shipping_address_json, notes
    ) VALUES (?, ?, ?, ?, ?, 'placed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      codeStr,
      user?.id || null,
      customerName,
      customerEmail,
      paymentMethod,
      paymentStatus,
      data.subtotalInr,
      data.discountInr,
      data.shippingInr,
      data.codFeeInr,
      data.totalInr,
      data.appliedPromo,
      JSON.stringify(data.address),
      String(body.notes || '').trim().slice(0, 300)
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
      paymentMethod === 'cod'
        ? `Order received (Cash on Delivery${user ? '' : ', guest checkout'}). Queued for studio printing.`
        : `Order received${user ? '' : ' (guest checkout)'}. Awaiting manual UPI/prepaid confirmation before dispatch.`
    )
  );
  if (user) {
    itemStmts.push(env.DB.prepare('DELETE FROM cart_items WHERE user_id = ?').bind(user.id));
  }

  await env.DB.batch(itemStmts);

  return json(
    {
      order: {
        id,
        orderCode: codeStr,
        status: 'placed',
        paymentMethod,
        paymentStatus,
        subtotalInr: data.subtotalInr,
        discountInr: data.discountInr,
        shippingInr: data.shippingInr,
        codFeeInr: data.codFeeInr,
        totalInr: data.totalInr,
        promoCode: data.appliedPromo,
        items: data.items,
      },
    },
    201
  );
};
