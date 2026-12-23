import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { blends, getBlend } from '@/data/shop/blends';
import { getPlantById, getTeaById } from '@/lib/data';
import { SteepCup } from '@/components/woods/tea/SteepCup';
import { TeaTin } from '@/components/woods/tea/TeaTin';
import { Botanical } from '@/components/woods/Botanical';
import { AddToBasket } from '@/components/woods/AddToBasket';
import { ArrowIcon } from '@/components/woods/hud/icons';

export function generateStaticParams() {
  return blends.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const b = getBlend(slug);
  return b ? { title: `${b.name} | El Woods Tea Grove`, description: `${b.tagline}. ${b.story}` } : {};
}

const caffeineLevel = { none: 0, low: 1, moderate: 2, high: 3 } as const;

function firstSentence(text?: string) {
  if (!text) return '';
  const m = text.match(/^(.{40,220}?[.!?])\s/);
  return m ? m[1] : text.slice(0, 200) + '\u2026';
}

export default async function BlendPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const blend = getBlend(slug);
  if (!blend) notFound();
  const others = blends.filter((b) => b.slug !== blend.slug).slice(0, 3);
  const caf = caffeineLevel[blend.caffeine];

  return (
    <div className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[90vh]"
        style={{ background: `radial-gradient(50% 60% at 28% 35%, ${blend.label}26, transparent 70%), radial-gradient(40% 40% at 80% 10%, rgba(226,173,98,.12), transparent 70%)` }}
      />
      <section className="relative mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-28 md:grid-cols-[1.05fr_1fr] md:gap-16 md:px-10 md:pt-36">
        <div className="md:sticky md:top-28 md:self-start">
          <SteepCup blend={blend} />
        </div>

        <div>
          <nav className="label-caps text-cream/50">
            <Link href="/tea" className="text-cream/60 hover:text-cream">
              The Tea Grove
            </Link>{' '}
            <span className="mx-2">/</span> {blend.mood}
          </nav>
          <h1 className="mt-5 font-display text-6xl font-light italic leading-none text-cream md:text-8xl">{blend.name}</h1>
          <p className="mt-4 font-display text-2xl text-cream/75">{blend.tagline}</p>

          <div className="mt-8 flex flex-wrap items-center gap-5">
            <span className="font-display text-4xl text-cream tabular-nums">${blend.price}</span>
            <span className="text-sm text-cream/50">{blend.size} &middot; about 20 cups</span>
          </div>
          <AddToBasket kind="blend" slug={blend.slug} className="mt-6 w-full md:w-auto md:min-w-[260px]" />

          <p className="mt-10 max-w-xl text-lg leading-relaxed text-cream/80">{blend.story}</p>

          <div className="mt-10 grid grid-cols-3 divide-x divide-cream/10 rounded-2xl border border-cream/10 bg-white/[0.02]">
            {[
              ['Water', `${blend.steep.tempF}\u00b0F`],
              ['Steep', `${blend.steep.minutes} min`],
              ['Leaf', `${blend.steep.teaspoons} tsp / cup`],
            ].map(([k, v]) => (
              <div key={k} className="px-4 py-5 text-center">
                <p className="label-caps text-cream/45">{k}</p>
                <p className="mt-2 font-display text-2xl text-cream">{v}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-10 gap-y-6">
            <div>
              <p className="label-caps text-cream/45">Caffeine</p>
              <div className="mt-2 flex items-center gap-1.5" aria-label={`Caffeine: ${blend.caffeine}`}>
                {[1, 2, 3].map((n) => (
                  <svg key={n} viewBox="0 0 20 20" className={`h-5 w-5 ${n <= caf ? 'text-lantern' : 'text-cream/15'}`} fill="currentColor">
                    <path d="M10 1C15.5 5 16.5 12 10 19C3.5 12 4.5 5 10 1Z" />
                  </svg>
                ))}
                <span className="ml-2 text-sm capitalize text-cream/70">{blend.caffeine === 'none' ? 'Caffeine free' : blend.caffeine}</span>
              </div>
            </div>
            <div>
              <p className="label-caps text-cream/45">Tasting notes</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {blend.tasting.map((t) => (
                  <span key={t} className="rounded-full border border-cream/15 px-3 py-1 text-sm italic text-cream/80">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Ingredients */}
      <section className="relative border-t border-cream/10 bg-[#0a140f] px-5 py-24 md:px-10">
        <div className="mx-auto max-w-7xl">
          <p className="label-caps text-lantern">What&rsquo;s in the tin</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl italic text-cream md:text-5xl">Every ingredient has a story. Follow it into the Apothecary.</h2>
          <div className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-cream/10 bg-cream/10 sm:grid-cols-2 lg:grid-cols-4">
            {blend.ingredients.map((ing) => {
              const plant = ing.plantId ? getPlantById(ing.plantId) : undefined;
              const tea = ing.teaId ? getTeaById(ing.teaId) : undefined;
              const href = plant ? `/browse/${plant.id}` : tea ? `/browse/tea/${tea.id}` : undefined;
              const latin = plant?.latinName ?? (tea ? 'Camellia sinensis' : undefined);
              const blurb = plant ? firstSentence(plant.content.overview) : tea ? firstSentence(tea.content.overview) : 'A monograph for this plant is still growing in the Apothecary.';
              const Inner = (
                <div className="group flex h-full flex-col bg-[#0a140f] p-7 transition-colors hover:bg-[#0f1c15]">
                  <Botanical name={ing.botanical} className="h-24 w-24 text-cream/80 transition-transform duration-700 group-hover:-rotate-3 group-hover:scale-105" strokeWidth={0.9} />
                  <p className="mt-6 font-display text-3xl text-cream">{ing.name}</p>
                  {latin && <p className="mt-1 text-sm italic text-cream/45">{latin}</p>}
                  <p className="mt-4 flex-1 text-sm leading-relaxed text-cream/65">{blurb}</p>
                  {href ? (
                    <span className="mt-6 flex items-center gap-2 label-caps text-woods-blue">
                      Read the monograph <ArrowIcon className="h-3 w-6 transition-transform group-hover:translate-x-1" />
                    </span>
                  ) : (
                    <span className="mt-6 label-caps text-cream/30">Monograph growing</span>
                  )}
                </div>
              );
              return href ? (
                <Link key={ing.name} href={href} className="block">
                  {Inner}
                </Link>
              ) : (
                <div key={ing.name}>{Inner}</div>
              );
            })}
          </div>
          <p className="mt-6 text-xs text-cream/35">For learning, not medical advice.</p>
        </div>
      </section>

      {/* More from the grove */}
      <section className="mx-auto max-w-7xl px-5 py-24 md:px-10">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-4xl italic text-cream">More from the grove</h2>
          <Link href="/tea" className="label-caps text-woods-blue hover:text-cream">
            All teas &rarr;
          </Link>
        </div>
        <div className="mt-12 grid grid-cols-3 gap-4 md:gap-10">
          {others.map((b) => (
            <Link key={b.slug} href={`/tea/${b.slug}`} className="tin-card group text-center">
              <TeaTin blend={b} className="mx-auto w-full max-w-[180px] drop-shadow-[0_20px_25px_rgba(0,0,0,0.5)]" />
              <p className="mt-4 font-display text-xl text-cream md:text-2xl">{b.name}</p>
              <p className="text-sm text-cream/50">${b.price}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
