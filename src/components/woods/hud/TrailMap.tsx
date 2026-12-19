'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useWoods } from '@/lib/woods-store';
import { outbound } from '@/data/shop/links';
import { CloseIcon } from './icons';
import { rng } from '../forest/textures';

const spots = {
  treeline: { x: 500, y: 640 },
  fork: { x: 500, y: 430 },
  tea: { x: 250, y: 250 },
  cabin: { x: 530, y: 150 },
  crystals: { x: 790, y: 300 },
  roots: { x: 255, y: 520 },
  wardrobe: { x: 790, y: 540 },
};

const trails = [
  'M500 640 C 470 590, 540 540, 505 490 S 480 450, 500 430',
  'M500 430 C 430 400, 360 380, 330 330 S 280 280, 250 250',
  'M500 430 C 520 360, 480 300, 510 240 S 540 190, 530 150',
  'M500 430 C 580 420, 650 380, 700 350 S 760 320, 790 300',
  'M505 490 C 440 500, 360 470, 320 500 S 280 520, 255 520',
  'M505 520 C 580 540, 660 520, 720 545 S 770 550, 790 540',
];

export function TrailMap() {
  const open = useWoods((s) => s.mapOpen);
  const setOpen = useWoods((s) => s.setMapOpen);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [open, setOpen]);

  const trees = useMemo(() => {
    const r = rng(1234);
    const out: { x: number; y: number; s: number; kind: number }[] = [];
    const avoid = [...Object.values(spots)];
    let guard = 0;
    while (out.length < 230 && guard++ < 6000) {
      const x = 30 + r() * 940;
      const y = 40 + r() * 640;
      if (avoid.some((p) => Math.hypot(p.x - x, (p.y - y) * 1.3) < 78)) continue;
      // keep labels clear: names sit above each place, small captions below
      if (avoid.some((p) => p !== spots.fork && Math.abs(p.x - x) < 120 && y > p.y - 92 && y < p.y + 52)) continue;
      if (x < 400 && y > 640) continue;
      const creekX = y < 260 ? 990 - (y - 120) * 0.95 : y < 420 ? 860 : 880 + (y - 420) * 0.25;
      if (Math.abs(x - creekX) < 26) continue;
      if (Math.abs(x - 500) < 40 && y > 420) continue;
      if (out.some((t) => Math.hypot(t.x - x, t.y - y) < 17)) continue;
      out.push({ x, y, s: 0.7 + r() * 0.7, kind: r() < 0.62 ? 0 : 1 });
    }
    return out.sort((a, b) => a.y - b.y);
  }, []);

  const close = () => setOpen(false);

  return (
    <div
      className={`fixed inset-0 z-[70] transition-[opacity,visibility] duration-700 ${open ? 'visible opacity-100' : 'invisible opacity-0'}`}
      role="dialog"
      aria-modal="true"
      aria-label="Trail map"
    >
      <div className="absolute inset-0 bg-[#0b1510]/95 backdrop-blur-md" onClick={close} />
      <div className="relative flex h-full flex-col">
        <div className="flex items-center justify-between px-6 pt-6 md:px-10">
          <div>
            <p className="label-caps text-woods-blue/80">Trail map</p>
            <p className="font-display text-3xl italic text-cream md:text-4xl">Where shall we wander?</p>
          </div>
          <button onClick={close} className="rounded-full p-3 text-cream/80 hover:bg-white/5 hover:text-cream" aria-label="Close the map">
            <CloseIcon className="h-7 w-7" />
          </button>
        </div>

        <div className="relative mx-auto flex w-full max-w-6xl flex-1 items-center px-2 md:px-8">
          <svg viewBox="0 0 1000 700" className="h-auto max-h-[78vh] w-full" role="img" aria-label="A hand-drawn map of El Woods">
            <defs>
              <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
                <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
                <feDisplacementMap in="SourceGraphic" scale="1.6" />
              </filter>
              <radialGradient id="glow" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#e2ad62" stopOpacity=".35" />
                <stop offset="1" stopColor="#e2ad62" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="glowBlue" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#9cc7ea" stopOpacity=".35" />
                <stop offset="1" stopColor="#9cc7ea" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* map border */}
            <g filter="url(#ink)" stroke="#f1e8d4" fill="none" opacity=".5">
              <rect x="14" y="14" width="972" height="672" rx="6" strokeWidth="1.2" />
              <rect x="22" y="22" width="956" height="656" rx="4" strokeWidth=".6" />
            </g>

            {/* creek */}
            <clipPath id="mapInner"><rect x="22" y="22" width="956" height="656" rx="4" /></clipPath>
            <g clipPath="url(#mapInner)">
            <path
              d="M990 120 C 900 150, 880 210, 860 260 S 830 360, 880 420 S 960 520, 940 690"
              stroke="#9cc7ea"
              strokeWidth="5"
              fill="none"
              opacity=".35"
              strokeLinecap="round"
              filter="url(#ink)"
            />
            <path d="M990 120 C 900 150, 880 210, 860 260 S 830 360, 880 420 S 960 520, 940 690" stroke="#9cc7ea" strokeWidth="1" fill="none" opacity=".7" strokeDasharray="2 6" />
            </g>

            {/* trees */}
            <g filter="url(#ink)" stroke="#d9d3bf" strokeWidth="1" fill="none" opacity=".55">
              {trees.map((t, i) =>
                t.kind === 0 ? (
                  <path
                    key={i}
                    d={`M${t.x} ${t.y - 16 * t.s} L${t.x - 7 * t.s} ${t.y} L${t.x + 7 * t.s} ${t.y} Z M${t.x} ${t.y} v${4 * t.s}`}
                  />
                ) : (
                  <g key={i}>
                    <circle cx={t.x} cy={t.y - 8 * t.s} r={6.5 * t.s} />
                    <path d={`M${t.x} ${t.y - 2 * t.s} v${6 * t.s}`} />
                  </g>
                )
              )}
            </g>

            {/* trails */}
            <g fill="none" stroke="#e6dac0" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="5 7">
              {trails.map((d, i) => (
                <path key={i} d={d} className={open ? 'trail-draw' : ''} style={{ animationDelay: `${0.15 + i * 0.12}s` }} />
              ))}
            </g>

            {/* roots under the soil for the Wood Wide Web */}
            <g stroke="#9cc7ea" fill="none" strokeWidth="1" opacity=".7">
              <path d="M255 520 c-20 20 -50 25 -70 50 M255 520 c10 25 5 50 30 70 M255 520 c-35 0 -60 -10 -90 5 M255 520 c30 10 55 5 80 25" />
              <path d="M185 570 c-15 10 -20 25 -40 30 M285 590 c15 10 10 30 30 40 M335 550 c15 0 30 -10 40 -5" opacity=".6" />
            </g>

            {/* places */}
            <MapPlace href="/tea" x={spots.tea.x} y={spots.tea.y} name="The Tea Grove" line="teas & blends" onGo={close} glow="glow">
              <g stroke="#f1e8d4" strokeWidth="1.3" fill="none">
                <path d="M-14 -4 h24 v6 a12 12 0 0 1 -24 0 z" />
                <path d="M10 -1 c8 0 8 9 0 9" />
                <path d="M-6 -12 c-3 -4 3 -6 0 -10 M2 -12 c-3 -4 3 -6 0 -10" opacity=".7" />
              </g>
            </MapPlace>
            <MapPlace href="/browse" x={spots.cabin.x} y={spots.cabin.y} name="The Apothecary" line="the plant library" onGo={close} glow="glow">
              <g stroke="#f1e8d4" strokeWidth="1.3" fill="none">
                <path d="M-16 4 v-14 l16 -12 l16 12 v14 z" />
                <path d="M-5 4 v-9 h10 v9" />
                <path d="M8 -16 v-6 h4 v9" />
                <circle cx="0" cy="-10" r="2.5" fill="#e2ad62" stroke="none" />
              </g>
            </MapPlace>
            <MapPlace href="/crystals" x={spots.crystals.x} y={spots.crystals.y} name="The Crystal Hollow" line="by the creek" onGo={close} glow="glowBlue">
              <g stroke="#c9e0f3" strokeWidth="1.3" fill="none">
                <path d="M-6 6 l-4 -14 l6 -10 l6 10 l-4 14 z" />
                <path d="M4 6 l2 -9 l5 -6 l4 7 l-3 8 z" />
                <path d="M-14 6 l1 -6 l4 -4 l3 5 l-1 5" />
              </g>
            </MapPlace>
            <MapPlace href="/roots" x={spots.roots.x} y={spots.roots.y} name="The Wood Wide Web" line="beneath the forest floor" onGo={close} glow="glowBlue" below>
              <g stroke="#c9e0f3" strokeWidth="1.3" fill="none">
                <path d="M0 -14 v14 M0 0 c-6 4 -10 8 -12 14 M0 0 c6 4 10 8 12 14 M0 0 c0 6 -2 10 0 16" />
                <path d="M0 -14 c-6 -2 -9 -8 -8 -12 c5 1 8 6 8 12 c0 -6 3 -11 8 -12 c1 4 -2 10 -8 12" />
              </g>
            </MapPlace>

            {/* the wardrobe: external links */}
            <g transform={`translate(${spots.wardrobe.x} ${spots.wardrobe.y})`}>
              <circle r="42" fill="url(#glow)" opacity=".6" />
              <g stroke="#f1e8d4" strokeWidth="1.3" fill="none">
                <rect x="-16" y="-10" width="32" height="20" rx="3" />
                <path d="M-16 -3 h32 M-3 -3 v5 h6 v-5" />
              </g>
              <text y="34" textAnchor="middle" className="fill-cream font-display" fontSize="21" fontStyle="italic">The Wardrobe</text>
              <text y="54" textAnchor="middle" className="fill-cream/70" fontSize="11" letterSpacing="3">
                <a href={outbound.depop.href} target="_blank" rel="noreferrer">
                  <tspan className="fill-woods-blue hover:fill-cream">DEPOP</tspan>
                </a>
                <tspan dx="6" className="fill-cream/50">·</tspan>
                <a href={outbound.vinted.href} target="_blank" rel="noreferrer">
                  <tspan dx="6" className="fill-woods-blue hover:fill-cream">VINTED</tspan>
                </a>
              </text>
            </g>

            {/* entrance */}
            <g transform={`translate(${spots.treeline.x} ${spots.treeline.y})`}>
              <Link href="/" onClick={close}>
                <circle r="5" fill="#e2ad62" />
                <circle r="11" fill="none" stroke="#e2ad62" strokeOpacity=".5" />
                <text x="18" y="5" className="fill-cream/85 font-display" fontSize="18" fontStyle="italic">You are at the treeline</text>
              </Link>
            </g>

            {/* compass */}
            <g transform="translate(905 92)" stroke="#f1e8d4" fill="none" opacity=".7">
              <circle r="30" strokeWidth=".8" />
              <circle r="24" strokeWidth=".5" strokeDasharray="1 3" />
              <path d="M0 -36 L5 0 L0 36 L-5 0 Z" strokeWidth=".9" />
              <path d="M-36 0 L0 4 L36 0 L0 -4 Z" strokeWidth=".6" />
              <text y="-42" textAnchor="middle" fontSize="11" className="fill-cream" stroke="none" letterSpacing="2">N</text>
            </g>
            <text x="60" y="660" className="fill-cream/40" fontSize="10" letterSpacing="4">EL WOODS · EST. IN THE TREES</text>
          </svg>
        </div>

        {/* Plain list for quick access and screen readers */}
        <ul className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-x-6 gap-y-2 px-6 pb-8 md:grid-cols-5">
          {[
            ['/', 'The Treeline'],
            ['/tea', 'Tea Grove'],
            ['/crystals', 'Crystal Hollow'],
            ['/browse', 'Apothecary'],
            ['/roots', 'Wood Wide Web'],
          ].map(([href, label]) => (
            <li key={href}>
              <Link href={href} onClick={close} className="label-caps text-cream/70 hover:text-cream">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function MapPlace({
  href,
  x,
  y,
  name,
  line,
  children,
  onGo,
  glow,
  below,
}: {
  href: string;
  x: number;
  y: number;
  name: string;
  line: string;
  children: React.ReactNode;
  onGo: () => void;
  glow: string;
  below?: boolean;
}) {
  return (
    <Link href={href} onClick={onGo} className="map-place">
      <g transform={`translate(${x} ${y})`}>
        <circle r="62" fill={`url(#${glow})`} className="map-glow" />
        {children}
        <text y={below ? 46 : -34} textAnchor="middle" className="fill-cream font-display" fontSize="24" fontStyle="italic">
          {name}
        </text>
        <text y={below ? 66 : 38} textAnchor="middle" className="fill-cream/60" fontSize="10.5" letterSpacing="3">
          {line.toUpperCase()}
        </text>
      </g>
    </Link>
  );
}
