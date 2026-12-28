'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { blends } from '@/data/shop/blends';
import { TeaTin } from './TeaTin';
import { AddToBasket } from '../AddToBasket';
import { Botanical } from '../Botanical';
import { DriftingLeaves } from '../DriftingLeaves';

const moods = ['all', ...Array.from(new Set(blends.map((b) => b.mood)))];

export function TeaGrove() {
  const [mood, setMood] = useState('all');
  const list = useMemo(() => (mood === 'all' ? blends : blends.filter((b) => b.mood === mood)), [mood]);

  return (
    <div className="relative">
      {/* Hero */}
      <section className="grove-hero relative flex min-h-[78svh] flex-col items-center justify-center overflow-hidden px-6 pb-16 pt-32 text-center">
        <div className="dapple" aria-hidden>
          <i /><i /><i /><i /><i />
        </div>
        <DriftingLeaves count={14} />
        <p className="label-caps relative text-lantern mist-in">The Tea Grove</p>
        <h1 className="relative mt-5 max-w-4xl font-display text-5xl font-light italic leading-[1.02] text-cream mist-in md:text-8xl" style={{ animationDelay: '.15s' }}>
          Steeped slowly, <br className="hidden md:block" />
          blended by hand.
        </h1>
        <p className="relative mt-7 max-w-xl text-lg leading-relaxed text-cream/75 mist-in" style={{ animationDelay: '.35s' }}>
          Small-batch loose-leaf teas and herbal blends, each one built around plants we&rsquo;ve studied in the Apothecary. Pour a
          cup and watch it steep before you take it home.
        </p>
        <div className="relative mt-10 flex flex-wrap justify-center gap-2 mist-in" style={{ animationDelay: '.55s' }}>
          <span className="label-caps mr-2 self-center text-cream/50">Feeling</span>
          {moods.map((m) => (
            <button
              key={m}
              onClick={() => setMood(m)}
              className={`rounded-full px-4 py-2 label-caps transition ${
                mood === m ? 'bg-cream text-gray-950' : 'border border-cream/20 text-cream/80 hover:border-cream/50 hover:text-cream'
              }`}
            >
              {m === 'all' ? 'Anything' : m}
            </button>
          ))}
        </div>
      </section>

      {/* Shelves */}
      <section className="relative mx-auto max-w-7xl px-4 pb-28 md:px-8">
        <div className="grid grid-cols-2 gap-y-16 lg:grid-cols-4">
          {list.map((b, i) => (
            <Link key={b.slug} href={`/tea/${b.slug}`} className="tin-card group relative flex flex-col items-center px-3 text-center md:px-6" style={{ animationDelay: `${i * 70}ms` }}>
              <div className="relative w-full">
                <div className="tin-glow" style={{ background: `radial-gradient(closest-side, ${b.label}55, transparent)` }} />
                <TeaTin blend={b} className="relative mx-auto w-[78%] max-w-[210px] drop-shadow-[0_20px_25px_rgba(0,0,0,0.5)] transition-transform duration-700 group-hover:-translate-y-2" />
                <div className="shelf" />
              </div>
              <p className="mt-7 font-display text-2xl text-cream md:text-[1.7rem]">{b.name}</p>
              <p className="mt-1 min-h-[2.8em] text-sm leading-snug text-cream/60">{b.tagline}</p>
              <div className="mt-3 flex items-center gap-1.5 text-cream/55" aria-label="Ingredients">
                {b.ingredients.slice(0, 4).map((ing) => (
                  <Botanical key={ing.name} name={ing.botanical} className="h-6 w-6" />
                ))}
              </div>
              <div className="mt-4 flex items-center gap-3">
                <span className="font-display text-xl text-cream tabular-nums">${b.price}</span>
                <AddToBasket kind="blend" slug={b.slug} variant="ghost" label="Add" />
              </div>
            </Link>
          ))}
        </div>
        <p className="mx-auto mt-20 max-w-lg text-center text-sm text-cream/45">
          Placeholder blends for now. The real recipes, names and prices drop in here.
        </p>
      </section>
    </div>
  );
}
