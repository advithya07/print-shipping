import type { Env } from './_lib/db';
import { getCurrentUser } from './_lib/auth';
import {
  badRequest,
  calculateShipping,
  isValidPincode,
  json,
  newId,
  orderCode,
  safeJsonParse,
  unauthorized,
} from './_lib/db';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();

  const ordersRes = await env.DB.prepare(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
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
  if (!user) return unauthorized('Please sign in to place an order.');

  const body = (await request.json().catch(() => ({}))) as {
    items?: { productId: string; variant: string; quantity: number }[];
    paymentMethod?: 'upi' | 'card' | 'cod';
    promoCode?: string | null;
    notes?: string;
    address?: {
      recipientName: string;
      phone: string;
      line1: string;
      line2?: string;
      city: string;
      state: string;
      pincode: string;
    };
  };

  const paymentMethod = body.paymentMethod === 'cod' || body.paymentMethod === 'card' ? body.paymentMethod : 'upi';
  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) return badRequest('Your bag is empty.');

  const addr = body.address;
  if (
    !addr ||
    String(addr.recipientName || '').trim().length < 2 ||
    String(addr.phone || '').replace(/\D/g, '').length < 10 ||
    String(addr.line1 || '').trim().length < 5 ||
    String(addr.city || '').trim().length < 2 ||
    String(addr.state || '').trim().length < 2 ||
    !isValidPincode(String(addr.pincode || ''))
  ) {
    return badRequest('Complete a valid Indian shipping address with a 6-digit PIN code.');
  }

  const verifiedItems: {
    productId: string;
    productName: string;
    variant: string;
    unitPriceInr: number;
    quantity: number;
    imageUrl: string;
  }[] = [];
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

    if (!product) return badRequest('One of the items in your bag is no longer available.');
    if (product.stock < quantity) {
      return badRequest(`${product.name} has only ${product.stock} unit(s) available right now.`);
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
  const code = String(body.promoCode || '').trim().toUpperCase();
  if (code) {
    const promo = await env.DB.prepare(
      'SELECT code, discount_type, value, min_order_inr, active, first_order_only FROM promo_codes WHERE code = ? LIMIT 1'
    )
      .bind(code)
      .first<{
        code: string;
        discount_type: 'percent' | 'flat';
        value: number;
        min_order_inr: number;
        active: number;
        first_order_only: number;
      }>();
    if (promo && promo.active && subtotalInr >= promo.min_order_inr) {
      let eligible = true;
      if (promo.first_order_only) {
        const prior = await env.DB.prepare(
          "SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ? AND status != 'cancelled'"
        )
          .bind(user.id)
          .first<{ cnt: number }>();
        if ((prior?.cnt ?? 0) > 0) eligible = false;
      }
      if (eligible) {
        appliedPromo = promo.code;
        discountInr =
          promo.discount_type === 'percent'
            ? Math.round((subtotalInr * promo.value) / 100)
            : Math.min(subtotalInr, promo.value);
      }
    }
  }

  const netSubtotal = Math.max(0, subtotalInr - discountInr);
  const { shippingInr, codFeeInr } = calculateShipping(netSubtotal, paymentMethod);
  const totalInr = netSubtotal + shippingInr + codFeeInr;

  // Atomically decrement stock first
  const decremented: { productId: string; quantity: number }[] = [];
  for (const item of verifiedItems) {
    const res = await env.DB.prepare(
      'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
    )
      .bind(item.quantity, item.productId, item.quantity)
      .run();
    if ((res.meta?.changes ?? 0) === 0) {
      // Roll back previous decrements
      for (const prev of decremented) {
        await env.DB.prepare('UPDATE products SET stock = stock + ? WHERE id = ?')
          .bind(prev.quantity, prev.productId)
          .run();
      }
      return badRequest(`${item.productName} just sold out. Adjust your bag and try again.`);
    }
    decremented.push({ productId: item.productId, quantity: item.quantity });
  }

  const id = newId('ord');
  const codeStr = orderCode('PS');
  const paymentStatus = paymentMethod === 'cod' ? 'cod_due_on_delivery' : 'awaiting_confirmation';

  await env.DB.prepare(
    `INSERT INTO orders (
      id, order_code, user_id, status, payment_method, payment_status,
      subtotal_inr, discount_inr, shipping_inr, cod_fee_inr, total_inr,
      promo_code, shipping_address_json, notes
    ) VALUES (?, ?, ?, 'placed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      codeStr,
      user.id,
      paymentMethod,
      paymentStatus,
      subtotalInr,
      discountInr,
      shippingInr,
      codFeeInr,
      totalInr,
      appliedPromo,
      JSON.stringify({
        recipientName: String(addr.recipientName).trim(),
        phone: String(addr.phone).trim(),
        line1: String(addr.line1).trim(),
        line2: String(addr.line2 || '').trim(),
        city: String(addr.city).trim(),
        state: String(addr.state).trim(),
        pincode: String(addr.pincode).trim(),
      }),
      String(body.notes || '').trim().slice(0, 300)
    )
    .run();

  const itemStmts = verifiedItems.map((i) =>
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
        ? 'Order received (Cash on Delivery). Queued for studio printing.'
        : 'Order received. Awaiting manual UPI/prepaid confirmation before dispatch.'
    )
  );
  itemStmts.push(env.DB.prepare('DELETE FROM cart_items WHERE user_id = ?').bind(user.id));

  await env.DB.batch(itemStmts);

  return json(
    {
      order: {
        id,
        orderCode: codeStr,
        status: 'placed',
        paymentMethod,
        paymentStatus,
        subtotalInr,
        discountInr,
        shippingInr,
        codFeeInr,
        totalInr,
        promoCode: appliedPromo,
        items: verifiedItems,
      },
    },
    201
  );
};
