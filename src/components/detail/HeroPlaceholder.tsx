import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { BotanicalKey } from '@/data/shop/blends';
import { Botanical } from '@/components/woods/Botanical';
import { DriftingLeaves } from '@/components/woods/DriftingLeaves';

interface HeroPlaceholderProps {
  variant: 'tea' | 'plant';
  name: string;
  subtitle?: string;
  pills?: React.ReactNode;
  meta?: string;
  className?: string;
  botanical?: BotanicalKey;
}

export function HeroPlaceholder({
  variant,
  name,
  subtitle,
  pills,
  meta,
  className,
  botanical,
}: HeroPlaceholderProps) {
  return (
    <div className={cn('herb-hero relative -mt-24 overflow-hidden pt-24 md:-mt-28 md:pt-28', className)}>
      <DriftingLeaves count={8} />
      <div className="relative mx-auto max-w-6xl px-6 pb-16 pt-10 md:pb-20">
        <Link
          href="/browse"
          className="mb-10 inline-flex items-center gap-3 label-caps text-cream/55 transition-colors hover:text-cream"
        >
          <svg className="h-3 w-6 rotate-180" viewBox="0 0 24 12" fill="none" stroke="currentColor" strokeWidth="1.2">
            <path d="M0 6h22M17 1l5 5-5 5" />
          </svg>
          The Herbarium
        </Link>

        <div className="flex flex-col-reverse items-start gap-10 md:flex-row md:items-center md:justify-between">
          <div className="flex-1">
            {pills && <div className="mb-5 flex flex-wrap items-center gap-3">{pills}</div>}
            <h1 className="font-display text-6xl font-light leading-[0.95] text-cream mist-in md:text-8xl">{name}</h1>
            {subtitle && (
              <p className="mt-4 font-display text-2xl italic text-cream/60 mist-in" style={{ animationDelay: '.2s' }}>
                {subtitle}
              </p>
            )}
            {meta && <p className="mt-4 max-w-xl text-sm leading-relaxed text-cream/45">{meta}</p>}
          </div>

          <div className="relative flex h-56 w-56 flex-shrink-0 items-center justify-center self-center md:h-72 md:w-72">
            <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(226,173,98,.16),transparent_65%)]" />
            <span className="absolute inset-3 rounded-full border border-cream/10" />
            <span className="absolute inset-7 rounded-full border border-dashed border-cream/[0.07]" />
            {variant === 'tea' ? (
              <Botanical name={botanical ?? 'tealeaf'} className="breathe relative h-40 w-40 text-cream/85 md:h-52 md:w-52" />
            ) : (
              <Botanical name={botanical ?? 'lemonbalm'} className="breathe relative h-40 w-40 text-cream/85 md:h-52 md:w-52" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
