import { useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { CartItem, Product } from '../types';
import {
  calculateShipping,
  formatInr,
  SHIPPING_FLAT_INR,
  SHIPPING_FREE_THRESHOLD_INR,
} from '../utils/format';

interface CartPageProps {
  items: CartItem[];
  products: Product[];
  promo: {
    code: string;
    discountInr: number;
    description: string;
    fixedTotalInr?: number | null;
    freeShipping?: boolean;
  } | null;
  onSetPromo: (
    promo: {
      code: string;
      discountInr: number;
      description: string;
      fixedTotalInr?: number | null;
      freeShipping?: boolean;
    } | null
  ) => void;
  onUpdateQty: (productId: string, variant: string, quantity: number) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAdd: (product: Product, variant: string) => void;
  onContinueShopping: () => void;
  onCheckout: () => void;
}

export function CartPage({
  items,
  products,
  promo,
  onSetPromo,
  onUpdateQty,
  onOpenProduct,
  onQuickAdd,
  onContinueShopping,
  onCheckout,
}: CartPageProps) {
  const [promoInput, setPromoInput] = useState(promo?.code || '');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.product.priceInr * i.quantity, 0);
  const hasFixedTotal = promo?.fixedTotalInr != null && promo.fixedTotalInr > 0;
  const discount = hasFixedTotal
    ? Math.max(0, subtotal - (promo.fixedTotalInr as number))
    : promo
      ? Math.min(subtotal, promo.discountInr)
      : 0;
  const netSubtotal = hasFixedTotal
    ? Math.min(subtotal, promo.fixedTotalInr as number)
    : Math.max(0, subtotal - discount);
  const { shippingInr } =
    hasFixedTotal || promo?.freeShipping
      ? { shippingInr: 0 }
      : calculateShipping(netSubtotal, 'upi');
  const remainingForFree = Math.max(0, SHIPPING_FREE_THRESHOLD_INR - netSubtotal);
  const progressPct = Math.min(100, (netSubtotal / SHIPPING_FREE_THRESHOLD_INR) * 100);
  const totalInr = netSubtotal + shippingInr;

  const suggestions = products
    .filter((p) => p.stock > 0 && !items.some((i) => i.productId === p.id))
    .slice(0, 3);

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
    <main className="mx-auto min-h-[70vh] max-w-[1380px] px-5 pb-24 pt-10 sm:px-8 sm:pt-12 lg:px-12 lg:pb-32">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onContinueShopping}
          className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium uppercase tracking-[0.08em] text-[#525252] transition-colors hover:text-[#111111]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Continue shopping</span>
        </button>

        {items.length > 0 && (
          <nav aria-label="Order steps" className="flex items-center gap-3 text-[12px] uppercase tracking-[0.08em]">
            <span className="font-bold text-[#111111]">Bag</span>
            <span className="text-[#8a8a8a]" aria-hidden="true">/</span>
            <button
              type="button"
              onClick={onCheckout}
              className="cursor-pointer uppercase text-[#666666] transition-colors hover:text-[#111111]"
            >
              Checkout
            </button>
          </nav>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3 border-b border-[rgba(30,30,30,0.12)] pb-6">
        <h1 className="font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold leading-[0.94] tracking-[-0.03em] text-[#111111]">
          Your Bag
        </h1>
        <span className="tabular-nums text-[15px] text-[#525252]">
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </span>
      </div>

      {items.length === 0 ? (
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-[520px] text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[rgba(30,30,30,0.14)] bg-white text-[#111111]">
              <ShoppingBag className="h-6 w-6 stroke-[1.5]" />
            </div>
            <h2 className="mt-6 font-display text-[28px] font-bold tracking-[-0.02em] text-[#111111]">
              Your bag is empty
            </h2>
            <p className="mx-auto mt-2.5 max-w-[40ch] text-[15px] leading-[1.6] text-[#525252]">
              Pick an edition made to order in matte PLA or PETG, or head back to explore the full catalog.
            </p>
            <button
              type="button"
              onClick={onContinueShopping}
              className="mt-7 inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#111111] px-8 text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85"
            >
              <span>Browse Editions</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {suggestions.length > 0 && (
            <div className="mt-20 border-t border-[rgba(30,30,30,0.12)] pt-12">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
                  From the studio
                </h3>
                <button
                  type="button"
                  onClick={onContinueShopping}
                  className="cursor-pointer text-[13px] font-medium text-[#525252] underline underline-offset-4 hover:text-[#111111]"
                >
                  View all editions
                </button>
              </div>
              <div className="mt-7 grid grid-cols-1 gap-8 sm:grid-cols-3">
                {suggestions.map((product) => {
                  const defaultVariant = product.variants[0]?.name || 'Default';
                  return (
                    <article key={product.id} className="editorial-card flex flex-col">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product)}
                        className="editorial-media aspect-square w-full cursor-pointer overflow-hidden rounded-[6px] text-left"
                      >
                        <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" loading="lazy" />
                      </button>
                      <div className="mt-4 flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product)}
                          className="cursor-pointer text-left font-display text-[17px] font-bold leading-snug text-[#111111] hover:underline"
                        >
                          {product.name}
                        </button>
                        <span className="shrink-0 tabular-nums text-[14px] font-medium text-[#111111]">
                          {formatInr(product.priceInr)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickAdd(product, defaultVariant)}
                        className="mt-3 inline-flex cursor-pointer items-center gap-1.5 self-start text-[12px] font-bold uppercase tracking-[0.06em] text-[#111111] underline underline-offset-4 hover:text-[#525252]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add ({defaultVariant})</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-14">
          <section className="lg:col-span-8" aria-label="Bag items">
            <div className="mb-8 pb-5 text-[14px] text-[#4e4e4e]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {remainingForFree === 0 ? (
                  <span className="font-medium text-[#111111]">
                    Free prepaid shipping unlocked across India.
                  </span>
                ) : (
                  <span>
                    Add{' '}
                    <strong className="tabular-nums text-[#111111]">
                      {formatInr(remainingForFree)}
                    </strong>{' '}
                    more for free prepaid shipping (normally {formatInr(SHIPPING_FLAT_INR)}).
                  </span>
                )}
                <span className="tabular-nums text-[12px] text-[#525252]">
                  {Math.round(progressPct)}%
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[rgba(30,30,30,0.1)]">
                <div
                  className="h-full bg-[#111111] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="divide-y divide-[rgba(30,30,30,0.12)] border-t border-b border-[rgba(30,30,30,0.12)]">
              {items.map((item) => {
                const atStockLimit = item.quantity >= item.product.stock;
                return (
                  <article
                    key={`${item.productId}-${item.variant}`}
                    className="flex flex-col gap-5 py-6 sm:flex-row sm:items-center sm:gap-6"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProduct(item.product)}
                      className="editorial-media h-28 w-28 shrink-0 cursor-pointer overflow-hidden rounded-[6px] bg-[#e8e7e4] sm:h-32 sm:w-32"
                    >
                      <img
                        src={item.product.imageUrl}
                        alt={item.product.name}
                        className="h-full w-full object-cover"
                      />
                    </button>

                    <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(item.product)}
                          className="cursor-pointer text-left font-display text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#111111] hover:underline"
                        >
                          {item.product.name}
                        </button>
                        <p className="mt-1 text-[13px] text-[#525252]">
                          Finish: <span className="font-medium text-[#111111]">{item.variant}</span>
                        </p>
                        <p className="mt-0.5 tabular-nums text-[12px] text-[#666666]">
                          {item.product.weightGrams} g · {item.product.material} · {formatInr(item.product.priceInr)} each
                        </p>
                        {atStockLimit && (
                          <p className="mt-1.5 text-[12px] text-[#525252]">
                            Max available print slots ({item.product.stock}) selected.
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-5 sm:flex-col sm:items-end sm:gap-3">
                        <span className="tabular-nums text-[17px] font-bold text-[#111111]">
                          {formatInr(item.product.priceInr * item.quantity)}
                        </span>

                        <div className="flex items-center gap-3">
                          <div className="flex h-9 items-center rounded-full border border-[rgba(30,30,30,0.2)] bg-white">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.productId, item.variant, item.quantity - 1)}
                              aria-label={`Decrease quantity for ${item.product.name}`}
                              className="h-full w-9 cursor-pointer text-[15px] text-[#111111] transition-colors hover:bg-[rgba(17,17,17,0.06)]"
                            >
                              −
                            </button>
                            <span className="w-7 text-center tabular-nums text-[13px] font-medium text-[#111111]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={atStockLimit}
                              onClick={() => onUpdateQty(item.productId, item.variant, item.quantity + 1)}
                              aria-label={`Increase quantity for ${item.product.name}`}
                              className="h-full w-9 cursor-pointer text-[15px] text-[#111111] transition-colors hover:bg-[rgba(17,17,17,0.06)] disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, item.variant, 0)}
                            aria-label={`Remove ${item.product.name}`}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,30,30,0.14)] text-[#525252] transition-colors hover:border-[#111111] hover:text-[#111111]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <aside className="lg:sticky lg:top-28 lg:col-span-4" aria-label="Order summary">
            <div className="rounded-[14px] border border-[rgba(30,30,30,0.12)] bg-white p-6 sm:p-7">
              <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
                Order Summary
              </h2>

              <form onSubmit={handleApplyPromo} className="mt-5 flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="Promo code (e.g. FIRST10)"
                  aria-label="Promo code"
                  className="h-10 min-w-0 flex-1 rounded-full border border-[rgba(30,30,30,0.2)] px-4 text-[13px] uppercase text-[#111111] placeholder:normal-case placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={checkingPromo || !promoInput.trim()}
                  className="h-10 shrink-0 cursor-pointer rounded-full border border-[#111111] px-4 text-[12px] font-bold uppercase tracking-[0.04em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#f2f2f2] disabled:opacity-40"
                >
                  {checkingPromo ? 'Checking' : 'Apply'}
                </button>
              </form>

              {promoError && <p className="mt-2 text-[12px] text-[#991b1b]">{promoError}</p>}
              {promo && (
                <div className="mt-2.5 flex items-center justify-between gap-2 text-[13px] text-[#111111]">
                  <span>
                    <strong className="uppercase">{promo.code}</strong> applied (−{formatInr(discount)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSetPromo(null);
                      setPromoInput('');
                    }}
                    className="cursor-pointer text-[12px] text-[#525252] underline underline-offset-2 hover:text-[#111111]"
                  >
                    Remove
                  </button>
                </div>
              )}

              <dl className="mt-6 space-y-3 border-t border-[rgba(30,30,30,0.1)] pt-5 text-[14px]">
                <div className="flex justify-between">
                  <dt className="text-[#525252]">Subtotal</dt>
                  <dd className="tabular-nums font-medium text-[#111111]">{formatInr(subtotal)}</dd>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-[#525252]">Promo discount</dt>
                    <dd className="tabular-nums font-medium text-[#111111]">−{formatInr(discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[#525252]">Prepaid shipping</dt>
                  <dd className="tabular-nums font-medium text-[#111111]">
                    {shippingInr === 0 ? 'Free' : formatInr(shippingInr)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[rgba(30,30,30,0.1)] pt-3.5 text-[18px] font-bold text-[#111111]">
                  <dt>Estimated Total</dt>
                  <dd className="tabular-nums">{formatInr(totalInr)}</dd>
                </div>
              </dl>

              <p className="mt-3 text-[12px] leading-[1.55] text-[#666666]">
                Pay with UPI, card, netbanking, or wallets via Razorpay. Try code <span className="font-medium text-[#111111]">FIRST10</span> for 10% off your first order.
              </p>

              <button
                type="button"
                onClick={onCheckout}
                className="group mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#111111] text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={onContinueShopping}
                className="mt-3 flex h-10 w-full cursor-pointer items-center justify-center rounded-full text-[13px] font-medium text-[#525252] transition-colors hover:text-[#111111]"
              >
                Continue shopping
              </button>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
