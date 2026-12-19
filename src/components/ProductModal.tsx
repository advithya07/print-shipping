import { useEffect, useState } from 'react';
import { Heart, ShoppingBag, Star, X } from 'lucide-react';
import { api } from '../api';
import type { Product, Review, User } from '../types';
import { formatInr, formatShortDate } from '../utils/format';

interface ProductModalProps {
  product: Product;
  user: User | null;
  saved: boolean;
  onClose: () => void;
  onAddToBag: (product: Product, variant: string, quantity: number) => void;
  onToggleWishlist: (productId: string) => void;
  onRequireAuth: () => void;
}

export function ProductModal({
  product,
  user,
  saved,
  onClose,
  onAddToBag,
  onToggleWishlist,
  onRequireAuth,
}: ProductModalProps) {
  const [selectedVariant, setSelectedVariant] = useState(product.variants[0]?.name || 'Default');
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);

  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedVariant(product.variants[0]?.name || 'Default');
    setQty(1);
    setLoadingReviews(true);
    api
      .getProduct(product.slug)
      .then((res) => setReviews(res.reviews))
      .catch(() => setReviews([]))
      .finally(() => setLoadingReviews(false));
  }, [product]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setReviewError(null);
    setSubmitting(true);
    try {
      const res = await api.postReview(product.slug, { rating, title, body });
      setReviews((prev) => [res.review, ...prev]);
      setTitle('');
      setBody('');
      setRating(5);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not post review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="animate-fade fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[3px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-pop relative max-h-[90vh] w-full max-w-[980px] overflow-y-auto rounded-[16px] bg-[#f2f2f2] shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="sticky right-4 top-4 float-right z-10 mr-4 mt-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,30,30,0.16)] bg-[#f2f2f2]/90 text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#f2f2f2]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 gap-8 p-6 pt-2 md:grid-cols-12 md:p-10 md:pt-8">
          <div className="md:col-span-6">
            <div className="overflow-hidden rounded-[10px] bg-[#e8e7e4]">
              <img
                src={product.imageUrl}
                alt={product.name}
                className="aspect-square w-full object-cover"
              />
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 text-[13px]">
              <div className="rounded-[10px] border border-[rgba(30,30,30,0.1)] p-3.5">
                <dt className="text-[#666666]">Material</dt>
                <dd className="mt-0.5 font-medium text-[#111111]">{product.material}</dd>
              </div>
              <div className="rounded-[10px] border border-[rgba(30,30,30,0.1)] p-3.5">
                <dt className="text-[#666666]">Dimensions</dt>
                <dd className="mt-0.5 tabular-nums font-medium text-[#111111]">{product.dimensionsCm}</dd>
              </div>
              <div className="rounded-[10px] border border-[rgba(30,30,30,0.1)] p-3.5">
                <dt className="text-[#666666]">Weight / Layer</dt>
                <dd className="mt-0.5 tabular-nums font-medium text-[#111111]">
                  {product.weightGrams} g · {product.layerHeightMm} mm
                </dd>
              </div>
              <div className="rounded-[10px] border border-[rgba(30,30,30,0.1)] p-3.5">
                <dt className="text-[#666666]">Studio Print Time</dt>
                <dd className="mt-0.5 tabular-nums font-medium text-[#111111]">{product.printHours} hrs</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col md:col-span-6">
            <h2
              id="product-modal-title"
              className="font-display text-[30px] font-bold leading-[1.02] tracking-[-0.03em] text-[#111111] sm:text-[34px]"
            >
              {product.name}
            </h2>

            <div className="mt-3 flex items-baseline gap-3 tabular-nums">
              <span className="text-[22px] font-bold text-[#111111]">{formatInr(product.priceInr)}</span>
              {product.comparePriceInr && (
                <span className="text-[15px] text-[#666666] line-through">{formatInr(product.comparePriceInr)}</span>
              )}
              <span className="ml-auto text-[13px] text-[#525252]">
                {product.stock > 0 ? `${product.stock} print slots open` : 'Currently sold out'}
              </span>
            </div>

            <p className="mt-5 text-[15px] leading-[1.62] text-[#4e4e4e]">{product.description}</p>

            <div className="mt-6">
              <span className="block text-[12px] font-bold uppercase tracking-[0.06em] text-[#111111]">
                Finish: {selectedVariant}
              </span>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const active = selectedVariant === v.name;
                  return (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => setSelectedVariant(v.name)}
                      className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 text-[13px] font-medium transition-colors ${
                        active
                          ? 'border-[#111111] bg-[#111111] text-[#f2f2f2]'
                          : 'border-[rgba(30,30,30,0.18)] text-[#111111] hover:border-[#111111]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/50"
                        style={{ backgroundColor: v.hex }}
                      />
                      <span>{v.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-7 flex items-center gap-3">
              <div className="flex h-12 items-center rounded-full border border-[rgba(30,30,30,0.18)]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="h-full w-10 cursor-pointer text-[18px] text-[#111111]"
                >
                  −
                </button>
                <span className="w-7 text-center tabular-nums text-[14px] font-medium">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  aria-label="Increase quantity"
                  className="h-full w-10 cursor-pointer text-[18px] text-[#111111]"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => {
                  onAddToBag(product, selectedVariant, qty);
                  onClose();
                }}
                className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#111111] px-6 text-[14px] font-medium text-[#f2f2f2] transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{product.stock <= 0 ? 'Sold Out' : `Add · ${formatInr(product.priceInr * qty)}`}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,30,30,0.2)] text-[#111111] hover:bg-[#111111] hover:text-[#f2f2f2]"
              >
                <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="mt-8 border-t border-[rgba(30,30,30,0.12)] pt-6">
              <h3 className="font-display text-[19px] font-bold text-[#111111]">
                Notes & Reviews ({reviews.length})
              </h3>

              {loadingReviews ? (
                <p className="mt-3 text-[14px] text-[#666666]">Loading reviews...</p>
              ) : reviews.length === 0 ? (
                <p className="mt-3 text-[14px] text-[#666666]">No reviews yet. Be the first after receiving yours.</p>
              ) : (
                <div className="mt-4 space-y-4">
                  {reviews.map((r) => (
                    <div key={r.id} className="border-b border-[rgba(30,30,30,0.08)] pb-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[14px] font-bold text-[#111111]">{r.title}</span>
                        <span className="flex items-center gap-0.5 text-[#111111]" aria-label={`${r.rating} out of 5`}>
                          {Array.from({ length: r.rating }).map((_, idx) => (
                            <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                          ))}
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] leading-[1.5] text-[#4e4e4e]">{r.body}</p>
                      <p className="mt-1.5 text-[12px] text-[#666666]">
                        {r.authorName} · {formatShortDate(r.createdAt)}
                        {r.verified ? ' · Verified order' : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleReviewSubmit} className="mt-5 space-y-3 rounded-[12px] border border-[rgba(30,30,30,0.12)] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold text-[#111111]">Leave a review</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} stars`}
                        className="cursor-pointer text-[#111111]"
                      >
                        <Star className={`h-4 w-4 ${star <= rating ? 'fill-current' : 'opacity-30'}`} />
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short headline"
                  className="h-9 w-full rounded-[8px] border border-[rgba(30,30,30,0.16)] px-3 text-[13px] focus:border-[#111111] focus:outline-none"
                />
                <textarea
                  rows={2}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share how the finish, weight, and packaging turned out."
                  className="w-full rounded-[8px] border border-[rgba(30,30,30,0.16)] p-3 text-[13px] focus:border-[#111111] focus:outline-none"
                />
                {reviewError && <p className="text-[12px] text-[#991b1b]">{reviewError}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="cursor-pointer rounded-full bg-[#111111] px-4 py-1.5 text-[12px] font-medium text-[#f2f2f2] disabled:opacity-50"
                >
                  {user ? (submitting ? 'Posting...' : 'Post Review') : 'Sign in to review'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
