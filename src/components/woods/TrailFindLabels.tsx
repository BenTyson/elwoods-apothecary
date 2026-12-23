'use client';

// The little cards that point out the teas and crystals set along the forest walk. The 3D
// scene works out where each find is on screen (forest/finds.tsx); this draws the cards.

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { trailFinds } from '@/data/shop/trail';
import { getBlend } from '@/data/shop/blends';
import { getCrystal } from '@/data/shop/crystals';
import type { FindAnchor } from './forest/finds';

function describe(kind: 'tea' | 'crystal', slug: string) {
  if (kind === 'tea') {
    const b = getBlend(slug);
    return b ? { name: b.name, line: b.tagline, href: `/tea/${b.slug}`, tag: 'A tea of ours', dot: b.label } : null;
  }
  const c = getCrystal(slug);
  return c ? { name: c.name, line: c.keywords.slice(0, 3).join(' · '), href: `/crystals/${c.slug}`, tag: 'A stone of ours', dot: c.colors[1] } : null;
}

export function TrailFindLabels({ anchors, hidden }: { anchors: React.MutableRefObject<FindAnchor[]>; hidden: boolean }) {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const hiddenRef = useRef(hidden);
  useEffect(() => {
    hiddenRef.current = hidden;
  }, [hidden]);

  useEffect(() => {
    let raf = 0;
    // card sizes, measured once: reading them every frame would make the browser lay the
    // page out again each time
    let sizes = new Map<number, [number, number]>();
    const onResize = () => (sizes = new Map());
    window.addEventListener('resize', onResize);
    const loop = () => {
      const W = window.innerWidth;
      refs.current.forEach((el, i) => {
        if (!el) return;
        const a = anchors.current[i];
        const o = a && !hiddenRef.current ? a.o : 0;
        if (o <= 0.002) {
          if (el.style.visibility !== 'hidden') {
            el.style.visibility = 'hidden';
            el.style.opacity = '0';
          }
          return;
        }
        el.style.visibility = 'visible';
        el.style.opacity = String(o);
        // the card sits up and out to the side of its find, away from the middle of the view,
        // kept on screen; the stem still points at the find
        const card = el.firstElementChild as HTMLElement | null;
        let sz = sizes.get(i);
        if (!sz && card) {
          sz = [card.offsetWidth, card.offsetHeight];
          if (sz[0] > 0) sizes.set(i, sz);
        }
        const [cw, ch] = sz ?? [220, 110];
        const side = trailFinds[i].side;
        const margin = 14;
        let left = side > 0 ? a.x + 26 : a.x - 26 - cw;
        left = Math.min(W - margin - cw, Math.max(margin, left));
        const top = Math.max(70, a.y - 26 - ch);
        el.style.transform = `translate3d(${a.x}px, ${a.y}px, 0)`;
        if (card) card.style.transform = `translate(${left - a.x}px, ${top - a.y + (1 - o) * 10}px)`;
        const stem = el.lastElementChild as HTMLElement | null;
        if (stem) {
          // from the find up to the card's nearest bottom corner
          const ex = Math.min(left + cw, Math.max(left, a.x)) - a.x + (a.x < left ? 6 : a.x > left + cw ? -6 : 0);
          const ey = top + ch - a.y;
          stem.style.width = `${Math.hypot(ex, ey)}px`;
          stem.style.transform = `rotate(${Math.atan2(ey, ex)}rad)`;
        }
        el.style.pointerEvents = o > 0.4 ? 'auto' : 'none';
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [anchors]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-label="Found along the trail">
      {trailFinds.map((f, i) => {
        const d = describe(f.kind, f.slug);
        if (!d) return null;
        return (
          <div
            key={i}
            ref={(n) => {
              refs.current[i] = n;
            }}
            className="trail-find absolute left-0 top-0"
            style={{ visibility: 'hidden', opacity: 0 }}
          >
            <Link href={d.href} className="trail-find-card">
              <span className="label-caps flex items-center gap-2 text-[0.62rem] text-woods-blue">
                <i className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: d.dot }} />
                {d.tag}
              </span>
              <span className="mt-1 block font-display text-[1.55rem] italic leading-none text-cream">{d.name}</span>
              <span className="mt-1.5 block text-[0.8rem] leading-snug text-cream/80">{d.line}</span>
              <span className="label-caps mt-2.5 block text-[0.6rem] text-cream/70">Take a closer look &rarr;</span>
            </Link>
            <span className="trail-find-stem" aria-hidden />
          </div>
        );
      })}
    </div>
  );
}
