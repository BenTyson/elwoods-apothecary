import type { Metadata } from 'next';
import dynamic from 'next/dynamic';

const CrystalHollow = dynamic(() => import('@/components/woods/crystals/CrystalHollow').then((m) => m.CrystalHollow));

export const metadata: Metadata = {
  title: 'The Crystal Hollow | El Woods',
  description: 'Crystals and stones from El Woods: amethyst, labradorite, moss agate and more, with the geology behind each one.',
};

export default function CrystalsPage() {
  return <CrystalHollow />;
}
