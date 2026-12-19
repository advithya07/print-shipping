export function BrandMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <rect x="2" y="4" width="24" height="4.5" fill="currentColor" />
      <rect x="6" y="11.75" width="16" height="4.5" fill="currentColor" opacity="0.62" />
      <rect x="10" y="19.5" width="8" height="4.5" fill="currentColor" opacity="0.34" />
    </svg>
  );
}

export function LayerGeometryIcon() {
  return (
    <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-8 h-8" aria-hidden="true">
      <rect x="5" y="7" width="26" height="5" />
      <rect x="8" y="15.5" width="20" height="5" />
      <rect x="11" y="24" width="14" height="5" />
    </svg>
  );
}

export function BatchGeometryIcon() {
  return (
    <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-8 h-8" aria-hidden="true">
      <circle cx="12" cy="12" r="5" />
      <circle cx="24" cy="12" r="5" />
      <circle cx="12" cy="24" r="5" />
      <rect x="19" y="19" width="10" height="10" />
    </svg>
  );
}

export function RepairGeometryIcon() {
  return (
    <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-8 h-8" aria-hidden="true">
      <polygon points="18,4 31,11.5 31,24.5 18,32 5,24.5 5,11.5" />
      <line x1="18" y1="4" x2="18" y2="32" />
      <line x1="5" y1="11.5" x2="31" y2="24.5" />
    </svg>
  );
}
