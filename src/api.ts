import type {
  Address,
  AdminOrder,
  AdminQuote,
  CartItem,
  CustomQuote,
  Order,
  Product,
  Review,
  User,
} from './types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `Request failed (${res.status})`);
    throw err;
  }
  return data as T;
}

export const api = {
  getProducts: (params?: { category?: string; sort?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.category && params.category !== 'All') sp.set('category', params.category);
    if (params?.sort) sp.set('sort', params.sort);
    if (params?.q) sp.set('q', params.q);
    const qs = sp.toString();
    return request<{ products: Product[] }>(`/api/products${qs ? `?${qs}` : ''}`);
  },

  getProduct: (slug: string) =>
    request<{ product: Product; reviews: Review[] }>(`/api/products/${encodeURIComponent(slug)}`),

  postReview: (slug: string, payload: { rating: number; title: string; body: string }) =>
    request<{ review: Review }>(`/api/products/${encodeURIComponent(slug)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: User | null; googleEnabled?: boolean }>('/api/auth/me'),

  register: (payload: { name: string; email: string; phone?: string; password: string }) =>
    request<{ user: User }>('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  updateProfile: (payload: { name: string; phone: string }) =>
    request<{ user: User }>('/api/auth/me', { method: 'PATCH', body: JSON.stringify(payload) }),

  getCart: () => request<{ items: CartItem[] }>('/api/cart'),

  mergeCart: (items: { productId: string; variant: string; quantity: number }[]) =>
    request<{ items: CartItem[] }>('/api/cart', { method: 'POST', body: JSON.stringify({ items }) }),

  setCartItem: (productId: string, variant: string, quantity: number) =>
    request<{ items: CartItem[] }>('/api/cart', {
      method: 'PUT',
      body: JSON.stringify({ productId, variant, quantity }),
    }),

  getWishlist: () => request<{ items: Product[] }>('/api/wishlist'),

  toggleWishlist: (productId: string) =>
    request<{ saved: boolean }>('/api/wishlist', { method: 'POST', body: JSON.stringify({ productId }) }),

  getAddresses: () => request<{ addresses: Address[] }>('/api/addresses'),

  addAddress: (payload: Omit<Address, 'id'>) =>
    request<{ address: Address }>('/api/addresses', { method: 'POST', body: JSON.stringify(payload) }),

  deleteAddress: (id: string) =>
    request<{ ok: boolean }>(`/api/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  setDefaultAddress: (id: string) =>
    request<{ ok: boolean }>(`/api/addresses/${encodeURIComponent(id)}`, { method: 'PATCH' }),

  validatePromo: (code: string, subtotalInr: number) =>
    request<{
      promo: {
        code: string;
        discountInr: number;
        description: string;
        fixedTotalInr?: number | null;
        freeShipping?: boolean;
      };
    }>('/api/promo', {
      method: 'POST',
      body: JSON.stringify({ code, subtotalInr }),
    }),

  getPaymentConfig: () =>
    request<{ razorpayEnabled: boolean; keyId: string | null; mode: 'live' | 'test' | null }>(
      '/api/payments/config'
    ),

  createRazorpayOrder: (payload: {
    items: { productId: string; variant: string; quantity: number }[];
    paymentMethod: 'upi' | 'card';
    promoCode?: string | null;
    notes?: string;
    customerEmail?: string;
    address: {
      recipientName: string;
      phone: string;
      line1: string;
      line2?: string;
      city: string;
      state: string;
      pincode: string;
    };
  }) =>
    request<{
      order: Order;
      razorpay: {
        keyId: string;
        orderId: string;
        amount: number;
        currency: string;
        name: string;
        description: string;
        prefill: { name: string; email: string; contact: string };
      };
    }>('/api/payments/razorpay/order', { method: 'POST', body: JSON.stringify(payload) }),

  verifyRazorpayPayment: (payload: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) =>
    request<{ ok: boolean; order: Order }>('/api/payments/razorpay/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getOrders: () => request<{ orders: Order[] }>('/api/orders'),

  placeOrder: (payload: {
    items: { productId: string; variant: string; quantity: number }[];
    paymentMethod: 'upi' | 'card' | 'cod';
    promoCode?: string | null;
    notes?: string;
    customerEmail?: string;
    address: {
      recipientName: string;
      phone: string;
      line1: string;
      line2?: string;
      city: string;
      state: string;
      pincode: string;
    };
  }) => request<{ order: Order }>('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),

  getQuotes: () => request<{ quotes: CustomQuote[] }>('/api/quotes'),

  submitQuote: (payload: {
    name: string;
    email: string;
    phone?: string;
    material: string;
    quality: string;
    finish: string;
    weightGrams: number;
    quantity: number;
    modelUrl?: string;
    notes?: string;
  }) => request<{ quote: CustomQuote }>('/api/quotes', { method: 'POST', body: JSON.stringify(payload) }),

  subscribeNewsletter: (email: string) =>
    request<{ ok: boolean; message: string }>('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  getAdminOrders: () =>
    request<{ shopifyConfigured?: boolean; orders: AdminOrder[]; quotes: AdminQuote[] }>('/api/admin/orders'),

  syncOrderToShopify: (id: string) =>
    request<{ ok: boolean; shopifyOrderId?: string; shopifyOrderName?: string }>(
      `/api/admin/orders/${encodeURIComponent(id)}/shopify-sync`,
      { method: 'POST' }
    ),

  updateOrderStatus: (id: string, status: string, note?: string) =>
    request<{ ok: boolean; status: string }>(`/api/admin/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    }),
};
