import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { AccountDrawer } from './components/AccountDrawer';
import { BagDrawer } from './components/BagDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { CustomEstimatorSection } from './components/CustomEstimatorSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroEcho } from './components/HeroEcho';
import { PhilosophySection } from './components/PhilosophySection';
import { ProductModal } from './components/ProductModal';
import { ProductPage } from './components/ProductPage';
import { ServicesSection } from './components/ServicesSection';
import { ShopCatalog } from './components/ShopCatalog';
import { ShowcaseGrid } from './components/ShowcaseGrid';
import { Toast } from './components/Toast';
import type { CartItem, Order, Product, User } from './types';

const GUEST_BAG_KEY = 'print_shipping_bag_v1';

interface StoredGuestItem {
  productId: string;
  variant: string;
  quantity: number;
}

function readGuestBag(): StoredGuestItem[] {
  try {
    const raw = localStorage.getItem(GUEST_BAG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestBag(items: StoredGuestItem[]) {
  try {
    localStorage.setItem(GUEST_BAG_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  google_cancelled: 'Google sign-in was cancelled. You can try again or sign in with email.',
  google_failed: 'Could not complete Google sign-in. Please try again.',
  google_unverified: 'Your Google account email is not verified. Use a verified Google email or sign in with email.',
  google_conflict: 'This email is already linked to a different Google account.',
  google_not_configured: 'Google Sign-In is still being configured. Please use email and password for now.',
};

export function App() {
  const [route, setRoute] = useState(() => window.location.pathname);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [bag, setBag] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [promo, setPromo] = useState<{ code: string; discountInr: number; description: string } | null>(null);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [pendingCheckout, setPendingCheckout] = useState(false);

  const [estimatorPreset, setEstimatorPreset] = useState<{
    material: string;
    weightGrams: number;
    quantity: number;
    notes: string;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const hydrateGuestBag = useCallback((catalog: Product[]) => {
    const raw = readGuestBag();
    const mapped: CartItem[] = [];
    for (const entry of raw) {
      const prod = catalog.find((p) => p.id === entry.productId);
      if (prod && prod.stock > 0) {
        mapped.push({
          productId: prod.id,
          variant: entry.variant,
          quantity: Math.min(entry.quantity, prod.stock),
          product: prod,
        });
      }
    }
    setBag(mapped);
  }, []);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setProductsError(null);
    try {
      const res = await api.getProducts();
      setProducts(res.products);
      return res.products;
    } catch (err) {
      setProductsError(
        err instanceof Error ? err.message : 'Unable to reach the catalog API right now.'
      );
      return [] as Product[];
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const syncUserCollections = useCallback(
    async (signedInUser: User | null, catalog: Product[]) => {
      if (!signedInUser) {
        setWishlistIds(new Set());
        hydrateGuestBag(catalog);
        return;
      }
      const guestItems = readGuestBag();
      if (guestItems.length > 0) {
        const merged = await api.mergeCart(guestItems).catch(() => null);
        if (merged) {
          setBag(merged.items);
          writeGuestBag([]);
        }
      } else {
        const cartRes = await api.getCart().catch(() => null);
        if (cartRes) setBag(cartRes.items);
      }

      const wishRes = await api.getWishlist().catch(() => null);
      if (wishRes) setWishlistIds(new Set(wishRes.items.map((i) => i.id)));
    },
    [hydrateGuestBag]
  );

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(window.location.search);
    const oauthStatus = params.get('auth');
    const oauthError = params.get('auth_error');
    if (oauthStatus || oauthError) {
      params.delete('auth');
      params.delete('auth_error');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    (async () => {
      const [catalog, meRes] = await Promise.all([
        loadProducts(),
        api.me().catch(() => ({ user: null, googleEnabled: true })),
      ]);
      if (!alive) return;
      setGoogleEnabled(meRes.googleEnabled !== false);
      setUser(meRes.user);
      await syncUserCollections(meRes.user, catalog);

      if (oauthError) {
        setAuthError(AUTH_ERROR_MESSAGES[oauthError] || 'Google sign-in failed. Please try again.');
        setAccountOpen(true);
      } else if (oauthStatus === 'google_success' && meRes.user) {
        showToast(`Signed in as ${meRes.user.name.split(' ')[0]}`);
        try {
          if (sessionStorage.getItem('ps_pending_checkout') === '1') {
            sessionStorage.removeItem('ps_pending_checkout');
            setCheckoutOpen(true);
          }
        } catch {
          // Ignore storage errors
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [loadProducts, showToast, syncUserCollections]);

  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setSelectedProduct(null);
  }, []);

  const jumpTo = useCallback((id: string) => {
    if (id === 'shop') { navigate('/shop'); return; }
    if (route !== '/') { navigate('/'); window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 60); return; }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [navigate, route]);

  const openProduct = useCallback((product: Product) => navigate(`/products/${product.slug}`), [navigate]);

  const handleAddToBag = async (product: Product, variant: string, quantity = 1) => {
    const existing = bag.find((i) => i.productId === product.id && i.variant === variant);
    const nextQty = Math.min(Math.max(1, product.stock), (existing?.quantity || 0) + quantity);

    if (user) {
      try {
        const res = await api.setCartItem(product.id, variant, nextQty);
        setBag(res.items);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update bag.');
        return;
      }
    } else {
      const next: CartItem[] = existing
        ? bag.map((i) =>
            i.productId === product.id && i.variant === variant ? { ...i, quantity: nextQty } : i
          )
        : [...bag, { productId: product.id, variant, quantity: nextQty, product }];
      setBag(next);
      writeGuestBag(next.map((i) => ({ productId: i.productId, variant: i.variant, quantity: i.quantity })));
    }
    showToast(`Added ${product.name} (${variant})`);
  };

  const handleUpdateQty = async (productId: string, variant: string, quantity: number) => {
    if (user) {
      try {
        const res = await api.setCartItem(productId, variant, quantity);
        setBag(res.items);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update bag.');
      }
    } else {
      const next =
        quantity <= 0
          ? bag.filter((i) => !(i.productId === productId && i.variant === variant))
          : bag.map((i) =>
              i.productId === productId && i.variant === variant
                ? { ...i, quantity: Math.min(quantity, i.product.stock) }
                : i
            );
      setBag(next);
      writeGuestBag(next.map((i) => ({ productId: i.productId, variant: i.variant, quantity: i.quantity })));
    }
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!user) {
      setAccountOpen(true);
      showToast('Sign in to save items to your wishlist.');
      return;
    }
    try {
      const res = await api.toggleWishlist(productId);
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (res.saved) next.add(productId);
        else next.delete(productId);
        return next;
      });
      showToast(res.saved ? 'Saved to wishlist.' : 'Removed from wishlist.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update wishlist.');
    }
  };

  const handleAuthChange = async (nextUser: User | null) => {
    setUser(nextUser);
    await syncUserCollections(nextUser, products);
    if (nextUser) {
      showToast(`Signed in as ${nextUser.name.split(' ')[0]}`);
      if (pendingCheckout) {
        setPendingCheckout(false);
        setAccountOpen(false);
        setCheckoutOpen(true);
      }
    } else {
      showToast('Signed out.');
    }
  };

  const handleProceedToCheckout = () => {
    setBagOpen(false);
    if (!user) {
      setPendingCheckout(true);
      setAccountOpen(true);
      showToast('Sign in or create an account to complete checkout.');
      return;
    }
    setCheckoutOpen(true);
  };

  const handleOrderPlaced = async (order: Order) => {
    setBag([]);
    setPromo(null);
    writeGuestBag([]);
    showToast(`Order ${order.orderCode} saved.`);
    await loadProducts();
  };

  const bagCount = bag.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="min-h-screen bg-[#f2f2f2] text-[#111111]">
      <Header
        user={user}
        bagCount={bagCount}
        onOpenBag={() => setBagOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onJumpTo={jumpTo}
      />

      {route === '/shop' ? <ShopCatalog
        products={products} loading={loadingProducts} error={productsError} wishlistIds={wishlistIds}
        onSelect={openProduct} onQuickAdd={(p, variant) => handleAddToBag(p, variant, 1)}
        onToggleWishlist={handleToggleWishlist} onRetry={loadProducts} mode="all"
      /> : route.startsWith('/products/') ? (() => {
        const product = products.find((item) => `/products/${item.slug}` === route);
        return product ? <ProductPage product={product} saved={wishlistIds.has(product.id)} onBack={() => navigate('/shop')} onAdd={handleAddToBag} onWishlist={handleToggleWishlist} /> : <main className="mx-auto max-w-[1380px] px-5 py-32 text-center"><h1 className="font-display text-4xl font-bold">{loadingProducts ? 'Loading edition…' : 'Edition not found'}</h1><button onClick={() => navigate('/shop')} className="mt-6 underline underline-offset-4">Return to the shop</button></main>;
      })() : <main>
        <HeroEcho
          onShop={() => navigate('/shop')}
          onCustom={() => jumpTo('custom-estimator')}
        />

        <PhilosophySection />

        <ShowcaseGrid
          products={products}
          onSelect={openProduct}
        />

        <ShopCatalog
          products={products}
          loading={loadingProducts}
          error={productsError}
          wishlistIds={wishlistIds}
          onSelect={openProduct}
          onQuickAdd={(p, variant) => handleAddToBag(p, variant, 1)}
          onToggleWishlist={handleToggleWishlist}
          onRetry={loadProducts}
          mode="featured"
          onViewAll={() => navigate('/shop')}
        />

        <ServicesSection
          onSelectPreset={(preset) => {
            setEstimatorPreset(preset);
            jumpTo('custom-estimator');
          }}
        />

        <CustomEstimatorSection
          user={user}
          preset={estimatorPreset}
          onQuoteCreated={(code) => showToast(`Quote ${code} received.`)}
        />
      </main>}

      <Footer
        onJumpTo={jumpTo}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenBag={() => setBagOpen(true)}
      />

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          user={user}
          saved={wishlistIds.has(selectedProduct.id)}
          onClose={() => setSelectedProduct(null)}
          onAddToBag={handleAddToBag}
          onToggleWishlist={handleToggleWishlist}
          onRequireAuth={() => {
            setSelectedProduct(null);
            setAccountOpen(true);
          }}
        />
      )}

      {bagOpen && (
        <BagDrawer
          items={bag}
          promo={promo}
          onSetPromo={setPromo}
          onUpdateQty={handleUpdateQty}
          onClose={() => setBagOpen(false)}
          onCheckout={handleProceedToCheckout}
        />
      )}

      {accountOpen && (
        <AccountDrawer
          user={user}
          googleEnabled={googleEnabled}
          initialAuthError={authError}
          pendingCheckout={pendingCheckout}
          onClose={() => {
            setPendingCheckout(false);
            setAuthError(null);
            setAccountOpen(false);
          }}
          onAuthChange={handleAuthChange}
          onSelectProduct={(p) => setSelectedProduct(p)}
        />
      )}

      {checkoutOpen && user && (
        <CheckoutModal
          user={user}
          items={bag}
          promo={promo}
          onClose={() => setCheckoutOpen(false)}
          onOrderPlaced={handleOrderPlaced}
        />
      )}

      <Toast message={toast} />
    </div>
  );
}

export default App;
