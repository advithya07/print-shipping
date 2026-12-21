import { useState } from 'react';
import { Menu, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import type { User } from '../types';
import { BrandMark } from './Icons';

interface HeaderProps {
  user: User | null;
  bagCount: number;
  onOpenBag: () => void;
  onOpenAccount: () => void;
  onJumpTo: (sectionId: string) => void;
}

const NAV_LINKS = [
  { label: 'Shop', target: 'shop' },
  { label: 'Showcase', target: 'showcase' },
  { label: 'Services', target: 'services' },
  { label: 'Studio', target: 'philosophy' },
];

export function Header({ user, bagCount, onOpenBag, onOpenAccount, onJumpTo }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleNav = (id: string) => {
    setMenuOpen(false);
    onJumpTo(id);
  };

  return (
    <header
      className="sticky top-0 z-40 h-20 border-b border-[rgba(30,30,30,0.08)]"
      style={{
        backgroundColor: 'rgba(242, 242, 242, 0.9)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
    >
      <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between px-4 sm:px-8 lg:px-12">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex shrink-0 items-center gap-2 sm:gap-2.5 text-[#111111] transition-opacity duration-150 hover:opacity-70"
        >
          <BrandMark className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[15px] sm:text-[17px] font-bold tracking-[0.01em] uppercase whitespace-nowrap">
              Print Shipping
            </span>
            <span className="font-display mt-[3px] text-[9.5px] sm:text-[10px] font-medium tracking-[0.04em] text-[#4e4e4e] whitespace-nowrap">
              A VAROM initiative
            </span>
          </span>
        </a>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          {NAV_LINKS.map((item) => (
            <button
              key={item.target}
              type="button"
              onClick={() => handleNav(item.target)}
              className="cursor-pointer text-[13px] font-medium uppercase tracking-[0.06em] text-[#111111] transition-colors duration-120 hover:text-[#838282]"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-3.5">
          <button
            type="button"
            onClick={onOpenAccount}
            aria-label={user ? 'Open account' : 'Sign in'}
            className="flex cursor-pointer items-center gap-1.5 px-2 py-2 sm:px-2.5 text-[13px] font-medium text-[#111111] transition-colors duration-120 hover:text-[#838282]"
          >
            <UserIcon className="h-4 w-4 stroke-[1.75]" />
            <span className="hidden sm:inline">{user ? user.name.split(' ')[0] : 'Account'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Shopping bag with ${bagCount} items`}
            className="relative flex cursor-pointer items-center gap-1.5 px-2 py-2 sm:px-2.5 text-[13px] font-medium text-[#111111] transition-colors duration-120 hover:text-[#838282]"
          >
            <ShoppingBag className="h-4 w-4 stroke-[1.75]" />
            <span className="tabular-nums text-[13px]">{bagCount}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('custom-estimator')}
            className="hidden cursor-pointer rounded-full border border-[#1e1e1e] bg-transparent px-5 py-2 text-[13px] font-medium uppercase tracking-[0.05em] text-[#111111] transition-colors duration-200 hover:bg-[#111111] hover:text-[#f2f2f2] sm:inline-flex"
          >
            Custom Print
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center rounded-full border border-[rgba(30,30,30,0.16)] text-[#111111] md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="animate-fade border-b border-[rgba(30,30,30,0.12)] bg-[#f2f2f2] px-5 py-5 md:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <button
                key={item.target}
                type="button"
                onClick={() => handleNav(item.target)}
                className="cursor-pointer border-b border-[rgba(30,30,30,0.08)] pb-2.5 text-left text-[15px] font-medium uppercase tracking-[0.06em] text-[#111111]"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('custom-estimator')}
              className="mt-2 cursor-pointer rounded-full border border-[#1e1e1e] bg-[#111111] px-5 py-3 text-center text-[13px] font-medium uppercase tracking-[0.06em] text-[#f2f2f2]"
            >
              Custom Print Estimator
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
