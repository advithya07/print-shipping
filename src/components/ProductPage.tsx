import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Heart, ShoppingBag } from 'lucide-react';
import type { Product } from '../types';
import { formatInr } from '../utils/format';

interface ProductPageProps {
  product: Product;
  saved: boolean;
  onBack: () => void;
  onAdd: (product: Product, variant: string, quantity?: number) => void;
  onWishlist: (id: string) => void;
}

export function ProductPage({ product, saved, onBack, onAdd, onWishlist }: ProductPageProps) {
  const [variant, setVariant] = useState(product.variants[0]?.name || 'Default');
  return <main className="mx-auto max-w-[1380px] px-5 pb-24 pt-8 sm:px-8 lg:px-12 lg:pb-32">
    <button onClick={onBack} className="inline-flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.08em] text-[#525252] hover:text-[#111]">
      <ArrowLeft className="h-4 w-4" /> All editions
    </button>
    <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-16">
      <div className="editorial-media aspect-square overflow-hidden rounded-[6px] lg:col-span-7">
        <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" />
      </div>
      <section className="flex flex-col justify-center lg:col-span-5">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#666]">{product.category} / Made to order</p>
        <h1 className="mt-4 font-display text-[clamp(2.5rem,5vw,4.7rem)] font-bold leading-[0.94] tracking-[-0.04em]">{product.name}</h1>
        <p className="mt-5 max-w-[46ch] text-[16px] leading-[1.7] text-[#4e4e4e]">{product.description}</p>
        <div className="mt-7 flex items-baseline gap-3 border-b border-black/10 pb-6 tabular-nums">
          <span className="text-[24px] font-bold">{formatInr(product.priceInr)}</span>
          {product.comparePriceInr && <span className="text-[15px] text-[#666] line-through">{formatInr(product.comparePriceInr)}</span>}
          <span className="ml-auto text-[13px] text-[#525252]">{product.stock > 0 ? `${product.stock} print slots open` : 'Currently sold out'}</span>
        </div>
        <div className="mt-6">
          <p className="text-[12px] font-bold uppercase tracking-[0.08em]">Choose a finish · {variant}</p>
          <div className="mt-3 flex flex-wrap gap-2">{product.variants.map((item) => <button key={item.name} onClick={() => setVariant(item.name)} aria-pressed={variant === item.name} className={`rounded-full border px-4 py-2 text-[13px] transition-colors ${variant === item.name ? 'border-[#111] bg-[#111] text-[#f2f2f2]' : 'border-black/20 hover:border-black'}`}>{item.name}</button>)}</div>
        </div>
        <div className="mt-8 flex gap-3">
          <button disabled={product.stock <= 0} onClick={() => onAdd(product, variant, 1)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#111] px-6 py-3.5 text-[13px] font-medium uppercase tracking-[0.06em] text-[#f2f2f2] hover:bg-[#333] disabled:opacity-40"><ShoppingBag className="h-4 w-4" /> Add to bag</button>
          <button onClick={() => onWishlist(product.id)} aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'} className="flex h-12 w-12 items-center justify-center rounded-full border border-black/20 hover:bg-white"><Heart className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} /></button>
        </div>
        <a href="/shop" className="mt-5 inline-flex items-center gap-1 self-start text-[13px] text-[#525252] underline underline-offset-4 hover:text-[#111]">Explore every edition <ArrowUpRight className="h-3.5 w-3.5" /></a>
        <dl className="mt-10 grid grid-cols-2 gap-y-5 border-t border-black/10 pt-6 text-[13px]">
          <div><dt className="text-[#666]">Material</dt><dd className="mt-1 font-medium">{product.material}</dd></div>
          <div><dt className="text-[#666]">Dimensions</dt><dd className="mt-1 font-medium">{product.dimensionsCm}</dd></div>
          <div><dt className="text-[#666]">Weight / layer</dt><dd className="mt-1 font-medium">{product.weightGrams} g · {product.layerHeightMm} mm</dd></div>
          <div><dt className="text-[#666]">Print time</dt><dd className="mt-1 font-medium">{product.printHours} hrs</dd></div>
        </dl>
        <p className="mt-8 border-t border-black/10 pt-5 text-[13px] leading-6 text-[#525252]">Free prepaid shipping above Rs 999. Made to order and shipped across India.</p>
      </section>
    </div>
  </main>;
}
