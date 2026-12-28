'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerspectiveCamera, View } from '@react-three/drei';
import { crystals, type Crystal } from '@/data/shop/crystals';
import { Backdrop, CausticPool, CrystalLights, CrystalMesh } from './Crystal3D';
import { AddToBasket } from '../AddToBasket';

export function CrystalHollow() {
  const root = useRef<HTMLDivElement>(null!);
  const [ready, setReady] = useState(false);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    setReady(true);
    const mq = window.matchMedia('(max-width: 767px)');
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const amethyst = crystals.find((c) => c.slug === 'amethyst-point')!;
  const hero = { ...amethyst, slug: 'amethyst-hero', form: 'cluster' as const };
  const left = crystals.find((c) => c.slug === 'citrine')!;
  const right = crystals.find((c) => c.slug === 'clear-quartz-point')!;

  return (
    <div ref={root} className="relative">
      {/* Hero */}
      <section className="relative h-[92svh] min-h-[620px] overflow-hidden">
        <View className="absolute inset-0">
          <PerspectiveCamera makeDefault position={narrow ? [0, 0.2, 7.4] : [0, 0.35, 5.2]} fov={38} />
          <CrystalLights />
          <Backdrop colors={['#7b4fb8', '#9cc7ea']} />
          <group position={narrow ? [0.1, 1.25, 0] : [1.35, -0.1, 0]} scale={narrow ? 0.82 : 1}>
            <CrystalMesh crystal={hero} scale={1.65} spin={0.14} />
            <group position={[-1.3, -0.62, -1.4]}>
              <CrystalMesh crystal={left} scale={0.75} spin={-0.12} />
            </group>
            <group position={[1.25, -0.72, -0.6]}>
              <CrystalMesh crystal={right} scale={0.7} spin={0.22} />
            </group>
            <CausticPool color="#b89cff" y={-1.15} size={6} strength={1.1} />
          </group>
        </View>
        <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(5,9,7,0.7)_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-48 bg-gradient-to-t from-gray-950 to-transparent" />
        <div className="relative z-10 flex h-full max-w-7xl flex-col justify-end px-6 pb-20 md:mx-auto md:justify-center md:px-12 md:pb-0">
          <div className="max-w-xl">
            <p className="label-caps text-woods-blue mist-in">The Crystal Hollow</p>
            <h1 className="mt-5 font-display text-6xl font-light italic leading-[0.98] text-cream mist-in md:text-8xl" style={{ animationDelay: '.15s' }}>
              Stones older <br />
              than stories.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-cream/75 mist-in" style={{ animationDelay: '.35s' }}>
              Each one grew for millions of years in the dark. Turn them in the light, read how they were made, and take one home.
            </p>
          </div>
        </div>
      </section>

      {/* Collection */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-28 md:px-8">
        <div className="mb-12 flex flex-col items-center text-center">
          <p className="label-caps text-cream/50">The collection</p>
          <p className="mt-2 font-display text-3xl italic text-cream md:text-4xl">Every stone, turning in the light</p>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-8">
          {crystals.map((c) => (
            <CrystalCard key={c.slug} crystal={c} />
          ))}
        </div>
        <p className="mx-auto mt-16 max-w-lg text-center text-sm text-cream/45">
          Placeholder stones for now. Her real collection drops in here, with photos of each piece.
        </p>
      </section>

      {ready && (
        <Canvas
          eventSource={root}
          eventPrefix="client"
          className="!fixed inset-0 !pointer-events-none"
          style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: true }}
        >
          <View.Port />
        </Canvas>
      )}
    </div>
  );
}

function CrystalCard({ crystal }: { crystal: Crystal }) {
  const [hover, setHover] = useState(false);
  return (
    <Link
      href={`/crystals/${crystal.slug}`}
      className="group relative block"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] ring-1 ring-cream/10 transition duration-700 group-hover:ring-cream/30">
        <View className="absolute inset-0">
          <PerspectiveCamera makeDefault position={[0, 0.2, 4.4]} fov={34} />
          <CrystalLights tint={crystal.colors[1]} />
          <Backdrop colors={crystal.colors} />
          <CrystalMesh crystal={crystal} hover={hover} />
          <CausticPool color={crystal.colors[0]} y={-1.15} size={4} strength={hover ? 1.4 : 0.9} />
        </View>
        <span className="pointer-events-none absolute left-4 top-4 z-[1] rounded-full border border-cream/15 bg-black/20 px-3 py-1 label-caps text-cream/70 backdrop-blur">
          {crystal.form}
        </span>
      </div>
      <div className="mt-4 flex flex-col gap-3 px-1 md:mt-5 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="font-display text-2xl text-cream md:text-3xl">{crystal.name}</p>
          <p className="mt-1 text-sm text-cream/55">{crystal.keywords.join(' \u00b7 ')}</p>
        </div>
        <div className="flex items-center justify-between gap-2 md:flex-col md:items-end">
          <span className="font-display text-xl text-cream tabular-nums">${crystal.price}</span>
          <AddToBasket kind="crystal" slug={crystal.slug} variant="ghost" label="Add" />
        </div>
      </div>
    </Link>
  );
}
