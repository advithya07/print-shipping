import { useEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Product } from '../types';
import { formatInr } from '../utils/format';

interface ShowcaseGridProps {
  products: Product[];
  onSelect: (product: Product) => void;
}

export function ShowcaseGrid({ products, onSelect }: ShowcaseGridProps) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    const targets = root.querySelectorAll<HTMLElement>('.reveal-clip');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.remove('reveal-pending');
            entry.target.classList.add('reveal-visible');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14 }
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top > window.innerHeight * 0.92) {
        el.classList.add('reveal-pending');
      }
      io.observe(el);
    });

    return () => io.disconnect();
  }, [products]);

  const bySlot = (slot: number) => products.find((p) => p.showcaseSlot === slot);
  const slot1 = bySlot(1);
  const slot2 = bySlot(2);
  const slot3 = bySlot(3);
  const slot4 = bySlot(4);

  if (!slot1 && !slot2 && !slot3 && !slot4) return null;

  return (
    <section
      id="showcase"
      ref={sectionRef}
      className="mx-auto max-w-[1380px] px-5 pb-24 sm:px-8 lg:px-12 lg:pb-32"
    >
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-[clamp(2rem,4vw,3.3rem)] font-bold leading-[0.98] tracking-[-0.03em] text-[#111111]">
          Selected Objects
        </h2>
        <p className="max-w-[38ch] text-[15px] text-[#525252]">
          Hover any photograph to lift the studio monochrome wash into true filament color.
        </p>
      </div>

      {/* Asymmetrical 12-column Swiss editorial grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        {/* 1. Large 8-column rectangular card */}
        {slot1 && (
          <button
            type="button"
            onClick={() => onSelect(slot1)}
            className="editorial-card reveal-clip group cursor-pointer text-left lg:col-span-8"
          >
            <div className="editorial-media aspect-[16/10] w-full rounded-[6px]">
              <img src={slot1.imageUrl} alt={slot1.name} loading="eager" />
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-4 border-b border-[rgba(30,30,30,0.12)] pb-3.5">
              <div>
                <h3 className="font-display text-[24px] font-bold tracking-[-0.02em] text-[#111111] transition-colors group-hover:text-[#4e4e4e]">
                  {slot1.name}
                </h3>
                <p className="mt-0.5 text-[14px] text-[#525252]">{slot1.shortDesc}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 tabular-nums text-[15px] font-medium text-[#111111]">
                <span>{formatInr(slot1.priceInr)}</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </div>
          </button>
        )}

        {/* 2. Vertical 4-column pill-shaped card */}
        {slot2 && (
          <button
            type="button"
            onClick={() => onSelect(slot2)}
            className="editorial-card pill-card reveal-clip group cursor-pointer text-left lg:col-span-4 lg:flex lg:flex-col lg:justify-between"
          >
            <div className="editorial-media relative h-[480px] w-full rounded-full sm:h-[580px] lg:h-[540px] xl:h-[580px]">
              <img src={slot2.imageUrl} alt={slot2.name} loading="eager" />
              <div
                className="pill-lens pointer-events-none absolute inset-0 flex items-center justify-center bg-black/18"
                aria-hidden="true"
              >
                <span className="flex h-28 w-28 flex-col items-center justify-center rounded-full border border-white/75 bg-black/35 text-center text-[12px] font-medium uppercase tracking-[0.08em] text-white backdrop-blur-[4px]">
                  Explore
                  <span className="mt-0.5 tabular-nums text-[11px] opacity-85">{formatInr(slot2.priceInr)}</span>
                </span>
              </div>
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-3 border-b border-[rgba(30,30,30,0.12)] pb-3.5">
              <div>
                <h3 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
                  {slot2.name}
                </h3>
                <p className="mt-0.5 text-[14px] text-[#525252]">{slot2.material}</p>
              </div>
              <span className="tabular-nums text-[15px] font-medium text-[#111111]">
                {formatInr(slot2.priceInr)}
              </span>
            </div>
          </button>
        )}

        {/* 3. Circular 5-column aspect-square image */}
        {slot3 && (
          <button
            type="button"
            onClick={() => onSelect(slot3)}
            className="editorial-card reveal-clip group cursor-pointer text-left lg:col-span-5 lg:mt-4"
          >
            <div className="editorial-media mx-auto aspect-square w-full max-w-[460px] rounded-full lg:mx-0">
              <img src={slot3.imageUrl} alt={slot3.name} loading="eager" />
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-3 border-b border-[rgba(30,30,30,0.12)] pb-3.5">
              <div>
                <h3 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#111111]">
                  {slot3.name}
                </h3>
                <p className="mt-0.5 text-[14px] text-[#525252]">{slot3.shortDesc}</p>
              </div>
              <span className="shrink-0 tabular-nums text-[15px] font-medium text-[#111111]">
                {formatInr(slot3.priceInr)}
              </span>
            </div>
          </button>
        )}

        {/* 4. Wide 7-column rectangular card */}
        {slot4 && (
          <button
            type="button"
            onClick={() => onSelect(slot4)}
            className="editorial-card reveal-clip group cursor-pointer text-left lg:col-span-7 lg:mt-16"
          >
            <div className="editorial-media aspect-[16/10] w-full rounded-[6px]">
              <img src={slot4.imageUrl} alt={slot4.name} loading="eager" />
            </div>
            <div className="mt-4 flex items-baseline justify-between gap-4 border-b border-[rgba(30,30,30,0.12)] pb-3.5">
              <div>
                <h3 className="font-display text-[24px] font-bold tracking-[-0.02em] text-[#111111] transition-colors group-hover:text-[#4e4e4e]">
                  {slot4.name}
                </h3>
                <p className="mt-0.5 text-[14px] text-[#525252]">{slot4.shortDesc}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 tabular-nums text-[15px] font-medium text-[#111111]">
                <span>{formatInr(slot4.priceInr)}</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </div>
          </button>
        )}
      </div>
    </section>
  );
}
