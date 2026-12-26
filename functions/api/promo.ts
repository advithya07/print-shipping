import type { Env } from './_lib/db';
import { getCurrentUser } from './_lib/auth';
import { badRequest, json } from './_lib/db';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = (await request.json().catch(() => ({}))) as { code?: string; subtotalInr?: number };
  const code = String(body.code || '').trim().toUpperCase();
  const subtotal = Math.max(0, Number(body.subtotalInr) || 0);
  if (!code) return badRequest('Enter a promo code.');

  const promo = await env.DB.prepare(
    'SELECT code, discount_type, value, min_order_inr, active, first_order_only, description, fixed_total_inr FROM promo_codes WHERE code = ? LIMIT 1'
  )
    .bind(code)
    .first<{
      code: string;
      discount_type: 'percent' | 'flat';
      value: number;
      min_order_inr: number;
      active: number;
      first_order_only: number;
      description: string;
      fixed_total_inr: number | null;
    }>();

  if (!promo || !promo.active) return badRequest('Promo code not found or expired.');
  if (subtotal < promo.min_order_inr) {
    return badRequest(`Minimum order for ${promo.code} is Rs ${promo.min_order_inr}.`);
  }
  if (promo.first_order_only) {
    const user = await getCurrentUser(request, env);
    if (user) {
      const prior = await env.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ? AND status != 'cancelled'"
      )
        .bind(user.id)
        .first<{ cnt: number }>();
      if ((prior?.cnt ?? 0) > 0) {
        return badRequest(`${promo.code} is valid only on your first order.`);
      }
    }
  }

  const hasFixedTotal = promo.fixed_total_inr != null && Number(promo.fixed_total_inr) > 0;
  const fixedTotalInr = hasFixedTotal ? Math.round(Number(promo.fixed_total_inr)) : null;
  const discountInr =
    fixedTotalInr != null
      ? Math.max(0, subtotal - fixedTotalInr)
      : promo.discount_type === 'percent'
        ? Math.round((subtotal * promo.value) / 100)
        : Math.min(subtotal, promo.value);

  return json({
    promo: {
      code: promo.code,
      discountInr,
      description: promo.description,
      ...(fixedTotalInr != null ? { fixedTotalInr, freeShipping: true } : {}),
    },
  });
};
