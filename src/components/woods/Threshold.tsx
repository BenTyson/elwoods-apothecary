'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { Wordmark } from './Wordmark';
import { useWoodsTime } from '@/lib/use-woods-time';
import { useWoods, timeAtDepth } from '@/lib/woods-store';
import { ambience } from '@/lib/ambience';
import { outbound } from '@/data/shop/links';
import { Clearing, type Gather } from './Clearing';
import { TrailFindLabels } from './TrailFindLabels';
import type { FindAnchor } from './forest/finds';
import type { ClearingState } from './forest/places3d';

const ForestCanvas = dynamic(() => import('./forest/ForestScene'), { ssr: false });

// Story beats: [fade-in start, fully in, start fade-out, gone]. The gaps between them are
// where the cards for the teas and crystals along the trail appear (data/shop/trail.ts).
const beats: { id: string; win: [number, number, number, number] }[] = [
  { id: 'intro', win: [-1, -1, 0.04, 0.1] },
  { id: 'b1', win: [0.1, 0.13, 0.18, 0.21] },
  { id: 'b2', win: [0.25, 0.28, 0.34, 0.37] },
  { id: 'b3', win: [0.42, 0.45, 0.5, 0.53] },
  { id: 'b4', win: [0.6, 0.63, 0.7, 0.73] },
  { id: 'clearing', win: [0.86, 0.93, 2, 3] },
];

function beatOpacity(p: number, [a, b, c, d]: [number, number, number, number]) {
  if (p <= a || p >= d) return 0;
  if (p < b) return (p - a) / (b - a);
  if (p > c) return 1 - (p - c) / (d - c);
  return 1;
}

export function Threshold() {
  const wrap = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const gather = useRef<Gather>({ x: 0, y: 0, on: 0 });
  const findAnchors = useRef<FindAnchor[]>([]);
  const clearingState = useRef<ClearingState>({ anchors: [], hover: -1 });
  const beatRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hintRef = useRef<HTMLDivElement>(null);
  const { winter, ready } = useWoodsTime();
  const [entered, setEntered] = useState(false);
  const [quality, setQuality] = useState<'high' | 'low'>('high');
  const [clearingOn, setClearingOn] = useState(false);
  // when the clearing appeared (0 while it is not showing), read by the gate at the end of the trail
  const clearingAt = useRef(0);
  // whether the visitor has scrolled on past the clearing, and how far they have pushed
  const gate = useRef({ released: false, push: 0 });

  useEffect(() => {
    const small = window.matchMedia('(max-width: 768px)').matches;
    const weak = (navigator.hardwareConcurrency ?? 8) <= 4;
    if (small || weak) setQuality('low');
    const id = window.setTimeout(() => setEntered(true), 300);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    let raf = 0;
    let lastY = window.scrollY;
    const loop = () => {
      const el = wrap.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const total = el.offsetHeight - window.innerHeight;
        const p = Math.min(1, Math.max(0, -rect.top / total));
        progress.current = p;
        for (const b of beats) {
          const node = beatRefs.current[b.id];
          if (!node) continue;
          const o = beatOpacity(p, b.win);
          node.style.opacity = String(o);
          node.style.transform = `translateY(${(1 - o) * 18}px)`;
          node.style.filter = o < 0.999 ? `blur(${(1 - o) * 8}px)` : 'none';
          node.style.visibility = o <= 0.001 ? 'hidden' : 'visible';
          const halo = beatRefs.current[`${b.id}-halo`];
          if (halo) {
            halo.style.opacity = String(o);
            halo.style.visibility = o <= 0.001 ? 'hidden' : 'visible';
          }
        }
        if (hintRef.current) hintRef.current.style.opacity = String(Math.max(0, 1 - p * 18));
        const wt = timeAtDepth(p);
        if (useWoods.getState().walkTime !== wt) useWoods.getState().setWalkTime(wt);
        // the creek crosses the trail at about 78% of the walk
        const creek = Math.abs(p - 0.776) < 0.07;
        if (useWoods.getState().walkCreek !== creek) useWoods.getState().setWalkCreek(creek);
        const on = p > 0.88;
        if (on && !clearingAt.current) clearingAt.current = performance.now();
        if (!on) {
          clearingAt.current = 0;
          gate.current = { released: false, push: 0 };
        }
        // held in the clearing: a fling or the scrollbar carried the page past, so bring it back
        if (on && !gate.current.released && rect.bottom < window.innerHeight - 1) {
          window.scrollTo({ top: el.offsetTop + total, behavior: 'instant' });
        }
        setClearingOn((prev) => (prev !== on ? on : prev));
      }
      const y = window.scrollY;
      if (Math.abs(y - lastY) > 2 && useWoods.getState().sound) ambience().step(Math.min(1, Math.abs(y - lastY) / 30));
      lastY = y;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      useWoods.getState().setWalkTime(null);
    };
  }, []);

  // On arrival the walk begins by itself, barely moving at first, then an unhurried stroll.
  // The visitor takes over the moment they scroll, touch or press a key.
  useEffect(() => {
    if (!entered || !ready) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = wrap.current;
    if (!el || window.scrollY > el.offsetTop + 20) return;
    let raf = 0;
    let stopped = false;
    let pos = window.scrollY;
    let last = performance.now();
    const t0 = last + 1600; // let the woods fade in first
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    events.forEach((e) => window.addEventListener(e, stop, { passive: true, once: true }));
    const tick = (now: number) => {
      if (stopped) return;
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      // someone else moved the page (scrollbar, a link): hand it back
      if (Math.abs(window.scrollY - Math.round(pos)) > 30) return stop();
      const t = Math.max(0, (now - t0) / 1000);
      const ramp = Math.min(1, t / 14);
      const speed = window.innerHeight * 0.05 * ramp * ramp * (3 - 2 * ramp); // px per second
      const total = el.offsetHeight - window.innerHeight;
      pos = Math.min(pos + speed * dt, el.offsetTop + total * 0.97);
      window.scrollTo({ top: Math.round(pos), behavior: 'instant' });
      if (pos >= el.offsetTop + total * 0.97) return stop();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      stop();
      events.forEach((e) => window.removeEventListener(e, stop));
    };
  }, [entered, ready]);

  // The end of the trail holds you in the clearing. The page will not scroll on past it
  // until the signposts for the four places are all in, and then only once you keep scrolling with
  // intent, so a quick fling down the trail lands you in the clearing instead of past it.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const SETTLE_MS = 2800; // the signposts for the places have all faded in by about 2 s
    let touchY = 0;
    // a push only counts toward moving on if it is a fresh gesture begun after the portals
    // are in, not the tail of the fling that brought you here
    let lastPush = 0;
    let freshGesture = false;
    const endY = () => el.offsetTop + el.offsetHeight - window.innerHeight;
    const settled = () => clearingAt.current > 0 && performance.now() - clearingAt.current > SETTLE_MS;
    // a push down of this many pixels: should it be held back?
    const hold = (amount: number) => {
      const g = gate.current;
      if (!clearingAt.current || g.released || amount <= 0) return false;
      const end = endY();
      if (window.scrollY + amount <= end) return false;
      // this push would carry the page past the clearing: stop it at the end of the trail
      if (window.scrollY < end - 1) {
        window.scrollTo({ top: end, behavior: 'instant' });
        return true;
      }
      const now = performance.now();
      if (now - lastPush > 350) freshGesture = settled();
      lastPush = now;
      if (freshGesture) {
        g.push += amount;
        if (g.push > window.innerHeight * 0.45) {
          g.released = true;
          return false;
        }
      }
      return true;
    };
    const onWheel = (e: WheelEvent) => {
      if (hold(e.deltaY * (e.deltaMode === 1 ? 32 : 1))) e.preventDefault();
    };
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? touchY;
      const dy = touchY - y;
      touchY = y;
      if (hold(dy * 2) && e.cancelable) e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if (!['ArrowDown', 'PageDown', 'End', ' '].includes(e.key)) return;
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable]')) return;
      if (hold(window.innerHeight * 0.9)) e.preventDefault();
    };
    const onScroll = () => {
      if (clearingAt.current && !gate.current.released && window.scrollY > endY() + 1) window.scrollTo({ top: endY(), behavior: 'instant' });
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const skip = () => {
    const el = wrap.current;
    if (!el) return;
    const total = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: el.offsetTop + total * 0.97, behavior: 'smooth' });
  };

  return (
    <div ref={wrap} className="relative" style={{ height: '1000vh' }}>
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#0b1510]">
        {ready && <ForestCanvas progress={progress} gather={gather} finds={findAnchors} clearing={clearingState} winter={winter} quality={quality} />}

        {/* atmosphere layers */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(4,8,6,0.55)_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/35 to-transparent" />
        <div
          className={`pointer-events-none absolute inset-0 bg-[#0b1510] transition-opacity duration-[2400ms] ease-out ${entered && ready ? 'opacity-0' : 'opacity-100'}`}
        />

        {/* Teas and crystals along the trail */}
        <TrailFindLabels anchors={findAnchors} hidden={clearingOn} />

        {/* Intro */}
        <div ref={(n) => { beatRefs.current.intro = n; }} className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <div aria-hidden className={`pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_38%_at_center,rgba(4,10,7,0.42),transparent_72%)] transition-opacity duration-[2000ms] ${entered ? 'opacity-100' : 'opacity-0'}`} />
          <p className={`relative label-caps text-cream/80 text-shadow-soft transition-all delay-700 duration-[1800ms] ${entered ? 'opacity-100' : 'opacity-0 translate-y-3'}`}>
            Tea &middot; Crystals &middot; Apothecary
          </p>
          <h1 className="sr-only">El Woods</h1>
          <div className={`wordmark-reveal relative mt-5 w-[min(84vw,760px)] text-cream ${entered ? 'is-in' : ''}`}>
            <Wordmark className="h-auto w-full drop-shadow-[0_6px_30px_rgba(0,0,0,0.45)]" />
          </div>
          <p
            className={`relative mt-7 font-display text-2xl italic text-cream/95 text-shadow-soft transition-all delay-[1600ms] duration-[1800ms] md:text-3xl ${
              entered ? 'opacity-100' : 'opacity-0 translate-y-3'
            }`}
          >
            Step into the woods.
          </p>
        </div>

        <Beat id="b1" refs={beatRefs}>
          <p className="beat-line">Leave the noise at the treeline.</p>
        </Beat>
        <Beat id="b2" refs={beatRefs}>
          <p className="beat-line">Out here, tea is steeped slowly,</p>
          <p className="beat-line mt-2 text-cream/90">and stones are older than stories.</p>
        </Beat>
        <Beat id="b3" refs={beatRefs}>
          <p className="beat-line">Every plant has something to teach,</p>
          <p className="beat-line mt-2 text-cream/90">if you know where to look.</p>
        </Beat>
        <Beat id="b4" refs={beatRefs}>
          <p className="label-caps mb-5 text-woods-blue text-shadow-soft">The only rule in the woods</p>
          <p className="font-display text-5xl italic leading-[1.05] text-cream text-shadow-soft md:text-7xl">
            F*ck normal.
            <br />I want magic.
          </p>
        </Beat>

        {/* The clearing: four places stand in it, and these are their signposts */}
        <div
          ref={(n) => { beatRefs.current.clearing = n; }}
          className={`clearing-ui absolute inset-0 ${clearingOn ? '' : 'pointer-events-none'}`}
        >
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,12,9,0.62),rgba(6,12,9,0.1)_34%,transparent_60%,rgba(6,12,9,0.55))]" />
          <div className="pointer-events-none absolute inset-x-0 top-[5.5rem] flex flex-col items-center px-4 md:top-[6.5rem]">
            <p className="label-caps text-cream/85 text-shadow-soft">You&rsquo;ve reached the clearing</p>
            <h2 className="mt-2 text-center font-display text-[2rem] italic leading-tight text-cream text-shadow-strong md:mt-3 md:text-6xl">
              Where does the trail take you?
            </h2>
          </div>
          <Clearing on={clearingOn} gather={gather} state={clearingState} />
          <p className="absolute inset-x-0 bottom-7 px-4 text-center text-sm text-cream/85 text-shadow-strong md:bottom-8">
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

        {/* Scroll hint */}
        <div ref={hintRef} className="pointer-events-none absolute inset-x-0 bottom-28 flex flex-col md:bottom-8 items-center gap-3 text-cream/80">
          <span className="label-caps text-shadow-soft">Scroll to walk</span>
          <span className="footsteps" aria-hidden>
            <i /><i /><i /><i />
          </span>
        </div>

        {!clearingOn && (
          <button onClick={skip} className="absolute right-3 top-[4.6rem] z-10 label-caps rounded-full px-4 py-3 text-cream/70 hover:text-cream md:bottom-6 md:right-10 md:top-auto">
            Skip the walk &rarr;
          </button>
        )}
      </div>
    </div>
  );
}

function Beat({
  id,
  refs,
  children,
}: {
  id: string;
  refs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  children: React.ReactNode;
}) {
  // the halo sits beside the words rather than inside them: its backdrop blur only works
  // outside the fading, blurring layer
  return (
    <>
      <div
        ref={(n) => { refs.current[`${id}-halo`] = n; }}
        aria-hidden
        className="beat-halo"
        style={{ opacity: 0, visibility: 'hidden' }}
      />
      <div
        ref={(n) => { refs.current[id] = n; }}
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{ opacity: 0, visibility: 'hidden' }}
      >
        <div className="relative">{children}</div>
      </div>
    </>
  );
}
