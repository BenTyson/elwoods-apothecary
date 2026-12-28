'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wordmark } from './Wordmark';
import { outbound } from '@/data/shop/links';
import { places } from '@/data/shop/places';
import { SprigIcon } from './hud/icons';

export function WoodsFooter() {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null;
  return (
    <footer className="relative overflow-hidden border-t border-cream/10 bg-[#070e0a] px-6 pb-10 pt-20 md:px-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-woods-blue/40 to-transparent" />
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col items-center text-center">
          <SprigIcon className="h-6 w-20 text-woods-blue/70" />
          <Wordmark className="mt-6 h-16 w-auto text-cream md:h-24" />
          <p className="mt-5 label-caps text-woods-blue">F*ck normal. I want magic.</p>
        </div>
        <div className="mt-16 grid gap-10 text-sm md:grid-cols-3">
          <div>
            <p className="label-caps text-gray-500">Wander</p>
            <ul className="mt-4 space-y-2">
              {places.map((p) => (
                <li key={p.key}>
                  <Link href={p.href} className="font-display text-xl text-cream/85 hover:text-cream">
                    {p.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="label-caps text-gray-500">The Wardrobe</p>
            <p className="mt-4 text-gray-400">Vintage and revived clothing lives in our other shops.</p>
            <div className="mt-4 flex gap-3">
              <a href={outbound.depop.href} target="_blank" rel="noreferrer" className="rounded-full border border-cream/20 px-4 py-2 label-caps text-cream/90 hover:border-cream/60 hover:text-cream">
                Depop &#8599;
              </a>
              <a href={outbound.vinted.href} target="_blank" rel="noreferrer" className="rounded-full border border-cream/20 px-4 py-2 label-caps text-cream/90 hover:border-cream/60 hover:text-cream">
                Vinted &#8599;
              </a>
            </div>
          </div>
          <div>
            <p className="label-caps text-gray-500">A gentle note</p>
            <p className="mt-4 leading-relaxed text-gray-500">
              Everything in the Apothecary is for learning, not medical advice. Talk with a qualified practitioner before
              using herbs, especially if you are pregnant, nursing or taking medication.
            </p>
          </div>
        </div>
        <p className="mt-16 text-center text-xs tracking-[0.2em] text-gray-600">
          &copy; {new Date().getFullYear()} EL WOODS &middot; MADE BY HAND, IN THE TREES
        </p>
        <p className="mt-4 text-center text-[10px] leading-relaxed text-gray-700">
          Fox on the forest walk: model by PixelMannen (CC0), rigging and animation by tomkranis (
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline hover:text-gray-500">
            CC BY 4.0
          </a>
          ), glTF by AsoboStudio and scurest.
        </p>
      </div>
    </footer>
  );
}
