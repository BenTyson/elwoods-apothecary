'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { lineDetails, useWoods } from '@/lib/woods-store';
import { BasketIcon, CloseIcon } from './icons';

export function BasketDrawer() {
  const open = useWoods((s) => s.basketOpen);
  const setOpen = useWoods((s) => s.setBasketOpen);
  const basket = useWoods((s) => s.basket);
  const setQty = useWoods((s) => s.setQty);
  const [note, setNote] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) {
      setNote(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  const lines = mounted
    ? basket.map((l) => ({ line: l, d: lineDetails(l) })).filter((x) => x.d)
    : [];
  const subtotal = lines.reduce((n, x) => n + x.d!.price * x.line.qty, 0);

  return (
    <div className={`fixed inset-0 z-[75] ${open ? 'visible' : 'invisible'}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity duration-500 ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={() => setOpen(false)}
      />
      <aside
        role="dialog"
        aria-label="Your basket"
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-cream/10 bg-[#0d1813] shadow-2xl transition-transform duration-700 ease-[cubic-bezier(.2,.8,.2,1)] ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="relative overflow-hidden border-b border-cream/10 px-7 pb-6 pt-7">
          <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(45deg,#f1e8d4_0_2px,transparent_2px_9px),repeating-linear-gradient(-45deg,#f1e8d4_0_2px,transparent_2px_9px)]" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="label-caps text-woods-blue/80">Your basket</p>
              <p className="mt-1 font-display text-3xl italic text-cream">What you&rsquo;ve gathered</p>
            </div>
            <button onClick={() => setOpen(false)} className="rounded-full p-2 text-cream/70 hover:bg-white/5 hover:text-cream" aria-label="Close basket">
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-7 py-6">
          {lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <BasketIcon className="h-16 w-16 text-cream/25" />
              <p className="mt-5 font-display text-2xl italic text-cream/80">Your basket is empty</p>
              <p className="mt-2 max-w-xs text-sm text-gray-400">Wander the grove and the hollow. Anything you gather will wait for you here.</p>
              <div className="mt-6 flex gap-3">
                <Link href="/tea" onClick={() => setOpen(false)} className="rounded-full border border-cream/25 px-5 py-2.5 label-caps text-cream hover:border-cream/60 hover:text-cream">
                  Teas
                </Link>
                <Link href="/crystals" onClick={() => setOpen(false)} className="rounded-full border border-cream/25 px-5 py-2.5 label-caps text-cream hover:border-cream/60 hover:text-cream">
                  Crystals
                </Link>
              </div>
            </div>
          ) : (
            <ul className="space-y-5">
              {lines.map(({ line, d }) => (
                <li key={line.kind + line.slug} className="flex items-center gap-4">
                  <span
                    className="h-12 w-12 flex-none rounded-full ring-1 ring-cream/20"
                    style={{ background: `radial-gradient(circle at 35% 30%, #fff8 0, ${d!.color} 38%, #0008 120%)` }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-xl text-cream">{d!.name}</p>
                    <p className="text-xs text-gray-400">{d!.sub}</p>
                  </div>
                  <div className="flex items-center gap-2 text-cream">
                    <button className="h-8 w-8 rounded-full border border-cream/20 hover:border-cream/50" onClick={() => setQty(line.kind, line.slug, line.qty - 1)} aria-label={`One fewer ${d!.name}`}>
                      &minus;
                    </button>
                    <span className="w-5 text-center tabular-nums">{line.qty}</span>
                    <button className="h-8 w-8 rounded-full border border-cream/20 hover:border-cream/50" onClick={() => setQty(line.kind, line.slug, line.qty + 1)} aria-label={`One more ${d!.name}`}>
                      +
                    </button>
                  </div>
                  <p className="w-14 text-right tabular-nums text-cream/90">${d!.price * line.qty}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="border-t border-cream/10 px-7 py-6">
            <div className="flex items-baseline justify-between">
              <span className="label-caps text-gray-400">Subtotal</span>
              <span className="font-display text-3xl text-cream tabular-nums">${subtotal.toFixed(2)}</span>
            </div>
            <p className="mt-1 text-xs text-gray-500">Shipping calculated at checkout. Every order is packed by hand.</p>
            <button
              onClick={() => setNote(true)}
              className="mt-5 w-full rounded-full bg-cream py-4 label-caps text-gray-950 transition hover:bg-white"
            >
              Bring it home
            </button>
            {note && (
              <p className="mt-3 text-center text-sm text-woods-blue">
                The cabin counter opens very soon. Checkout is the next thing we&rsquo;re building.
              </p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
