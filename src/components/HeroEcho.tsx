import { ArrowRight } from 'lucide-react';

interface HeroEchoProps {
  onShop: () => void;
  onCustom: () => void;
}

export function HeroEcho({ onShop, onCustom }: HeroEchoProps) {
  return (
    <section
      id="top"
      className="relative flex min-h-[calc(100svh-80px)] flex-col justify-between px-5 pb-10 pt-10 sm:px-8 lg:px-12"
    >
      <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
        <div className="echo-stage" aria-label="Printed">
          <span className="echo-layer echo-layer-4" aria-hidden="true">PRINTED</span>
          <span className="echo-layer echo-layer-3" aria-hidden="true">PRINTED</span>
          <span className="echo-layer echo-layer-2" aria-hidden="true">PRINTED</span>
          <span className="echo-layer echo-layer-1" aria-hidden="true">PRINTED</span>
          <h1 className="echo-main">PRINTED</h1>
        </div>

        <p className="mt-9 max-w-[52ch] text-[16px] font-medium leading-[1.6] text-[#4e4e4e] sm:text-[18px]">
          Architectural 3D-printed lighting, deskware, and living objects crafted to order in India. Zero dead stock, honest materials, crisp layers.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={onShop}
            className="group inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-[#111111] px-7 py-3.5 text-[14px] font-medium text-[#f2f2f2] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
          >
            <span>Shop Editions</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
          <button
            type="button"
            onClick={onCustom}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#1e1e1e] bg-transparent px-7 py-3.5 text-[14px] font-medium text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#f2f2f2]"
          >
            Estimate a Custom Print
          </button>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[1380px] flex-wrap items-center justify-between gap-4 border-t border-[rgba(30,30,30,0.12)] pt-5 text-[13px] font-medium text-[#525252]">
        <span>Free prepaid shipping above Rs 999</span>
        <span className="hidden sm:inline">A VAROM initiative · Made to order across India</span>
        <span className="tabular-nums">PLA Matte · PLA+ · PETG</span>
      </div>
    </section>
  );
}
