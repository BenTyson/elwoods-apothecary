import type { BotanicalKey } from '@/data/shop/blends';

// Trig rounded so server and browser render identical path strings.
const cos = (a: number) => Math.round(Math.cos(a) * 1e4) / 1e4;
const sin = (a: number) => Math.round(Math.sin(a) * 1e4) / 1e4;
const f = (v: number) => Math.round(v * 100) / 100;

// Fine-line botanical drawings, drawn on a 64 x 64 grid in an engraving style.
// They inherit colour from `currentColor`.

const paths: Record<BotanicalKey, React.ReactNode> = {
  chamomile: (
    <>
      <path d="M32 62C32 50 30 42 26 34" />
      <path d="M29 47c-5-1-8-4-9-8 5 0 8 3 9 8z" />
      <circle cx="24" cy="24" r="4.2" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const R = (v: number) => Math.round(v * 100) / 100;
        const x1 = R(24 + cos(a) * 5.5),
          y1 = R(24 + sin(a) * 5.5),
          x2 = R(24 + cos(a) * 12),
          y2 = R(24 + sin(a) * 12);
        const nx = R(-sin(a) * 1.8),
          ny = R(cos(a) * 1.8);
        return <path key={i} d={`M${x1} ${y1}Q${(x1 + x2) / 2 + nx} ${(y1 + y2) / 2 + ny} ${x2} ${y2}Q${(x1 + x2) / 2 - nx} ${(y1 + y2) / 2 - ny} ${x1} ${y1}`} />;
      })}
      <circle cx="22.5" cy="22.5" r=".7" fill="currentColor" />
      <circle cx="25.5" cy="24.5" r=".7" fill="currentColor" />
      <circle cx="48" cy="18" r="3" />
      <path d="M48 21c-1 8-6 16-14 24" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2;
        return <path key={i} d={`M${f(48 + cos(a) * 3.8)} ${f(18 + sin(a) * 3.8)}L${f(48 + cos(a) * 8)} ${f(18 + sin(a) * 8)}`} />;
      })}
    </>
  ),
  lavender: (
    <>
      <path d="M30 62C31 44 33 26 36 6" />
      <path d="M22 62c2-14 6-26 12-36" />
      {[8, 13, 18, 23, 28].map((y, i) => (
        <g key={y}>
          <ellipse cx={35.6 - i * 0.5 - 2.4} cy={y} rx="2" ry="3.2" transform={`rotate(-25 ${35.6 - i * 0.5 - 2.4} ${y})`} />
          <ellipse cx={35.6 - i * 0.5 + 2.4} cy={y + 1.5} rx="2" ry="3.2" transform={`rotate(25 ${35.6 - i * 0.5 + 2.4} ${y + 1.5})`} />
        </g>
      ))}
      {[26, 31, 36].map((y, i) => (
        <g key={y}>
          <ellipse cx={30 - i * 1.6 - 2.2} cy={y} rx="1.7" ry="2.7" transform={`rotate(-30 ${30 - i * 1.6 - 2.2} ${y})`} />
          <ellipse cx={30 - i * 1.6 + 2.2} cy={y + 1} rx="1.7" ry="2.7" transform={`rotate(30 ${30 - i * 1.6 + 2.2} ${y + 1})`} />
        </g>
      ))}
      <path d="M31 50c6-2 12-1 16 2-6 2-12 1-16-2zM29 44c-6-3-11-2-15 0 5 3 10 3 15 0z" />
    </>
  ),
  mint: (
    <>
      <path d="M32 62V8" />
      {[14, 26, 38, 50].map((y, i) => {
        const L = 15 - i * 1.5;
        const leaf = (dir: number) => {
          const tipX = 32 + dir * (L + 2);
          const tipY = y - L * 0.2;
          return `M32 ${y}C${32 + dir * 4} ${y - L * 0.6} ${32 + dir * L} ${y - L * 0.7} ${tipX} ${tipY}C${tipX - dir * 2} ${tipY + L * 0.6} ${32 + dir * 4} ${y + L * 0.5} 32 ${y}Z`;
        };
        return (
          <g key={y}>
            <path d={leaf(i % 2 ? 1 : -1)} />
            <path d={leaf(i % 2 ? -1 : 1)} />
            <path d={`M32 ${y}L${32 + (L - 2)} ${y - L * 0.3}M32 ${y}L${32 - (L - 2)} ${y - L * 0.3}`} opacity=".6" />
          </g>
        );
      })}
      <path d="M29 6c1-3 5-3 6 0" />
    </>
  ),
  ginger: (
    <>
      <path d="M8 40c4-6 10-8 16-6 3-6 10-8 15-4 5-3 12-2 15 3 4 1 6 5 4 9-3 4-8 4-11 2-4 4-10 4-14 1-5 3-12 3-16 0-4 2-9 1-9-5z" />
      <path d="M24 34c0 3 1 6 3 8M39 30c-1 3-1 7 1 10M50 34c-1 2 0 5 2 7" opacity=".6" />
      <path d="M14 38l2 2M30 44l1 2M44 42l2 1" opacity=".6" />
      <path d="M39 30c0-8 2-16 6-22M45 8c-4 2-6 6-5 11 4-2 6-6 5-11z" />
      <path d="M24 34c-2-8-6-14-12-18M12 16c1 5 4 8 9 8-1-5-4-8-9-8z" />
    </>
  ),
  elderberry: (
    <>
      <path d="M32 4v14M32 18L18 34M32 18l14 16M32 18v18M25 26L16 22M39 26l9-4" />
      {[
        [18, 36],
        [14, 40],
        [21, 41],
        [17, 45],
        [46, 36],
        [50, 40],
        [43, 41],
        [47, 45],
        [32, 39],
        [28, 43],
        [36, 43],
        [32, 47],
        [15, 24],
        [12, 20],
        [49, 24],
        [52, 20],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="2.6" />
          <circle cx={x - 0.8} cy={y - 0.8} r=".5" fill="currentColor" />
        </g>
      ))}
      <path d="M32 4c-6 2-10 7-10 13 6-2 10-7 10-13zM32 4c6 2 10 7 10 13-6-2-10-7-10-13z" opacity=".8" />
    </>
  ),
  rose: (
    <>
      <path d="M32 62c0-10 1-18 0-26" />
      <path d="M31 50c-6 0-11-3-13-8 6 0 11 3 13 8zM32 44c5-2 10-1 13 3-5 2-10 1-13-3z" />
      <path d="M32 36c-9 0-14-6-14-13 0-5 4-9 8-10 2-4 9-5 12-1 5 0 8 4 8 9 0 9-6 15-14 15z" />
      <path d="M27 18c3-2 7-1 9 2-1 4-5 6-9 5-2-2-2-5 0-7z" />
      <path d="M25 25c2 4 7 6 12 3M22 22c0 6 4 10 10 11M38 18c4 3 5 8 2 13" opacity=".7" />
    </>
  ),
  hibiscus: (
    <>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const x = f(32 + cos(a) * 15),
          y = f(30 + sin(a) * 15);
        const x1 = f(32 + cos(a - 0.6) * 22),
          y1 = f(30 + sin(a - 0.6) * 22);
        const x2 = f(32 + cos(a + 0.6) * 22),
          y2 = f(30 + sin(a + 0.6) * 22);
        return <path key={i} d={`M32 30C${x1} ${y1} ${x} ${y} ${f(32 + cos(a) * 21)} ${f(30 + sin(a) * 21)}C${x} ${y} ${x2} ${y2} 32 30`} />;
      })}
      <path d="M32 30c3-4 6-9 7-15" />
      <circle cx="39.5" cy="14" r="1.2" fill="currentColor" />
      <circle cx="37" cy="16" r=".8" fill="currentColor" />
      <path d="M32 46v16" />
    </>
  ),
  cinnamon: (
    <>
      <path d="M10 46L46 10c4-2 8 2 6 6L16 52c-4 2-8-2-6-6z" />
      <path d="M13 43l33-33M16 50l33-33" opacity=".6" />
      <path d="M46 10c3 1 5 3 6 6M10 46c1 3 3 5 6 6" />
      <path d="M20 56L54 22c3-1 6 2 5 5L25 61" opacity=".7" />
      <path d="M22 40l4 4M30 32l4 4M38 24l4 4" opacity=".5" />
    </>
  ),
  citrus: (
    <>
      <circle cx="32" cy="34" r="20" />
      <circle cx="32" cy="34" r="16.5" opacity=".7" />
      {Array.from({ length: 9 }).map((_, i) => {
        const a = (i / 9) * Math.PI * 2;
        return <path key={i} d={`M32 34L${f(32 + cos(a) * 15.5)} ${f(34 + sin(a) * 15.5)}`} />;
      })}
      <path d="M32 14c2-5 6-8 12-8-1 6-6 9-12 8z" />
    </>
  ),
  tealeaf: (
    <>
      <path d="M32 62V30" />
      <path d="M32 30c-10-2-16-12-14-24 10 3 15 12 14 24z" />
      <path d="M32 30c-4-7-8-14-13-22" opacity=".6" />
      <path d="M32 40c8-2 14-9 14-19-8 2-13 9-14 19z" />
      <path d="M32 40c4-6 8-12 13-17" opacity=".6" />
      <path d="M32 50c-7 0-12-4-14-10 7 0 12 4 14 10z" />
      <path d="M33 31c1-4 3-6 5-7-1 3-2 5-5 7z" />
    </>
  ),
  lemongrass: (
    <>
      <path d="M28 62C26 44 20 26 10 8M30 62c0-18 0-36 6-56M33 62c2-16 8-32 20-46M27 62C22 48 14 38 4 32" />
      <path d="M26 62h10" />
      <path d="M29 56c1-6 1-12 0-18" opacity=".5" />
    </>
  ),
  cardamom: (
    <>
      <path d="M20 46c-6-10-2-24 8-28 8 4 10 18 2 28-3 3-7 3-10 0z" />
      <path d="M25 47c-2-9-1-19 3-29M28 18l1-5" opacity=".7" />
      <path d="M38 52c-3-8 1-18 9-20 6 4 6 15-1 20-3 2-6 2-8 0z" />
      <path d="M42 53c0-7 2-14 5-21" opacity=".7" />
      <circle cx="44" cy="20" r="1.8" />
      <circle cx="49" cy="17" r="1.8" />
      <circle cx="47" cy="23" r="1.8" />
    </>
  ),
  fennel: (
    <>
      <path d="M32 62V30M32 30L16 12M32 30L48 12M32 30V8M32 30L22 10M32 30L42 10" />
      {[
        [16, 12],
        [48, 12],
        [32, 8],
        [22, 10],
        [42, 10],
      ].map(([x, y], i) => (
        <g key={i}>
          <ellipse cx={x} cy={y - 2} rx="1.4" ry="2.6" />
          <ellipse cx={x - 3} cy={y} rx="1.4" ry="2.6" transform={`rotate(-30 ${x - 3} ${y})`} />
          <ellipse cx={x + 3} cy={y} rx="1.4" ry="2.6" transform={`rotate(30 ${x + 3} ${y})`} />
        </g>
      ))}
      <path d="M32 46c-6-4-12-4-18-2M32 52c6-4 12-4 18-2" opacity=".6" />
    </>
  ),
  root: (
    <>
      <path d="M32 4c-2 6 0 10 0 16" />
      <path d="M32 4c-6 0-10 3-12 8M32 4c6 0 10 3 12 8" opacity=".7" />
      <path d="M26 20h12c1 10-1 20-6 34-5-14-7-24-6-34z" />
      <path d="M29 24c1 8 2 14 3 22M34 26c0 5-1 9-2 14" opacity=".6" />
      <path d="M28 32c-6 2-10 6-12 12M36 36c6 2 10 6 12 12M30 42c-4 4-5 8-5 12" />
    </>
  ),
  rosehip: (
    <>
      <path d="M32 62c0-8-2-16-6-22" />
      <path d="M26 40c-7-2-10-10-6-18 4-7 13-8 17-1 4 7-1 17-11 19z" />
      <path d="M22 18c-2-4 0-7 3-8M28 15c0-4 2-6 5-7M33 18c2-3 5-4 8-3" />
      <path d="M24 26c1 4 4 7 8 8" opacity=".6" />
      <path d="M44 48c-5 0-8-3-9-7 5 0 8 3 9 7z" />
    </>
  ),
  lemonbalm: (
    <>
      <path d="M32 62V12" />
      {[
        [18, 12],
        [32, 14],
        [46, 16],
      ].map(([y, L], i) => (
        <g key={y}>
          <path d={`M32 ${y}c-${L}-1-${L + 2} ${L * 0.6}-${L * 0.4} ${L * 0.8}c${L * 0.3} 0 ${L * 0.55}-${L * 0.4} ${L * 0.4}-${L * 0.8}z`} />
          <path d={`M32 ${y + 4}c${L}-1 ${L + 2} ${L * 0.6} ${L * 0.4} ${L * 0.8}c-${L * 0.3} 0-${L * 0.55}-${L * 0.4}-${L * 0.4}-${L * 0.8}z`} />
          <path d={`M30 ${y + 2}l-${L * 0.7} ${L * 0.4}M34 ${y + 6}l${L * 0.7} ${L * 0.4}`} opacity={0.5 + i * 0.1} />
        </g>
      ))}
      <path d="M28 10c1-4 7-4 8 0" />
    </>
  ),
  clove: (
    <>
      <path d="M24 60L30 26M40 60L36 30" />
      <circle cx="30" cy="20" r="4.5" />
      <path d="M25 22l-4-5M35 22l4-5M28 16l-1-5M33 16l2-5" />
      <circle cx="36" cy="25" r="3.6" />
      <path d="M33 28l-3-3M39 28l3-3" />
    </>
  ),
  cacao: (
    <>
      <path d="M32 6c10 4 14 16 12 30-2 12-7 20-12 22-5-2-10-10-12-22-2-14 2-26 12-30z" />
      <path d="M32 6c3 10 4 32 0 52M32 6c-3 10-4 32 0 52" opacity=".6" />
      <path d="M24 14c-3 10-3 26 2 38M40 14c3 10 3 26-2 38" opacity=".4" />
      <path d="M32 6V2" />
    </>
  ),
};

export function Botanical({
  name,
  className,
  strokeWidth = 1,
  x,
  y,
  size,
}: {
  name: BotanicalKey;
  className?: string;
  strokeWidth?: number;
  x?: number;
  y?: number;
  size?: number;
}) {
  return (
    <svg viewBox="0 0 64 64" x={x} y={y} width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {paths[name]}
    </svg>
  );
}
