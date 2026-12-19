import type { Env } from './_lib/db';
import { getCurrentUser } from './_lib/auth';
import { badRequest, isValidEmail, json, newId, orderCode } from './_lib/db';

const MATERIAL_RATE_PER_G: Record<string, number> = {
  'PLA Matte': 0.92,
  'PLA+ Tough': 1.05,
  'PETG Heat-Safe': 1.18,
};

const QUALITY_MULT: Record<string, { price: number; speedGph: number }> = {
  'Draft (0.28mm)': { price: 1.0, speedGph: 36 },
  'Standard (0.20mm)': { price: 1.1, speedGph: 26 },
  'Fine (0.12mm)': { price: 1.0, speedGph: 16 },
  'Ultra Fine (0.08mm)': { price: 1.08, speedGph: 11 },
};

const FINISH_ADDON: Record<string, number> = {
  'Raw Matte': 0,
  'Sanded Smooth': 180,
};

export function estimateCustomPrint(input: {
  material: string;
  quality: string;
  finish: string;
  weightGrams: number;
  quantity: number;
}) {
  const matRate = MATERIAL_RATE_PER_G[input.material] ?? 0.92;
  const qual = QUALITY_MULT[input.quality] ?? QUALITY_MULT['Standard (0.20mm)'];
  const finishPerUnit = FINISH_ADDON[input.finish] ?? 0;

  const hoursPerUnit = Math.max(0.6, input.weightGrams / qual.speedGph);
  // Real Print Shipping economics: filament + power/spares/depreciation (Rs 12.6/hr) + packaging (Rs 24) + studio margin
  const unitCost = input.weightGrams * matRate + hoursPerUnit * 12.6 + 24 + finishPerUnit;
  const rawUnitPrice = Math.max(299, unitCost * 2.15 * qual.price);
  const bulkDiscount = input.quantity >= 10 ? 0.85 : input.quantity >= 5 ? 0.92 : 1;
  const unitPrice = Math.round(rawUnitPrice * bulkDiscount);
  const totalInr = unitPrice * input.quantity;
  const totalHours = Number((hoursPerUnit * input.quantity).toFixed(1));
  return { unitPrice, totalInr, totalHours };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

async function notifyStudio(env: Env, quote: {
  id: string; quoteCode: string; name: string; email: string; phone: string;
  material: string; quality: string; finish: string; weightGrams: number;
  quantity: number; estimatedInr: number; estimatedHours: number; modelUrl: string; notes: string;
}) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return false;
  const rows: [string, string][] = [
    ['Quote code', quote.quoteCode], ['Name', quote.name], ['Email', quote.email],
    ['Phone', quote.phone || 'Not provided'], ['Material', quote.material],
    ['Layer resolution', quote.quality], ['Surface finish', quote.finish],
    ['Weight per item', `${quote.weightGrams} g`], ['Quantity', String(quote.quantity)],
    ['Estimated total', `Rs ${quote.estimatedInr}`], ['Estimated print time', `${quote.estimatedHours} hrs`],
    ['Model link', quote.modelUrl || 'Not provided'], ['Notes', quote.notes || 'None'],
  ];
  const text = rows.map(([label, value]) => `${label}: ${value}`).join('\n');
  const html = rows.map(([label, value]) => `<tr><th align="left" style="padding:8px 16px 8px 0">${escapeHtml(label)}</th><td style="padding:8px 0">${escapeHtml(value)}</td></tr>`).join('');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `quote-notification/${quote.id}`,
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: ['print.shipping07@gmail.com'],
      reply_to: quote.email,
      subject: `New custom print request · ${quote.quoteCode}`,
      text,
      html: `<div style="font-family:Arial,sans-serif;color:#111"><h1>New custom print request</h1><p>${escapeHtml(quote.quoteCode)}</p><table>${html}</table></div>`,
    }),
  });
  return response.ok;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ quotes: [] });
  const res = await env.DB.prepare(
    'SELECT * FROM custom_quotes WHERE user_id = ? ORDER BY created_at DESC LIMIT 20'
  )
    .bind(user.id)
    .all<Record<string, unknown>>();
  return json({
    quotes: (res.results || []).map((q) => ({
      id: String(q.id),
      quoteCode: String(q.quote_code),
      material: String(q.material),
      quality: String(q.quality),
      finish: String(q.finish),
      weightGrams: Number(q.weight_grams),
      quantity: Number(q.quantity),
      estimatedInr: Number(q.estimated_inr),
      estimatedHours: Number(q.estimated_hours),
      status: String(q.status),
      modelUrl: String(q.model_url || ''),
      notes: String(q.notes || ''),
      createdAt: String(q.created_at),
    })),
  });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const user = await getCurrentUser(request, env);
  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    email?: string;
    phone?: string;
    material?: string;
    quality?: string;
    finish?: string;
    weightGrams?: number;
    quantity?: number;
    modelUrl?: string;
    notes?: string;
  };

  const name = String(body.name || user?.name || '').trim();
  const email = String(body.email || user?.email || '').trim().toLowerCase();
  const phone = String(body.phone || user?.phone || '').trim().slice(0, 20);
  const material = String(body.material || 'PLA Matte');
  const quality = String(body.quality || 'Standard (0.20mm)');
  const finish = String(body.finish || 'Raw Matte');
  const weightGrams = Math.max(20, Math.min(1000, Math.round(Number(body.weightGrams) || 90)));
  const quantity = Math.max(1, Math.min(100, Math.round(Number(body.quantity) || 1)));
  const modelUrl = String(body.modelUrl || '').trim().slice(0, 300);
  const notes = String(body.notes || '').trim().slice(0, 500);

  if (name.length < 2) return badRequest('Please enter your name.');
  if (!isValidEmail(email)) return badRequest('Please enter a valid email address.');
  if (modelUrl && !/^https?:\/\//i.test(modelUrl)) {
    return badRequest('Model link must start with https:// or http://.');
  }

  const estimate = estimateCustomPrint({ material, quality, finish, weightGrams, quantity });
  const id = newId('qt');
  const quoteCode = orderCode('QT');

  await env.DB.prepare(
    `INSERT INTO custom_quotes (
      id, quote_code, user_id, name, email, phone, material, quality, finish,
      weight_grams, quantity, estimated_inr, estimated_hours, model_url, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      quoteCode,
      user?.id || null,
      name,
      email,
      phone,
      material,
      quality,
      finish,
      weightGrams,
      quantity,
      estimate.totalInr,
      estimate.totalHours,
      modelUrl,
      notes
    )
    .run();

  let notificationSent = false;
  try {
    notificationSent = await notifyStudio(env, {
      id, quoteCode, name, email, phone, material, quality, finish, weightGrams,
      quantity, estimatedInr: estimate.totalInr, estimatedHours: estimate.totalHours, modelUrl, notes,
    });
  } catch (error) {
    console.error('Quote notification failed', error);
  }

  return json(
    {
      quote: {
        id,
        quoteCode,
        material,
        quality,
        finish,
        weightGrams,
        quantity,
        estimatedInr: estimate.totalInr,
        estimatedHours: estimate.totalHours,
        status: 'received',
        notificationSent,
      },
    },
    201
  );
};
