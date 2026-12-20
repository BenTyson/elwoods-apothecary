import * as THREE from 'three';
import type { TimeOfDay } from '@/lib/woods-store';

export interface Palette {
  skyTop: string;
  skyHorizon: string;
  fog: string;
  sun: string;
  sunElevation: number; // degrees
  sunGlow: number;
  ambient: string;
  trunk: string;
  moss: string;
  ground: string;
  dirt: string;
  fern: string;
  canopy: string;
  leaf: string;
  leafAlt: string;
  pine: string;
  aspen: string;
  aspenAlt: string;
  shafts: number;
  dapple: number;
  rim: number;
  fogDensity: number;
  fireflies: number;
  motes: number;
  mushrooms: number;
  stars: number;
  leaves: number;
  mist: number;
  magic: number; // bioluminescence and aurora, deep in the night
}

export const palettes: Record<TimeOfDay, Palette> = {
  dawn: {
    skyTop: '#5d6f8c',
    skyHorizon: '#f6c79c',
    fog: '#a59a8e',
    sun: '#ffc98f',
    sunElevation: 5,
    sunGlow: 1.0,
    ambient: '#6a7379',
    trunk: '#3a302a',
    moss: '#56693a',
    ground: '#4a5235',
    dirt: '#6b5641',
    fern: '#5b7a3c',
    canopy: '#26382a',
    leaf: '#4d6c36',
    leafAlt: '#8a8f42',
    pine: '#334d36',
    aspen: '#b9a64a',
    aspenAlt: '#e3a947',
    shafts: 0.55,
    dapple: 0.5,
    rim: 0.9,
    fogDensity: 0.03,
    fireflies: 0,
    motes: 1,
    mushrooms: 0.15,
    stars: 0,
    leaves: 1,
    mist: 0.9,
    magic: 0,
  },
  day: {
    skyTop: '#7fa9c4',
    skyHorizon: '#eef0dc',
    fog: '#a9bba8',
    sun: '#fff1cf',
    sunElevation: 22,
    sunGlow: 0.85,
    ambient: '#7f927c',
    trunk: '#4a3d31',
    moss: '#6f8a3c',
    ground: '#566b38',
    dirt: '#7b654b',
    fern: '#6d9845',
    canopy: '#2e4a2d',
    leaf: '#4f7d33',
    leafAlt: '#86a83c',
    pine: '#34593b',
    aspen: '#b8c24c',
    aspenAlt: '#e6c246',
    shafts: 0.45,
    dapple: 0.8,
    rim: 0.6,
    fogDensity: 0.026,
    fireflies: 0,
    motes: 1,
    mushrooms: 0,
    stars: 0,
    leaves: 1,
    mist: 0.55,
    magic: 0,
  },
  dusk: {
    skyTop: '#2f3157',
    skyHorizon: '#e9a27f',
    fog: '#5d5366',
    sun: '#f7b084',
    sunElevation: 4,
    sunGlow: 0.95,
    ambient: '#4d4a66',
    trunk: '#241d1d',
    moss: '#3c4a2b',
    ground: '#30342a',
    dirt: '#4b3a2f',
    fern: '#3d5730',
    canopy: '#1b1b20',
    leaf: '#3a4a2e',
    leafAlt: '#5c5434',
    pine: '#1f2a24',
    aspen: '#6e6238',
    aspenAlt: '#93703a',
    shafts: 0.5,
    dapple: 0.35,
    rim: 1.1,
    fogDensity: 0.03,
    fireflies: 1,
    motes: 0.5,
    mushrooms: 0.55,
    stars: 0.2,
    leaves: 0.6,
    mist: 0.8,
    magic: 0,
  },
  night: {
    skyTop: '#03070d',
    skyHorizon: '#1b3248',
    fog: '#0f1d27',
    sun: '#9cc7ea',
    sunElevation: 24,
    sunGlow: 0.7,
    ambient: '#1d2c3a',
    trunk: '#0f1315',
    moss: '#1f2c22',
    ground: '#141d19',
    dirt: '#1f2321',
    fern: '#1f3328',
    canopy: '#060b0c',
    leaf: '#16302a',
    leafAlt: '#1c3530',
    pine: '#0b1815',
    aspen: '#22332c',
    aspenAlt: '#2c3a2e',
    shafts: 0.35,
    dapple: 0.2,
    rim: 0.9,
    fogDensity: 0.032,
    fireflies: 1,
    motes: 0,
    mushrooms: 1,
    stars: 1,
    leaves: 0.25,
    mist: 0.7,
    magic: 0,
  },
};

/** The heart of the woods after dark: moonlit indigo, foxfire in the moss, an aurora overhead. */
export const enchanted: Palette = {
  ...palettes.night,
  skyTop: '#040817',
  skyHorizon: '#1c2c58',
  fog: '#121a33',
  sun: '#b9c6ff',
  sunGlow: 0.8,
  ambient: '#2a3155',
  trunk: '#121522',
  moss: '#1b2f2c',
  ground: '#131c22',
  dirt: '#1f2128',
  fern: '#1c3a3a',
  canopy: '#070a14',
  leaf: '#173838',
  leafAlt: '#26304a',
  pine: '#0b1520',
  aspen: '#2c3a4f',
  aspenAlt: '#3a3560',
  fogDensity: 0.03,
  fireflies: 1.15,
  mushrooms: 1.4,
  stars: 1.2,
  mist: 0.85,
  leaves: 0,
  magic: 1,
};

/** As you walk deeper the day passes: dawn at the treeline, night in the clearing. */
const ARC: [number, Palette][] = [
  [0.0, palettes.dawn],
  [0.05, palettes.dawn],
  [0.2, palettes.day],
  [0.42, palettes.day],
  [0.54, palettes.dusk],
  [0.6, palettes.dusk],
  [0.72, palettes.night],
  [0.84, enchanted],
];

const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
/** Ease `live` toward the light found at walk progress p (0 treeline .. 1 clearing). */
export function lerpLiveArc(live: LivePalette, p: number, t: number) {
  let i = 0;
  while (i < ARC.length - 2 && p > ARC[i + 1][0]) i++;
  const [p0, a] = ARC[i];
  const [p1, b] = ARC[i + 1];
  const x = Math.min(1, Math.max(0, (p - p0) / Math.max(1e-6, p1 - p0)));
  const f = x * x * (3 - 2 * x);
  colorKeys.forEach((k) => live[k].lerp(tmpA.set(a[k]).lerp(tmpB.set(b[k]), f), t));
  numKeys.forEach((k) => (live[k] += (a[k] + (b[k] - a[k]) * f - live[k]) * t));
}


/** Live, lerp-able numeric version of a palette used by the uniforms. */
export interface LivePalette {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color;
  sun: THREE.Color;
  ambient: THREE.Color;
  trunk: THREE.Color;
  moss: THREE.Color;
  ground: THREE.Color;
  dirt: THREE.Color;
  fern: THREE.Color;
  canopy: THREE.Color;
  leaf: THREE.Color;
  leafAlt: THREE.Color;
  pine: THREE.Color;
  aspen: THREE.Color;
  aspenAlt: THREE.Color;
  sunElevation: number;
  sunGlow: number;
  shafts: number;
  dapple: number;
  rim: number;
  fogDensity: number;
  fireflies: number;
  motes: number;
  mushrooms: number;
  stars: number;
  leaves: number;
  mist: number;
  magic: number;
}

const colorKeys = ['skyTop', 'skyHorizon', 'fog', 'sun', 'ambient', 'trunk', 'moss', 'ground', 'dirt', 'fern', 'canopy', 'leaf', 'leafAlt', 'pine', 'aspen', 'aspenAlt'] as const;
const numKeys = ['sunElevation', 'sunGlow', 'shafts', 'dapple', 'rim', 'fogDensity', 'fireflies', 'motes', 'mushrooms', 'stars', 'leaves', 'mist', 'magic'] as const;

export function toLive(p: Palette): LivePalette {
  const out: Record<string, unknown> = {};
  colorKeys.forEach((k) => (out[k] = new THREE.Color(p[k])));
  numKeys.forEach((k) => (out[k] = p[k]));
  return out as unknown as LivePalette;
}

/** Ease `live` toward `target` by factor t (0..1). */
export function lerpLive(live: LivePalette, target: Palette, t: number) {
  const tmp = new THREE.Color();
  colorKeys.forEach((k) => live[k].lerp(tmp.set(target[k]), t));
  numKeys.forEach((k) => (live[k] += (target[k] - live[k]) * t));
}
