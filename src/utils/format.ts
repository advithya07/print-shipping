export function formatInr(amount: number): string {
  return `Rs ${Math.round(amount).toLocaleString('en-IN')}`;
}

export function formatShortDate(iso: string): string {
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const SHIPPING_FREE_THRESHOLD_INR = 999;
export const SHIPPING_FLAT_INR = 73;
export const COD_FEE_INR = 35;

export function calculateShipping(subtotal: number, paymentMethod: 'upi' | 'card' | 'cod') {
  const isFree = paymentMethod !== 'cod' && subtotal >= SHIPPING_FREE_THRESHOLD_INR;
  const shippingInr = subtotal <= 0 ? 0 : isFree ? 0 : SHIPPING_FLAT_INR;
  const codFeeInr = paymentMethod === 'cod' && subtotal > 0 ? COD_FEE_INR : 0;
  return { shippingInr, codFeeInr, isFree };
}

export const ORDER_STEPS = ['placed', 'printing', 'packed', 'shipped', 'delivered'] as const;

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    placed: 'Order Placed',
    printing: 'Printing in Studio',
    packed: 'Packed',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };
  return map[status] || status;
}
