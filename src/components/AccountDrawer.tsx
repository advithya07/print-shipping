import { useEffect, useState } from 'react';
import { LogOut, Trash2, X } from 'lucide-react';
import { api } from '../api';
import type { Address, AdminOrder, AdminQuote, CustomQuote, Order, Product, User } from '../types';
import { formatInr, formatShortDate, ORDER_STEPS, statusLabel } from '../utils/format';

interface AccountDrawerProps {
  user: User | null;
  googleEnabled?: boolean;
  initialAuthError?: string | null;
  pendingCheckout?: boolean;
  onClose: () => void;
  onAuthChange: (user: User | null) => void;
  onSelectProduct: (product: Product) => void;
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

type Tab = 'orders' | 'wishlist' | 'addresses' | 'quotes' | 'profile' | 'studio';

export function AccountDrawer({
  user,
  googleEnabled = true,
  initialAuthError = null,
  pendingCheckout = false,
  onClose,
  onAuthChange,
  onSelectProduct,
}: AccountDrawerProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(initialAuthError);
  const [authBusy, setAuthBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [tab, setTab] = useState<Tab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [quotes, setQuotes] = useState<CustomQuote[]>([]);
  const [adminOrders, setAdminOrders] = useState<AdminOrder[]>([]);
  const [adminQuotes, setAdminQuotes] = useState<AdminQuote[]>([]);
  const [shopifyConfigured, setShopifyConfigured] = useState(false);
  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [loadingTab, setLoadingTab] = useState(false);

  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    recipientName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [addrMsg, setAddrMsg] = useState<string | null>(null);

  const [profName, setProfName] = useState(user?.name || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');
  const [profMsg, setProfMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!user) return;
    setProfName(user.name);
    setProfPhone(user.phone || '');
    setNewAddr((a) => ({ ...a, recipientName: a.recipientName || user.name, phone: a.phone || user.phone || '' }));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoadingTab(true);
    const load = async () => {
      try {
        if (tab === 'orders') setOrders((await api.getOrders()).orders);
        if (tab === 'wishlist') setWishlist((await api.getWishlist()).items);
        if (tab === 'addresses') setAddresses((await api.getAddresses()).addresses);
        if (tab === 'quotes') setQuotes((await api.getQuotes()).quotes);
        if (tab === 'studio' && user.role === 'admin') {
          const data = await api.getAdminOrders();
          setAdminOrders(data.orders);
          setAdminQuotes(data.quotes);
          setShopifyConfigured(Boolean(data.shopifyConfigured));
        }
      } catch {
        // Silent per tab
      } finally {
        setLoadingTab(false);
      }
    };
    load();
  }, [user, tab]);

  useEffect(() => {
    if (initialAuthError) setAuthError(initialAuthError);
  }, [initialAuthError]);

  const handleGoogleSignIn = () => {
    setAuthError(null);
    if (!googleEnabled) {
      setAuthError('Google Sign-In is not configured yet. Use email and password for now.');
      return;
    }
    setGoogleBusy(true);
    try {
      if (pendingCheckout) {
        sessionStorage.setItem('ps_pending_checkout', '1');
      } else {
        sessionStorage.removeItem('ps_pending_checkout');
      }
    } catch {
      // Ignore storage errors
    }
    const returnTo = encodeURIComponent(window.location.pathname || '/');
    window.location.assign(`/api/auth/google/start?returnTo=${returnTo}`);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res =
        authMode === 'login'
          ? await api.login({ email, password })
          : await api.register({ name, email, phone, password });
      onAuthChange(res.user);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    onAuthChange(null);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrMsg(null);
    try {
      const res = await api.addAddress({ ...newAddr, isDefault: addresses.length === 0 });
      setAddresses((prev) => [res.address, ...prev]);
      setNewAddr({ label: 'Home', recipientName: user?.name || '', phone: user?.phone || '', line1: '', line2: '', city: '', state: '', pincode: '' });
      setAddrMsg('Address saved.');
    } catch (err) {
      setAddrMsg(err instanceof Error ? err.message : 'Could not save address.');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await api.deleteAddress(id).catch(() => {});
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfMsg(null);
    try {
      const res = await api.updateProfile({ name: profName, phone: profPhone });
      onAuthChange(res.user);
      setProfMsg('Profile updated.');
    } catch (err) {
      setProfMsg(err instanceof Error ? err.message : 'Could not update profile.');
    }
  };

  const handleAdminStatus = async (orderId: string, status: string) => {
    await api.updateOrderStatus(orderId, status);
    setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
  };

  const handleShopifySync = async (orderId: string) => {
    setSyncMsg(null);
    setSyncingOrderId(orderId);
    try {
      const res = await api.syncOrderToShopify(orderId);
      setAdminOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                shopifyOrderId: res.shopifyOrderId || o.shopifyOrderId,
                shopifyOrderName: res.shopifyOrderName || o.shopifyOrderName,
                shopifySyncStatus: 'synced',
                shopifySyncError: null,
              }
            : o
        )
      );
      setSyncMsg(res.shopifyOrderName ? `Synced to Shopify as ${res.shopifyOrderName}.` : 'Synced to Shopify.');
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'Shopify sync failed.');
    } finally {
      setSyncingOrderId(null);
    }
  };

  return (
    <div
      className="animate-fade fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Account"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-drawer flex h-full w-full max-w-[500px] flex-col bg-[#f2f2f2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[rgba(30,30,30,0.12)] px-6 py-5">
          <div>
            <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
              {user ? user.name : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </h2>
            {user && <p className="text-[13px] text-[#5a5a5a]">{user.email}</p>}
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[rgba(30,30,30,0.16)] px-3 text-[12px] font-medium text-[#111111] hover:bg-[#111111] hover:text-[#f2f2f2]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account panel"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,30,30,0.16)] text-[#111111] hover:bg-[#111111] hover:text-[#f2f2f2]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!user ? (
          <div className="flex-1 overflow-y-auto px-6 py-8">
            <div className="flex gap-2 rounded-full border border-[rgba(30,30,30,0.16)] p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`flex-1 cursor-pointer rounded-full py-2 text-[13px] font-medium ${
                  authMode === 'login' ? 'bg-[#111111] text-[#f2f2f2]' : 'text-[#111111]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
                className={`flex-1 cursor-pointer rounded-full py-2 text-[13px] font-medium ${
                  authMode === 'register' ? 'bg-[#111111] text-[#f2f2f2]' : 'text-[#111111]'
                }`}
              >
                Register
              </button>
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleBusy || authBusy}
                className="flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-[rgba(30,30,30,0.22)] bg-white text-[14px] font-medium text-[#111111] transition-colors hover:border-[#111111] hover:bg-[#fafafa] active:scale-[0.99] disabled:opacity-55"
              >
                <GoogleMark />
                <span>{googleBusy ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>

              <div className="my-5 flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1 bg-[rgba(30,30,30,0.12)]" />
                <span className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#666666]">or</span>
                <span className="h-px flex-1 bg-[rgba(30,30,30,0.12)]" />
              </div>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === 'register' && (
                <>
                  <div>
                    <label className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                      Full Name
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Advithya Bhardwaj"
                      className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-4 text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                      Phone (optional)
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-4 text-[14px] focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                  Email
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-4 text-[14px] focus:border-[#111111] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                  Password
                </label>
                <input
                  required
                  type="password"
                  minLength={authMode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={authMode === 'register' ? 'At least 8 characters' : 'Your password'}
                  className="mt-1.5 h-11 w-full rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-4 text-[14px] focus:border-[#111111] focus:outline-none"
                />
              </div>

              {authError && <p className="text-[13px] font-medium text-[#991b1b]">{authError}</p>}

              <button
                type="submit"
                disabled={authBusy}
                className="h-12 w-full cursor-pointer rounded-full bg-[#111111] text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85 disabled:opacity-50"
              >
                {authBusy ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <p className="mt-6 text-[13px] leading-[1.55] text-[#5a5a5a]">
              Accounts keep your shopping bag, saved Indian shipping addresses, wishlist, custom print quotes, and live order history synced securely in our Cloudflare database.
            </p>
          </div>
        ) : (
          <>
            <div className="flex gap-1 overflow-x-auto border-b border-[rgba(30,30,30,0.12)] px-6 pt-3">
              {(
                [
                  { id: 'orders', label: 'Orders' },
                  { id: 'wishlist', label: 'Wishlist' },
                  { id: 'addresses', label: 'Addresses' },
                  { id: 'quotes', label: 'Quotes' },
                  { id: 'profile', label: 'Profile' },
                  ...(user.role === 'admin' ? [{ id: 'studio' as const, label: 'Studio' }] : []),
                ] as { id: Tab; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`cursor-pointer whitespace-nowrap border-b-2 px-3 pb-3 text-[13px] font-medium transition-colors ${
                    tab === item.id
                      ? 'border-[#111111] text-[#111111]'
                      : 'border-transparent text-[#666666] hover:text-[#111111]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {loadingTab ? (
                <p className="text-[14px] text-[#666666]">Loading...</p>
              ) : tab === 'orders' ? (
                orders.length === 0 ? (
                  <p className="text-[14px] text-[#525252]">No orders yet. Pick an object from the catalog to place your first one.</p>
                ) : (
                  <div className="space-y-5">
                    {orders.map((order) => {
                      const activeIdx = ORDER_STEPS.indexOf(order.status as typeof ORDER_STEPS[number]);
                      return (
                        <div key={order.id} className="rounded-[12px] border border-[rgba(30,30,30,0.12)] bg-white p-4">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-display tabular-nums text-[16px] font-bold text-[#111111]">
                              {order.orderCode}
                            </span>
                            <span className="tabular-nums text-[14px] font-bold text-[#111111]">
                              {formatInr(order.totalInr)}
                            </span>
                          </div>
                          <p className="mt-1 text-[12px] text-[#666666]">
                            {formatShortDate(order.createdAt)} · {order.paymentMethod.toUpperCase()} · {statusLabel(order.status)}
                          </p>

                          {order.status !== 'cancelled' && (
                            <div className="mt-3 grid grid-cols-5 gap-1">
                              {ORDER_STEPS.map((step, i) => (
                                <div key={step}>
                                  <div className={`h-1 rounded-full ${i <= activeIdx ? 'bg-[#111111]' : 'bg-[#e2e1de]'}`} />
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="mt-3 space-y-1.5 text-[13px] text-[#4e4e4e]">
                            {order.items.map((it, idx) => (
                              <div key={idx} className="flex justify-between">
                                <span>{it.quantity}× {it.productName} ({it.variant})</span>
                                <span className="tabular-nums">{formatInr(it.unitPriceInr * it.quantity)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : tab === 'wishlist' ? (
                wishlist.length === 0 ? (
                  <p className="text-[14px] text-[#525252]">No saved objects yet. Tap the heart icon on any edition.</p>
                ) : (
                  <div className="space-y-3">
                    {wishlist.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectProduct(p);
                        }}
                        className="flex w-full cursor-pointer items-center gap-3.5 rounded-[10px] border border-[rgba(30,30,30,0.12)] bg-white p-3 text-left"
                      >
                        <img src={p.imageUrl} alt={p.name} className="h-16 w-16 rounded-[6px] object-cover" />
                        <div>
                          <span className="block font-display text-[16px] font-bold text-[#111111]">{p.name}</span>
                          <span className="tabular-nums text-[13px] text-[#525252]">{formatInr(p.priceInr)}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )
              ) : tab === 'addresses' ? (
                <div className="space-y-5">
                  {addresses.map((a) => (
                    <div key={a.id} className="flex items-start justify-between gap-3 rounded-[10px] border border-[rgba(30,30,30,0.12)] bg-white p-4 text-[13px]">
                      <div>
                        <strong className="text-[#111111]">{a.label}</strong> · {a.recipientName}
                        <p className="mt-0.5 text-[#525252]">
                          {a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}
                        </p>
                        <p className="mt-0.5 text-[#666666]">{a.phone}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(a.id)}
                        aria-label="Delete address"
                        className="cursor-pointer p-1 text-[#666666] hover:text-[#111111]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  <form onSubmit={handleAddAddress} className="space-y-2.5 border-t border-[rgba(30,30,30,0.12)] pt-5">
                    <h3 className="text-[13px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                      Add Address
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input required value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} placeholder="Label (Home)" className="h-9 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3 text-[13px]" />
                      <input required value={newAddr.recipientName} onChange={(e) => setNewAddr({ ...newAddr, recipientName: e.target.value })} placeholder="Name" className="h-9 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3 text-[13px]" />
                      <input required value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} placeholder="Phone" className="col-span-2 h-9 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3 text-[13px]" />
                      <input required value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} placeholder="Street address" className="col-span-2 h-9 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3 text-[13px]" />
                      <input required value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} placeholder="City" className="h-9 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3 text-[13px]" />
                      <input required value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} placeholder="State" className="h-9 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3 text-[13px]" />
                      <input required maxLength={6} value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value.replace(/\D/g, '') })} placeholder="6-digit PIN" className="h-9 rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3 tabular-nums text-[13px]" />
                      <button type="submit" className="h-9 cursor-pointer rounded-full bg-[#111111] text-[13px] font-medium text-[#f2f2f2]">
                        Save
                      </button>
                    </div>
                    {addrMsg && <p className="text-[12px] text-[#111111]">{addrMsg}</p>}
                  </form>
                </div>
              ) : tab === 'quotes' ? (
                quotes.length === 0 ? (
                  <p className="text-[14px] text-[#525252]">No custom print quotes yet. Use the Print Estimator section to submit one.</p>
                ) : (
                  <div className="space-y-3">
                    {quotes.map((q) => (
                      <div key={q.id} className="rounded-[10px] border border-[rgba(30,30,30,0.12)] bg-white p-4 text-[13px]">
                        <div className="flex justify-between font-bold text-[#111111]">
                          <span className="tabular-nums">{q.quoteCode}</span>
                          <span className="tabular-nums">{formatInr(q.estimatedInr)}</span>
                        </div>
                        <p className="mt-1 text-[#525252]">
                          {q.material} · {q.quality} · {q.weightGrams}g × {q.quantity}
                        </p>
                        <p className="mt-1 text-[12px] text-[#666666]">Status: {q.status} · {formatShortDate(q.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                )
              ) : tab === 'profile' ? (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">Name</label>
                    <input value={profName} onChange={(e) => setProfName(e.target.value)} className="mt-1.5 h-10 w-full rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px]" />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold uppercase tracking-[0.05em] text-[#111111]">Phone</label>
                    <input value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className="mt-1.5 h-10 w-full rounded-[8px] border border-[rgba(30,30,30,0.18)] bg-white px-3.5 text-[14px]" />
                  </div>
                  {profMsg && <p className="text-[13px] text-[#111111]">{profMsg}</p>}
                  <button type="submit" className="cursor-pointer rounded-full bg-[#111111] px-6 py-2.5 text-[13px] font-medium text-[#f2f2f2]">
                    Save Changes
                  </button>
                </form>
              ) : (
                <div className="space-y-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[13px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                        Incoming Orders ({adminOrders.length})
                      </h3>
                      <span className="text-[11px] font-medium text-[#525252]">
                        {shopifyConfigured ? 'Shopify sync active' : 'Shopify not linked yet'}
                      </span>
                    </div>
                    {syncMsg && <p className="mt-2 text-[12px] text-[#111111]">{syncMsg}</p>}
                    <div className="mt-3 space-y-3">
                      {adminOrders.map((o) => (
                        <div key={o.id} className="rounded-[10px] border border-[rgba(30,30,30,0.12)] bg-white p-3.5 text-[13px]">
                          <div className="flex justify-between font-bold text-[#111111]">
                            <span>{o.orderCode}</span>
                            <span className="tabular-nums">{formatInr(o.totalInr)}</span>
                          </div>
                          <p className="text-[#525252]">{o.customerName} · {o.shippingAddress.city || ''}</p>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <select
                              value={o.status}
                              onChange={(e) => handleAdminStatus(o.id, e.target.value)}
                              className="h-8 rounded-full border border-[rgba(30,30,30,0.2)] px-3 text-[12px]"
                            >
                              {['placed', 'printing', 'packed', 'shipped', 'delivered', 'cancelled'].map((s) => (
                                <option key={s} value={s}>{statusLabel(s)}</option>
                              ))}
                            </select>
                            {o.shopifyOrderName ? (
                              <span className="text-[12px] font-medium text-[#111111]">
                                Shopify {o.shopifyOrderName}
                              </span>
                            ) : shopifyConfigured && (o.paymentStatus === 'paid' || o.paymentStatus === 'paid_stock_review') ? (
                              <button
                                type="button"
                                disabled={syncingOrderId === o.id}
                                onClick={() => handleShopifySync(o.id)}
                                className="h-8 cursor-pointer rounded-full border border-[#111111] px-3 text-[11px] font-bold uppercase tracking-[0.04em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#f2f2f2] disabled:opacity-45"
                              >
                                {syncingOrderId === o.id ? 'Syncing...' : 'Sync to Shopify'}
                              </button>
                            ) : null}
                          </div>
                          {o.shopifySyncStatus === 'failed' && o.shopifySyncError && (
                            <p className="mt-1.5 text-[11px] text-[#991b1b]">{o.shopifySyncError}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-[13px] font-bold uppercase tracking-[0.05em] text-[#111111]">
                      Custom Quotes ({adminQuotes.length})
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {adminQuotes.map((q) => (
                        <div key={q.id} className="rounded-[10px] border border-[rgba(30,30,30,0.12)] bg-white p-3.5 text-[13px]">
                          <div className="flex justify-between font-bold text-[#111111]">
                            <span>{q.quoteCode}</span>
                            <span className="tabular-nums">{formatInr(q.estimatedInr)}</span>
                          </div>
                          <p className="text-[#525252]">{q.name} · {q.material} · {q.weightGrams}g × {q.quantity}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
