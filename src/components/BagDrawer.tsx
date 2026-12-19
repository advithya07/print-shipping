import { useEffect, useState } from 'react';
import { ArrowRight, Trash2, X } from 'lucide-react';
import { api } from '../api';
import type { CartItem } from '../types';
import { calculateShipping, formatInr, SHIPPING_FREE_THRESHOLD_INR } from '../utils/format';

interface BagDrawerProps {
  items: CartItem[];
  promo: { code: string; discountInr: number; description: string } | null;
  onSetPromo: (promo: { code: string; discountInr: number; description: string } | null) => void;
  onUpdateQty: (productId: string, variant: string, quantity: number) => void;
  onClose: () => void;
  onCheckout: () => void;
}

export function BagDrawer({
  items,
  promo,
  onSetPromo,
  onUpdateQty,
  onClose,
  onCheckout,
}: BagDrawerProps) {
  const [promoInput, setPromoInput] = useState(promo?.code || '');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  const subtotal = items.reduce((sum, i) => sum + i.product.priceInr * i.quantity, 0);
  const discount = promo ? Math.min(subtotal, promo.discountInr) : 0;
  const netSubtotal = Math.max(0, subtotal - discount);
  const { shippingInr } = calculateShipping(netSubtotal, 'upi');
  const remainingForFree = Math.max(0, SHIPPING_FREE_THRESHOLD_INR - netSubtotal);
  const progressPct = Math.min(100, (netSubtotal / SHIPPING_FREE_THRESHOLD_INR) * 100);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError(null);
    setCheckingPromo(true);
    try {
      const res = await api.validatePromo(promoInput, subtotal);
      onSetPromo(res.promo);
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'Invalid code.');
      onSetPromo(null);
    } finally {
      setCheckingPromo(false);
    }
  };

  return (
    <div
      className="animate-fade fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-drawer flex h-full w-full max-w-[440px] flex-col bg-[#f2f2f2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[rgba(30,30,30,0.12)] px-6 py-5">
          <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
            Your Bag ({items.reduce((s, i) => s + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,30,30,0.16)] text-[#111111] hover:bg-[#111111] hover:text-[#f2f2f2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="border-b border-[rgba(30,30,30,0.1)] px-6 py-3.5 text-[13px] text-[#4e4e4e]">
            {remainingForFree === 0 ? (
              <span className="font-medium text-[#111111]">Free prepaid shipping unlocked across India.</span>
            ) : (
              <span>
                Add <strong className="tabular-nums text-[#111111]">{formatInr(remainingForFree)}</strong> more for free prepaid shipping.
              </span>
            )}
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[rgba(30,30,30,0.12)]">
              <div
                className="h-full bg-[#111111] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="font-display text-[22px] font-bold text-[#111111]">Your bag is empty</p>
              <p className="mt-1.5 max-w-[28ch] text-[14px] text-[#525252]">
                Explore the studio editions and pick a finish to start an order.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {items.map((item) => (
                <div
                  key={`${item.productId}-${item.variant}`}
                  className="flex gap-4 border-b border-[rgba(30,30,30,0.1)] pb-5"
                >
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    className="h-20 w-20 shrink-0 rounded-[6px] bg-[#e8e7e4] object-cover"
                  />
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display text-[16px] font-bold leading-snug text-[#111111]">
                        {item.product.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.productId, item.variant, 0)}
                        aria-label={`Remove ${item.product.name}`}
                        className="cursor-pointer p-1 text-[#666666] hover:text-[#111111]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="text-[12px] text-[#5a5a5a]">{item.variant}</span>

                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="flex h-8 items-center rounded-full border border-[rgba(30,30,30,0.18)]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.variant, item.quantity - 1)}
                          aria-label="Decrease item quantity"
                          className="h-full w-8 cursor-pointer text-[14px]"
                        >
                          −
                        </button>
                        <span className="w-6 text-center tabular-nums text-[13px] font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.productId, item.variant, item.quantity + 1)}
                          aria-label="Increase item quantity"
                          className="h-full w-8 cursor-pointer text-[14px]"
                        >
                          +
                        </button>
                      </div>
                      <span className="tabular-nums text-[14px] font-bold text-[#111111]">
                        {formatInr(item.product.priceInr * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[rgba(30,30,30,0.12)] bg-white px-6 py-5">
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Promo code (e.g. FIRST10)"
                aria-label="Promo code"
                className="h-10 flex-1 rounded-full border border-[rgba(30,30,30,0.18)] px-4 text-[13px] uppercase text-[#111111] placeholder:normal-case placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
              />
              <button
                type="submit"
                disabled={checkingPromo || !promoInput.trim()}
                className="h-10 cursor-pointer rounded-full border border-[#111111] px-4 text-[12px] font-bold uppercase tracking-[0.04em] text-[#111111] hover:bg-[#111111] hover:text-[#f2f2f2] disabled:opacity-40"
              >
                Apply
              </button>
            </form>
            {promoError && <p className="mt-2 text-[12px] text-[#991b1b]">{promoError}</p>}
            {promo && (
              <div className="mt-2 flex items-center justify-between text-[12px] text-[#111111]">
                <span>{promo.code} applied (−{formatInr(discount)})</span>
                <button
                  type="button"
                  onClick={() => {
                    onSetPromo(null);
                    setPromoInput('');
                  }}
                  className="cursor-pointer underline"
                >
                  Remove
                </button>
              </div>
            )}

            <dl className="mt-4 space-y-2 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-[#525252]">Subtotal</dt>
                <dd className="tabular-nums text-[#111111]">{formatInr(subtotal)}</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-[#525252]">Discount</dt>
                  <dd className="tabular-nums text-[#111111]">−{formatInr(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-[#525252]">Prepaid shipping</dt>
                <dd className="tabular-nums text-[#111111]">
                  {shippingInr === 0 ? 'Free' : formatInr(shippingInr)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[rgba(30,30,30,0.1)] pt-2.5 text-[16px] font-bold text-[#111111]">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatInr(netSubtotal + shippingInr)}</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={onCheckout}
              className="group mt-5 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#111111] text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
