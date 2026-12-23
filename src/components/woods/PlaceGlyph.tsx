import type { Place } from '@/data/shop/places';

export function PlaceGlyph({ place, className }: { place: Place['key']; className?: string }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (place === 'tea')
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <g {...common}>
          <path d="M14 30h30v5a15 15 0 0 1-30 0z" />
          <path d="M44 33c7 0 7 10 0 10" />
          <path d="M10 52h40" />
          <path d="M24 24c-3-4 3-6 0-11M31 24c-3-4 3-6 0-11M38 24c-3-4 3-6 0-11" opacity=".7" />
          <path d="M45 16c4-6 11-6 13-5-1 6-7 10-13 5zM45 16l8-3" />
        </g>
      </svg>
    );
  if (place === 'crystals')
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <g {...common}>
          <path d="M27 54l-6-24 9-18 9 18-6 24z" />
          <path d="M21 30h18M30 12v42" opacity=".5" />
          <path d="M39 54l3-14 7-8 6 10-5 12z" />
          <path d="M13 54l1-9 6-6 4 7" />
          <path d="M8 54h50" />
          <path d="M48 14v6M45 17h6M14 20v4M12 22h4" opacity=".7" />
        </g>
      </svg>
    );
  if (place === 'apothecary')
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <g {...common}>
          <path d="M22 18h20M24 18v-5h16v5" />
          <path d="M20 22c0-2 2-4 4-4h16c2 0 4 2 4 4v28a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" />
          <path d="M20 30h24M20 46h24" opacity=".6" />
          <path d="M32 44c-5-3-6-8-1-12 4 4 4 9 1 12zM32 44v-9" />
        </g>
      </svg>
    );
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <g {...common}>
        <path d="M6 30h52" opacity=".6" />
        <path d="M32 30V14M32 14c-6-1-9-6-8-10 5 1 8 5 8 10 0-5 3-9 8-10 1 4-2 9-8 10" />
        <path d="M32 30c-2 6-8 9-14 12M32 30c2 6 8 9 14 12M32 30c0 8-2 14 0 22M18 42c-4 2-6 6-8 10M46 42c4 2 6 6 8 10" />
        <circle cx="10" cy="52" r="1.6" fill="currentColor" />
        <circle cx="54" cy="52" r="1.6" fill="currentColor" />
        <circle cx="32" cy="52" r="1.6" fill="currentColor" />
        <path d="M10 52c8 4 14 4 22 0s14-4 22 0" strokeDasharray="1.5 3" opacity=".8" />
      </g>
    </svg>
  );
}
