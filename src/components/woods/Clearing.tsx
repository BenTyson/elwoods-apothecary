'use client';

// The end of the trail: signposts for the four places that stand in the clearing.
import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import type { ClearingState } from './forest/places3d';
import { places, type Place } from '@/data/shop/places';
import { ArrowIcon } from './hud/icons';

export type Gather = { x: number; y: number; on: number };

/**
 * Signposts for the four places standing in the clearing (forest/places3d.tsx). Each card
 * hangs above its place on a fine line; on a phone they sit in a row along the bottom and
 * the lines reach up to the places. Hovering one lights its place and calls the fireflies.
 */
export function Clearing({
  on,
  gather,
  state,
}: {
  on: boolean;
  gather: React.MutableRefObject<Gather>;
  state: React.MutableRefObject<ClearingState>;
}) {
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);
  const stems = useRef<(HTMLSpanElement | null)[]>([]);
  const onRef = useRef(on);
  useEffect(() => {
    onRef.current = on;
  }, [on]);

  useEffect(() => {
    let raf = 0;
    // card sizes, measured once (and again after a resize), not every frame
    let sizes: [number, number][] = [];
    const onResize = () => (sizes = []);
    window.addEventListener('resize', onResize);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!onRef.current) return;
      const W = window.innerWidth,
        H = window.innerHeight;
      const narrow = W / H < 0.9;
      const boxes = places.map((_, i) => {
        const el = cards.current[i];
        const a = state.current.anchors[i];
        if (!sizes[i] && el && el.offsetWidth > 0) sizes[i] = [el.offsetWidth, el.offsetHeight];
        const [w, h] = sizes[i] ?? [200, 120];
        return { i, el, a, w, h, x: 0, y: 0 };
      });
      if (boxes.some((b) => !b.el || !b.a)) return;
      if (narrow) {
        // a row along the bottom, in the same left-to-right order as the places
        const gap = 6;
        const order = [...boxes].sort((p, q) => p.a!.x - q.a!.x);
        const total = order.reduce((s, b) => s + b.w, 0) + gap * (order.length - 1);
        let x = (W - total) / 2;
        const y = H - 86 - Math.max(...order.map((b) => b.h));
        for (const b of order) {
          b.x = x;
          b.y = y;
          x += b.w + gap;
        }
      } else {
        // above each place, nudged apart where two would overlap
        for (const b of boxes) {
          b.x = b.a!.x - b.w / 2;
          b.y = b.a!.y - 34 - b.h;
        }
        const order = [...boxes].sort((p, q) => p.x - q.x);
        for (let pass = 0; pass < 4; pass++) {
          for (let k = 1; k < order.length; k++) {
            const p = order[k - 1],
              q = order[k];
            const over = p.x + p.w + 12 - q.x;
            const vert = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y);
            if (over > 0 && vert > 0) {
              p.x -= over / 2;
              q.x += over / 2;
            }
          }
        }
        for (const b of boxes) {
          b.x = Math.min(W - 16 - b.w, Math.max(16, b.x));
          b.y = Math.min(H - 120 - b.h, Math.max(150, b.y));
        }
      }
      for (const b of boxes) {
        b.el!.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
        const stem = stems.current[b.i];
        if (!stem) continue;
        // from the place up (or down) to the nearest point on its card
        const ax = b.a!.x,
          ay = b.a!.y;
        const ex = Math.min(b.x + b.w - 18, Math.max(b.x + 18, ax));
        const ey = ay < b.y ? b.y : b.y + b.h;
        const dx = ex - ax,
          dy = ey - ay;
        stem.style.transform = `translate3d(${ax}px, ${ay}px, 0) rotate(${Math.atan2(dy, dx)}rad)`;
        stem.style.width = `${Math.hypot(dx, dy)}px`;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [state]);

  const enter = (i: number) => {
    state.current.hover = i;
    const a = state.current.anchors[i];
    if (a) gather.current = { x: (a.x / window.innerWidth) * 2 - 1, y: -((a.y / window.innerHeight) * 2 - 1) + 0.15, on: 1 };
  };
  const leave = (i: number) => {
    if (state.current.hover === i) state.current.hover = -1;
    gather.current = { ...gather.current, on: 0 };
  };

  return (
    <div className={`place-signs pointer-events-none absolute inset-0 ${on ? 'is-on' : ''}`}>
      {places.map((p, i) => (
        <span
          key={`s${p.key}`}
          ref={(n) => {
            stems.current[i] = n;
          }}
          className="place-stem"
          style={{ '--i': i } as CSSProperties}
          aria-hidden
        />
      ))}
      {places.map((p, i) => (
        <Link
          key={p.key}
          ref={(n) => {
            cards.current[i] = n;
          }}
          href={p.href}
          className="place-sign group"
          style={{ '--i': i } as CSSProperties}
          onPointerEnter={() => enter(i)}
          onPointerLeave={() => leave(i)}
          onFocus={() => enter(i)}
          onBlur={() => leave(i)}
        >
          <span className="place-sign-inner">
            <Emblem kind={p.key} />
            <span className="place-sign-name">{p.name.replace('The ', '')}</span>
            <span className="place-sign-line">{p.line}</span>
            <span className="place-sign-cta label-caps">
              {p.label}
              <ArrowIcon className="hidden h-3 w-6 transition-transform duration-500 group-hover:translate-x-1 md:inline-block" />
            </span>
          </span>
        </Link>
      ))}
    </div>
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
