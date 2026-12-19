'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Blend } from '@/data/shop/blends';
import { rng } from '../forest/textures';
import { ambience } from '@/lib/ambience';
import { useWoods } from '@/lib/woods-store';

type Phase = 'idle' | 'pouring' | 'steeping' | 'ready';

function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (v: number, s: number) => (v >> s) & 255;
  const c = [16, 8, 0].map((s) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const WATER = '#e9eef0';

export function SteepCup({ blend }: { blend: Blend }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [t, setT] = useState(0); // steep strength 0..1
  const [fill, setFill] = useState(0); // water level 0..1
  const [real, setReal] = useState(false);
  const [left, setLeft] = useState(0);
  const raf = useRef(0);

  const leaves = useMemo(() => {
    const r = rng(blend.slug.length * 7 + 3);
    return Array.from({ length: 16 }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 82;
      return { x: Math.round(200 + Math.cos(a) * d), y: Math.round(200 + Math.sin(a) * d), rot: Math.round(r() * 360), s: 0.6 + r() * 0.7, kind: r() };
    });
  }, [blend.slug]);

  const totalMs = real ? blend.steep.minutes * 60_000 : 9000;

  const start = (useReal: boolean) => {
    cancelAnimationFrame(raf.current);
    setReal(useReal);
    setPhase('pouring');
    setT(0);
    setFill(0);
    const pourStart = performance.now();
    const steepMs = useReal ? blend.steep.minutes * 60_000 : 9000;
    const tick = (now: number) => {
      const pe = now - pourStart;
      if (pe < 1600) {
        setFill(1 - Math.pow(1 - pe / 1600, 3));
        raf.current = requestAnimationFrame(tick);
        return;
      }
      setFill(1);
      const se = pe - 1600;
      const k = Math.min(1, se / steepMs);
      setPhase(k < 1 ? 'steeping' : 'ready');
      setT(1 - Math.pow(1 - k, 1.8));
      setLeft(Math.max(0, steepMs - se));
      if (k < 1) raf.current = requestAnimationFrame(tick);
      else if (useWoods.getState().sound) ambience().chime();
    };
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const liquor = mix(WATER, blend.liquor, t);
  const deep = mix(WATER, blend.liquor, Math.min(1, t * 1.15));
  const mm = Math.floor(left / 60000);
  const ss = Math.floor((left % 60000) / 1000);
  const progress = phase === 'idle' ? 0 : phase === 'pouring' ? 0 : phase === 'ready' ? 1 : 1 - left / totalMs;
  const circ = 2 * Math.PI * 194;
  const id = blend.slug;

  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div className="relative aspect-square">
        <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" role="img" aria-label={`A cup of ${blend.name}, seen from above`}>
          <defs>
            <radialGradient id={`saucer-${id}`} cx="45%" cy="40%" r="60%">
              <stop offset="0" stopColor="#f6efe2" />
              <stop offset=".7" stopColor="#e3d8c4" />
              <stop offset="1" stopColor="#b9ab92" />
            </radialGradient>
            <radialGradient id={`cup-${id}`} cx="42%" cy="38%" r="62%">
              <stop offset="0" stopColor="#fffaf0" />
              <stop offset="1" stopColor="#d9ccb4" />
            </radialGradient>
            <radialGradient id={`liq-${id}`} cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor={liquor} stopOpacity={0.55 + t * 0.4} />
              <stop offset=".82" stopColor={deep} stopOpacity={0.7 + t * 0.3} />
              <stop offset="1" stopColor={deep} stopOpacity={0.95} />
            </radialGradient>
            <filter id={`soft-${id}`}>
              <feGaussianBlur stdDeviation="6" />
            </filter>
            <clipPath id={`clip-${id}`}>
              <circle cx="200" cy="200" r="112" />
            </clipPath>
          </defs>

          {/* progress ring */}
          <circle cx="200" cy="200" r="194" fill="none" stroke="#f1e8d4" strokeOpacity=".08" strokeWidth="2" />
          <circle
            cx="200"
            cy="200"
            r="194"
            fill="none"
            stroke="var(--woods-blue)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - progress)}
            transform="rotate(-90 200 200)"
            style={{ transition: 'stroke-dashoffset .3s linear' }}
          />

          {/* saucer */}
          <circle cx="206" cy="210" r="180" fill="#000" opacity=".35" filter={`url(#soft-${id})`} />
          <circle cx="200" cy="200" r="178" fill={`url(#saucer-${id})`} />
          <circle cx="200" cy="200" r="150" fill="none" stroke="#000" strokeOpacity=".08" strokeWidth="10" />
          <circle cx="200" cy="200" r="176" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" />

          {/* handle */}
          <path d="M322 182 q46 -6 52 18 q-6 24 -52 18" fill="none" stroke="#000" strokeOpacity=".18" strokeWidth="24" strokeLinecap="round" transform="translate(5 8)" />
          <path d="M322 182 q46 -6 52 18 q-6 24 -52 18" fill="none" stroke={`url(#cup-${id})`} strokeWidth="20" strokeLinecap="round" />

          {/* cup */}
          <circle cx="207" cy="210" r="132" fill="#000" opacity=".3" filter={`url(#soft-${id})`} />
          <circle cx="200" cy="200" r="130" fill={`url(#cup-${id})`} />
          <circle cx="200" cy="200" r="118" fill="#f4eee2" />
          <circle cx="200" cy="200" r="118" fill="none" stroke="#000" strokeOpacity=".1" strokeWidth="6" />

          {/* liquid */}
          <g clipPath={`url(#clip-${id})`}>
            <circle cx="200" cy="200" r={112 * fill} fill={`url(#liq-${id})`} style={{ transition: 'r .05s linear' }} />
            {/* leaves, swirling */}
            <g className={phase === 'idle' ? '' : 'leaf-swirl'}>
              {leaves.map((l, i) => (
                <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.rot}) scale(${(phase === 'idle' ? 0.55 : 0.55 + t * 0.55) * l.s})`} style={{ transition: 'transform 1.2s ease' }}>
                  {l.kind < 0.6 ? (
                    <path d="M-9 0 C -5 -6, 5 -6, 9 0 C 5 6, -5 6, -9 0 Z" fill={mix('#3d4a26', '#2a2412', t)} opacity={0.85} />
                  ) : (
                    <circle r="4" fill={mix('#8a5a2a', '#5a2a1a', t)} opacity={0.8} />
                  )}
                </g>
              ))}
            </g>
            {/* light on the surface */}
            {fill > 0.1 && (
              <>
                <ellipse cx="160" cy="150" rx="50" ry="22" fill="#fff" opacity={0.16} transform="rotate(-30 160 150)" />
                <circle cx="200" cy="200" r="104" fill="none" stroke="#fff" strokeOpacity={0.1} strokeWidth="2" className={phase === 'steeping' ? 'ripple' : ''} />
              </>
            )}
          </g>
          {/* rim highlight */}
          <circle cx="200" cy="200" r="124" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2" />
        </svg>

        {/* steam */}
        {phase !== 'idle' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="steam" style={{ animationDelay: `${i * 1.1}s`, left: `${40 + i * 6}%` }} />
            ))}
          </div>
        )}

        {/* pouring stream */}
        {phase === 'pouring' && <div className="pour" />}
      </div>

      <div className="mt-6 text-center">
        <p className="h-8 font-display text-2xl italic text-cream" aria-live="polite">
          {phase === 'idle' && 'Ready when you are.'}
          {phase === 'pouring' && `Pouring water at ${blend.steep.tempF}\u00b0F\u2026`}
          {phase === 'steeping' && (real ? `${mm}:${String(ss).padStart(2, '0')} left` : 'Steeping\u2026')}
          {phase === 'ready' && 'Your cup is ready.'}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button onClick={() => start(false)} className="rounded-full border border-cream/25 px-5 py-3 label-caps text-cream transition hover:border-cream/60 hover:bg-cream/5">
            {phase === 'idle' ? 'Pour a cup' : 'Pour another'}
          </button>
          <button onClick={() => start(true)} className="rounded-full px-5 py-3 label-caps text-woods-blue transition hover:text-cream">
            Steep for real &middot; {blend.steep.minutes} min timer
          </button>
        </div>
      </div>
    </div>
  );
}
