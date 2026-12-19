import type { Blend } from '@/data/shop/blends';
import { Botanical } from '../Botanical';

/** An illustrated tea tin with a printed paper label. Pure SVG, so it is crisp at any size. */
export function TeaTin({ blend, className }: { blend: Blend; className?: string }) {
  const id = blend.slug;
  const name = blend.name;
  const long = name.length > 12;
  return (
    <svg viewBox="0 0 200 270" className={className} role="img" aria-label={`${name} tea tin`}>
      <defs>
        <linearGradient id={`body-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#0c1511" />
          <stop offset=".18" stopColor="#24342b" />
          <stop offset=".32" stopColor="#3b4c41" />
          <stop offset=".48" stopColor="#1f2d25" />
          <stop offset=".85" stopColor="#111b16" />
          <stop offset="1" stopColor="#070c09" />
        </linearGradient>
        <linearGradient id={`shade-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".55" />
          <stop offset=".22" stopColor="#000" stopOpacity="0" />
          <stop offset=".34" stopColor="#fff" stopOpacity=".22" />
          <stop offset=".5" stopColor="#000" stopOpacity="0" />
          <stop offset=".8" stopColor="#000" stopOpacity=".18" />
          <stop offset="1" stopColor="#000" stopOpacity=".6" />
        </linearGradient>
        <linearGradient id={`lid-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#5a4a35" />
          <stop offset=".25" stopColor="#b99a6a" />
          <stop offset=".36" stopColor="#f3dcae" />
          <stop offset=".5" stopColor="#a5875a" />
          <stop offset=".85" stopColor="#5e4c33" />
          <stop offset="1" stopColor="#2e2517" />
        </linearGradient>
        <filter id={`paper-${id}`}>
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="4" result="n" />
          <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .18 0" />
          <feComposite in2="SourceGraphic" operator="in" />
          <feBlend in="SourceGraphic" mode="multiply" />
        </filter>
      </defs>
      <ellipse cx="100" cy="256" rx="78" ry="9" fill="#000" opacity=".45" />
      {/* body */}
      <rect x="28" y="62" width="144" height="190" rx="6" fill={`url(#body-${id})`} />
      <ellipse cx="100" cy="250" rx="72" ry="5" fill="#000" opacity=".35" />
      {/* label */}
      <g>
        <rect x="28" y="98" width="144" height="124" fill={blend.label} filter={`url(#paper-${id})`} />
        <rect x="28" y="98" width="144" height="124" fill={`url(#shade-${id})`} />
        <rect x="38" y="106" width="124" height="108" fill="none" stroke="#1b241f" strokeOpacity=".55" strokeWidth=".8" />
        <rect x="41" y="109" width="118" height="102" fill="none" stroke="#1b241f" strokeOpacity=".35" strokeWidth=".5" />
        <text x="100" y="124" textAnchor="middle" fontSize="7.5" letterSpacing="3.2" fill="#1b241f" fillOpacity=".8" fontFamily="var(--ff-text), serif">
          EL WOODS
        </text>
        <g color="#1b241f" opacity=".85">
          <Botanical name={blend.hero} x={78} y={128} size={44} strokeWidth={1.5} />
        </g>
        <text
          x="100"
          y="188"
          textAnchor="middle"
          fontSize={long ? 15 : 19}
          fontStyle="italic"
          fill="#141c17"
          fontFamily="var(--ff-display), serif"
          fontWeight="600"
        >
          {name}
        </text>
        <text x="100" y="203" textAnchor="middle" fontSize="6" letterSpacing="2.4" fill="#1b241f" fillOpacity=".7" fontFamily="var(--ff-text), serif">
          {blend.mood.toUpperCase()} &middot; LOOSE LEAF
        </text>
      </g>
      {/* lid, lifts on hover */}
      <g className="tin-lid">
        <rect x="24" y="40" width="152" height="34" rx="5" fill={`url(#lid-${id})`} />
        <rect x="24" y="66" width="152" height="4" fill="#000" opacity=".25" />
        <ellipse cx="100" cy="41" rx="74" ry="3" fill="#fff6dc" opacity=".35" />
      </g>
      {/* rim highlight */}
      <rect x="40" y="62" width="6" height="190" fill="#fff" opacity=".06" />
    </svg>
  );
}
