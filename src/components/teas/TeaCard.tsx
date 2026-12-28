import Link from 'next/link';
import { Tea } from '@/types';
import { Pill } from '@/components/ui/Pill';
import { cn } from '@/lib/utils';
import { formatLabel } from '@/lib/data';
import { Botanical } from '@/components/woods/Botanical';

interface TeaCardProps {
  tea: Tea;
  className?: string;
}

function getTeaTypeVariant(teaType: string) {
  const mapping: Record<string, 'green' | 'amber' | 'purple' | 'rose' | 'orange' | 'blue' | 'default'> = {
    green: 'green',
    white: 'rose',
    oolong: 'amber',
    black: 'orange',
    dark: 'purple',
    blend: 'blue',
    yellow: 'amber',
  };
  return mapping[teaType] || 'default';
}

function getCaffeineLabel(level: string) {
  const labels: Record<string, string> = {
    'none': 'Caffeine Free',
    'very-low': 'Very Low Caffeine',
    'low': 'Low Caffeine',
    'moderate': 'Moderate Caffeine',
    'high': 'High Caffeine',
    'very-high': 'Very High Caffeine',
  };
  return labels[level] || level;
}

export function TeaCard({ tea, className }: TeaCardProps) {
  return (
    <Link href={`/browse/tea/${tea.id}`} className="block h-full">
      <article
        className={cn(
          'specimen group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] p-6 transition duration-500',
          'hover:-translate-y-1',
          className
        )}
      >
        <Botanical name="tealeaf" className="pointer-events-none absolute -right-4 -top-4 h-28 w-28 text-cream/10 transition duration-700 group-hover:rotate-6 group-hover:text-cream/20" />
        {/* Tea type + origin */}
        <div className="flex items-center gap-2">
          <Pill variant={getTeaTypeVariant(tea.teaType)}>
            {formatLabel(tea.teaType)}
          </Pill>
          <span className="label-caps text-cream/45">
            {tea.origin.country}
          </span>
        </div>

        {/* Tea name */}
        <h3 className="mt-3 font-display text-3xl leading-tight text-cream">
          {tea.name}
        </h3>

        {/* Caffeine level */}
        <div className="mt-3">
          <Pill variant="default">
            {getCaffeineLabel(tea.caffeine.level)}
          </Pill>
        </div>

        {/* Overview excerpt */}
        <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-cream/60">
          {tea.content.overview}
        </p>

        {/* Learn more indicator */}
        <div className="mt-auto flex items-center gap-1 pt-5 label-caps text-lantern/80 transition group-hover:text-lantern">
          <span>Read about it</span>
          <svg
            className="h-4 w-4 transition-transform group-hover:translate-x-1"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </div>
      </article>
    </Link>
  );
}
