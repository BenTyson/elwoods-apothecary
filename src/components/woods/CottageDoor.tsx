'use client';

// The end of the trail: the cottage, and the way in. Outside, a word and a lantern-lit
// "Step inside"; the walk up to the door and through it happens in the forest scene
// (Driver in forest/ForestScene.tsx), and as you pass through, warm light fills the view.
// Inside, the room is the scene: you stand by the door looking at the old tree, and turn
// to any of the six walls round it (tap, swipe, drag or the arrow keys); each opens its section.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { outbound } from '@/data/shop/links';
import type { EntryState } from './forest/cottage';
import { Emblem, type Gather } from './Emblem';
import { Wordmark } from './Wordmark';

/** The six walls round the old tree, in the cottage's own order (wall 0 to 5, turning right). */
const walls = [
  { key: 'plants', name: 'Plants', short: 'Plants', line: 'Living green things, potted and hung in the window light. Coming soon.', href: null, cta: '' },
  { key: 'clothes', name: 'Vintage & Upcycled Clothes', short: 'Vintage', line: 'Our vintage and upcycled pieces, mended and made new, live on Depop and Vinted.', href: null, cta: '' },
  { key: 'tea', name: 'Teas', short: 'Teas', line: 'Small-batch blends and big jars of loose leaf, kept by the hearth and steeped slowly.', href: '/tea', cta: 'Browse our teas' },
  { key: 'roots', name: 'Herbarium', short: 'Herbarium', line: 'Old botanical plates, well-thumbed books, and the Wood Wide Web: every plant, every root.', href: '/roots', cta: 'Walk the Wood Wide Web' },
  { key: 'apothecary', name: 'Apothecary', short: 'Apothecary', line: 'A hundred little drawers of remedies, tinctures and the old ways.', href: '/browse', cta: 'Open the apothecary' },
  { key: 'crystals', name: 'Crystals', short: 'Crystals', line: 'Raw stones, towers and spheres older than stories, catching the candlelight.', href: '/crystals', cta: 'See the crystals' },
] as const;

export function CottageDoor({
  on,
  entry,
  gather,
}: {
  on: boolean;
  entry: React.MutableRefObject<EntryState>;
  gather: React.MutableRefObject<Gather>;
}) {
  const warm = useRef<HTMLDivElement>(null);
  const outside = useRef<HTMLDivElement>(null);
  const [going, setGoing] = useState(false);
  const [inside, setInside] = useState(false);
  const [view, setView] = useState(-1);
  const turn = (v: number) => {
    entry.current.view = v;
    setView(v);
  };

  // leaving the end of the trail (scrolling back up) takes you back outside
  useEffect(() => {
    if (!on) {
      entry.current.target = 0;
      entry.current.view = -1;
      setView(-1);
      setGoing(false);
    }
  }, [on, entry]);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const k = entry.current.k;
      const s = (a: number, b: number, x: number) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
      };
      // a warm flash as you pass the door, which clears to show the room
      if (warm.current) warm.current.style.opacity = String(s(0.7, 0.88, k) * (1 - s(0.9, 1.0, k)) * 0.9);
      if (outside.current) outside.current.style.opacity = String(1 - s(0.0, 0.18, k));
      const nowIn = k > 0.985;
      setInside((prev) => (prev !== nowIn ? nowIn : prev));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [entry]);

  const goIn = () => {
    entry.current.target = 1;
    gather.current = { ...gather.current, on: 0 };
    setGoing(true);
  };
  const goOut = () => {
    entry.current.target = 0;
    turn(-1);
    setGoing(false);
  };
  const step = (dir: number) => turn(((view < 0 ? 4 : view) + (view < 0 ? (dir > 0 ? 1 : -1) : dir) + 6) % 6);

  // inside: arrows turn, Escape steps back
  useEffect(() => {
    if (!inside) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Escape') (view < 0 ? goOut : () => turn(-1))();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // inside: tap a wall to turn to it, or drag / swipe to turn round the tree
  const press = useRef<{ x: number; y: number; t: number } | null>(null);
  const down = (e: React.PointerEvent) => (press.current = { x: e.clientX, y: e.clientY, t: performance.now() });
  const up = (e: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return step(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, dy) < 8 && entry.current.pick) {
      const hit = entry.current.pick((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      if (hit >= 0 && hit !== view) turn(hit);
    }
  };
  const W = view >= 0 ? walls[view] : null;
  useEffect(() => {
    // for checking each wall while developing
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __turn?: (v: number) => void }).__turn = turn;
  });
  // the fireflies drift to the lantern you are reaching for
  const callFireflies = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    gather.current = { x: ((r.left + r.width / 2) / window.innerWidth) * 2 - 1, y: -(((r.top + r.height / 2) / window.innerHeight) * 2 - 1) + 0.2, on: 1 };
  };
  const release = () => (gather.current = { ...gather.current, on: 0 });

  return (
    <div className={`absolute inset-0 ${on ? 'is-on' : 'pointer-events-none'}`}>
      <div ref={outside} className="absolute inset-0">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,12,9,0.55),rgba(6,12,9,0.08)_30%,transparent_58%,rgba(6,12,9,0.6))]" />
        <div className="pointer-events-none absolute inset-x-0 top-[5.5rem] flex flex-col items-center px-4 md:top-[6.5rem]">
          <p className="cottage-in label-caps text-cream/85 text-shadow-soft">At the end of the trail</p>
          <h2 className="cottage-in d1 mt-2 text-center font-display text-[2rem] italic leading-tight text-cream text-shadow-strong md:mt-3 md:text-6xl">
            Someone left the lantern lit.
          </h2>
        </div>
        <div className={`absolute inset-x-0 bottom-20 flex flex-col items-center gap-5 px-4 md:bottom-24 ${going ? 'pointer-events-none' : ''}`}>
          <button
            type="button"
            className="cottage-in d2 step-inside"
            aria-label="Enter El Woods"
            onClick={goIn}
            onPointerEnter={callFireflies}
            onPointerLeave={release}
            tabIndex={on ? 0 : -1}
          >
            <svg className="lantern" viewBox="0 0 22 30" aria-hidden>
              <path d="M7 4h8M11 1v3M5 8h12l-1 16H6z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
              <path className="flame" d="M11 12c2.5 3 2.5 6 0 8-2.5-2-2.5-5 0-8z" fill="currentColor" />
              <path d="M4 27h14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
            <span className="enter-word">Enter</span>
            <Wordmark className="enter-mark" title="El Woods" />
            <span className="enter-spark s1" aria-hidden />
            <span className="enter-spark s2" aria-hidden />
            <span className="enter-spark s3" aria-hidden />
          </button>
        </div>
        <p className="cottage-in d3 absolute inset-x-0 bottom-7 px-4 text-center text-sm text-cream/85 text-shadow-strong md:bottom-8">
          Looking for the wardrobe? Our vintage lives on{' '}
          <a className="text-woods-blue underline decoration-woods-blue/40 underline-offset-4 hover:text-cream" href={outbound.depop.href} target="_blank" rel="noreferrer">
            Depop
          </a>{' '}
          and{' '}
          <a className="text-woods-blue underline decoration-woods-blue/40 underline-offset-4 hover:text-cream" href={outbound.vinted.href} target="_blank" rel="noreferrer">
            Vinted
          </a>
          .
        </p>
      </div>

      {/* passing through the door: the warm inside fills the view */}
      <div ref={warm} className="warm-light" />

      {/* inside: the room is the scene itself; this is only what you need to find your way round it */}
      <div className={`inside-ui absolute inset-0 ${inside ? 'is-in' : 'pointer-events-none'}`} aria-hidden={!inside}>
        <div className="absolute inset-0" onPointerDown={down} onPointerUp={up} style={{ touchAction: 'pan-y' }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(20,10,4,0.5),transparent_26%,transparent_62%,rgba(20,10,4,0.72))]" />

        {!W && (
          <div className="pointer-events-none absolute inset-x-0 top-[5.2rem] flex flex-col items-center px-4 text-center md:top-[6rem]">
            <p className="inside-fade label-caps text-[#f3d9a8]/90 text-shadow-soft">Come in, warm your hands</p>
            <h2 className="inside-fade d1 mt-2 font-display text-[2rem] italic leading-tight text-[#fbeedb] text-shadow-strong md:text-6xl">Every wall holds something.</h2>
          </div>
        )}

        {W ? (
          <>
            <button type="button" className="turn-btn left-2 md:left-6" aria-label={`Turn to ${walls[(view + 5) % 6].name}`} onClick={() => step(-1)} tabIndex={inside ? 0 : -1}>
              <span aria-hidden>&lsaquo;</span>
              <small>{walls[(view + 5) % 6].short}</small>
            </button>
            <button type="button" className="turn-btn right-2 md:right-6" aria-label={`Turn to ${walls[(view + 1) % 6].name}`} onClick={() => step(1)} tabIndex={inside ? 0 : -1}>
              <span aria-hidden>&rsaquo;</span>
              <small>{walls[(view + 1) % 6].short}</small>
            </button>
            <div key={`p${view}`} className="inside-fade d2 absolute inset-x-3 bottom-4 mx-auto flex max-w-3xl flex-col items-center gap-2 md:bottom-7">
              <div className="wall-card w-full">
                <div className="flex flex-col items-center md:flex-1 md:items-start">
                  <div className="flex items-center gap-2.5">
                    <RoomMark kind={W.key} />
                    <h2 className="font-display text-[1.7rem] italic leading-none text-[#fbeedb] md:text-[2rem]">{W.name}</h2>
                  </div>
                  <p className="wall-line">{W.line}</p>
                </div>
                <div className="mt-3 flex shrink-0 flex-wrap items-center justify-center gap-2.5 md:mt-0">
                  {W.key === 'clothes' ? (
                    <>
                      <a className="wall-go" href={outbound.depop.href} target="_blank" rel="noreferrer" tabIndex={inside ? 0 : -1}>
                        Our Depop
                      </a>
                      <a className="wall-go" href={outbound.vinted.href} target="_blank" rel="noreferrer" tabIndex={inside ? 0 : -1}>
                        Our Vinted
                      </a>
                    </>
                  ) : W.href ? (
                    <Link className="wall-go" href={W.href} tabIndex={inside ? 0 : -1}>
                      {W.cta}
                    </Link>
                  ) : (
                    <span className="wall-soon">Growing soon</span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-center gap-6">
                <button type="button" className="wall-back text-shadow-strong" onClick={() => turn(-1)} tabIndex={inside ? 0 : -1}>
                  Back to the tree
                </button>
                <button type="button" className="wall-back text-shadow-strong" onClick={goOut} tabIndex={inside ? 0 : -1}>
                  Step outside
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="inside-fade d2 absolute inset-x-0 bottom-6 flex flex-col items-center gap-4 px-3 md:bottom-10">
            <p className="text-center text-sm text-[#f6e6cc]/85 text-shadow-strong">Tap a wall, or turn round the tree.</p>
            <div className="flex max-w-3xl flex-wrap justify-center gap-2">
              {walls.map((w, i) => (
                <button key={w.key} type="button" className="wall-chip" onClick={() => turn(i)} tabIndex={inside ? 0 : -1}>
                  {w.short}
                </button>
              ))}
            </div>
            <button type="button" onClick={goOut} className="wall-back" tabIndex={inside ? 0 : -1}>
              &larr; Step back outside
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RoomMark({ kind }: { kind: (typeof walls)[number]['key'] }) {
  if (kind === 'tea' || kind === 'crystals' || kind === 'apothecary' || kind === 'roots') return <Emblem kind={kind} />;
  const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <span className="emblem" aria-hidden>
      <svg viewBox="0 0 64 64">
        {kind === 'plants' ? (
          <g {...line}>
            <path className="sprig" d="M32 40c-9-2-13-9-11-17 8 1 12 8 11 17zM32 40c8-3 11-10 8-17-7 2-10 9-8 17zM32 40V22" />
            <path d="M20 40h24l-3 14H23z" fill="rgba(226,173,98,.12)" />
          </g>
        ) : (
          <g {...line}>
            <path d="M32 16a4 4 0 1 1 4 4c-2 0-4 1-4 3v3" />
            <path d="M32 26L10 42c-2 2-1 4 2 4h40c3 0 4-2 2-4z" />
          </g>
        )}
      </svg>
    </span>
  );
}
