import type { Env } from './_lib/db';
import { getCurrentUser } from './_lib/auth';
import { badRequest, isValidPincode, json, newId, unauthorized } from './_lib/db';

function mapAddress(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    label: String(row.label),
    recipientName: String(row.recipient_name),
    phone: String(row.phone),
    line1: String(row.line1),
    line2: String(row.line2 || ''),
    city: String(row.city),
    state: String(row.state),
    pincode: String(row.pincode),
    isDefault: Boolean(row.is_default),
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();
  const res = await env.DB.prepare(
    'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC'
  )
    .bind(user.id)
    .all<Record<string, unknown>>();
  return json({ addresses: (res.results || []).map(mapAddress) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return unauthorized();

  const body = (await request.json().catch(() => ({}))) as {
    label?: string;
    recipientName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    isDefault?: boolean;
  };

  const label = String(body.label || 'Home').trim().slice(0, 32) || 'Home';
  const recipientName = String(body.recipientName || user.name).trim();
  const phone = String(body.phone || '').replace(/[^\d+\s-]/g, '').trim();
  const line1 = String(body.line1 || '').trim();
  const line2 = String(body.line2 || '').trim();
  const city = String(body.city || '').trim();
  const state = String(body.state || '').trim();
  const pincode = String(body.pincode || '').trim();
  const isDefault = Boolean(body.isDefault);

  if (recipientName.length < 2) return badRequest('Recipient name is required.');
  if (phone.replace(/\D/g, '').length < 10) return badRequest('Enter a valid 10-digit phone number.');
  if (line1.length < 5) return badRequest('Street address is required.');
  if (city.length < 2 || state.length < 2) return badRequest('City and state are required.');
  if (!isValidPincode(pincode)) return badRequest('Enter a valid 6-digit Indian PIN code.');

  if (isDefault) {
    await env.DB.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').bind(user.id).run();
  }
  const existingCount = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?')
    .bind(user.id)
    .first<{ cnt: number }>();
  const finalDefault = isDefault || (existingCount?.cnt ?? 0) === 0 ? 1 : 0;

  const id = newId('adr');
  await env.DB.prepare(
    `INSERT INTO addresses (id, user_id, label, recipient_name, phone, line1, line2, city, state, pincode, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, user.id, label, recipientName, phone, line1, line2, city, state, pincode, finalDefault)
    .run();

  return json(
    {
      address: {
        id,
        label,
        recipientName,
        phone,
        line1,
        line2,
        city,
        state,
        pincode,
        isDefault: Boolean(finalDefault),
      },
    },
    201
  );
};
