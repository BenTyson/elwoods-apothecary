import { cn } from '@/lib/utils';

interface ContentSectionProps {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}

export function ContentSection({ id, title, children, className }: ContentSectionProps) {
  return (
    <section id={id} className={cn('scroll-mt-32', className)}>
      <h2 className="mb-6 flex items-center gap-4 font-display text-3xl font-normal italic text-cream md:text-4xl">
        {title}
      </h2>
      {children}
    </section>
  );
}
