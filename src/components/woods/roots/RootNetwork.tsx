'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { RootEdge, RootNode, RootWeb } from '@/lib/roots';
import { blends } from '@/data/shop/blends';
import { Botanical } from '../Botanical';
import { rng } from '../forest/textures';
import { ArrowIcon, CloseIcon } from '../hud/icons';

const W = 1600;
const GROUND = 300;
const H = 940;

const filters: { id: string; label: string; match: string[] }[] = [
  { id: 'calm', label: 'Calming', match: ['nervine', 'anxiolytic', 'sedative', 'nervous system'] },
  { id: 'digest', label: 'Digestion', match: ['carminative', 'antispasmodic', 'digestive system'] },
  { id: 'immune', label: 'Immunity', match: ['immunomodulator', 'antimicrobial', 'immune system', 'antioxidant'] },
  { id: 'inflam', label: 'Soothing', match: ['anti-inflammatory', 'vulnerary', 'skin system'] },
];

function r2(v: number) {
  return Math.round(v * 10) / 10;
}

export function RootNetwork({ web }: { web: RootWeb }) {
  const [active, setActive] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const focus = hover ?? active;

  const layout = useMemo(() => {
    const weights = web.nodes.map((n) => (n.kind === 'seedling' ? 1 : 1.7));
    const total = weights.reduce((a, b) => a + b, 0);
    const span = W - 160;
    let acc = 0;
    const pos = new Map<string, { x: number; size: number; lift: number }>();
    web.nodes.forEach((n, i) => {
      const w = weights[i];
      const x = 80 + ((acc + w / 2) / total) * span;
      acc += w;
      pos.set(n.id, { x: r2(x), size: n.kind === 'seedling' ? 52 : 92, lift: n.kind === 'seedling' ? 0 : 0 });
    });
    const r = rng(31);
    const roots = new Map<string, string>();
    web.nodes.forEach((n) => {
      const p = pos.get(n.id)!;
      const big = n.kind !== 'seedling';
      let d = '';
      const grow = (x: number, y: number, a: number, len: number, depth: number) => {
        if (depth === 0) return;
        const nx = r2(x + Math.cos(a) * len);
        const ny = r2(y + Math.sin(a) * len);
        d += `M${r2(x)} ${r2(y)}Q${r2((x + nx) / 2 + (r() - 0.5) * 8)} ${r2((y + ny) / 2)} ${nx} ${ny}`;
        grow(nx, ny, a + (r() - 0.5) * 0.7, len * 0.78, depth - 1);
        if (r() < 0.6) grow(nx, ny, a + (r() < 0.5 ? -0.7 : 0.7), len * 0.6, depth - 1);
      };
      grow(p.x, GROUND + 2, Math.PI / 2, big ? 34 : 20, big ? 5 : 4);
      roots.set(n.id, d);
    });
    return { pos, roots };
  }, [web.nodes]);

  const edgePath = (e: RootEdge) => {
    const a = layout.pos.get(e.a)!.x;
    const b = layout.pos.get(e.b)!.x;
    const y = GROUND + 46;
    const depth = Math.min(560, 70 + Math.abs(a - b) * 0.5) * (e.kind === 'kin' ? 1 : 0.78);
    return `M${a} ${y}C${a} ${r2(y + depth)} ${b} ${r2(y + depth)} ${b} ${y}`;
  };

  const filterDef = filters.find((f) => f.id === filter);
  const nodeMatches = (n: RootNode) => !filterDef || [...n.actions, ...n.systems.map((s) => `${s} system`)].some((x) => filterDef.match.includes(x));
  const edgeLit = (e: RootEdge) => {
    if (focus) return e.a === focus || e.b === focus;
    if (filterDef) return e.kind === 'kin' && e.shared.some((s) => filterDef.match.includes(s));
    return true;
  };
  const neighbors = useMemo(() => {
    if (!focus) return null;
    const s = new Set<string>([focus]);
    web.edges.forEach((e) => {
      if (e.a === focus) s.add(e.b);
      if (e.b === focus) s.add(e.a);
    });
    return s;
  }, [focus, web.edges]);

  const selected = active ? web.nodes.find((n) => n.id === active) ?? null : null;

  return (
    <div className="relative">
      {/* controls */}
      <div className="relative z-10 mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2 px-5">
        <span className="label-caps mr-2 text-cream/45">Show me what</span>
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => {
              setFilter(filter === f.id ? null : f.id);
              setActive(null);
            }}
            className={`rounded-full px-4 py-2 label-caps transition ${filter === f.id ? 'bg-woods-blue text-gray-950' : 'border border-cream/20 text-cream/75 hover:border-cream/50 hover:text-cream'}`}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-4 hidden items-center gap-4 text-xs text-cream/55 md:flex">
          <span className="flex items-center gap-2">
            <i className="inline-block h-[2px] w-6 rounded bg-woods-blue shadow-[0_0_8px_#9cc7ea]" /> kindred properties
          </span>
          <span className="flex items-center gap-2">
            <i className="inline-block h-[2px] w-6 rounded bg-lantern shadow-[0_0_8px_#e2ad62]" /> blended together
          </span>
        </span>
      </div>

      <p className="mt-6 flex items-center justify-center gap-2 label-caps text-cream/45 md:hidden">
        <span aria-hidden>&larr;</span> Swipe along the forest floor <span aria-hidden>&rarr;</span>
      </p>
      <div className="relative mt-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:mt-8">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full min-w-[1500px] md:min-w-[1100px]" role="img" aria-label="A network of plant roots connecting herbs that share properties">
          <defs>
            <linearGradient id="sky" x1="0" x2="1">
              <stop offset="0" stopColor="#3b3220" />
              <stop offset=".45" stopColor="#14211a" />
              <stop offset="1" stopColor="#13202b" />
            </linearGradient>
            <linearGradient id="skyFade" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#08100c" />
              <stop offset="1" stopColor="#08100c" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="soil" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#1b1510" />
              <stop offset=".25" stopColor="#120e0b" />
              <stop offset="1" stopColor="#08100c" />
            </linearGradient>
            <radialGradient id="sun" cx="0" cy="0" r="1">
              <stop offset="0" stopColor="#e2ad62" stopOpacity=".5" />
              <stop offset="1" stopColor="#e2ad62" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="shade" cx="1" cy="0" r="1">
              <stop offset="0" stopColor="#9cc7ea" stopOpacity=".35" />
              <stop offset="1" stopColor="#9cc7ea" stopOpacity="0" />
            </radialGradient>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="soilgrain">
              <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="8" />
              <feColorMatrix values="0 0 0 0 1  0 0 0 0 .9  0 0 0 0 .8  0 0 0 .06 0" />
            </filter>
          </defs>

          {/* sky: the sunny slope on the left, the shady creek on the right */}
          <rect width={W} height={GROUND} fill="url(#sky)" />
          <rect width={W * 0.6} height={GROUND} fill="url(#sun)" />
          <rect x={W * 0.45} width={W * 0.55} height={GROUND} fill="url(#shade)" />
          <rect width={W} height="200" fill="url(#skyFade)" />
          <text x="90" y="60" className="fill-lantern" fontSize="13" letterSpacing="5">
            &#9788; THE SUNNY SLOPE &middot; WARMING
          </text>
          <text x={W - 90} y="60" textAnchor="end" className="fill-woods-blue" fontSize="13" letterSpacing="5">
            COOLING &middot; THE SHADY CREEK &#9790;
          </text>

          {/* soil */}
          <rect y={GROUND} width={W} height={H - GROUND} fill="url(#soil)" />
          <rect y={GROUND} width={W} height={H - GROUND} filter="url(#soilgrain)" />
          <path d={`M0 ${GROUND} ${Array.from({ length: 41 }, (_, i) => `L${i * 40} ${GROUND + Math.sin(i * 1.7) * 3}`).join(' ')} L${W} ${GROUND}`} stroke="#4f6b3f" strokeWidth="3" fill="none" opacity=".7" />

          {/* roots */}
          <g stroke="#d9cfb6" fill="none" strokeLinecap="round">
            {web.nodes.map((n) => (
              <path
                key={n.id}
                d={layout.roots.get(n.id)}
                strokeWidth={n.kind === 'seedling' ? 0.8 : 1.2}
                opacity={neighbors ? (neighbors.has(n.id) ? 0.55 : 0.08) : 0.22}
                style={{ transition: 'opacity .5s' }}
              />
            ))}
          </g>

          {/* mycelium threads */}
          <g fill="none" strokeLinecap="round">
            {web.edges.map((e, i) => {
              const lit = edgeLit(e);
              const col = e.kind === 'kin' ? '#9cc7ea' : '#e2ad62';
              const d = edgePath(e);
              return (
                <g key={i} style={{ transition: 'opacity .5s' }} opacity={lit ? (focus || filterDef ? 1 : 0.45) : 0.05}>
                  <path d={d} stroke={col} strokeWidth={e.kind === 'kin' ? 0.8 + e.weight * 0.35 : 1 + e.weight * 0.6} filter="url(#glow)" opacity={0.8} />
                  {lit && (focus || filterDef || i % 3 === 0) && (
                    <circle r={2.6} fill="#fff8e6">
                      <animateMotion dur={`${4 + (i % 5)}s`} repeatCount="indefinite" path={d} keyPoints={i % 2 ? '0;1' : '1;0'} keyTimes="0;1" calcMode="linear" />
                    </circle>
                  )}
                </g>
              );
            })}
          </g>

          {/* plants on the forest floor */}
          {web.nodes.map((n, i) => {
            const p = layout.pos.get(n.id)!;
            const dim = (neighbors && !neighbors.has(n.id)) || (filterDef && !nodeMatches(n) && n.kind !== 'seedling');
            const isFocus = focus === n.id;
            const labelY = n.kind === 'seedling' ? GROUND - p.size - 14 - (i % 2) * 18 : GROUND - p.size - 22;
            return (
              <g
                key={n.id}
                className="cursor-pointer"
                onMouseEnter={() => setHover(n.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setActive(active === n.id ? null : n.id)}
                opacity={dim ? 0.25 : 1}
                style={{ transition: 'opacity .5s' }}
                role="button"
                aria-label={n.name}
              >
                <rect x={p.x - p.size / 2 - 6} y={GROUND - p.size - 40} width={p.size + 12} height={p.size + 90} fill="transparent" />
                {isFocus && <circle cx={p.x} cy={GROUND - p.size / 2} r={p.size * 0.75} fill={n.warmth > 0 ? '#e2ad62' : '#9cc7ea'} opacity=".14" />}
                <g color={n.kind === 'seedling' ? '#c9c2ad' : '#f1e8d4'} style={{ transition: 'transform .5s', transformOrigin: `${p.x}px ${GROUND}px`, transform: isFocus ? 'scale(1.12)' : 'none' }}>
                  <Botanical name={n.botanical} x={p.x - p.size / 2} y={GROUND - p.size + 4} size={p.size} strokeWidth={n.kind === 'seedling' ? 1.4 : 1.1} />
                </g>
                <circle cx={p.x} cy={GROUND + 46} r={n.kind === 'seedling' ? 3 : 5} fill={n.kind === 'seedling' ? '#e2ad62' : '#9cc7ea'} filter="url(#glow)" />
                <text
                  x={p.x}
                  y={labelY}
                  textAnchor="middle"
                  fontSize={n.kind === 'seedling' ? 15 : 22}
                  fontStyle="italic"
                  className={n.kind === 'seedling' ? 'fill-cream/60' : 'fill-cream'}
                  style={{ fontFamily: 'var(--ff-display), serif' }}
                >
                  {n.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* detail card */}
      <div
        className={`fixed inset-x-3 bottom-3 z-40 rounded-3xl border border-cream/15 bg-[#0c1611]/95 p-6 shadow-2xl backdrop-blur-xl transition-all duration-500 md:inset-x-auto md:bottom-8 md:right-8 md:w-[420px] ${
          selected ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
        }`}
        role="dialog"
        aria-label={selected ? `${selected.name} connections` : undefined}
      >
        {selected && <NodeCard node={selected} web={web} onClose={() => setActive(null)} onPick={setActive} />}
      </div>
    </div>
  );
}

function NodeCard({ node, web, onClose, onPick }: { node: RootNode; web: RootWeb; onClose: () => void; onPick: (id: string) => void }) {
  const nameOf = (id: string) => web.nodes.find((n) => n.id === id)?.name ?? id;
  const mine = web.edges.filter((e) => e.a === node.id || e.b === node.id);
  const kin = mine.filter((e) => e.kind === 'kin').sort((a, b) => b.weight - a.weight);
  const blended = mine.filter((e) => e.kind === 'blend');
  const inBlends = blends.filter((b) => node.blends.includes(b.slug));
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Botanical name={node.botanical} className="h-14 w-14 flex-none text-cream/85" />
          <div>
            <p className="font-display text-3xl leading-none text-cream">{node.name}</p>
            {node.latin && <p className="mt-1 text-sm italic text-cream/50">{node.latin}</p>}
          </div>
        </div>
        <button onClick={onClose} className="rounded-full p-1.5 text-cream/60 hover:bg-white/5 hover:text-cream" aria-label="Close">
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>
      <p className="mt-4 text-sm text-cream/65">
        <span className={node.warmth > 0.15 ? 'text-lantern' : node.warmth < -0.15 ? 'text-woods-blue' : 'text-cream/70'}>
          {node.warmth > 0.15 ? 'Warming' : node.warmth < -0.15 ? 'Cooling' : 'Balanced'}
        </span>
        {node.energy && <> &middot; {node.energy}</>}
      </p>
      <div className="mt-4 max-h-[34vh] space-y-4 overflow-y-auto pr-1 text-sm">
        {kin.length > 0 && (
          <div>
            <p className="label-caps text-woods-blue">Kindred plants</p>
            <ul className="mt-2 space-y-1.5">
              {kin.map((e) => {
                const other = e.a === node.id ? e.b : e.a;
                return (
                  <li key={other}>
                    <button className="text-left text-cream/85 hover:text-cream" onClick={() => onPick(other)}>
                      <span className="font-display text-lg italic">{nameOf(other)}</span>
                      <span className="text-cream/45"> &middot; {e.shared.slice(0, 3).join(', ')}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {blended.length > 0 && (
          <div>
            <p className="label-caps text-lantern">Grows alongside, in our blends</p>
            <p className="mt-2 text-cream/75">
              {blended.map((e, i) => {
                const other = e.a === node.id ? e.b : e.a;
                return (
                  <span key={other}>
                    <button className="font-display text-lg italic text-cream/90 hover:text-cream" onClick={() => onPick(other)}>
                      {nameOf(other)}
                    </button>
                    {i < blended.length - 1 ? ', ' : ''}
                  </span>
                );
              })}
            </p>
          </div>
        )}
        {node.kind === 'seedling' && <p className="text-cream/50">A full monograph for this plant is still growing in the Apothecary.</p>}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {node.href && (
          <Link href={node.href} className="flex items-center gap-2 rounded-full bg-cream px-4 py-2.5 label-caps text-gray-950 hover:bg-white">
            {node.kind === 'tea' ? 'Tea library' : 'Read the monograph'} <ArrowIcon className="h-3 w-5" />
          </Link>
        )}
        {inBlends.map((b) => (
          <Link key={b.slug} href={`/tea/${b.slug}`} className="rounded-full border border-cream/20 px-4 py-2.5 label-caps text-cream/85 hover:border-cream/60 hover:text-cream">
            {b.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
