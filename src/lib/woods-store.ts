'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { blends } from '@/data/shop/blends';
import { crystals } from '@/data/shop/crystals';

export type ItemKind = 'blend' | 'crystal';
export interface BasketLine {
  kind: ItemKind;
  slug: string;
  qty: number;
}

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

interface WoodsState {
  basket: BasketLine[];
  basketOpen: boolean;
  mapOpen: boolean;
  sound: boolean;
  timeOverride: TimeOfDay | null;
  /** The light on the opening walk, which passes from dawn to night as you go deeper. */
  walkTime: TimeOfDay | null;
  /** True while the walker is near the creek, so the water can be heard. */
  walkCreek: boolean;
  lastAdded: { slug: string; at: number } | null;
  add: (kind: ItemKind, slug: string) => void;
  setQty: (kind: ItemKind, slug: string, qty: number) => void;
  setBasketOpen: (open: boolean) => void;
  setMapOpen: (open: boolean) => void;
  toggleSound: () => void;
  setTimeOverride: (t: TimeOfDay | null) => void;
  setWalkTime: (t: TimeOfDay | null) => void;
  setWalkCreek: (on: boolean) => void;
}

export const useWoods = create<WoodsState>()(
  persist(
    (set) => ({
      basket: [],
      basketOpen: false,
      mapOpen: false,
      sound: false,
      timeOverride: null,
      walkTime: null,
      walkCreek: false,
      lastAdded: null,
      add: (kind, slug) =>
        set((s) => {
          const existing = s.basket.find((l) => l.kind === kind && l.slug === slug);
          const basket = existing
            ? s.basket.map((l) => (l === existing ? { ...l, qty: l.qty + 1 } : l))
            : [...s.basket, { kind, slug, qty: 1 }];
          return { basket, lastAdded: { slug, at: Date.now() } };
        }),
      setQty: (kind, slug, qty) =>
        set((s) => ({
          basket:
            qty <= 0
              ? s.basket.filter((l) => !(l.kind === kind && l.slug === slug))
              : s.basket.map((l) => (l.kind === kind && l.slug === slug ? { ...l, qty } : l)),
        })),
      setBasketOpen: (basketOpen) => set({ basketOpen, mapOpen: false }),
      setMapOpen: (mapOpen) => set({ mapOpen, basketOpen: false }),
      toggleSound: () => set((s) => ({ sound: !s.sound })),
      setTimeOverride: (timeOverride) => set({ timeOverride }),
      setWalkTime: (walkTime) => set({ walkTime }),
      setWalkCreek: (walkCreek) => set({ walkCreek }),
    }),
    {
      name: 'elwoods-basket',
      partialize: (s) => ({ basket: s.basket, timeOverride: s.timeOverride }),
    }
  )
);

export function lineDetails(line: BasketLine) {
  if (line.kind === 'blend') {
    const b = blends.find((x) => x.slug === line.slug);
    return b ? { name: b.name, price: b.price, sub: b.size, color: b.label } : null;
  }
  const c = crystals.find((x) => x.slug === line.slug);
  return c ? { name: c.name, price: c.price, sub: c.size, color: c.colors[0] } : null;
}

export function timeFromClock(date = new Date()): TimeOfDay {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 16.5) return 'day';
  if (h >= 16.5 && h < 19.5) return 'dusk';
  return 'night';
}

export function isWinter(date = new Date()) {
  const m = date.getMonth();
  return m === 11 || m <= 1;
}

/** The nearest named time of day at walk progress p, for the soundscape. */
export function timeAtDepth(p: number): TimeOfDay {
  if (p < 0.12) return 'dawn';
  if (p < 0.48) return 'day';
  if (p < 0.66) return 'dusk';
  return 'night';
}
