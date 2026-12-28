import type { Metadata } from 'next';
import { buildRootWeb } from '@/lib/roots';
import { RootNetwork } from '@/components/woods/roots/RootNetwork';

export const metadata: Metadata = {
  title: 'The Wood Wide Web | El Woods',
  description: 'Beneath the forest floor, every plant in the El Woods Apothecary is connected. Follow the roots to see what they share.',
};

export default function RootsPage() {
  const web = buildRootWeb();
  const plants = web.nodes.filter((n) => n.kind !== 'seedling').length;
  const seedlings = web.nodes.length - plants;
  return (
    <div className="relative pb-24">
      <section className="relative mx-auto max-w-4xl px-6 pb-10 pt-32 text-center md:pt-40">
        <p className="label-caps text-woods-blue mist-in">The Wood Wide Web</p>
        <h1 className="mt-5 font-display text-5xl font-light italic leading-[1.02] text-cream mist-in md:text-7xl" style={{ animationDelay: '.15s' }}>
          Beneath the forest floor, everything is connected.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-cream/70 mist-in" style={{ animationDelay: '.35s' }}>
          Real forests share food and warnings through threads of fungus in the soil. Ours share what they do. Blue threads join plants
          with kindred properties; amber threads join the ones we blend together. Warming plants grow on the sunny slope, cooling ones
          down by the creek. Tap any plant to follow its roots.
        </p>
        <p className="mt-6 label-caps text-cream/40 mist-in" style={{ animationDelay: '.5s' }}>
          {plants} plants with full monographs &middot; {seedlings} seedlings still growing &middot; {web.edges.length} threads
        </p>
      </section>
      <RootNetwork web={web} />
      <p className="mx-auto mt-10 max-w-xl px-6 text-center text-sm text-cream/40">
        The web grows every time a new monograph is added to the Apothecary. For learning, not medical advice.
      </p>
    </div>
  );
}
