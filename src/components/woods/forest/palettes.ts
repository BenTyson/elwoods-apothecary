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
  },
};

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
}

const colorKeys = ['skyTop', 'skyHorizon', 'fog', 'sun', 'ambient', 'trunk', 'moss', 'ground', 'dirt', 'fern', 'canopy', 'leaf', 'leafAlt'] as const;
const numKeys = ['sunElevation', 'sunGlow', 'shafts', 'dapple', 'rim', 'fogDensity', 'fireflies', 'motes', 'mushrooms', 'stars', 'leaves', 'mist'] as const;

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
