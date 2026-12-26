import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ShoppingBag, Truck } from 'lucide-react';
import { api } from '../api';
import type { Address, CartItem, Order, User } from '../types';
import { estimateDelivery } from '../utils/delivery';
import { calculateShipping, formatInr } from '../utils/format';
import { loadRazorpayScript } from '../utils/razorpay';

interface CheckoutPageProps {
  user: User | null;
  googleEnabled?: boolean;
  items: CartItem[];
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
  onBackToBag: () => void;
  onContinueShopping: () => void;
  onNavigate: (path: string) => void;
  onOpenAccount: (tab?: 'orders') => void;
  onOrderPlaced: (order: Order) => void;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function CheckoutPage({
  user,
  googleEnabled = true,
  items,
  promo,
  onSetPromo,
  onBackToBag,
  onContinueShopping,
  onNavigate,
  onOpenAccount,
  onOrderPlaced,
}: CheckoutPageProps) {
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [recipientName, setRecipientName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [step, setStep] = useState<'details' | 'confirm'>('details');

  const paymentMethod = 'upi' as const;
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [notes, setNotes] = useState('');
  const [promoInput, setPromoInput] = useState(promo?.code || '');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  const [googleBusy, setGoogleBusy] = useState(false);
  const [authNote, setAuthNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingVerify, setPendingVerify] = useState<{
    orderId: string;
    orderCode: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
    customerEmail: string;
    addressSummary: string;
    itemCount: number;
    wasGuest: boolean;
    deliveryRange: string;
    deliveryWindow: string;
  } | null>(null);
  const [confirmed, setConfirmed] = useState<{
    order: Order;
    customerEmail: string;
    addressSummary: string;
    itemCount: number;
    wasGuest: boolean;
    deliveryRange: string;
    deliveryWindow: string;
  } | null>(null);

  useEffect(() => {
    setPromoInput(promo?.code || '');
  }, [promo?.code]);

  useEffect(() => {
    api
      .getPaymentConfig()
      .then((cfg) => {
        setRazorpayEnabled(Boolean(cfg.razorpayEnabled));
      })
      .catch(() => {
        setRazorpayEnabled(false);
      });
  }, []);

  useEffect(() => {
    if (!user) return;
    setGuestEmail((prev) => prev || user.email);
    setRecipientName((prev) => prev || user.name);
    setPhone((prev) => prev || user.phone || '');
    api
      .getAddresses()
      .then((res) => {
        setAddresses(res.addresses);
        if (res.addresses.length > 0) setSelectedAddressId(res.addresses[0].id);
      })
      .catch(() => {});
  }, [user]);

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
  const { shippingInr, codFeeInr } =
    hasFixedTotal || promo?.freeShipping
      ? { shippingInr: 0, codFeeInr: 0 }
      : calculateShipping(netSubtotal, paymentMethod);
  const totalInr = netSubtotal + shippingInr + codFeeInr;
  const selectedSavedAddr = user ? addresses.find((a) => a.id === selectedAddressId) : undefined;
  const liveLocation = selectedSavedAddr
    ? {
        pincode: selectedSavedAddr.pincode,
        city: selectedSavedAddr.city,
        state: selectedSavedAddr.state,
      }
    : { pincode, city, state: stateName };
  const delivery = estimateDelivery(items, liveLocation, paymentMethod);

  const handleGoogleSignIn = () => {
    setAuthNote(null);
    if (!googleEnabled) {
      setAuthNote('Google Sign-In is not configured yet. Sign in with email instead.');
      return;
    }
    setGoogleBusy(true);
    try {
      sessionStorage.setItem('ps_pending_checkout', '1');
    } catch {
      // Ignore storage errors
    }
    window.location.assign('/api/auth/google/start?returnTo=%2Fcheckout');
  };

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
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

  const getActiveAddress = () => {
    const saved = user ? addresses.find((a) => a.id === selectedAddressId) : undefined;
    if (saved) {
      return {
        saved,
        address: {
          recipientName: saved.recipientName,
          phone: saved.phone,
          line1: saved.line1,
          line2: saved.line2,
          city: saved.city,
          state: saved.state,
          pincode: saved.pincode,
        },
      };
    }
    return {
      saved: undefined,
      address: {
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        line2: line2.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pincode: pincode.trim(),
      },
    };
  };

  const activeEmail = (user?.email || guestEmail).trim().toLowerCase();

  const validateDetails = (): string | null => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(activeEmail)) {
      return 'Enter a valid email address for your order confirmation and receipt.';
    }
    const { address } = getActiveAddress();
    if (address.recipientName.length < 2) {
      return 'Enter the recipient full name.';
    }
    if (address.phone.replace(/\D/g, '').length < 10) {
      return 'Enter a valid 10-digit mobile number.';
    }
    if (address.line1.length < 5) {
      return 'Enter your house/flat number and street address.';
    }
    if (address.city.length < 2 || address.state.length < 2) {
      return 'Enter both city and state.';
    }
    if (!/^[1-9]\d{5}$/.test(address.pincode)) {
      return 'Enter a valid 6-digit Indian PIN code.';
    }
    return null;
  };

  const handleRetryVerification = async () => {
    if (!pendingVerify) return;
    setSubmitting(true);
    setError(null);
    setStatusNote('Checking payment status with Razorpay...');
    try {
      const verified = await api.verifyRazorpayPayment({
        orderId: pendingVerify.orderId,
        razorpayOrderId: pendingVerify.razorpayOrderId,
        razorpayPaymentId: pendingVerify.razorpayPaymentId,
        razorpaySignature: pendingVerify.razorpaySignature,
      });
      const snapshot = pendingVerify;
      setPendingVerify(null);
      setConfirmed({
        order: verified.order,
        customerEmail: snapshot.customerEmail,
        addressSummary: snapshot.addressSummary,
        itemCount: snapshot.itemCount,
        wasGuest: snapshot.wasGuest,
        deliveryRange: snapshot.deliveryRange,
        deliveryWindow: snapshot.deliveryWindow,
      });
      onOrderPlaced(verified.order);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    } catch (verifyErr) {
      setError(
        verifyErr instanceof Error
          ? verifyErr.message
          : 'Payment verification failed. Do not pay again; retry verification or contact studio support.'
      );
    } finally {
      setStatusNote(null);
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusNote(null);

    if (pendingVerify) {
      await handleRetryVerification();
      return;
    }

    if (step === 'details') {
      const validationError = validateDetails();
      if (validationError) {
        setError(validationError);
        return;
      }
      setStep('confirm');
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      return;
    }

    const validationError = validateDetails();
    if (validationError) {
      setStep('details');
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const { saved, address } = getActiveAddress();

      const persistNewAddress = () => {
        if (user && !saved && saveAddress) {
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
      };

      const addressSummary = `${address.recipientName}, ${address.line1}${
        address.line2 ? `, ${address.line2}` : ''
      }, ${address.city}, ${address.state} ${address.pincode}`;

      const itemPayload = items.map((i) => ({
        productId: i.productId,
        variant: i.variant,
        quantity: i.quantity,
      }));

      // Use Razorpay Standard Checkout when configured
      if (razorpayEnabled) {
        const scriptReady = await loadRazorpayScript();
        if (!scriptReady || !window.Razorpay) {
          setError('Could not load Razorpay Checkout. Check your connection and try again.');
          setSubmitting(false);
          return;
        }

        const initiated = await api.createRazorpayOrder({
          items: itemPayload,
          paymentMethod,
          promoCode: promo?.code || null,
          notes,
          customerEmail: activeEmail,
          address,
        });

        persistNewAddress();

        await new Promise<void>((resolve) => {
          let handlerInvoked = false;
          const rzp = new window.Razorpay!({
            key: initiated.razorpay.keyId,
            amount: initiated.razorpay.amount,
            currency: initiated.razorpay.currency,
            name: initiated.razorpay.name,
            description: initiated.razorpay.description,
            order_id: initiated.razorpay.orderId,
            prefill: initiated.razorpay.prefill,
            theme: { color: '#111111' },
            modal: {
              ondismiss: () => {
                if (handlerInvoked) {
                  resolve();
                  return;
                }
                setStatusNote('Payment cancelled. Your bag is unchanged so you can try again.');
                setSubmitting(false);
                resolve();
              },
            },
            handler: async (response) => {
              if (handlerInvoked) return;
              handlerInvoked = true;
              const verifyPayload = {
                orderId: initiated.order.id,
                orderCode: initiated.order.orderCode,
                razorpayOrderId: response.razorpay_order_id || initiated.razorpay.orderId,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature || '',
                customerEmail: activeEmail,
                addressSummary,
                itemCount,
                wasGuest: !user,
                deliveryRange: delivery.dateRangeLabel,
                deliveryWindow: delivery.dayRangeLabel,
              };
              try {
                setStatusNote('Verifying payment with Razorpay...');
                const verified = await api.verifyRazorpayPayment({
                  orderId: verifyPayload.orderId,
                  razorpayOrderId: verifyPayload.razorpayOrderId,
                  razorpayPaymentId: verifyPayload.razorpayPaymentId,
                  razorpaySignature: verifyPayload.razorpaySignature,
                });
                setPendingVerify(null);
                setConfirmed({
                  order: verified.order,
                  customerEmail: verifyPayload.customerEmail,
                  addressSummary: verifyPayload.addressSummary,
                  itemCount: verifyPayload.itemCount,
                  wasGuest: verifyPayload.wasGuest,
                  deliveryRange: verifyPayload.deliveryRange,
                  deliveryWindow: verifyPayload.deliveryWindow,
                });
                onOrderPlaced(verified.order);
                window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
              } catch (verifyErr) {
                setPendingVerify(verifyPayload);
                setError(
                  verifyErr instanceof Error
                    ? verifyErr.message
                    : 'Payment verification failed. Do not pay again; retry verification or contact studio support.'
                );
              } finally {
                setStatusNote(null);
                setSubmitting(false);
                resolve();
              }
            },
          });

          rzp.on('payment.failed', (failure) => {
            if (handlerInvoked) return;
            setError(
              failure.error?.description ||
                'Payment did not go through. Your bag is unchanged; please try again.'
            );
            setSubmitting(false);
            resolve();
          });

          rzp.open();
        });
        return;
      }

      const res = await api.placeOrder({
        items: itemPayload,
        paymentMethod,
        promoCode: promo?.code || null,
        notes,
        customerEmail: activeEmail,
        address,
      });

      persistNewAddress();

      setConfirmed({
        order: res.order,
        customerEmail: activeEmail,
        addressSummary,
        itemCount,
        wasGuest: !user,
        deliveryRange: delivery.dateRangeLabel,
        deliveryWindow: delivery.dayRangeLabel,
      });
      onOrderPlaced(res.order);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <main className="mx-auto min-h-[70vh] max-w-[720px] px-5 pb-28 pt-16 sm:px-8 sm:pt-24">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#111111] text-[#f2f2f2]">
            <Check className="h-8 w-8" />
          </div>
          <h1 className="mt-7 font-display text-[clamp(2.2rem,5vw,3.6rem)] font-bold leading-[0.96] tracking-[-0.03em] text-[#111111]">
            Order Received
          </h1>
          <p className="mt-3 tabular-nums text-[16px] font-medium text-[#111111]">
            Reference: {confirmed.order.orderCode}
          </p>
          <p className="mx-auto mt-3 max-w-[48ch] text-[15px] leading-[1.65] text-[#4e4e4e]">
            {confirmed.order.paymentMethod === 'cod'
              ? 'Your Cash on Delivery order is queued in the studio database. No online charge was made.'
              : confirmed.order.paymentStatus === 'paid'
                ? 'Your payment was verified via Razorpay and your order is queued for studio printing.'
                : confirmed.order.paymentStatus === 'paid_stock_review'
                  ? 'Your Razorpay payment succeeded, and our studio will confirm your print slot shortly.'
                  : 'Your order is saved and marked awaiting manual UPI or prepaid confirmation. No live charge occurred on this checkout step.'}
          </p>
        </div>

        <div className="mt-10 rounded-[14px] border border-[rgba(30,30,30,0.12)] bg-white p-6 sm:p-8">
          <dl className="space-y-4 text-[14px]">
            <div className="flex flex-wrap justify-between gap-2 border-b border-[rgba(30,30,30,0.1)] pb-4">
              <dt className="text-[#525252]">Contact email</dt>
              <dd className="break-all font-medium text-[#111111]">{confirmed.customerEmail}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-b border-[rgba(30,30,30,0.1)] pb-4">
              <dt className="text-[#525252]">Items</dt>
              <dd className="tabular-nums font-medium text-[#111111]">
                {confirmed.itemCount} {confirmed.itemCount === 1 ? 'item' : 'items'}
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-b border-[rgba(30,30,30,0.1)] pb-4">
              <dt className="text-[#525252]">Payment</dt>
              <dd className="font-medium text-[#111111]">
                {confirmed.order.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : 'Online via Razorpay'}
              </dd>
            </div>
            {confirmed.order.razorpayPaymentId && (
              <div className="flex flex-wrap justify-between gap-2 border-b border-[rgba(30,30,30,0.1)] pb-4">
                <dt className="text-[#525252]">Razorpay payment ID</dt>
                <dd className="tabular-nums font-medium text-[#111111]">
                  {confirmed.order.razorpayPaymentId}
                </dd>
              </div>
            )}
            <div className="flex flex-col gap-1 border-b border-[rgba(30,30,30,0.1)] pb-4 sm:flex-row sm:justify-between">
              <dt className="shrink-0 text-[#525252]">Deliver to</dt>
              <dd className="text-[#111111] sm:max-w-[36ch] sm:text-right">{confirmed.addressSummary}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-b border-[rgba(30,30,30,0.1)] pb-4">
              <dt className="text-[#525252]">Estimated delivery</dt>
              <dd className="tabular-nums font-medium text-[#111111]">
                {confirmed.deliveryRange} ({confirmed.deliveryWindow})
              </dd>
            </div>
            <div className="flex justify-between pt-1 text-[18px] font-bold text-[#111111]">
              <dt>Order Total</dt>
              <dd className="tabular-nums">{formatInr(confirmed.order.totalInr)}</dd>
            </div>
          </dl>
        </div>

        {confirmed.wasGuest && (
          <p className="mt-4 text-center text-[13px] leading-[1.55] text-[#525252]">
            Save reference <strong className="font-medium text-[#111111]">{confirmed.order.orderCode}</strong> for order support at{' '}
            <a href="mailto:print.shipping@varoms.com" className="text-[#111111] underline underline-offset-2">
              print.shipping@varoms.com
            </a>
            .
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {!confirmed.wasGuest && (
            <button
              type="button"
              onClick={() => onOpenAccount('orders')}
              className="inline-flex h-12 cursor-pointer items-center justify-center rounded-full bg-[#111111] px-8 text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85"
            >
              Track in Account
            </button>
          )}
          <button
            type="button"
            onClick={onContinueShopping}
            className={`inline-flex h-12 cursor-pointer items-center justify-center rounded-full px-8 text-[14px] font-medium transition-colors ${
              confirmed.wasGuest
                ? 'bg-[#111111] text-[#f2f2f2] hover:opacity-85'
                : 'border border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-[#f2f2f2]'
            }`}
          >
            Back to Store
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[70vh] max-w-[1380px] px-5 pb-24 pt-10 sm:px-8 sm:pt-12 lg:px-12 lg:pb-32">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToBag}
          className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium uppercase tracking-[0.08em] text-[#525252] transition-colors hover:text-[#111111]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to bag</span>
        </button>

        {items.length > 0 && (
          <nav aria-label="Order steps" className="flex items-center gap-3 text-[12px] uppercase tracking-[0.08em]">
            <button
              type="button"
              onClick={onBackToBag}
              className="cursor-pointer uppercase text-[#666666] transition-colors hover:text-[#111111]"
            >
              Bag
            </button>
            <span className="text-[#8a8a8a]" aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => setStep('details')}
              className={`cursor-pointer uppercase transition-colors hover:text-[#111111] ${
                step === 'details' ? 'font-bold text-[#111111]' : 'text-[#666666]'
              }`}
            >
              Details
            </button>
            <span className="text-[#8a8a8a]" aria-hidden="true">/</span>
            <span className={step === 'confirm' ? 'font-bold text-[#111111]' : 'text-[#666666]'}>
              Confirm
            </span>
          </nav>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3 border-b border-[rgba(30,30,30,0.12)] pb-6">
        <h1 className="font-display text-[clamp(2.4rem,5vw,4.2rem)] font-bold leading-[0.94] tracking-[-0.03em] text-[#111111]">
          Checkout
        </h1>
        {user ? (
          <span className="text-[14px] text-[#525252]">
            Signed in as <strong className="font-medium text-[#111111]">{user.email}</strong>
          </span>
        ) : (
          <span className="text-[14px] text-[#525252]">
            Guest checkout · No account required
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <section className="py-20 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[rgba(30,30,30,0.14)] bg-white text-[#111111]">
            <ShoppingBag className="h-6 w-6 stroke-[1.5]" />
          </div>
          <h2 className="mt-6 font-display text-[28px] font-bold tracking-[-0.02em] text-[#111111]">
            Nothing to check out yet
          </h2>
          <p className="mx-auto mt-2.5 max-w-[40ch] text-[15px] text-[#525252]">
            Add a studio edition to your bag before proceeding to checkout.
          </p>
          <button
            type="button"
            onClick={onContinueShopping}
            className="mt-7 inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#111111] px-8 text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85"
          >
            <span>Browse Editions</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-14"
        >
          <div className="space-y-10 lg:col-span-7">
            {step === 'confirm' ? (
              <section
                aria-labelledby="checkout-confirm-heading"
                className="rounded-[14px] border border-[rgba(30,30,30,0.12)] bg-white p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[rgba(30,30,30,0.1)] pb-4">
                  <h2
                    id="checkout-confirm-heading"
                    className="font-display text-[24px] font-bold tracking-[-0.02em] text-[#111111]"
                  >
                    Confirm Your Details
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setStep('details');
                    }}
                    className="cursor-pointer text-[13px] font-medium text-[#525252] underline underline-offset-4 hover:text-[#111111]"
                  >
                    Edit details
                  </button>
                </div>

                {(() => {
                  const { address } = getActiveAddress();
                  return (
                    <dl className="mt-6 space-y-5 text-[14px]">
                      <div className="border-b border-[rgba(30,30,30,0.08)] pb-5">
                        <dt className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5c5c5c]">
                          Contact
                        </dt>
                        <dd className="mt-1.5 text-[#111111]">
                          <p className="font-medium">{address.recipientName}</p>
                          <p className="mt-0.5 text-[#4e4e4e]">{activeEmail}</p>
                          <p className="mt-0.5 tabular-nums text-[#4e4e4e]">{address.phone}</p>
                        </dd>
                      </div>

                      <div className="border-b border-[rgba(30,30,30,0.08)] pb-5">
                        <dt className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5c5c5c]">
                          Delivery Address
                        </dt>
                        <dd className="mt-1.5 leading-[1.6] text-[#111111]">
                          {address.line1}
                          {address.line2 ? `, ${address.line2}` : ''}
                          <br />
                          {address.city}, {address.state}{' '}
                          <span className="tabular-nums">{address.pincode}</span>
                        </dd>
                      </div>

                      <div className="border-b border-[rgba(30,30,30,0.08)] pb-5">
                        <dt className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5c5c5c]">
                          Estimated Delivery
                        </dt>
                        <dd className="mt-1.5 text-[#111111]">
                          <p className="tabular-nums font-medium">
                            {delivery.dateRangeLabel}{' '}
                            <span className="font-normal text-[#525252]">
                              ({delivery.dayRangeLabel})
                            </span>
                          </p>
                          <p className="mt-1 tabular-nums text-[13px] text-[#525252]">
                            Print &amp; pack: {delivery.dispatchWindowLabel} ({delivery.totalPrintHours} hrs,{' '}
                            {delivery.orderReason}) · Transit: {delivery.transitWindowLabel} to{' '}
                            {delivery.locationLabel}
                          </p>
                        </dd>
                      </div>

                      <div className={notes.trim() ? 'border-b border-[rgba(30,30,30,0.08)] pb-5' : ''}>
                        <dt className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5c5c5c]">
                          Payment
                        </dt>
                        <dd className="mt-1.5 text-[#111111]">
                          <p className="font-medium">
                            {razorpayEnabled
                              ? 'Razorpay Secure Checkout'
                              : 'Manual prepaid confirmation'}
                          </p>
                          <p className="mt-1 text-[13px] text-[#525252]">
                            {razorpayEnabled
                              ? 'Pick UPI, card, netbanking, or a wallet inside Razorpay once you confirm.'
                              : 'Order will be saved for manual payment confirmation.'}
                          </p>
                        </dd>
                      </div>

                      {notes.trim() && (
                        <div>
                          <dt className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5c5c5c]">
                            Delivery Note
                          </dt>
                          <dd className="mt-1.5 text-[#4e4e4e]">{notes.trim()}</dd>
                        </div>
                      )}
                    </dl>
                  );
                })()}
              </section>
            ) : (
              <>
                {!user && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[rgba(30,30,30,0.12)] bg-white px-5 py-4">
                    <p className="text-[13px] text-[#4e4e4e]">
                      Checking out as a guest. Already have an account?
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={googleBusy}
                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[rgba(30,30,30,0.2)] bg-white px-3.5 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111] disabled:opacity-55"
                      >
                        <GoogleMark />
                        <span>{googleBusy ? 'Connecting...' : 'Google'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenAccount()}
                        className="inline-flex h-9 cursor-pointer items-center rounded-full border border-[rgba(30,30,30,0.2)] px-3.5 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#f2f2f2]"
                      >
                        Sign in
                      </button>
                    </div>
                    {authNote && <p className="w-full text-[12px] text-[#991b1b]">{authNote}</p>}
                  </div>
                )}

                {!user && (
                  <section aria-labelledby="checkout-contact-heading">
                    <h2
                      id="checkout-contact-heading"
                      className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]"
                    >
                      Contact Email
                    </h2>
                    <div className="mt-4">
                      <label htmlFor="co-email" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                        Email address
                      </label>
                      <input
                        id="co-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                      />
                      <p className="mt-1.5 text-[12px] text-[#666666]">
                        Used for your order reference and Razorpay payment receipt.
                      </p>
                    </div>
                  </section>
                )}

                <section
                  aria-labelledby="checkout-address-heading"
                  className={!user ? 'border-t border-[rgba(30,30,30,0.12)] pt-8' : ''}
                >
                  <h2
                    id="checkout-address-heading"
                    className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]"
                  >
                    Shipping Address
                  </h2>

                  {user && addresses.length > 0 && (
                    <div className="mt-4 space-y-2.5">
                      {addresses.map((a) => (
                        <label
                          key={a.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-[12px] border p-4 text-[14px] transition-colors ${
                            selectedAddressId === a.id
                              ? 'border-[#111111] bg-white'
                              : 'border-[rgba(30,30,30,0.14)] bg-transparent hover:border-[rgba(30,30,30,0.3)]'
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
                            <strong className="text-[#111111]">{a.label}</strong> · {a.recipientName},{' '}
                            <span className="tabular-nums">{a.phone}</span>
                            <span className="mt-0.5 block text-[13px] text-[#525252]">
                              {a.line1}
                              {a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state}{' '}
                              <span className="tabular-nums">{a.pincode}</span>
                            </span>
                          </span>
                        </label>
                      ))}
                      <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[13px] font-medium text-[#111111]">
                        <input
                          type="radio"
                          name="addr"
                          checked={selectedAddressId === 'new'}
                          onChange={() => setSelectedAddressId('new')}
                          className="accent-[#111111]"
                        />
                        <span>Use a new address</span>
                      </label>
                      {selectedSavedAddr && (
                        <p className="flex items-center gap-2 pt-1 text-[13px] text-[#4e4e4e]">
                          <Truck className="h-3.5 w-3.5 shrink-0 text-[#111111]" aria-hidden="true" />
                          <span className="tabular-nums">
                            Est. delivery to <strong className="font-medium text-[#111111]">{delivery.locationLabel}</strong>:{' '}
                            <strong className="font-medium text-[#111111]">{delivery.dateRangeLabel}</strong> ({delivery.dayRangeLabel})
                          </span>
                        </p>
                      )}
                    </div>
                  )}

                  {(!user || selectedAddressId === 'new') && (
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="co-name" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                          Recipient name
                        </label>
                        <input
                          id="co-name"
                          required
                          autoComplete="name"
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          placeholder="Full name"
                          className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="co-phone" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                          Mobile number
                        </label>
                        <input
                          id="co-phone"
                          required
                          autoComplete="tel"
                          inputMode="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="10-digit mobile number"
                          className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 tabular-nums text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="co-line1" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                          House / Flat, Street
                        </label>
                        <input
                          id="co-line1"
                          required
                          autoComplete="address-line1"
                          value={line1}
                          onChange={(e) => setLine1(e.target.value)}
                          placeholder="Flat number, building, street"
                          className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="co-line2" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                          Landmark / Area <span className="font-normal normal-case text-[#666666]">(optional)</span>
                        </label>
                        <input
                          id="co-line2"
                          autoComplete="address-line2"
                          value={line2}
                          onChange={(e) => setLine2(e.target.value)}
                          placeholder="Nearby landmark or locality"
                          className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="co-city" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                          City
                        </label>
                        <input
                          id="co-city"
                          required
                          autoComplete="address-level2"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="City"
                          className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="co-state" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                          State
                        </label>
                        <input
                          id="co-state"
                          required
                          autoComplete="address-level1"
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          placeholder="State"
                          className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="co-pin" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                          PIN code
                        </label>
                        <input
                          id="co-pin"
                          required
                          autoComplete="postal-code"
                          inputMode="numeric"
                          maxLength={6}
                          value={pincode}
                          onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                          placeholder="6-digit PIN code"
                          className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 tabular-nums text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                        />
                      </div>
                      {user && (
                        <label className="flex items-center gap-2.5 self-end pb-3 text-[13px] text-[#4e4e4e]">
                          <input
                            type="checkbox"
                            checked={saveAddress}
                            onChange={(e) => setSaveAddress(e.target.checked)}
                            className="accent-[#111111]"
                          />
                          <span>Save address to account</span>
                        </label>
                      )}
                      <p className="flex items-center gap-2 text-[13px] text-[#4e4e4e] sm:col-span-2">
                        <Truck className="h-3.5 w-3.5 shrink-0 text-[#111111]" aria-hidden="true" />
                        {delivery.locationSource === 'default' ? (
                          <span>Enter your 6-digit PIN code for a location-based delivery estimate.</span>
                        ) : (
                          <span className="tabular-nums">
                            {delivery.locationLabel} · Est.{' '}
                            <strong className="font-medium text-[#111111]">{delivery.dateRangeLabel}</strong> (
                            {delivery.dayRangeLabel})
                          </span>
                        )}
                      </p>
                    </div>
                  )}
                </section>

                <section className="border-t border-[rgba(30,30,30,0.12)] pt-8">
                  <label htmlFor="co-notes" className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                    Delivery note <span className="font-normal normal-case text-[#666666]">(optional)</span>
                  </label>
                  <textarea
                    id="co-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Gate instructions, gift message, or custom filament note"
                    className="mt-2 w-full resize-y rounded-[8px] border border-[rgba(30,30,30,0.2)] bg-white px-3.5 py-2.5 text-[14px] text-[#111111] placeholder:text-[#767676] focus:border-[#111111] focus:outline-none"
                  />
                </section>
              </>
            )}
          </div>

          <aside className="lg:sticky lg:top-28 lg:col-span-5" aria-label="Order summary">
            <div className="rounded-[14px] border border-[rgba(30,30,30,0.12)] bg-white p-6 sm:p-7">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
                  Order Summary
                </h2>
                <button
                  type="button"
                  onClick={onBackToBag}
                  className="cursor-pointer text-[12px] font-medium text-[#525252] underline underline-offset-4 hover:text-[#111111]"
                >
                  Edit bag
                </button>
              </div>

              <ul className="mt-5 divide-y divide-[rgba(30,30,30,0.1)]">
                {items.map((item) => (
                  <li key={`${item.productId}-${item.variant}`} className="flex items-center gap-4 py-3.5">
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      className="h-16 w-16 shrink-0 rounded-[6px] bg-[#e8e7e4] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-[15px] font-bold text-[#111111]">
                        {item.product.name}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#525252]">
                        {item.variant} · Qty <span className="tabular-nums">{item.quantity}</span>
                      </p>
                    </div>
                    <span className="shrink-0 tabular-nums text-[14px] font-medium text-[#111111]">
                      {formatInr(item.product.priceInr * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex gap-2 border-t border-[rgba(30,30,30,0.1)] pt-5">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="Promo code"
                  aria-label="Promo code"
                  className="h-10 min-w-0 flex-1 rounded-full border border-[rgba(30,30,30,0.2)] px-4 text-[13px] uppercase text-[#111111] placeholder:normal-case placeholder:text-[#666666] focus:border-[#111111] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={checkingPromo || !promoInput.trim()}
                  className="h-10 shrink-0 cursor-pointer rounded-full border border-[#111111] px-4 text-[12px] font-bold uppercase tracking-[0.04em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#f2f2f2] disabled:opacity-40"
                >
                  {checkingPromo ? 'Checking' : 'Apply'}
                </button>
              </div>
              {promoError && <p className="mt-2 text-[12px] text-[#991b1b]">{promoError}</p>}
              {promo && (
                <div className="mt-2.5 flex items-center justify-between text-[12px] text-[#111111]">
                  <span>
                    <strong className="uppercase">{promo.code}</strong> applied (−{formatInr(discount)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSetPromo(null);
                      setPromoInput('');
                    }}
                    className="cursor-pointer text-[#525252] underline underline-offset-2 hover:text-[#111111]"
                  >
                    Remove
                  </button>
                </div>
              )}

              <dl className="mt-5 space-y-2.5 border-t border-[rgba(30,30,30,0.1)] pt-5 text-[14px]">
                <div className="flex justify-between">
                  <dt className="text-[#525252]">Items ({itemCount})</dt>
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
                  <dd className="tabular-nums text-[#111111]">
                    {shippingInr === 0 ? 'Free' : formatInr(shippingInr)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[rgba(30,30,30,0.1)] pt-3.5 text-[18px] font-bold text-[#111111]">
                  <dt>Order Total</dt>
                  <dd className="tabular-nums">{formatInr(totalInr)}</dd>
                </div>
              </dl>

              <div className="mt-5 border-t border-[rgba(30,30,30,0.1)] pt-5" aria-live="polite">
                <div className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="flex items-center gap-1.5 font-medium text-[#525252]">
                    <Truck className="h-3.5 w-3.5 shrink-0 text-[#111111]" aria-hidden="true" />
                    <span>Estimated delivery</span>
                  </span>
                  <span className="tabular-nums text-[12px] font-medium text-[#525252]">
                    {delivery.dayRangeLabel}
                  </span>
                </div>
                <p className="mt-1.5 font-display text-[19px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-[#111111]">
                  {delivery.dateRangeLabel}
                </p>

                <div
                  className="mt-3 flex h-[4px] w-full gap-[2px] overflow-hidden rounded-full bg-[rgba(30,30,30,0.08)]"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-l-full bg-[#111111] transition-all duration-300"
                    style={{ width: `${delivery.prepSharePct}%` }}
                  />
                  <div
                    className="h-full rounded-r-full bg-[#767676] transition-all duration-300"
                    style={{ width: `${delivery.transitSharePct}%` }}
                  />
                </div>

                <div className="mt-2 grid grid-cols-2 gap-3 text-[12px] leading-snug text-[#525252]">
                  <div>
                    <span className="font-medium text-[#111111]">Print &amp; pack</span>
                    <span className="block tabular-nums text-[#4e4e4e]">
                      {delivery.dispatchWindowLabel}
                    </span>
                    <span className="block tabular-nums text-[#666666]">
                      {delivery.totalPrintHours} hrs print time
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-medium text-[#111111]">Courier transit</span>
                    <span className="block tabular-nums text-[#4e4e4e]">
                      {delivery.transitWindowLabel}
                    </span>
                    <span className="block text-[#666666]">
                      {delivery.locationLabel}
                    </span>
                  </div>
                </div>

                {(delivery.cutoffNote || delivery.codExtraDay || delivery.locationTier === 'extended' || delivery.locationSource === 'default') && (
                  <p className="mt-2.5 text-[12px] leading-[1.45] text-[#525252]">
                    {[
                      delivery.locationSource === 'default'
                        ? 'Add a 6-digit PIN code to refine transit timing.'
                        : null,
                      delivery.cutoffNote,
                      delivery.codExtraDay ? 'COD can add up to 1 day before dispatch.' : null,
                      delivery.locationTier === 'extended'
                        ? 'Remote or hill lane: allow an extra day if needed.'
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  </p>
                )}

                <p className="mt-2 text-[11px] leading-[1.45] text-[#666666]">
                  Mon to Sat working days. Estimate reflects {delivery.orderReason} and destination zone.
                </p>
              </div>

              {statusNote && <p className="mt-4 text-[13px] text-[#4e4e4e]">{statusNote}</p>}
              {error && <p className="mt-4 text-[13px] font-medium text-[#991b1b]">{error}</p>}
              {pendingVerify && (
                <div className="mt-3 rounded-[12px] border border-[rgba(153,27,27,0.24)] bg-[#fef2f2] p-3.5 text-[12px] leading-[1.5] text-[#7f1d1d]">
                  <p className="font-medium">Do not pay again for this order.</p>
                  <p className="mt-1 tabular-nums">
                    Order Ref: <strong>{pendingVerify.orderCode}</strong>
                    <br />
                    Payment ID: <strong>{pendingVerify.razorpayPaymentId}</strong>
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 h-12 w-full cursor-pointer rounded-full bg-[#111111] text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85 disabled:opacity-50"
              >
                {pendingVerify
                  ? submitting
                    ? 'Checking Payment...'
                    : 'Retry Verification'
                  : step === 'details'
                    ? 'Review & Confirm Details'
                    : submitting
                      ? razorpayEnabled
                        ? 'Opening Razorpay...'
                        : 'Placing Order...'
                      : razorpayEnabled
                        ? `Confirm & Pay ${formatInr(totalInr)}`
                        : `Confirm Order · ${formatInr(totalInr)}`}
              </button>
              {step === 'confirm' && !pendingVerify && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('details');
                  }}
                  className="mt-3 w-full cursor-pointer text-center text-[13px] font-medium text-[#525252] underline underline-offset-4 hover:text-[#111111]"
                >
                  Edit delivery details
                </button>
              )}

              <p className="mt-4 text-[12px] leading-[1.55] text-[#5c5c5c]">
                By placing an order, you agree to our{' '}
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/terms');
                  }}
                  className="text-[#111111] underline underline-offset-2 hover:opacity-70"
                >
                  Terms
                </a>
                ,{' '}
                <a
                  href="/refund-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/refund-policy');
                  }}
                  className="text-[#111111] underline underline-offset-2 hover:opacity-70"
                >
                  Refund Policy
                </a>
                , and{' '}
                <a
                  href="/shipping-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/shipping-policy');
                  }}
                  className="text-[#111111] underline underline-offset-2 hover:opacity-70"
                >
                  Shipping Policy
                </a>
                .
              </p>
            </div>
          </aside>
        </form>
      )}
    </main>
  );
}
