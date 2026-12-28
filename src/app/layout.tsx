import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import { Hud } from '@/components/woods/hud/Hud';
import { WoodsFooter } from '@/components/woods/WoodsFooter';

const display = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--ff-display',
  display: 'swap',
});

const text = Source_Serif_4({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--ff-text',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'El Woods | Tea, Crystals & Apothecary',
  description:
    'Step into the woods. Small-batch tea blends, crystals, and a living library of plant knowledge from El Woods.',
  openGraph: {
    title: 'El Woods | Tea, Crystals & Apothecary',
    description: 'Step into the woods. Small-batch tea blends, crystals, and a living library of plant knowledge.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#08100c',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body className="grain min-h-screen bg-gray-950 font-text text-gray-300 antialiased">
        <Hud />
        <main>{children}</main>
        <WoodsFooter />
      </body>
    </html>
  );
}
