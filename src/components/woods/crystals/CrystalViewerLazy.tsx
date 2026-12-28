'use client';

import dynamic from 'next/dynamic';
import { getCrystal } from '@/data/shop/crystals';

const CrystalViewer = dynamic(() => import('./CrystalViewer').then((m) => m.CrystalViewer), {
  ssr: false,
  loading: () => <div className="aspect-square w-full animate-pulse rounded-[2.5rem] bg-white/[0.03] ring-1 ring-cream/10" />,
});

export function CrystalViewerLazy({ slug }: { slug: string }) {
  const c = getCrystal(slug);
  return c ? <CrystalViewer crystal={c} /> : null;
}
