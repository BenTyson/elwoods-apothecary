import Link from 'next/link';
import { Plant } from '@/types';
import { formatLabel } from '@/lib/data';
import { cn } from '@/lib/utils';
import { Botanical } from '@/components/woods/Botanical';
import { plantBotanical } from '@/lib/roots';

interface HerbCardProps {
  plant: Plant;
  featured?: boolean;
  className?: string;
}

/** A herbarium specimen sheet: pressed-plant drawing, name, and what it tends to. */
export function HerbCard({ plant, className }: HerbCardProps) {
  return (
    <Link href={`/browse/${plant.id}`} className="block h-full">
      <article
        className={cn(
          'specimen group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] p-6 transition duration-500',
          'hover:-translate-y-1',
          className
        )}
      >
        <div className="relative mx-auto mb-5 flex h-40 w-full items-center justify-center">
          <span className="absolute inset-x-10 bottom-1 h-6 rounded-[50%] bg-black/30 blur-md" />
          <Botanical
            name={plantBotanical(plant.id)}
            className="relative h-36 w-36 text-cream/80 transition duration-700 group-hover:scale-105 group-hover:text-cream"
          />
          <span className="specimen-tape absolute left-1/2 top-3 -translate-x-1/2" aria-hidden />
        </div>

        <p className="font-display text-sm italic text-cream/50">{plant.latinName}</p>
        <h3 className="font-display text-3xl leading-tight text-cream">{plant.commonName}</h3>

        <p className="mt-2 label-caps text-woods-blue/80">
          {plant.bodySystems.slice(0, 3).map(formatLabel).join(' \u00b7 ')}
        </p>

        <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-cream/60">{plant.content.overview}</p>

        <div className="mt-auto flex items-center gap-2 pt-5 label-caps text-lantern/80 transition group-hover:text-lantern">
          Read the monograph
          <svg className="h-3 w-6 transition-transform duration-500 group-hover:translate-x-1" viewBox="0 0 24 12" fill="none" stroke="currentColor" strokeWidth="1.2">
            <path d="M0 6h22M17 1l5 5-5 5" />
          </svg>
        </div>
      </article>
    </Link>
  );
}
