'use client';

// The end of the trail: the cottage, and the way in. Outside, a word and a lantern-lit
// "Step inside"; the walk up to the door and through it happens in the forest scene
// (Driver in forest/ForestScene.tsx), and as you pass through, warm light fills the view.
// Inside, for now, a simple room list stands in for the cottage's six walls.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { outbound } from '@/data/shop/links';
import type { EntryState } from './forest/cottage';
import { Emblem, type Gather } from './Emblem';
import { Wordmark } from './Wordmark';

const rooms = [
  { key: 'apothecary', name: 'Apothecary', line: 'Remedies, tinctures and the old ways', href: '/browse' },
  { key: 'tea', name: 'Teas', line: 'Small-batch blends, steeped slowly', href: '/tea' },
  { key: 'crystals', name: 'Crystals', line: 'Stones older than stories', href: '/crystals' },
  { key: 'roots', name: 'Herbarium', line: 'The Wood Wide Web: every plant, every root', href: '/roots' },
  { key: 'plants', name: 'Plants', line: 'Living green things, coming soon', href: null },
  { key: 'clothes', name: 'Vintage', line: 'Our wardrobe lives on Depop and Vinted', href: null },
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

  // leaving the end of the trail (scrolling back up) takes you back outside
  useEffect(() => {
    if (!on) {
      entry.current.target = 0;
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
      if (warm.current) warm.current.style.opacity = String(s(0.72, 0.97, k));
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
    setGoing(false);
  };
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

      {/* for now, the inside is a list of rooms (one for each wall around the old tree) */}
      <div className={`inside-panel absolute inset-0 flex flex-col items-center justify-center px-4 ${inside ? 'is-in' : 'pointer-events-none'}`} aria-hidden={!inside}>
        <p className="label-caps text-[#5a3315]">Come in, warm your hands</p>
        <h2 className="mt-2 text-center font-display text-[2.1rem] italic leading-tight text-[#2e1a0a] md:text-6xl">Every wall holds something.</h2>
        <div className="mt-7 grid w-full max-w-4xl grid-cols-3 gap-2.5 md:mt-10 md:gap-5">
          {rooms.map((r, i) => {
            const body = (
              <>
                <RoomMark kind={r.key} />
                <span className="room-name">{r.name}</span>
                <span className="room-line">{r.line}</span>
              </>
            );
            const style = { ['--i' as string]: i } as React.CSSProperties;
            if (r.key === 'clothes')
              return (
                <a key={r.key} href={outbound.depop.href} target="_blank" rel="noreferrer" className="room-card" style={style} tabIndex={inside ? 0 : -1}>
                  {body}
                </a>
              );
            if (!r.href)
              return (
                <div key={r.key} className="room-card" style={style}>
                  {body}
                </div>
              );
            return (
              <Link key={r.key} href={r.href} className="room-card" style={style} tabIndex={inside ? 0 : -1}>
                {body}
              </Link>
            );
          })}
        </div>
        <button type="button" onClick={goOut} className="mt-8 label-caps rounded-full px-5 py-3 text-[#4a2a10] hover:text-[#1e1006]" tabIndex={inside ? 0 : -1}>
          &larr; Step back outside
        </button>
      </div>
    </div>
  );
}

function RoomMark({ kind }: { kind: (typeof rooms)[number]['key'] }) {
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
