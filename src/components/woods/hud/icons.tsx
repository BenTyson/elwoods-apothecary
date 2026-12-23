type P = { className?: string };

export const BasketIcon = ({ className }: P) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M9 13c0-5 3-8 7-8s7 3 7 8" />
    <path d="M4.5 13h23l-2.6 12.2a2 2 0 0 1-2 1.6H9.1a2 2 0 0 1-2-1.6L4.5 13z" />
    <path d="M6 17.5h20M7 22h18" opacity=".7" />
    <path d="M11 13l1.2 13.6M16 13v13.8M21 13l-1.2 13.6" opacity=".55" />
  </svg>
);

export const MapIcon = ({ className }: P) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 8l7-3 10 3 7-3v19l-7 3-10-3-7 3z" />
    <path d="M11 5v19M21 8v19" opacity=".6" />
    <path d="M7 19c3-1 4 1 6-1s2-4 5-4 3 3 6 2" strokeDasharray="1.2 2.2" />
  </svg>
);

export const SoundIcon = ({ className, on }: P & { on: boolean }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" aria-hidden>
    {[6, 10, 14, 18, 22, 26].map((x, i) => {
      const h = on ? [5, 9, 13, 8, 11, 6][i] : 1.2;
      return (
        <line key={x} x1={x} x2={x} y1={16 - h / 2} y2={16 + h / 2}>
          {on && (
            <animate
              attributeName="y1"
              values={`${16 - h / 2};${16 - h / 4};${16 - h / 2}`}
              dur={`${0.9 + i * 0.17}s`}
              repeatCount="indefinite"
            />
          )}
        </line>
      );
    })}
  </svg>
);

export const CloseIcon = ({ className }: P) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" aria-hidden>
    <path d="M8 8l16 16M24 8L8 24" />
  </svg>
);

export const ArrowIcon = ({ className }: P) => (
  <svg viewBox="0 0 32 16" className={className} fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2 8h27M23 2.5L29 8l-6 5.5" />
  </svg>
);

export const SprigIcon = ({ className }: P) => (
  <svg viewBox="0 0 64 24" className={className} fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="round" aria-hidden>
    <path d="M2 12c18 0 40-1 60 0" />
    {[8, 16, 24, 32, 40, 48].map((x, i) => (
      <g key={x}>
        <path d={`M${x} 12c2-${5 - i * 0.4} 6-${6 - i * 0.5} 9-${6 - i * 0.6}`} />
        <path d={`M${x} 12c2 ${5 - i * 0.4} 6 ${6 - i * 0.5} 9 ${6 - i * 0.6}`} />
      </g>
    ))}
  </svg>
);
