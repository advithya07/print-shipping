import { ArrowRight } from 'lucide-react';
import { BatchGeometryIcon, LayerGeometryIcon, RepairGeometryIcon } from './Icons';

interface ServicesSectionProps {
  onSelectPreset: (preset: { material: string; weightGrams: number; quantity: number; notes: string }) => void;
}

const SERVICES = [
  {
    id: 'custom',
    title: 'Custom Print Run',
    desc: 'Send an STL, STEP, or dimension sketch. Pick PLA Matte, PLA+, or heat-safe PETG and receive an instant INR estimate straight from our studio calculator.',
    cta: 'Open Estimator',
    Icon: LayerGeometryIcon,
    preset: { material: 'PLA Matte', weightGrams: 110, quantity: 1, notes: 'Custom single-object print request.' },
  },
  {
    id: 'batch',
    title: 'Studio & Cafe Editions',
    desc: 'Matched deskware, lamps, or branded hardware in batches of 10 to 100 units. Automatic batch pricing applies when your estimate reaches 5 or 10 pieces.',
    cta: 'Price a Batch',
    Icon: BatchGeometryIcon,
    preset: { material: 'PLA+ Tough', weightGrams: 95, quantity: 10, notes: 'Small batch inquiry for studio/event.' },
  },
  {
    id: 'repair',
    title: 'Replacement Parts',
    desc: 'Broken knob, missing cable bracket, or custom monitor clamp. Share measurements or a reference link and keep durable gear running instead of replacing it.',
    cta: 'Request a Part',
    Icon: RepairGeometryIcon,
    preset: { material: 'PETG Heat-Safe', weightGrams: 60, quantity: 1, notes: 'Replacement functional part request.' },
  },
];

export function ServicesSection({ onSelectPreset }: ServicesSectionProps) {
  return (
    <section
      id="services"
      className="mx-auto max-w-[1380px] border-t border-[rgba(30,30,30,0.12)] px-5 py-24 sm:px-8 lg:px-12 lg:py-28"
    >
      <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-[clamp(2rem,4vw,3.3rem)] font-bold leading-[0.98] tracking-[-0.03em] text-[#111111]">
          Beyond the Catalog
        </h2>
        <p className="max-w-[40ch] text-[15px] text-[#525252]">
          Every printer on our bench stays open for commissioned runs, small batches, and functional spares.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {SERVICES.map(({ id, title, desc, cta, Icon, preset }) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectPreset(preset)}
            className="service-card group flex h-full cursor-pointer flex-col rounded-[14px] border border-[rgba(30,30,30,0.12)] bg-transparent p-8 text-left transition-colors duration-300 hover:bg-white"
          >
            <div className="service-icon-box flex items-center justify-center rounded-[12px] border border-[rgba(30,30,30,0.14)] text-[#111111]">
              <Icon />
            </div>

            <h3 className="mt-8 font-display text-[25px] font-bold tracking-[-0.02em] text-[#111111]">
              {title}
            </h3>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#4e4e4e]">{desc}</p>

            <span className="mt-auto inline-flex items-center gap-2 pt-8 text-[13px] font-bold uppercase tracking-[0.07em] text-[#111111]">
              <span>{cta}</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1.5" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
