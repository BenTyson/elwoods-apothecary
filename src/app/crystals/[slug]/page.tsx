import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { crystals, getCrystal } from '@/data/shop/crystals';
import { AddToBasket } from '@/components/woods/AddToBasket';
import { CrystalViewerLazy } from '@/components/woods/crystals/CrystalViewerLazy';

export function generateStaticParams() {
  return crystals.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = getCrystal(slug);
  return c ? { title: `${c.name} | El Woods Crystal Hollow`, description: c.formation } : {};
}

const MOHS = ['Talc', 'Gypsum', 'Calcite', 'Fluorite', 'Apatite', 'Feldspar', 'Quartz', 'Topaz', 'Corundum', 'Diamond'];

export default async function CrystalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCrystal(slug);
  if (!c) notFound();
  const hard = parseFloat(c.hardness.split(' ')[0]);
  const hardTo = parseFloat(c.hardness.split(' ').pop() || c.hardness);
  const others = crystals.filter((x) => x.slug !== c.slug).slice(0, 6);

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[90vh]" style={{ background: `radial-gradient(45% 55% at 25% 40%, ${c.colors[0]}30, transparent 70%)` }} />
      <section className="relative mx-auto grid max-w-7xl gap-12 px-5 pb-24 pt-28 md:grid-cols-[1.1fr_1fr] md:gap-16 md:px-10 md:pt-36">
        <div className="md:sticky md:top-28 md:self-start">
          <CrystalViewerLazy slug={c.slug} />
        </div>
        <div>
          <nav className="label-caps text-cream/50">
            <Link href="/crystals" className="text-cream/60 hover:text-cream">
              The Crystal Hollow
            </Link>
            <span className="mx-2">/</span> {c.form}
          </nav>
          <h1 className="mt-5 font-display text-6xl font-light italic leading-none text-cream md:text-8xl">{c.name}</h1>
          <p className="mt-3 text-cream/55">{c.mineral}</p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <span className="font-display text-4xl text-cream tabular-nums">${c.price}</span>
            <span className="text-sm text-cream/50">{c.size} &middot; each stone is one of a kind</span>
          </div>
          <AddToBasket kind="crystal" slug={c.slug} className="mt-6 w-full md:w-auto md:min-w-[260px]" />

          <div className="mt-12 space-y-10">
            <div>
              <p className="label-caps text-woods-blue">How it was made</p>
              <p className="mt-3 text-lg leading-relaxed text-cream/80">{c.formation}</p>
            </div>
            <div>
              <p className="label-caps text-lantern">Folklore</p>
              <p className="mt-3 font-display text-2xl italic leading-snug text-cream/85">&ldquo;{c.folklore}&rdquo;</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {c.keywords.map((k) => (
                  <span key={k} className="rounded-full border border-cream/15 px-3 py-1 text-sm text-cream/75">
                    {k}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-cream/10 bg-white/[0.02] p-6">
              <div className="flex items-baseline justify-between">
                <p className="label-caps text-cream/50">Hardness</p>
                <p className="font-display text-2xl text-cream">{c.hardness} Mohs</p>
              </div>
              <div className="relative mt-5 h-2 rounded-full bg-gradient-to-r from-cream/10 via-cream/20 to-cream/40">
                <div
                  className="absolute top-1/2 h-4 -translate-y-1/2 rounded-full"
                  style={{
                    left: `${((hard - 1) / 9) * 100}%`,
                    width: `max(16px, ${((hardTo - hard) / 9) * 100}%)`,
                    background: c.colors[1],
                    boxShadow: `0 0 18px ${c.colors[0]}`,
                  }}
                />
              </div>
              <div className="mt-3 grid grid-cols-10 text-center text-[10px] text-cream/40">
                {MOHS.map((m, i) => (
                  <span key={m} title={m}>
                    {i + 1}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm text-cream/50">
                {hard >= 7 ? 'Hard enough to scratch glass, so it wears beautifully.' : 'Softer than quartz; keep it away from harder stones.'}
              </p>
            </div>
            <div className="flex gap-10 text-sm">
              <div>
                <p className="label-caps text-cream/45">Origin</p>
                <p className="mt-1 text-cream/80">{c.origin}</p>
              </div>
              <div>
                <p className="label-caps text-cream/45">Lustre</p>
                <p className="mt-1 capitalize text-cream/80">{c.sheen ?? 'glassy'}</p>
              </div>
            </div>
            <p className="text-xs text-cream/35">Folklore is shared as tradition, not as a health claim.</p>
          </div>
        </div>
      </section>

      <section className="border-t border-cream/10 px-5 py-20 md:px-10">
        <div className="mx-auto max-w-7xl">
          <h2 className="font-display text-4xl italic text-cream">More from the hollow</h2>
          <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-6">
            {others.map((o) => (
              <Link key={o.slug} href={`/crystals/${o.slug}`} className="group rounded-2xl border border-cream/10 p-5 text-center transition hover:border-cream/30">
                <span
                  className="mx-auto block h-14 w-14 rounded-full transition-transform duration-700 group-hover:scale-110"
                  style={{ background: `radial-gradient(circle at 35% 30%, #fff9 0, ${o.colors[1]} 25%, ${o.colors[0]} 60%, #000a 120%)`, boxShadow: `0 0 30px ${o.colors[0]}55` }}
                />
                <p className="mt-4 font-display text-xl text-cream">{o.name}</p>
                <p className="text-sm text-cream/45">${o.price}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
