'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Wordmark } from '../Wordmark';
import { BasketIcon, MapIcon, SoundIcon } from './icons';
import { useWoods } from '@/lib/woods-store';
import { useWoodsTime } from '@/lib/use-woods-time';
import { ambience } from '@/lib/ambience';
import { TrailMap } from './TrailMap';
import { BasketDrawer } from './BasketDrawer';

export function Hud() {
  const pathname = usePathname();
  const basket = useWoods((s) => s.basket);
  const sound = useWoods((s) => s.sound);
  const toggleSound = useWoods((s) => s.toggleSound);
  const setBasketOpen = useWoods((s) => s.setBasketOpen);
  const setMapOpen = useWoods((s) => s.setMapOpen);
  const lastAdded = useWoods((s) => s.lastAdded);
  const { time, winter } = useWoodsTime();
  const [mounted, setMounted] = useState(false);
  const [bump, setBump] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => setMounted(true), []);

  const count = mounted ? basket.reduce((n, l) => n + l.qty, 0) : 0;

  useEffect(() => {
    if (!lastAdded) return;
    setBump(true);
    if (useWoods.getState().sound) ambience().chime();
    const id = window.setTimeout(() => setBump(false), 700);
    return () => window.clearTimeout(id);
  }, [lastAdded]);

  useEffect(() => {
    if (sound) ambience().start();
    else ambience().stop();
  }, [sound]);

  const walkTime = useWoods((s) => s.walkTime);
  const walkCreek = useWoods((s) => s.walkCreek);
  useEffect(() => {
    const scene = pathname.startsWith('/crystals') || (pathname === '/' && walkCreek) ? 'creek' : 'forest';
    // on the opening walk the soundscape follows the light, from dawn chorus to night crickets
    ambience().set(pathname === '/' && walkTime ? walkTime : time, winter, scene);
  }, [time, walkTime, walkCreek, winter, pathname]);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  const isHome = pathname === '/';
  const isAdmin = pathname.startsWith('/admin');
  if (isAdmin) return null;

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-700 ${
          !isHome && scrolled ? 'bg-gray-950/75 backdrop-blur-xl shadow-[0_1px_0_rgba(241,232,212,0.06)]' : ''
        }`}
      >
        <div className={`mx-auto flex max-w-[1600px] items-center justify-between px-5 transition-all duration-500 md:px-10 ${!isHome && scrolled ? 'py-3 md:py-3' : 'py-4 md:py-6'}`}>
          <Link
            href="/"
            aria-label="El Woods home"
            className={`text-cream transition-opacity duration-700 hover:text-cream ${isHome && !scrolled ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          >
            <Wordmark className="h-7 w-auto md:h-9 drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]" />
          </Link>
          <nav className="flex items-center gap-1 md:gap-2 text-cream">
            <button
              onClick={toggleSound}
              className="group flex h-11 items-center gap-2 rounded-full px-3 text-cream/85 transition hover:bg-white/5 hover:text-cream"
              aria-pressed={sound}
              aria-label={sound ? 'Turn forest sound off' : 'Turn forest sound on'}
            >
              <SoundIcon on={sound} className="h-6 w-6" />
              <span className="label-caps hidden md:inline">{sound ? 'Sound on' : 'Sound off'}</span>
            </button>
            <button
              onClick={() => setMapOpen(true)}
              className="flex h-11 items-center gap-2 rounded-full px-3 text-cream/85 transition hover:bg-white/5 hover:text-cream"
              aria-label="Open the trail map"
            >
              <MapIcon className="h-6 w-6" />
              <span className="label-caps hidden md:inline">Trail map</span>
            </button>
            <button
              onClick={() => setBasketOpen(true)}
              className={`relative flex h-11 items-center gap-2 rounded-full px-3 text-cream/85 transition hover:bg-white/5 hover:text-cream ${bump ? 'scale-110' : ''}`}
              style={{ transition: 'transform .35s cubic-bezier(.3,1.6,.5,1), background-color .2s' }}
              aria-label={`Open your basket, ${count} items`}
            >
              <BasketIcon className="h-6 w-6" />
              <span className="label-caps hidden md:inline">Basket</span>
              {count > 0 && (
                <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-woods-blue px-1 text-[10px] font-semibold text-gray-950 md:static md:ml-0.5">
                  {count}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>
      <TrailMap />
      <BasketDrawer />
    </>
  );
}
