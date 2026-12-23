// Deterministic placement shared by every layer of the forest, so branches, leaves
// and needles land on the trees they belong to.
import * as THREE from 'three';
import { CREEK_HALF_JS, CREEK_JS, PATH_JS } from './glsl';
import { hiddenDetail, trailFinds } from '@/data/shop/trail';
import { rng } from './textures';
import type { LivePalette } from './palettes';

export const START_Z = 15;
export const END_Z = -150;
export const CLEARING = { z: -168, r: 17 };

export function makeShared(live: LivePalette) {
  return {
    uTime: { value: 0 },
    uFogColor: { value: live.fog },
    uSunColor: { value: live.sun },
    uSunDir: { value: new THREE.Vector3(0, 0.1, -1).normalize() },
    uFogDensity: { value: live.fogDensity },
    uAmbient: { value: live.ambient },
    uWinter: { value: 0 },
    uMagic: { value: live.magic },
  };
}
export type Shared = ReturnType<typeof makeShared>;

/** True in (or within pad of) the creek. */
export function inCreek(x: number, z: number, pad = 0) {
  return Math.abs(z - CREEK_JS(x)) < CREEK_HALF_JS(x) + pad;
}

/** Where the fox trots across the trail; the undergrowth leaves it a low run. */
export const FOX_RUN = { z: -74, half: 10 };
/** The mossy stump the blue jay lands on, at the trail's edge. */
export const JAY_PERCH = { z: -38, side: 1.1, height: 1.08, radius: 0.24 };
export function nearJayStump(x: number, z: number, pad = 0) {
  const sx = PATH_JS(JAY_PERCH.z) + JAY_PERCH.side;
  if (Math.hypot(x - sx, z - JAY_PERCH.z) < 1.1 + pad) return true;
  // keep the sightline from the trail to the stump low
  const dz = z - JAY_PERCH.z;
  return dz > -0.4 - pad && dz < 3.2 + pad && x > PATH_JS(z) - pad && x < sx + 0.6 + pad;
}
/** Products set out along the trail (see src/data/shop/trail.ts), just off its edge. */
export const FIND_OFF = { tea: 1.6, crystal: 1.85 } as const;
export const FIND_SPOTS = trailFinds.map((f) => ({ ...f, x: PATH_JS(f.z) + f.side * FIND_OFF[f.kind] }));
/** A little table set for tea, just off the trail on the left, while it is still day. */
export const TEA_TABLE = (() => {
  const z = -17;
  return { x: PATH_JS(z) - 1.85, z, top: 0.72 };
})();
export function nearFind(x: number, z: number, pad = 0) {
  if (Math.hypot(x - TEA_TABLE.x, z - TEA_TABLE.z) < 1.25 + pad) return true;
  {
    // keep a low sightline to it from the trail
    const dz = z - TEA_TABLE.z;
    if (dz > -0.4 - pad && dz < 3.2 + pad && x > TEA_TABLE.x - pad && x < PATH_JS(z) + pad) return true;
  }
  return FIND_SPOTS.some((f) => {
    if (Math.hypot(x - f.x, z - f.z) < 0.95 + pad) return true;
    // a low sightline from the trail
    const dz = z - f.z;
    const lo = Math.min(f.x, PATH_JS(z)),
      hi = Math.max(f.x, PATH_JS(z));
    return dz > -0.3 - pad && dz < 2.6 + pad && x > lo - pad && x < hi + pad;
  });
}
/** The aspen with the carving in it, right at the trail's edge. */
const carve = hiddenDetail.carving;
export const CARVING_TREE = carve.enabled ? { x: PATH_JS(carve.z) + carve.side * 2.05, z: carve.z, radius: 0.22, height: 24, side: carve.side } : null;

/**
 * The cottage at the end of the trail. Six-sided, one wall for each room inside, with its
 * door on the trail, facing back down it toward you. `R` is the distance from its centre
 * to each corner (also the length of each wall), `H` the height of the walls.
 */
export const COTTAGE = (() => {
  const R = 5.6,
    H = 3.2;
  const apothem = R * Math.cos(Math.PI / 6);
  const doorZ = -163.5;
  const door = { x: PATH_JS(doorZ), z: doorZ };
  const cam = { x: PATH_JS(END_Z), z: END_Z };
  // the front faces the end of the walk
  const yaw = Math.atan2(cam.x - door.x, cam.z - door.z);
  const n = { x: Math.sin(yaw), z: Math.cos(yaw) }; // out of the front wall
  return { R, H, apothem, door, yaw, n, x: door.x - n.x * apothem, z: door.z - n.z * apothem };
})();
/** Inside the cottage's footprint (and the stepping stones up to its door). */
export function nearCottage(x: number, z: number, pad = 0) {
  if (Math.hypot(x - COTTAGE.x, z - COTTAGE.z) < COTTAGE.R + 1.2 + pad) return true;
  // the stepping stones from the end of the walk to the door
  const ax = COTTAGE.door.x,
    az = COTTAGE.door.z,
    bx = PATH_JS(END_Z),
    bz = END_Z;
  const vx = bx - ax,
    vz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
  return Math.hypot(x - (ax + vx * t), z - (az + vz * t)) < 0.9 + pad;
}

/** Where the carved sign stands: metres back from the door toward the end of the walk, and off to the left. */
function signSpot(back: number, left: number) {
  const dx = PATH_JS(END_Z) - COTTAGE.door.x,
    dz = END_Z - COTTAGE.door.z;
  const l = Math.hypot(dx, dz);
  const bx = dx / l,
    bz = dz / l;
  // looking up the path at the door, left is (fz, -fx) with f = -back
  return { back, left, x: COTTAGE.door.x + bx * back - bz * left, z: COTTAGE.door.z + bz * back + bx * left };
}
export const SIGN_SPOT = signSpot(8.7, 2.1);
/** On a tall, narrow screen the sign stands nearer, smaller and lower, beside the stones, so it fits in view. */
export const SIGN_SPOT_PHONE = { ...signSpot(9.0, 0.8), scale: 0.62 };
/** Near the sign, or in the line of sight to it from the end of the walk. */
export function nearSign(x: number, z: number, pad = 0) {
  for (const [S, near, wide] of [
    [SIGN_SPOT, 1.8, 1.2],
    [SIGN_SPOT_PHONE, 0.9, 0.6],
  ] as const) {
    if (Math.hypot(x - S.x, z - S.z) < near + pad) return true;
    const ax = PATH_JS(END_Z),
      az = END_Z;
    const vx = S.x - ax,
      vz = S.z - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    if (Math.hypot(x - (ax + vx * t), z - (az + vz * t)) < wide + pad) return true;
  }
  return false;
}

/** True where the undergrowth gives way: the fox's run, the jay's stump and the finds on the trail. */
export function inFoxRun(x: number, z: number, pad = 0) {
  if (nearJayStump(x, z, pad) || nearFind(x, z, pad) || nearCottage(x, z, pad)) return true;
  // the run itself, plus a low sightline back toward the walker
  const dz = z - FOX_RUN.z;
  return dz > -0.9 - pad && dz < 4.5 + pad && Math.abs(x - PATH_JS(z)) < FOX_RUN.half + 1.5 - Math.max(0, dz) * 0.6;
}

export const DEER_SPOTS = [
  { z: -100, side: 1, off: 5.5 },
  { z: -134, side: -1, off: 7.5 },
  { z: -139, side: -1, off: 11 },
];
/** True near a deer, so the undergrowth leaves it room to be seen. */
export function nearDeer(x: number, z: number, pad = 3.2) {
  return DEER_SPOTS.some((d) => {
    const dx = PATH_JS(d.z) + d.side * d.off;
    if (Math.hypot(x - dx, z - d.z) < pad) return true;
    // keep a low sightline open from the trail, a little before the deer, out to it
    const ax = PATH_JS(d.z + 20),
      az = d.z + 20;
    const vx = dx - ax,
      vz = d.z - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(x - (ax + vx * t), z - (az + vz * t)) < pad * 0.8;
  });
}

export function inClearing(x: number, z: number, pad = 0) {
  const cx = PATH_JS(CLEARING.z);
  return Math.hypot(x - cx, (z - CLEARING.z) * 0.85) < CLEARING.r + pad;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 broadleaf, 1 aspen, 2 pine */
export type Species = 0 | 1 | 2;

/** Aspen groves come in patches; pines take over as the trail goes deeper. */
export function aspenChance(z: number) {
  const grove = Math.max(1 - Math.abs(z + 42) / 24, 1 - Math.abs(z + 114) / 15, 1 - Math.abs(z + 158) / 12, 0);
  return 0.06 + 0.82 * smooth(0, 0.35, grove);
}
export function pineChance(z: number) {
  return 0.12 + 0.55 * smooth(-60, -145, z);
}

export interface TrunkSpot {
  x: number;
  z: number;
  radius: number;
  height: number;
  seed: number;
  off: number;
  species: Species;
}
const layoutCache = new Map<number, TrunkSpot[]>();

export function trunkLayout(count: number): TrunkSpot[] {
  const hit = layoutCache.get(count);
  if (hit) return hit;
  const r = rng(42);
  const out: TrunkSpot[] = [];
  if (CARVING_TREE) {
    const t = CARVING_TREE;
    out.push({ x: t.x, z: t.z, radius: t.radius, height: t.height, seed: 0.5, off: 2.05, species: 1 });
  }
  let guard = 0;
  while (out.length < count && guard++ < count * 30) {
    const z = 6 - r() * 250;
    const side = r() < 0.5 ? -1 : 1;
    const u = r();
    const species: Species = u < aspenChance(z) ? 1 : r() < pineChance(z) ? 2 : 0;
    const big = species === 0 && r() < 0.14;
    const radius =
      species === 1 ? 0.15 + r() * 0.15 : species === 2 ? 0.3 + r() * 0.36 : (big ? 0.85 : 0.3) + r() * (big ? 0.55 : 0.42);
    const spread = species === 1 ? 26 : 60;
    const off = 2.2 + radius * 2.6 + Math.pow(r(), species === 1 ? 1.25 : 1.6) * spread;
    const x = PATH_JS(z) + side * off;
    const keep = species === 2 ? 2.6 : 1.8;
    if (Math.abs(x - PATH_JS(z + 3)) < keep + radius * 2.4 || Math.abs(x - PATH_JS(z - 3)) < keep + radius * 2.4) continue;
    if (inClearing(x, z, 2)) continue;
    if (nearDeer(x, z, 4.5 + radius * 3)) continue;
    if (inCreek(x, z, 1.2 + radius * 2)) continue;
    if (inFoxRun(x, z, 0.4 + radius * 2)) continue;
    if (CARVING_TREE && Math.hypot(x - CARVING_TREE.x, z - CARVING_TREE.z) < 1.6 + radius * 2) continue;
    const height = species === 1 ? 20 + r() * 12 : species === 2 ? 28 + r() * 18 : 40 + r() * 20;
    out.push({ x, z, radius, height, seed: r(), off, species });
  }
  layoutCache.set(count, out);
  return out;
}

export interface BranchSpot { sx: number; sy: number; sz: number; ex: number; ey: number; ez: number; r0: number; seed: number }
export interface Tuft { x: number; y: number; z: number; s: number; seed: number; species: Species }
const branchCache = new Map<number, { branches: BranchSpot[]; tufts: Tuft[] }>();

/** Branches for the nearer trees, and the leafy clusters they carry. */
export function branchLayout(trunkCount: number) {
  const hit = branchCache.get(trunkCount);
  if (hit) return hit;
  const r = rng(808);
  const branches: BranchSpot[] = [];
  const tufts: Tuft[] = [];
  for (const t of trunkLayout(trunkCount)) {
    if (t.species === 2) continue; // pines carry their own tiers of needles
    if (t.off > 44) continue;
    const near = t.off < 18;
    const aspen = t.species === 1;
    const n = aspen ? 1 + Math.floor(r() * 2) : near ? 1 + Math.floor(r() * 2.6) : Math.floor(r() * 1.8);
    for (let k = 0; k < n; k++) {
      const h = aspen ? t.height * (0.5 + r() * 0.35) : 5 + r() * 14;
      const az = r() * Math.PI * 2;
      const elv = aspen ? 0.75 + r() * 0.45 : 0.55 + r() * 0.5;
      const len = aspen ? 1.2 + r() * 1.6 : (1.8 + r() * 3.2) * (0.8 + t.radius * 0.5);
      const rad = t.radius * (1 - 0.5 * (h / t.height)) * 0.92;
      const dx = Math.cos(az) * Math.cos(elv),
        dy = Math.sin(elv),
        dz = Math.sin(az) * Math.cos(elv);
      const sx = t.x + Math.cos(az) * rad,
        sz = t.z + Math.sin(az) * rad;
      const ex = sx + dx * len,
        ey = h + dy * len,
        ez = sz + dz * len;
      if (ey < 6 && Math.abs(ex - PATH_JS(ez)) < 2.6) continue;
      branches.push({ sx, sy: h, sz, ex, ey, ez, r0: aspen ? 0.05 : 0.07 + t.radius * 0.11, seed: r() });
      tufts.push({ x: ex, y: ey + 0.2, z: ez, s: aspen ? 2.2 + r() * 1.6 : 3.6 + r() * 3.4, seed: r(), species: t.species });
      if (r() < 0.7)
        tufts.push({
          x: sx + dx * len * 0.55,
          y: h + dy * len * 0.55 + 0.2,
          z: sz + dz * len * 0.55,
          s: aspen ? 1.6 + r() * 1.2 : 2.2 + r() * 2.2,
          seed: r(),
          species: t.species,
        });
    }
    if (aspen) {
      // a slim, airy crown of quaking leaves
      const m = 3 + Math.floor(r() * 3);
      for (let k = 0; k < m; k++) {
        const a = r() * Math.PI * 2;
        const d = 0.4 + r() * 1.3;
        tufts.push({
          x: t.x + Math.cos(a) * d,
          y: t.height * (0.72 + r() * 0.26),
          z: t.z + Math.sin(a) * d,
          s: 2.4 + r() * 2.2,
          seed: r(),
          species: 1,
        });
      }
    } else if (near && r() < 0.55) {
      const m = 1 + Math.floor(r() * 2);
      for (let k = 0; k < m; k++) {
        const az = r() * Math.PI * 2;
        const x = t.x + Math.cos(az) * (t.radius + 0.6);
        const z = t.z + Math.sin(az) * (t.radius + 0.6);
        if (Math.abs(x - PATH_JS(z)) < 2.4) continue;
        tufts.push({ x, y: 2.2 + r() * 3.2, z, s: 1.5 + r() * 1.4, seed: r(), species: 0 });
      }
    }
  }
  const out = { branches, tufts };
  branchCache.set(trunkCount, out);
  return out;
}

/** Depth along the trail, 0 at the treeline, 1 at the clearing. */
export function depthAt(z: number) {
  return Math.min(1, Math.max(0, (START_Z - z) / (START_Z - CLEARING.z)));
}
