'use client';

// The end of the trail: four arched portals that grow out of the clearing. Vines climb
// and close over each arch, leaves unfurl along them, and each holds a small living
// emblem. Hovering one tilts it toward you and calls the fireflies over.
import Link from 'next/link';
import { useRef, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { places, type Place } from '@/data/shop/places';
import { ArrowIcon } from './hud/icons';

export type Gather = { x: number; y: number; on: number };

// leaves along each arch: position (left/top) and the way each one points
const LEAVES: { style: CSSProperties; rot: number }[] = [
  { style: { left: 0, top: '84%' }, rot: -150 },
  { style: { left: 0, top: '66%' }, rot: -140 },
  { style: { left: 0, top: 'calc(50cqw + 8%)' }, rot: -130 },
  { style: { left: '14.6%', top: '14.6cqw' }, rot: -115 },
  { style: { left: '50%', top: 0 }, rot: -90 },
  { style: { left: '85.4%', top: '14.6cqw' }, rot: -65 },
  { style: { left: '100%', top: 'calc(50cqw + 14%)' }, rot: -50 },
  { style: { left: '100%', top: '58%' }, rot: -40 },
  { style: { left: '100%', top: '78%' }, rot: -30 },
];

export function Clearing({ on, gather }: { on: boolean; gather: React.MutableRefObject<Gather> }) {
  return (
    <div className="relative mt-6 grid w-full max-w-6xl grid-cols-2 gap-3 md:mt-14 md:grid-cols-4 md:gap-6">
      {places.map((p, i) => (
        <Portal key={p.key} place={p} index={i} on={on} gather={gather} />
      ))}
    </div>
  );
}

function Portal({ place, index, on, gather }: { place: Place; index: number; on: boolean; gather: React.MutableRefObject<Gather> }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const move = (e: RPointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width;
    const my = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${(mx * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(my * 100).toFixed(1)}%`);
    el.style.setProperty('--ry', `${((mx - 0.5) * 12).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - my) * 10).toFixed(2)}deg`);
  };
  const enter = () => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    gather.current = {
      x: ((r.left + r.width / 2) / window.innerWidth) * 2 - 1,
      y: -(((r.top + r.height * 0.4) / window.innerHeight) * 2 - 1),
      on: 1,
    };
  };
  const leave = () => {
    const el = ref.current;
    gather.current = { ...gather.current, on: 0 };
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };
  return (
    <Link
      ref={ref}
      href={place.href}
      className={`portal group ${on ? 'is-on' : ''}`}
      style={{ '--i': index } as CSSProperties}
      onPointerMove={move}
      onPointerEnter={enter}
      onPointerLeave={leave}
      onFocus={enter}
      onBlur={leave}
    >
      <span className="portal-inner">
        <span className="portal-light" aria-hidden />
        <Emblem kind={place.key} />
        <span className="portal-name">{place.name.replace('The ', '')}</span>
        <span className="mt-2 hidden min-h-[2.6em] text-sm leading-snug text-cream/70 md:block">{place.line}</span>
        <span className="portal-cta mt-auto flex items-center gap-2 whitespace-nowrap pt-4 label-caps text-woods-blue">
          {place.label}
          <ArrowIcon className="hidden h-3 w-6 transition-transform duration-500 group-hover:translate-x-1 md:block" />
        </span>
      </span>
      {/* the vine: two stems climb the sides, then close over the arch */}
      <span className="vine-side left-0" aria-hidden />
      <span className="vine-side right-0" aria-hidden />
      <svg className="vine-arch" viewBox="0 0 200 100" aria-hidden>
        <path d="M1 100 A99 99 0 0 1 100 1" pathLength={1} />
        <path d="M199 100 A99 99 0 0 0 100 1" pathLength={1} />
      </svg>
      {LEAVES.map((l, k) => (
        <span key={k} className="vine-leaf" style={{ ...l.style, '--k': k, '--rot': `${l.rot}deg` } as CSSProperties} aria-hidden>
          <svg viewBox="0 0 20 12">
            <path d="M1 6C5 0 14 0 19 6 14 12 5 12 1 6z" />
            <path d="M2 6h15" className="vein" />
          </svg>
        </span>
      ))}
    </Link>
  );
}

/* ------------------------------------------------------------------------ */
/* Living emblems                                                            */
/* ------------------------------------------------------------------------ */

function Emblem({ kind }: { kind: Place['key'] }) {
  const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <span className={`emblem emblem-${kind}`} aria-hidden>
      {kind === 'tea' && (
        <svg viewBox="0 0 64 64">
          <g {...line}>
            <path className="steam s1" d="M25 25c-3-4 3-6 0-11" />
            <path className="steam s2" d="M32 25c-3-4 3-6 0-11" />
            <path className="steam s3" d="M39 25c-3-4 3-6 0-11" />
            <path d="M14 30h30v5a15 15 0 0 1-30 0z" fill="rgba(226,173,98,.12)" />
            <path d="M44 33c7 0 7 10 0 10" />
            <path d="M10 52h40" />
            <g className="tea-leaf">
              <path d="M45 16c4-6 11-6 13-5-1 6-7 10-13 5zM45 16l8-3" />
            </g>
          </g>
        </svg>
      )}
      {kind === 'crystals' && (
        <svg viewBox="0 0 64 64">
          <defs>
            <linearGradient id="xtal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#c9b6f0" stopOpacity=".55" />
              <stop offset="1" stopColor="#9cc7ea" stopOpacity=".15" />
            </linearGradient>
            <clipPath id="xtal-clip">
              <path d="M27 54l-6-24 9-18 9 18-6 24zM39 54l3-14 7-8 6 10-5 12zM13 54l1-9 6-6 4 7-2 8z" />
            </clipPath>
          </defs>
          <path d="M27 54l-6-24 9-18 9 18-6 24zM39 54l3-14 7-8 6 10-5 12zM13 54l1-9 6-6 4 7-2 8z" fill="url(#xtal)" />
          <g clipPath="url(#xtal-clip)">
            <rect className="glint" x="-30" y="0" width="14" height="64" fill="rgba(255,255,255,.55)" transform="skewX(-20)" />
          </g>
          <g {...line}>
            <path d="M27 54l-6-24 9-18 9 18-6 24z" />
            <path d="M21 30h18M30 12v42" opacity=".5" />
            <path d="M39 54l3-14 7-8 6 10-5 12z" />
            <path d="M13 54l1-9 6-6 4 7" />
            <path d="M8 54h50" />
          </g>
          <path className="spark k1" d="M48 11l1 4 4 1-4 1-1 4-1-4-4-1 4-1z" fill="currentColor" />
          <path className="spark k2" d="M14 17l.8 3 3 .8-3 .8-.8 3-.8-3-3-.8 3-.8z" fill="currentColor" />
          <path className="spark k3" d="M56 30l.6 2 2 .6-2 .6-.6 2-.6-2-2-.6 2-.6z" fill="currentColor" />
        </svg>
      )}
      {kind === 'apothecary' && (
        <svg viewBox="0 0 64 64">
          <defs>
            <clipPath id="jar-clip">
              <path d="M20 22c0-2 2-4 4-4h16c2 0 4 2 4 4v28a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" />
            </clipPath>
          </defs>
          <g clipPath="url(#jar-clip)">
            <path className="tonic" d="M0 36c6-3 10-3 16 0s10 3 16 0 10-3 16 0 10 3 16 0 10-3 16 0v30H0z" fill="rgba(156,199,234,.28)" />
            <circle className="bubble b1" cx="27" cy="50" r="1.3" fill="currentColor" />
            <circle className="bubble b2" cx="35" cy="52" r="1" fill="currentColor" />
            <circle className="bubble b3" cx="31" cy="51" r="0.8" fill="currentColor" />
          </g>
          <g {...line}>
            <path d="M22 18h20M24 18v-5h16v5" />
            <path d="M20 22c0-2 2-4 4-4h16c2 0 4 2 4 4v28a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" />
            <path className="sprig" d="M32 44c-5-3-6-8-1-12 4 4 4 9 1 12zM32 44v-9" />
          </g>
        </svg>
      )}
      {kind === 'roots' && (
        <svg viewBox="0 0 64 64">
          <g {...line}>
            <path d="M6 30h52" opacity=".6" />
            <path className="sprout" d="M32 30V14M32 14c-6-1-9-6-8-10 5 1 8 5 8 10 0-5 3-9 8-10 1 4-2 9-8 10" />
            <path d="M32 30c-2 6-8 9-14 12M32 30c2 6 8 9 14 12M32 30c0 8-2 14 0 22M18 42c-4 2-6 6-8 10M46 42c4 2 6 6 8 10" />
          </g>
          {/* light running along the roots */}
          <g fill="none" stroke="#9cc7ea" strokeWidth="1.8" strokeLinecap="round">
            <path className="pulse p1" d="M32 30c-2 6-8 9-14 12c-4 2-6 6-8 10" pathLength={1} />
            <path className="pulse p2" d="M32 30c2 6 8 9 14 12c4 2 6 6 8 10" pathLength={1} />
            <path className="pulse p3" d="M32 30c0 8-2 14 0 22" pathLength={1} />
          </g>
          <circle cx="10" cy="52" r="1.6" fill="currentColor" />
          <circle cx="54" cy="52" r="1.6" fill="currentColor" />
          <circle cx="32" cy="52" r="1.6" fill="currentColor" />
        </svg>
      )}
    </span>
  );
}
