export interface Env {
  DB: D1Database;
  EMAILJS_SERVICE_ID?: string;
  EMAILJS_TEMPLATE_ID?: string;
  EMAILJS_PUBLIC_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  SHOPIFY_STORE_DOMAIN?: string;
  SHOPIFY_CLIENT_ID?: string;
  SHOPIFY_CLIENT_SECRET?: string;
  SHOPIFY_ADMIN_TOKEN?: string;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  password_salt: string;
  role: 'customer' | 'admin';
  google_sub?: string | null;
  avatar_url?: string;
  auth_provider?: string;
  created_at: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  avatarUrl?: string;
  authProvider?: string;
  createdAt: string;
}

export function json(data: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { status, headers });
}

export function badRequest(message: string): Response {
  return json({ error: message }, 400);
}

export function unauthorized(message = 'Please sign in to continue.'): Response {
  return json({ error: message }, 401);
}

export function forbidden(message = 'Access denied.'): Response {
  return json({ error: message }, 403);
}

export function notFound(message = 'Not found.'): Response {
  return json({ error: message }, 404);
}

export function newId(prefix: string): string {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function orderCode(prefix = 'PS'): string {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const num = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const year = new Date().getUTCFullYear();
  return `${prefix}-${year}-${num}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

export function isValidPincode(pin: string): boolean {
  return /^[1-9]\d{5}$/.test(pin.trim());
}

export function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const SHIPPING_FREE_THRESHOLD_INR = 999;
export const SHIPPING_FLAT_INR = 73;
export const COD_FEE_INR = 35;

export function calculateShipping(subtotal: number, paymentMethod: 'upi' | 'card' | 'cod') {
  const isFree = paymentMethod !== 'cod' && subtotal >= SHIPPING_FREE_THRESHOLD_INR;
  const shippingInr = subtotal <= 0 ? 0 : isFree ? 0 : SHIPPING_FLAT_INR;
  const codFeeInr = paymentMethod === 'cod' && subtotal > 0 ? COD_FEE_INR : 0;
  return { shippingInr, codFeeInr };
}

export function formatProduct(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category),
    priceInr: Number(row.price_inr),
    comparePriceInr: row.compare_price_inr == null ? null : Number(row.compare_price_inr),
    shortDesc: String(row.short_desc),
    description: String(row.description),
    imageUrl: String(row.image_url),
    aspectRole: String(row.aspect_role || 'square'),
    weightGrams: Number(row.weight_grams),
    printHours: Number(row.print_hours),
    layerHeightMm: Number(row.layer_height_mm),
    dimensionsCm: String(row.dimensions_cm),
    material: String(row.material),
    variants: safeJsonParse<{ name: string; hex: string }[]>(String(row.variants_json || '[]'), []),
    stock: Number(row.stock),
    featured: Boolean(row.featured),
    showcaseSlot: row.showcase_slot == null ? null : Number(row.showcase_slot),
    avgRating: row.avg_rating == null ? null : Number(Number(row.avg_rating).toFixed(1)),
    reviewCount: row.review_count == null ? 0 : Number(row.review_count),
  };
}

export function publicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    avatarUrl: row.avatar_url || '',
    authProvider: row.auth_provider || 'password',
    createdAt: row.created_at,
  };
}
