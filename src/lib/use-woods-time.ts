'use client';

import { useEffect, useState } from 'react';
import { isWinter, timeFromClock, useWoods, type TimeOfDay } from './woods-store';

/** Time of day in the woods: the visitor's own clock unless they changed the sky. */
export function useWoodsTime(): { time: TimeOfDay; winter: boolean; ready: boolean } {
  const override = useWoods((s) => s.timeOverride);
  const [clock, setClock] = useState<TimeOfDay>('day');
  const [winter, setWinter] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const tick = () => {
      setClock(timeFromClock());
      setWinter(isWinter());
    };
    tick();
    setReady(true);
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return { time: override ?? clock, winter, ready };
}

export const timeLabels: Record<TimeOfDay, string> = {
  dawn: 'Dawn',
  day: 'Midday',
  dusk: 'Dusk',
  night: 'Night',
};
