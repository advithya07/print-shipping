import { useState } from 'react';
import { ArrowRight, Mail, MapPin, Package } from 'lucide-react';
import { api } from '../api';
import { POLICIES_DATA } from '../data/policies';
import { BrandMark } from './Icons';

interface FooterProps {
  onJumpTo: (id: string) => void;
  onNavigate: (path: string) => void;
  onOpenAccount: () => void;
  onOpenBag: () => void;
}

export function Footer({ onJumpTo, onNavigate, onOpenAccount, onOpenBag }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('saving');
    setMessage('');
    try {
      const res = await api.subscribeNewsletter(email);
      setStatus('done');
      setMessage(res.message);
      setEmail('');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Subscription failed.');
    }
  };

  return (
    <footer className="border-t border-[rgba(255,255,255,0.08)] bg-[#1e1e1e] text-[#c7c7c7]">
      <div className="mx-auto max-w-[1380px] px-5 py-20 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5 text-[#f6f6f6]">
              <BrandMark className="h-6 w-6 shrink-0" />
              <span className="flex flex-col leading-none">
                <span className="font-display text-[18px] font-bold tracking-[0.01em] uppercase whitespace-nowrap">
                  Print Shipping
                </span>
                <span className="font-display mt-[3px] text-[10px] font-medium tracking-[0.04em] text-[#b4b4b4] whitespace-nowrap">
                  A VAROM initiative
                </span>
              </span>
            </div>
            <p className="mt-4 max-w-[30ch] text-[14px] leading-[1.6] text-[#b4b4b4]">
              Independent 3D-printing studio producing matte architectural lighting, deskware, and commissioned runs on demand across India.
            </p>
          </div>

          <div>
            <h3 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#f6f6f6]">
              Navigation
            </h3>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              <li>
                <button type="button" onClick={() => onJumpTo('shop')} className="cursor-pointer transition-colors hover:text-[#f6f6f6]">
                  Shop All Editions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onJumpTo('showcase')} className="cursor-pointer transition-colors hover:text-[#f6f6f6]">
                  Selected Objects
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onJumpTo('services')} className="cursor-pointer transition-colors hover:text-[#f6f6f6]">
                  Custom Services
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onJumpTo('custom-estimator')} className="cursor-pointer transition-colors hover:text-[#f6f6f6]">
                  Print Estimator
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#f6f6f6]">
              Customer Care
            </h3>
            <ul className="mt-4 space-y-2.5 text-[14px]">
              <li>
                <button type="button" onClick={onOpenAccount} className="cursor-pointer transition-colors hover:text-[#f6f6f6]">
                  Account & Orders
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenBag} className="cursor-pointer transition-colors hover:text-[#f6f6f6]">
                  Shopping Bag
                </button>
              </li>
              <li className="flex items-center gap-2 text-[#b4b4b4]">
                <Mail className="h-4 w-4 shrink-0" />
                <a
                  href={`mailto:${POLICIES_DATA.email}`}
                  className="break-all transition-colors hover:text-[#f6f6f6]"
                >
                  {POLICIES_DATA.email}
                </a>
              </li>
              <li className="flex items-center gap-2 text-[#b4b4b4]">
                <Package className="h-4 w-4 shrink-0" />
                <span>Free prepaid shipping over Rs 999</span>
              </li>
              <li className="flex items-center gap-2 text-[#b4b4b4]">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>Printed & dispatched in India</span>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#f6f6f6]">
              Edition Drops
            </h3>
            <p className="mt-4 text-[14px] leading-[1.55] text-[#b4b4b4]">
              Quiet notes when new filament finishes or limited forms leave the bench.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex items-center border-b border-[rgba(255,255,255,0.28)] pb-2">
              <Mail className="mr-2.5 h-4 w-4 shrink-0 text-[#b4b4b4]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                aria-label="Newsletter email"
                className="w-full bg-transparent text-[14px] text-[#f6f6f6] placeholder:text-[#9c9c9c] focus:outline-none"
              />
              <button
                type="submit"
                disabled={status === 'saving'}
                aria-label="Subscribe to edition drops"
                className="ml-2 cursor-pointer text-[#f6f6f6] transition-transform hover:translate-x-0.5 disabled:opacity-50"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
            {message && (
              <p className={`mt-2.5 text-[12px] ${status === 'error' ? 'text-[#f87171]' : 'text-[#d4d4d4]'}`}>
                {message}
              </p>
            )}
          </div>
        </div>

        <div className="mt-16 border-t border-[rgba(255,255,255,0.08)] pt-7">
          <nav aria-label="Policies and studio info" className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[13px] text-[#c7c7c7]">
            {POLICIES_DATA.pages.map((item) => (
              <a
                key={item.slug}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.path);
                }}
                className="transition-colors hover:text-[#f6f6f6] hover:underline underline-offset-4"
              >
                {item.navLabel}
              </a>
            ))}
          </nav>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#a6a6a6]">
            <span>© {new Date().getFullYear()} Print Shipping · A VAROM initiative. All rights reserved.</span>
            <span>Made to order · Code FIRST10 for 10% off first order</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
