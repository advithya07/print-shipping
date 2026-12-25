import type { Env } from './db';
import { newId, safeJsonParse } from './db';

const SHOPIFY_API_VERSION = '2026-10';
const FETCH_TIMEOUT_MS = 10_000;

interface CachedToken {
  cacheKey: string;
  token: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;

export interface ShopifySyncResult {
  synced: boolean;
  skipped?: boolean;
  reason?: string;
  shopifyOrderId?: string;
  shopifyOrderName?: string;
  error?: string;
}

export function normalizeShopDomain(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

export function isShopifyConfigured(env: Env): boolean {
  const domain = normalizeShopDomain(env.SHOPIFY_STORE_DOMAIN);
  if (!domain) return false;
  if (env.SHOPIFY_ADMIN_TOKEN?.trim()) return true;
  return Boolean(env.SHOPIFY_CLIENT_ID?.trim() && env.SHOPIFY_CLIENT_SECRET?.trim());
}

function skuPart(name: string): string {
  return String(name || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildVariantSku(slug: string, variantName: string): string {
  return `PS-${skuPart(slug)}-${skuPart(variantName)}`;
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const clean = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!clean) return { firstName: 'Customer', lastName: '' };
  const idx = clean.indexOf(' ');
  if (idx === -1) return { firstName: clean, lastName: '' };
  return {
    firstName: clean.slice(0, idx),
    lastName: clean.slice(idx + 1),
  };
}

function normalizeIndianPhone(raw: string | undefined): string | undefined {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91${digits.slice(1)}`;
  }
  return undefined;
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function getShopifyAccessToken(env: Env): Promise<{ domain: string; token: string }> {
  const domain = normalizeShopDomain(env.SHOPIFY_STORE_DOMAIN);
  if (!domain) throw new Error('SHOPIFY_STORE_DOMAIN is not configured.');

  const staticToken = env.SHOPIFY_ADMIN_TOKEN?.trim();
  if (staticToken) {
    return { domain, token: staticToken };
  }

  const clientId = env.SHOPIFY_CLIENT_ID?.trim() || '';
  const clientSecret = env.SHOPIFY_CLIENT_SECRET?.trim() || '';
  if (!clientId || !clientSecret) {
    throw new Error('Shopify credentials are not configured.');
  }

  const cacheKey = `${domain}:${clientId}`;
  const now = Date.now();
  if (cachedToken && cachedToken.cacheKey === cacheKey && cachedToken.expiresAtMs > now + 60_000) {
    return { domain, token: cachedToken.token };
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetchWithTimeout(`https://${domain}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || `Shopify token exchange failed (HTTP ${res.status}).`
    );
  }

  const expiresInSec = Number(data.expires_in) > 0 ? Number(data.expires_in) : 86_399;
  cachedToken = {
    cacheKey,
    token: data.access_token,
    expiresAtMs: now + expiresInSec * 1000,
  };

  return { domain, token: data.access_token };
}

async function lookupVariantIdBySku(
  domain: string,
  token: string,
  sku: string
): Promise<string | null> {
  try {
    const query = `query ($q: String!) {
      productVariants(first: 1, query: $q) {
        edges { node { id sku } }
      }
    }`;
    const res = await fetchWithTimeout(
      `https://${domain}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': token,
        },
        body: JSON.stringify({ query, variables: { q: `sku:${sku}` } }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as {
      data?: { productVariants?: { edges?: { node?: { id?: string; sku?: string } }[] } };
    };
    const node = data.data?.productVariants?.edges?.[0]?.node;
    if (!node?.id || (node.sku && node.sku.toUpperCase() !== sku.toUpperCase())) return null;
    const match = node.id.match(/(\d+)$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

async function findExistingOrderByCode(
  domain: string,
  token: string,
  orderCode: string
): Promise<{ id: string; name: string } | null> {
  try {
    const query = `query ($q: String!) {
      orders(first: 5, query: $q) {
        edges { node { id name tags } }
      }
    }`;
    const tag = `ps-ref:${orderCode}`;
    const res = await fetchWithTimeout(
      `https://${domain}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': token,
        },
        body: JSON.stringify({ query, variables: { q: `tag:"${tag}"` } }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as {
      data?: { orders?: { edges?: { node?: { id?: string; name?: string; tags?: string[] } }[] } };
    };
    const edges = data.data?.orders?.edges || [];
    const hit = edges.find((e) => e.node?.tags?.includes(tag))?.node;
    if (!hit?.id || !hit?.name) return null;
    const idMatch = hit.id.match(/(\d+)$/);
    return idMatch ? { id: idMatch[1], name: hit.name } : null;
  } catch {
    return null;
  }
}

export async function syncOrderToShopify(env: Env, orderId: string): Promise<ShopifySyncResult> {
  if (!isShopifyConfigured(env)) {
    return { synced: false, skipped: true, reason: 'not_configured' };
  }

  const orderRow = await env.DB.prepare(
    `SELECT o.*,
            COALESCE(NULLIF(o.customer_email, ''), u.email, '') AS resolved_email,
            COALESCE(NULLIF(o.customer_name, ''), u.name, '') AS resolved_name
     FROM orders o
     LEFT JOIN users u ON u.id = o.user_id
     WHERE o.id = ? LIMIT 1`
  )
    .bind(orderId)
    .first<Record<string, unknown>>();

  if (!orderRow) {
    return { synced: false, skipped: true, reason: 'order_not_found' };
  }

  const existingShopifyId = orderRow.shopify_order_id ? String(orderRow.shopify_order_id) : '';
  if (existingShopifyId) {
    return {
      synced: true,
      shopifyOrderId: existingShopifyId,
      shopifyOrderName: orderRow.shopify_order_name ? String(orderRow.shopify_order_name) : undefined,
    };
  }

  const paymentStatus = String(orderRow.payment_status || '');
  if (paymentStatus !== 'paid' && paymentStatus !== 'paid_stock_review') {
    return { synced: false, skipped: true, reason: 'not_paid' };
  }

  const orderCode = String(orderRow.order_code);

  try {
    const { domain, token } = await getShopifyAccessToken(env);

    // Idempotency guard: if a previous attempt created it before D1 updated, reuse it.
    const existingRemote = await findExistingOrderByCode(domain, token, orderCode);
    if (existingRemote) {
      await env.DB.prepare(
        `UPDATE orders
         SET shopify_order_id = ?, shopify_order_name = ?, shopify_sync_status = 'synced',
             shopify_sync_error = NULL, shopify_synced_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      )
        .bind(existingRemote.id, existingRemote.name, orderId)
        .run();
      return {
        synced: true,
        shopifyOrderId: existingRemote.id,
        shopifyOrderName: existingRemote.name,
      };
    }

    const itemsRes = await env.DB.prepare(
      `SELECT oi.*, p.slug AS product_slug, p.weight_grams AS product_weight_grams
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ?`
    )
      .bind(orderId)
      .all<Record<string, unknown>>();

    const lineItems: Record<string, unknown>[] = [];
    for (const item of itemsRes.results || []) {
      const productName = String(item.product_name || 'Print Shipping Item');
      const variantName = String(item.variant || 'Standard');
      const slug = item.product_slug ? String(item.product_slug) : '';
      const sku = slug ? buildVariantSku(slug, variantName) : '';
      const qty = Math.max(1, Number(item.quantity) || 1);
      const unitPrice = Number(item.unit_price_inr) || 0;
      const weightGrams = Number(item.product_weight_grams) || 0;

      const variantId = sku ? await lookupVariantIdBySku(domain, token, sku) : null;
      if (variantId) {
        lineItems.push({
          variant_id: Number(variantId),
          quantity: qty,
          price: unitPrice.toFixed(2),
        });
      } else {
        lineItems.push({
          title: productName,
          variant_title: variantName,
          sku: sku || undefined,
          quantity: qty,
          price: unitPrice.toFixed(2),
          grams: weightGrams > 0 ? weightGrams : undefined,
          requires_shipping: true,
          taxable: true,
        });
      }
    }

    if (lineItems.length === 0) {
      throw new Error('Order has no line items to sync.');
    }

    const addr = safeJsonParse<{
      recipientName?: string;
      phone?: string;
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      pincode?: string;
    }>(String(orderRow.shipping_address_json || '{}'), {});

    const resolvedName = String(addr.recipientName || orderRow.resolved_name || 'Customer').trim();
    const { firstName, lastName } = splitName(resolvedName);
    const email = String(orderRow.resolved_email || '').trim().toLowerCase();
    const phone = normalizeIndianPhone(addr.phone);

    const discountInr = Math.max(0, Number(orderRow.discount_inr) || 0);
    const shippingInr = Math.max(0, Number(orderRow.shipping_inr) || 0);
    const codFeeInr = Math.max(0, Number(orderRow.cod_fee_inr) || 0);
    const totalInr = Math.max(0, Number(orderRow.total_inr) || 0);
    const promoCode = orderRow.promo_code ? String(orderRow.promo_code).trim() : '';
    const rzpOrderId = orderRow.razorpay_order_id ? String(orderRow.razorpay_order_id).trim() : '';
    const rzpPaymentId = orderRow.razorpay_payment_id ? String(orderRow.razorpay_payment_id).trim() : '';
    const notes = String(orderRow.notes || '').trim();

    const shippingLines: Record<string, unknown>[] = [
      {
        title: shippingInr === 0 ? 'Free Prepaid Shipping' : 'Standard Prepaid Shipping',
        price: shippingInr.toFixed(2),
        code: shippingInr === 0 ? 'FREE_PREPAID' : 'STANDARD',
      },
    ];
    if (codFeeInr > 0) {
      shippingLines.push({
        title: 'Cash on Delivery Handling',
        price: codFeeInr.toFixed(2),
        code: 'COD_FEE',
      });
    }

    const noteParts = [`Print Shipping Ref: ${orderCode}`];
    if (rzpPaymentId) noteParts.push(`Razorpay Payment: ${rzpPaymentId}`);
    if (paymentStatus === 'paid_stock_review') noteParts.push('FLAG: Review studio stock before printing.');
    if (notes) noteParts.push(`Buyer Note: ${notes}`);

    const tags = ['print-shipping', 'razorpay', `ps-ref:${orderCode}`];
    if (paymentStatus === 'paid_stock_review') tags.push('stock-review');

    const addressPayload: Record<string, unknown> = {
      first_name: firstName,
      last_name: lastName,
      address1: String(addr.line1 || ''),
      address2: String(addr.line2 || ''),
      city: String(addr.city || ''),
      province: String(addr.state || ''),
      zip: String(addr.pincode || ''),
      country: 'India',
      country_code: 'IN',
      ...(phone ? { phone } : {}),
    };

    const payload: Record<string, unknown> = {
      order: {
        email: email || undefined,
        ...(phone ? { phone } : {}),
        currency: 'INR',
        financial_status: 'paid',
        inventory_behaviour:
          paymentStatus === 'paid_stock_review' ? 'bypass' : 'decrement_ignoring_policy',
        send_receipt: Boolean(email),
        send_fulfillment_receipt: Boolean(email),
        source_name: 'web',
        tags: tags.join(', '),
        note: noteParts.join('\n'),
        note_attributes: [
          { name: 'Print Shipping Ref', value: orderCode },
          ...(rzpOrderId ? [{ name: 'Razorpay Order ID', value: rzpOrderId }] : []),
          ...(rzpPaymentId ? [{ name: 'Razorpay Payment ID', value: rzpPaymentId }] : []),
        ],
        customer: {
          first_name: firstName,
          last_name: lastName,
          ...(email ? { email } : {}),
          ...(phone ? { phone } : {}),
        },
        billing_address: addressPayload,
        shipping_address: addressPayload,
        line_items: lineItems,
        shipping_lines: shippingLines,
        ...(discountInr > 0
          ? {
              discount_codes: [
                {
                  code: promoCode || 'DISCOUNT',
                  amount: discountInr.toFixed(2),
                  type: 'fixed_amount',
                },
              ],
            }
          : {}),
        transactions: [
          {
            kind: 'sale',
            status: 'success',
            amount: totalInr.toFixed(2),
            currency: 'INR',
            gateway: 'Razorpay',
            ...(rzpPaymentId ? { authorization: rzpPaymentId } : {}),
          },
        ],
      },
    };

    const res = await fetchWithTimeout(
      `https://${domain}/admin/api/${SHOPIFY_API_VERSION}/orders.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': token,
        },
        body: JSON.stringify(payload),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      order?: { id?: number | string; name?: string };
      errors?: unknown;
    };

    if (!res.ok || !data.order?.id) {
      const errDetail =
        typeof data.errors === 'string'
          ? data.errors
          : data.errors
            ? JSON.stringify(data.errors)
            : `Shopify API error (HTTP ${res.status}).`;
      throw new Error(errDetail.slice(0, 400));
    }

    const shopifyOrderId = String(data.order.id);
    const shopifyOrderName = String(data.order.name || `#${shopifyOrderId}`);

    await env.DB.batch([
      env.DB.prepare(
        `UPDATE orders
         SET shopify_order_id = ?, shopify_order_name = ?, shopify_sync_status = 'synced',
             shopify_sync_error = NULL, shopify_synced_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).bind(shopifyOrderId, shopifyOrderName, orderId),
      env.DB.prepare('INSERT INTO order_events (id, order_id, status, note) VALUES (?, ?, ?, ?)').bind(
        newId('oe'),
        orderId,
        String(orderRow.status || 'placed'),
        `Synced to Shopify as ${shopifyOrderName}.`
      ),
    ]);

    return { synced: true, shopifyOrderId, shopifyOrderName };
  } catch (err) {
    const message = (err instanceof Error ? err.message : 'Shopify sync failed.').slice(0, 400);
    await env.DB.prepare(
      `UPDATE orders
       SET shopify_sync_status = 'failed', shopify_sync_error = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(message, orderId)
      .run()
      .catch(() => {});
    return { synced: false, error: message };
  }
}
