export interface ProductVariant {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: string;
  priceInr: number;
  comparePriceInr: number | null;
  shortDesc: string;
  description: string;
  imageUrl: string;
  aspectRole: string;
  weightGrams: number;
  printHours: number;
  layerHeightMm: number;
  dimensionsCm: string;
  material: string;
  variants: ProductVariant[];
  stock: number;
  featured: boolean;
  showcaseSlot: number | null;
  avgRating: number | null;
  reviewCount: number;
}

export interface Review {
  id: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'admin';
  avatarUrl?: string;
  authProvider?: string;
  createdAt: string;
}

export interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface CartItem {
  productId: string;
  variant: string;
  quantity: number;
  product: Product;
}

export interface OrderItem {
  productId: string;
  productName: string;
  variant: string;
  unitPriceInr: number;
  quantity: number;
  imageUrl: string;
}

export interface OrderEvent {
  status: string;
  note: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderCode: string;
  status: 'placed' | 'printing' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  paymentMethod: 'upi' | 'card' | 'cod';
  paymentStatus: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  codFeeInr: number;
  totalInr: number;
  promoCode: string | null;
  shippingAddress: {
    recipientName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  notes: string;
  createdAt: string;
  items: OrderItem[];
  events: OrderEvent[];
}

export interface CustomQuote {
  id: string;
  quoteCode: string;
  material: string;
  quality: string;
  finish: string;
  weightGrams: number;
  quantity: number;
  estimatedInr: number;
  estimatedHours: number;
  status: string;
  modelUrl: string;
  notes: string;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  orderCode: string;
  customerName: string;
  customerEmail: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalInr: number;
  shippingAddress: { city?: string; state?: string; pincode?: string };
  shopifyOrderId?: string | null;
  shopifyOrderName?: string | null;
  shopifySyncStatus?: string;
  shopifySyncError?: string | null;
  createdAt: string;
}

export interface AdminQuote {
  id: string;
  quoteCode: string;
  name: string;
  email: string;
  material: string;
  weightGrams: number;
  quantity: number;
  estimatedInr: number;
  status: string;
  createdAt: string;
}
