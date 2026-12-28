import { cn } from '@/lib/utils';

interface QuickInfoItem {
  label: string;
  value: string;
  subValue?: string;
}

interface QuickInfoBarProps {
  items: QuickInfoItem[];
  className?: string;
}

export function QuickInfoBar({ items, className }: QuickInfoBarProps) {
  return (
    <div
      className={cn(
        'relative mx-auto -mt-6 max-w-5xl px-6',
        className
      )}
    >
      <div className={cn(
        'grid grid-cols-2 gap-px overflow-hidden rounded-[1.4rem] border border-cream/10 bg-cream/10 shadow-[0_20px_50px_-30px_rgba(0,0,0,.9)]',
        items.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'
      )}>
        {items.map((item) => (
          <div key={item.label} className="bg-[#0e1913] px-4 py-5 text-center">
            <span className="block label-caps text-cream/45">
              {item.label}
            </span>
            <span className={cn('mt-2 block text-cream', item.value.length > 34 ? 'text-sm leading-relaxed text-cream/80' : 'font-display text-xl leading-snug')}>
              {item.value}
            </span>
            {item.subValue && (
              <span className="block text-[11px] text-gray-500">{item.subValue}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
