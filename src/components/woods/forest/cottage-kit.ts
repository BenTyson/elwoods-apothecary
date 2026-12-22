// Shared measures and geometry helpers for the cottage at the end of the trail.
import * as THREE from 'three';
import { COTTAGE } from './layout';

/** The lantern positions and the door's openness, shared by the cottage's lit materials. */
export type Lamps = { uLampA: { value: THREE.Vector3 }; uLampB: { value: THREE.Vector3 }; uDoor: { value: number }; uWash: { value: THREE.Vector3 } };

export const { R, H } = COTTAGE;
export const DOOR = { w: 1.3, h: 2.35 }; // the arch's springing is at h - w / 2
export const WIN = { w: 0.86, h: 1.05, sill: 1.3 };
export const WALL_T = 0.42;
export const EAVE_R = R + 0.95,
  EAVE_Y = H + 0.2;
export const TOP_R = 1.55,
  TOP_Y = 8.9;
export const WARM = new THREE.Color(1.0, 0.7, 0.38);

/** World position from cottage-local coordinates (local +z out through the front door). */
const _c = Math.cos(COTTAGE.yaw),
  _s = Math.sin(COTTAGE.yaw);
export function toWorld(x: number, y: number, z: number) {
  return new THREE.Vector3(COTTAGE.x + x * _c + z * _s, y, COTTAGE.z - x * _s + z * _c);
}

/** Wall i runs between corners i and i+1; wall 1 is the front, with the door. */
export function wallFrame(i: number) {
  const a0 = (i * Math.PI) / 3,
    a1 = ((i + 1) * Math.PI) / 3;
  const mid = (a0 + a1) / 2;
  // corners sit at angle a measured from local +x toward local +z
  const n = new THREE.Vector3(Math.cos(mid), 0, Math.sin(mid));
  const t = new THREE.Vector3(-Math.sin(mid), 0, Math.cos(mid)).negate(); // left to right seen from outside
  return { n, t, mid };
}


/* ------------------------------------------------------------------------ */
/* Geometry                                                                  */
/* ------------------------------------------------------------------------ */

export function archPath(path: THREE.Path | THREE.Shape, cx: number, w: number, h: number, y0 = 0) {
  const r = w / 2;
  path.moveTo(cx - r, y0);
  path.lineTo(cx + r, y0);
  path.lineTo(cx + r, y0 + h - r);
  path.absarc(cx, y0 + h - r, r, 0, Math.PI, false);
  path.lineTo(cx - r, y0);
}

/** One wall, extruded, with holes for its door and windows. Local x along the wall, y up, z out. */
export function wallGeometry(kind: 'door' | 'window' | 'blank') {
  const s = new THREE.Shape();
  const half = R / 2; // the corners are covered by stone quoins
  s.moveTo(-half, 0);
  s.lineTo(half, 0);
  s.lineTo(half, H);
  s.lineTo(-half, H);
  s.lineTo(-half, 0);
  const holes: { x: number; y: number; w: number; h: number }[] = [];
  if (kind === 'door') {
    const d = new THREE.Path();
    archPath(d, 0, DOOR.w, DOOR.h);
    // archPath starts at the bottom: a hole touching the bottom edge is fine for extrusion
    s.holes.push(d);
    holes.push({ x: -1.75, y: WIN.sill, w: WIN.w, h: WIN.h }, { x: 1.75, y: WIN.sill, w: WIN.w, h: WIN.h });
  } else if (kind === 'window') holes.push({ x: 0, y: WIN.sill, w: WIN.w, h: WIN.h });
  for (const h of holes) {
    const p = new THREE.Path();
    archPath(p, h.x, h.w, h.h, h.y);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: WALL_T, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -WALL_T);
  return { g, holes };
}

/* The thatch ------------------------------------------------------------- */

/** Rows of wooden shingles from the eaves to the ridge cap. */
export const COURSES = 22;
/** The eyebrow window in the thatch over the front door. */
export const DORMER = { th: Math.PI / 2, t0: 0.27, w: 0.82, h: 0.58 };

/** Old thatch is rounded at the corners: 1 at a corner, about 0.89 midway along a wall. */
export function hexF(th: number) {
  const w = Math.PI / 3;
  const m = ((th % w) + w) % w;
  return 0.33 + 0.65 * (Math.cos(Math.PI / 6) / Math.cos(m - Math.PI / 6));
}

/** The smooth thatch surface at angle th (from local +x toward +z), t from the eaves (0) to the top (1). */
export function roofAt(th: number, t: number) {
  const r = (EAVE_R + (TOP_R - EAVE_R) * t + Math.sin(Math.PI * t) * 0.55) * hexF(th);
  const y = EAVE_Y + (TOP_Y - EAVE_Y) * Math.pow(Math.max(t, 0), 0.92);
  return { r, y };
}

/** Where the boarded ridge cap begins. */
export function ridgeEdge(th: number) {
  void th;
  return 0.86;
}

function angDiff(a: number, b: number) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Where the eyebrow window sits: its centre on the roof, and the slope t at its top. */
export const dormer = (() => {
  const base = roofAt(DORMER.th, DORMER.t0);
  let t1 = DORMER.t0;
  while (roofAt(DORMER.th, t1).y < base.y + DORMER.h && t1 < 1) t1 += 0.002;
  return { r: base.r + 0.04, y0: base.y, t1 };
})();

export function roofGeometry() {
  // a deep thatch over the six walls, rounded at the corners the way old thatch is: a thick
  // rolled edge at the eaves, the courses stepping up the slope, a soft swell partway, a
  // block-cut ridge with a scalloped edge near the top, an eyebrow window over the door,
  // and a collar where the great tree comes through; lumpy everywhere, laid by hand
  const A = 144;
  // the profile: from the wall top out under the eaves, round the edge and up to the tree
  const prof: { t: number; under?: [number, number]; lump: number }[] = [
    { t: -0.3, under: [R * 0.97, H - 0.05], lump: 0 },
    { t: -0.2, under: [EAVE_R - 0.02, EAVE_Y - 0.24], lump: 0.3 },
    { t: -0.1, under: [EAVE_R + 0.08, EAVE_Y - 0.14], lump: 0.5 },
    { t: -0.02, under: [EAVE_R + 0.08, EAVE_Y + 0.03], lump: 0.5 },
  ];
  const N = 132;
  for (let j = 1; j <= N; j++) prof.push({ t: j / N, lump: 1 });
  prof.push({ t: 1.02, under: [TOP_R - 0.05, TOP_Y + 0.42], lump: 0.6 }, { t: 1.04, under: [TOP_R - 0.5, TOP_Y + 0.52], lump: 0.3 });
  const pos: number[] = [];
  const aT: number[] = [];
  const aTh: number[] = [];
  for (let j = 0; j < prof.length; j++) {
    const P = prof[j];
    for (let i = 0; i <= A; i++) {
      const th = i === A ? 0 : (i / A) * Math.PI * 2; // the seam closes exactly
      const f = hexF(th);
      // an old roof: sagging a little between the corners, wavy along its rows
      const sag = Math.abs(Math.sin(th * 3)) * 0.12 * Math.sin(Math.PI * Math.max(0, Math.min(1, P.t)));
      const lump = P.lump * (0.04 * Math.sin(th * 7 + j * 0.15) + 0.025 * Math.sin(th * 17 + j * 0.4) + 0.03 * Math.cos(th * 3 + j * 0.25)) - sag * P.lump;
      let r: number, y: number;
      if (P.under) {
        r = P.under[0] * f;
        y = P.under[1] + (j >= 1 && j <= 3 ? 0.08 * Math.sin(th * 5 + 1) : 0);
      } else {
        ({ r, y } = roofAt(th, P.t));
        const t = P.t;
        const edge = ridgeEdge(th);
        // each course's butt end stands proud of the one above it
        if (t < edge) r += 0.055 * (1 - ((t * COURSES) % 1));
        // the ridge cap, boards laid over the top rows
        r += 0.1 * THREE.MathUtils.smoothstep(t, edge - 0.006, edge + 0.004);
        // the eyebrow: a hollow for the window, and the thatch sweeping out over it
        const d = Math.abs(angDiff(th, DORMER.th));
        const core = 1 - THREE.MathUtils.smoothstep(d, 0.075, 0.115);
        if (t > DORMER.t0 - 0.02 && t < dormer.t1) r = r + (Math.min(r, dormer.r - 0.12) - r) * core;
        const ht = (t - dormer.t1) / 0.17;
        const g = Math.exp(-((d / 0.17) ** 2));
        const amt = g * (ht < 0 ? THREE.MathUtils.smoothstep(ht, -0.18, 0) : Math.pow(Math.max(0, 1 - ht), 1.6));
        r = Math.max(r, r + (dormer.r + 0.34 - ht * 0.2 - r) * amt);
        y += 0.06 * amt;
      }
      r += lump;
      y += lump * 0.4;
      pos.push(Math.cos(th) * r, y, Math.sin(th) * r);
      aT.push(P.t);
      aTh.push(th);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < prof.length - 1; j++)
    for (let i = 0; i < A; i++) {
      const a = j * (A + 1) + i,
        b = (j + 1) * (A + 1) + i;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
  g.setAttribute('aTh', new THREE.Float32BufferAttribute(aTh, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A point on the wall: wall i, u along it (left to right seen from outside), v up, off out from its face. */
export function onWall(i: number, u: number, v: number, off = 0.06) {
  const { n, t } = wallFrame(i);
  const ap = COTTAGE.apothem + off;
  return new THREE.Vector3(n.x * ap + t.x * u, v, n.z * ap + t.z * u);
}

/** A tapering tube along a curve. */
export function tube(points: THREE.Vector3[], r0: number, r1: number, seg = 24, radial = 7) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, seg, 1, radial);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let v = 0; v < p.count; v++) {
    const ring = Math.floor(v / (radial + 1));
    const t = ring / seg;
    const c = curve.getPoint(t);
    const r = r0 + (r1 - r0) * t;
    p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r);
  }
  g.computeVertexNormals();
  return { g, curve };
}

export function merge(geos: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
