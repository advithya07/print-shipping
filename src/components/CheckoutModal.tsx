import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { api } from '../api';
import type { Address, CartItem, Order, User } from '../types';
import { calculateShipping, formatInr } from '../utils/format';

interface CheckoutModalProps {
  user: User;
  items: CartItem[];
  promo: { code: string; discountInr: number; description: string } | null;
  onClose: () => void;
  onOrderPlaced: (order: Order) => void;
}

export function CheckoutModal({ user, items, promo, onClose, onOrderPlaced }: CheckoutModalProps) {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [recipientName, setRecipientName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cod'>('upi');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Order | null>(null);

  useEffect(() => {
    api
      .getAddresses()
      .then((res) => {
        setAddresses(res.addresses);
        if (res.addresses.length > 0) setSelectedAddressId(res.addresses[0].id);
      })
      .catch(() => {});
  }, []);

  const subtotal = items.reduce((sum, i) => sum + i.product.priceInr * i.quantity, 0);
  const discount = promo ? Math.min(subtotal, promo.discountInr) : 0;
  const netSubtotal = Math.max(0, subtotal - discount);
  const { shippingInr, codFeeInr } = calculateShipping(netSubtotal, paymentMethod);
  const totalInr = netSubtotal + shippingInr + codFeeInr;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const saved = addresses.find((a) => a.id === selectedAddressId);
      const address = saved
        ? {
            recipientName: saved.recipientName,
            phone: saved.phone,
            line1: saved.line1,
            line2: saved.line2,
            city: saved.city,
            state: saved.state,
            pincode: saved.pincode,
          }
        : {
            recipientName,
            phone,
            line1,
            line2,
            city,
            state: stateName,
            pincode,
          };

      const res = await api.placeOrder({
        items: items.map((i) => ({ productId: i.productId, variant: i.variant, quantity: i.quantity })),
        paymentMethod,
        promoCode: promo?.code || null,
        notes,
        address,
      });

      if (!saved && saveAddress) {
        api
          .addAddress({
            label: 'Home',
            recipientName: address.recipientName,
            phone: address.phone,
            line1: address.line1,
            line2: address.line2 || '',
            city: address.city,
            state: address.state,
            pincode: address.pincode,
            isDefault: addresses.length === 0,
          })
          .catch(() => {});
      }

      setConfirmed(res.order);
      onOrderPlaced(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-pop relative max-h-[90vh] w-full max-w-[760px] overflow-y-auto rounded-[16px] bg-[#f2f2f2] p-6 shadow-2xl sm:p-9">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close checkout"
          className="absolute right-5 top-5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,30,30,0.16)] text-[#111111] hover:bg-[#111111] hover:text-[#f2f2f2]"
        >
          <X className="h-4 w-4" />
        </button>

        {confirmed ? (
          <div className="py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#111111] text-[#f2f2f2]">
              <Check className="h-7 w-7" />
            </div>
            <h2 className="mt-6 font-display text-[32px] font-bold tracking-[-0.03em] text-[#111111]">
              Order Received
            </h2>
            <p className="mt-2 tabular-nums text-[15px] font-medium text-[#111111]">
              Reference: {confirmed.orderCode}
            </p>
            <p className="mx-auto mt-3 max-w-[46ch] text-[14px] leading-[1.6] text-[#4e4e4e]">
              {confirmed.paymentMethod === 'cod'
                ? 'Your Cash on Delivery order is queued in the studio database. No online charge was made.'
                : 'Your order is saved and marked awaiting manual UPI/prepaid confirmation. No live card charge occurred on this checkout step.'}
            </p>
            <div className="mx-auto mt-6 max-w-[360px] rounded-[12px] border border-[rgba(30,30,30,0.12)] bg-white p-4 text-left text-[14px]">
              <div className="flex justify-between font-bold text-[#111111]">
                <span>Total</span>
                <span className="tabular-nums">{formatInr(confirmed.totalInr)}</span>
              </div>
              <p className="mt-1 text-[12px] text-[#5a5a5a]">
                Track status anytime inside Account &gt; Orders.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-7 cursor-pointer rounded-full bg-[#111111] px-8 py-3 text-[14px] font-medium text-[#f2f2f2]"
            >
              Back to Store
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h2 className="font-display text-[28px] font-bold tracking-[-0.03em] text-[#111111]">
                Checkout
              </h2>
              <p className="mt-1 text-[14px] text-[#525252]">
                Signed in as {user.email}
              </p>
            </div>

            <div>
              <h3 className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#111111]">
                Shipping Address
              </h3>

              {addresses.length > 0 && (
                <div className="mt-3 space-y-2.5">
                  {addresses.map((a) => (
                    <label
                      key={a.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-[10px] border p-3.5 text-[14px] ${
                        selectedAddressId === a.id ? 'border-[#111111] bg-white' : 'border-[rgba(30,30,30,0.14)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="addr"
                        checked={selectedAddressId === a.id}
                        onChange={() => setSelectedAddressId(a.id)}
                        className="mt-1 accent-[#111111]"
                      />
                      <span>
                        <strong className="text-[#111111]">{a.label}</strong> — {a.recipientName}, {a.phone}
                        <span className="block text-[13px] text-[#525252]">
                          {a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}
                        </span>
                      </span>
                    </label>
                  ))}
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[#111111]">
                    <input
                      type="radio"
                      name="addr"
                      checked={selectedAddressId === 'new'}
                      onChange={() => setSelectedAddressId('new')}
                      className="accent-[#111111]"
                    />
                    <span>Use a new address</span>
                  </label>
                </div>
              )}

              {selectedAddressId === 'new' && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Recipient name" className="h-10 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px] focus:border-[#111111] focus:outline-none" />
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" className="h-10 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px] focus:border-[#111111] focus:outline-none" />
                  <input required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="House / Flat, Street" className="h-10 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px] focus:border-[#111111] focus:outline-none sm:col-span-2" />
                  <input value={line2} onChange={(e) => setLine2(e.target.value)} placeholder="Landmark / Area (optional)" className="h-10 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px] focus:border-[#111111] focus:outline-none sm:col-span-2" />
                  <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="h-10 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px] focus:border-[#111111] focus:outline-none" />
                  <input required value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="h-10 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px] focus:border-[#111111] focus:outline-none" />
                  <input required maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))} placeholder="6-digit PIN code" className="h-10 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 tabular-nums text-[14px] focus:border-[#111111] focus:outline-none" />
                  <label className="flex items-center gap-2 text-[13px] text-[#4e4e4e]">
                    <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="accent-[#111111]" />
                    <span>Save to account</span>
                  </label>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#111111]">
                Payment Preference
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { id: 'upi' as const, label: 'UPI Prepaid', note: '0% fee · Free ship over Rs 999' },
                  { id: 'card' as const, label: 'Card / Netbanking', note: 'Prepaid confirmation link' },
                  { id: 'cod' as const, label: 'Cash on Delivery', note: '+Rs 35 COD handling' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`cursor-pointer rounded-[10px] border p-3.5 text-left transition-colors ${
                      paymentMethod === opt.id
                        ? 'border-[#111111] bg-[#111111] text-[#f2f2f2]'
                        : 'border-[rgba(30,30,30,0.16)] bg-white text-[#111111]'
                    }`}
                  >
                    <span className="block text-[14px] font-bold">{opt.label}</span>
                    <span className={`mt-0.5 block text-[12px] ${paymentMethod === opt.id ? 'text-[#d4d4d4]' : 'text-[#5a5a5a]'}`}>
                      {opt.note}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[12px] text-[#666666]">
                Online card charging is not yet wired to a live gateway; orders are stored directly in our database as awaiting confirmation or COD.
              </p>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery note or custom filament note (optional)"
              className="h-10 w-full rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px] focus:border-[#111111] focus:outline-none"
            />

            <div className="rounded-[12px] border border-[rgba(30,30,30,0.12)] bg-white p-5">
              <dl className="space-y-2 text-[14px]">
                <div className="flex justify-between">
                  <dt className="text-[#525252]">Items ({items.reduce((s, i) => s + i.quantity, 0)})</dt>
                  <dd className="tabular-nums text-[#111111]">{formatInr(subtotal)}</dd>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-[#525252]">Promo ({promo?.code})</dt>
                    <dd className="tabular-nums text-[#111111]">−{formatInr(discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[#525252]">Shipping</dt>
                  <dd className="tabular-nums text-[#111111]">{shippingInr === 0 ? 'Free' : formatInr(shippingInr)}</dd>
                </div>
                {codFeeInr > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-[#525252]">COD fee</dt>
                    <dd className="tabular-nums text-[#111111]">{formatInr(codFeeInr)}</dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-[rgba(30,30,30,0.1)] pt-2.5 text-[17px] font-bold text-[#111111]">
                  <dt>Order Total</dt>
                  <dd className="tabular-nums">{formatInr(totalInr)}</dd>
                </div>
              </dl>
            </div>

            {error && <p className="text-[14px] font-medium text-[#991b1b]">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="h-12 w-full cursor-pointer rounded-full bg-[#111111] text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85 disabled:opacity-50"
            >
              {submitting ? 'Placing Order...' : `Place Order · ${formatInr(totalInr)}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
