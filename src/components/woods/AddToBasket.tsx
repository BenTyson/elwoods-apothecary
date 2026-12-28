'use client';

import { useState } from 'react';
import { useWoods, type ItemKind } from '@/lib/woods-store';

export function AddToBasket({
  kind,
  slug,
  className = '',
  label = 'Add to basket',
  variant = 'solid',
}: {
  kind: ItemKind;
  slug: string;
  className?: string;
  label?: string;
  variant?: 'solid' | 'ghost';
}) {
  const add = useWoods((s) => s.add);
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        add(kind, slug);
        setDone(true);
        window.setTimeout(() => setDone(false), 1800);
      }}
      className={`relative overflow-hidden rounded-full label-caps transition-all duration-300 ${
        variant === 'solid'
          ? 'bg-cream px-6 py-3.5 text-gray-950 hover:bg-white'
          : 'border border-cream/25 px-4 py-2.5 text-cream hover:border-cream/70 hover:bg-cream/5'
      } ${className}`}
    >
      <span className={`inline-block transition-all duration-300 ${done ? '-translate-y-6 opacity-0' : ''}`}>{label}</span>
      <span className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ${done ? '' : 'translate-y-6 opacity-0'}`}>
        In your basket &#10003;
      </span>
    </button>
  );
}
