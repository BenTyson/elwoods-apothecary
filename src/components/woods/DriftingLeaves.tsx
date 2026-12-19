'use client';

import { useMemo } from 'react';
import { rng } from './forest/textures';

/** Leaves that drift down through a section, pure CSS animation. */
export function DriftingLeaves({ count = 12, color = 'var(--sage)' }: { count?: number; color?: string }) {
  const leaves = useMemo(() => {
    const r = rng(99);
    return Array.from({ length: count }, () => ({
      left: r() * 100,
      delay: -r() * 20,
      dur: 14 + r() * 14,
      size: 10 + r() * 16,
      sway: 30 + r() * 80,
      rot: r() * 360,
      op: 0.25 + r() * 0.45,
    }));
  }, [count]);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {leaves.map((l, i) => (
        <span
          key={i}
          className="leaf-fall"
          style={
            {
              left: `${l.left}%`,
              animationDelay: `${l.delay}s`,
              animationDuration: `${l.dur}s`,
              '--sway': `${l.sway}px`,
              '--rot': `${l.rot}deg`,
              opacity: l.op,
            } as React.CSSProperties
          }
        >
          <svg viewBox="0 0 20 20" width={l.size} height={l.size} fill={color}>
            <path d="M10 1c5 3 7 9 3 15-2 2-4 3-6 3 0-6 1-12 3-18z" opacity=".9" />
            <path d="M10 1c-3 6-4 12-3 18" stroke="#0008" strokeWidth=".6" fill="none" />
          </svg>
        </span>
      ))}
    </div>
  );
}
