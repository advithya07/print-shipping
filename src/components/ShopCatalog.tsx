import { useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, Heart, Plus, Search } from 'lucide-react';
import type { Product } from '../types';
import { formatInr } from '../utils/format';

interface ShopCatalogProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  wishlistIds: Set<string>;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product, variant: string) => void;
  onToggleWishlist: (productId: string) => void;
  onRetry: () => void;
  mode?: 'featured' | 'all';
  onViewAll?: () => void;
}

const CATEGORIES = ['All', 'Lighting', 'Desk', 'Living', 'Sets'];

export function ShopCatalog({
  products,
  loading,
  error,
  wishlistIds,
  onSelect,
  onQuickAdd,
  onToggleWishlist,
  onRetry,
  mode = 'all',
  onViewAll,
}: ShopCatalogProps) {
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState<'featured' | 'price_asc' | 'price_desc' | 'print_time'>('featured');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (mode === 'featured' && !p.featured) return false;
      if (category !== 'All' && p.category !== category) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.shortDesc.toLowerCase().includes(q) && !p.material.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (sort === 'price_asc') return [...list].sort((a, b) => a.priceInr - b.priceInr);
    if (sort === 'price_desc') return [...list].sort((a, b) => b.priceInr - a.priceInr);
    if (sort === 'print_time') return [...list].sort((a, b) => a.printHours - b.printHours);
    return list;
  }, [products, category, sort, search, mode]);

  return (
    <section
      id="shop"
      className="mx-auto max-w-[1380px] border-t border-[rgba(30,30,30,0.12)] px-5 py-24 sm:px-8 lg:px-12 lg:py-28"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-[clamp(2rem,4vw,3.3rem)] font-bold leading-[0.98] tracking-[-0.03em] text-[#111111]">
            {mode === 'featured' ? 'Featured Editions' : 'Shop All Editions'}
          </h2>
          <p className="mt-2 text-[15px] text-[#525252]">
            Use code <span className="font-medium text-[#111111]">FIRST10</span> for 10% off your first order above Rs 400.
          </p>
        </div>

        {mode === 'all' && <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#666666]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search objects..."
              aria-label="Search catalog"
              className="h-10 w-52 rounded-full border border-[rgba(30,30,30,0.16)] bg-transparent pl-9 pr-4 text-[14px] text-[#111111] placeholder:text-[#666666] focus:border-[#111111] focus:outline-none sm:w-56"
            />
          </div>

          <div className="relative">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label="Sort products"
              className="h-10 cursor-pointer appearance-none rounded-full border border-[rgba(30,30,30,0.16)] bg-[#f2f2f2] pl-4 pr-10 text-[14px] font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="print_time">Fastest Print Time</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#525252]" />
          </div>
        </div>}
      </div>

      {mode === 'all' && <div className="mt-8 flex flex-wrap items-center gap-2 border-b border-[rgba(30,30,30,0.1)] pb-6">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-medium uppercase tracking-[0.05em] transition-colors duration-150 ${
                active
                  ? 'bg-[#111111] text-[#f2f2f2]'
                  : 'border border-[rgba(30,30,30,0.16)] bg-transparent text-[#111111] hover:border-[#111111]'
              }`}
            >
              {cat}
            </button>
          );
        })}
        <span className="ml-auto tabular-nums text-[13px] text-[#5a5a5a]">
          {filtered.length} {filtered.length === 1 ? 'object' : 'objects'}
        </span>
      </div>}

      {loading && (
        <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((n) => (
            <div key={n} className="animate-pulse">
              <div className="aspect-square w-full rounded-[6px] bg-[#e2e1de]" />
              <div className="mt-4 h-5 w-2/3 rounded bg-[#e2e1de]" />
              <div className="mt-2 h-4 w-1/3 rounded bg-[#e2e1de]" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="mt-10 rounded-[12px] border border-[rgba(30,30,30,0.14)] bg-white p-8 text-center">
          <p className="text-[15px] font-medium text-[#111111]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 cursor-pointer rounded-full bg-[#111111] px-6 py-2.5 text-[13px] font-medium text-[#f2f2f2]"
          >
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="mt-12 py-12 text-center">
          <p className="font-display text-[22px] font-bold text-[#111111]">No matching objects</p>
          <p className="mt-1.5 text-[15px] text-[#525252]">Clear your search or switch to All categories.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setSearch('');
            }}
            className="mt-5 cursor-pointer rounded-full border border-[#1e1e1e] px-5 py-2 text-[13px] font-medium text-[#111111] hover:bg-[#111111] hover:text-[#f2f2f2]"
          >
            Reset Filters
          </button>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => {
            const saved = wishlistIds.has(product.id);
            const firstVariant = product.variants[0]?.name || 'Default';
            const outOfStock = product.stock <= 0;
            return (
              <article key={product.id} className="editorial-card group flex h-full flex-col">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => onSelect(product)}
                    className="editorial-media block aspect-[4/4] w-full cursor-pointer rounded-[6px] text-left"
                  >
                    <img src={product.imageUrl} alt={product.name} loading="lazy" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                    className="absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,30,30,0.12)] bg-[#f2f2f2]/90 text-[#111111] backdrop-blur-sm transition-colors hover:bg-[#111111] hover:text-[#f2f2f2]"
                  >
                    <Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <div className="mt-4 flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelect(product)}
                      className="cursor-pointer text-left font-display text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#111111] transition-colors hover:text-[#525252]"
                    >
                      {product.name}
                    </button>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="text-[15px] font-bold text-[#111111]">{formatInr(product.priceInr)}</span>
                      {product.comparePriceInr && (
                        <span className="ml-1.5 text-[13px] text-[#666666] line-through">
                          {formatInr(product.comparePriceInr)}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mt-1 text-[14px] leading-[1.5] text-[#525252]">{product.shortDesc}</p>

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-[rgba(30,30,30,0.1)] pt-3.5 mt-4">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5" aria-label="Available finishes">
                        {product.variants.map((v) => (
                          <span
                            key={v.name}
                            title={v.name}
                            className="h-3.5 w-3.5 rounded-full border border-[rgba(17,17,17,0.22)]"
                            style={{ backgroundColor: v.hex }}
                          />
                        ))}
                      </div>
                      <span className="tabular-nums text-[12px] text-[#5a5a5a]">
                        {product.weightGrams}g · {product.printHours}h
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product, firstVariant)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#1e1e1e] px-3.5 py-1.5 text-[12px] font-medium uppercase tracking-[0.04em] text-[#111111] transition-colors duration-150 hover:bg-[#111111] hover:text-[#f2f2f2] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{outOfStock ? 'Sold Out' : 'Bag'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {mode === 'featured' && <div className="mt-12 flex justify-center"><button onClick={onViewAll} className="inline-flex items-center gap-2 rounded-full border border-[#111] px-6 py-3 text-[13px] font-medium uppercase tracking-[0.06em] hover:bg-[#111] hover:text-[#f2f2f2]">Visit the full shop <ArrowUpRight className="h-4 w-4" /></button></div>}
    </section>
  );
}
