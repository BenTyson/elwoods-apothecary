// Shared measures and geometry helpers for the cottage at the end of the trail.
import * as THREE from 'three';
import { COTTAGE } from './layout';

/** The lantern positions and the door's openness, shared by the cottage's lit materials; and
 *  inside, the room's lights (position and strength, and colour) and the cottage's footprint. */
export type Lamps = {
  uLampA: { value: THREE.Vector3 };
  uLampB: { value: THREE.Vector3 };
  uDoor: { value: number };
  uWash: { value: THREE.Vector3 };
  uIL: { value: THREE.Vector4[] };
  uILc: { value: THREE.Vector3[] };
  uHex: { value: THREE.Vector4 };
  uHex2: { value: THREE.Vector4 };
};
/** How many lights there are inside. */
export const ROOM_LIGHTS = 8;

export const { R, H } = COTTAGE;
export const AP = COTTAGE.apothem;
/** The front door: a segmental arch, its sill raised to the porch floor. */
export const DOOR = { w: 1.3, h: 2.3, rise: 0.34, y0: 0.26 };
/** The tall, many-paned windows. */
export const WIN = { w: 1.0, h: 1.85, sill: 0.85, rise: 0.24 };
/** Which walls have a window, and where along them: [wall, u]. */
export const WINDOWS: [number, number][] = [
  [1, -1.95],
  [1, 1.95],
  [0, 0.5],
  [2, 0.85],
  [3, 0],
  [5, 0],
];
export const WALL_T = 0.42;
/** The rubble-stone footing under the shakes. */
export const FOOT = 0.55;
/** The main roof's eaves: their apothem and height. */
export const EAVE_AP = AP + 0.95,
  EAVE_Y = H + 0.15;
/** Where the main roof meets the little windowed tower on top. */
export const ROOF_TOP = { ap: 1.85, y: EAVE_Y + (EAVE_AP - 1.85) * 0.62 };
/** The tower (a cupola): its walls, windows and its own roof, which the great tree comes up through. */
export const CUP = {
  ap: 1.95,
  y0: ROOF_TOP.y - 0.4,
  y1: ROOF_TOP.y + 1.3,
  win: { w: 0.6, h: 0.74, rise: 0.3, sill: ROOF_TOP.y + 0.2 },
  eaveAp: 2.62,
  eaveY: ROOF_TOP.y + 1.4,
  topAp: 0.92,
  topY: ROOF_TOP.y + 2.62,
};
/** The porch over the front door. */
export const PORCH = {
  /** Posts, out from the wall face, and either side. */
  out: 1.2,
  post: 1.12,
  deck: 0.26,
  /** Its roof: eaves either side, their height, the ridge, the front edge. */
  pw: 1.45,
  pe: 2.98,
  pitch: 0.92,
  front: 1.55,
};
/** Shingle exposure, the rows on every roof. */
export const EXPO = 0.2;
export const WARM = new THREE.Color(1.0, 0.7, 0.38);
/** The floor inside, level with the door's sill; and the walls' inner faces. */
export const FLOOR = DOOR.y0;
export const IN_AP = AP - WALL_T;
/** The ceiling: boarded, rising from the tops of the walls to the foot of the cupola. */
export const CEIL = { ap0: IN_AP, y0: H, ap1: CUP.ap - 0.18, y1: CUP.y0 - 0.05 };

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

/** An opening with a segmental arch: w wide, h tall from y0, its head rising `rise` above the springing. */
export function archPath(path: THREE.Path | THREE.Shape, cx: number, w: number, h: number, y0 = 0, rise = w / 2) {
  const hw = w / 2;
  const rad = (hw * hw + rise * rise) / (2 * rise);
  const cy = y0 + h - rad;
  const a0 = Math.atan2(rad - rise, hw);
  path.moveTo(cx - hw, y0);
  path.lineTo(cx + hw, y0);
  path.lineTo(cx + hw, y0 + h - rise);
  path.absarc(cx, cy, rad, a0, Math.PI - a0, false);
  path.lineTo(cx - hw, y0);
}

export type Hole = { x: number; y: number; w: number; h: number; rise: number };

/** A flat panel from y0 to y1, `width` wide, extruded `depth` back from its face (z = 0), with holes. */
export function panelGeometry(width: number, y0: number, y1: number, holes: Hole[], depth: number) {
  const s = new THREE.Shape();
  const half = width / 2;
  s.moveTo(-half, y0);
  s.lineTo(half, y0);
  s.lineTo(half, y1);
  s.lineTo(-half, y1);
  s.lineTo(-half, y0);
  for (const h of holes) {
    const p = new THREE.Path();
    archPath(p, h.x, h.w, h.h, h.y, h.rise);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -depth);
  return g;
}

/** The openings in wall i. */
export function holesOf(i: number): Hole[] {
  const out: Hole[] = [];
  // the door's hole runs down below the porch floor, behind the deck
  if (i === 1) out.push({ x: 0, y: 0, w: DOOR.w, h: DOOR.h + DOOR.y0, rise: DOOR.rise });
  for (const [w, u] of WINDOWS) if (w === i) out.push({ x: u, y: WIN.sill, w: WIN.w, h: WIN.h, rise: WIN.rise });
  return out;
}

/** One wall, extruded, with holes for its door and windows. Local x along the wall, y up, z out. */
export function wallGeometry(i: number) {
  const holes = holesOf(i);
  return { g: panelGeometry(R, 0, H, holes, WALL_T), holes: holes.filter((h) => h.y > 0) };
}

/** A timber casing round an opening: a band `band` wide, standing `depth` proud of the wall. */
export function casingGeometry(h: Hole, band: number, depth: number, head = band) {
  const s = new THREE.Shape();
  archPath(s, h.x, h.w + band * 2, h.h + head + (h.y > 0 ? band * 0.5 : 0), h.y - (h.y > 0 ? band * 0.5 : 0), h.rise + band * 0.4);
  const p = new THREE.Path();
  archPath(p, h.x, h.w, h.h, h.y, h.rise);
  s.holes.push(p);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  return g;
}

/* The roofs --------------------------------------------------------------- */

/** On a hexagon of apothem a, the distance from the centre at angle th is a * hexK(th). */
export function hexK(th: number) {
  const w = Math.PI / 3;
  const m = (((th % w) + w) % w) - w / 2;
  return 1 / Math.cos(m);
}
/** How far along a facet: 0 at a hip (corner), 1 midway between two. */
function facetW(th: number) {
  const w = Math.PI / 3;
  const m = (((th % w) + w) % w) - w / 2;
  return 1 - Math.abs(m) / (w / 2);
}
/** Distance in metres from the nearest hip, along a row of apothem a. */
function hipDist(th: number, a: number) {
  const w = Math.PI / 3;
  const m = (((th % w) + w) % w) - w / 2;
  return a * (Math.tan(w / 2) - Math.abs(Math.tan(m)));
}

type RoofSpec = {
  eaveAp: number;
  eaveY: number;
  topAp: number;
  topY: number;
  /** A bellcast: shallower at the eaves, steeper above. */
  flare: number;
  /** How far an old roof has sunk between its hips. */
  sag: number;
  rows: number;
  around: number;
  /** Under the eaves, from the wall out to the lip: [apothem, height]. */
  under: [number, number][];
  /** Past the top: [apothem, height]. */
  over: [number, number][];
  /** How far each shingle row's butt stands proud. */
  butt: number;
};

function slope(S: RoofSpec, th: number, t: number) {
  const ap = S.eaveAp + (S.topAp - S.eaveAp) * t;
  const w = Math.sin((facetW(th) * Math.PI) / 2);
  const y = S.eaveY + (S.topY - S.eaveY) * (t + S.flare * (t * t - t)) - S.sag * w * (0.55 + 0.7 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))));
  return { ap, y };
}

const MAIN: RoofSpec = {
  eaveAp: EAVE_AP,
  eaveY: EAVE_Y,
  topAp: ROOF_TOP.ap,
  topY: ROOF_TOP.y,
  flare: 0.24,
  sag: 0.09,
  rows: 120,
  around: 144,
  under: [
    [AP - 0.1, H - 0.05],
    [EAVE_AP - 0.08, EAVE_Y - 0.24],
    [EAVE_AP + 0.02, EAVE_Y - 0.24],
    [EAVE_AP + 0.02, EAVE_Y - 0.01],
  ],
  over: [[ROOF_TOP.ap - 0.25, ROOF_TOP.y + 0.04]],
  butt: 0.045,
};
const CUPOLA: RoofSpec = {
  eaveAp: CUP.eaveAp,
  eaveY: CUP.eaveY,
  topAp: CUP.topAp,
  topY: CUP.topY,
  flare: 0.18,
  sag: 0.035,
  rows: 60,
  around: 72,
  under: [
    [CUP.ap - 0.06, CUP.y1 - 0.02],
    [CUP.eaveAp - 0.06, CUP.eaveY - 0.18],
    [CUP.eaveAp + 0.02, CUP.eaveY - 0.18],
    [CUP.eaveAp + 0.02, CUP.eaveY - 0.01],
  ],
  // a collar of boards closing round the great tree
  over: [
    [CUP.topAp - 0.12, CUP.topY + 0.16],
    [CUP.topAp - 0.42, CUP.topY + 0.24],
  ],
  butt: 0.04,
};

/** The main roof's smooth surface at angle th (from local +x toward +z), t from the eaves (0) to the top (1). */
export function roofAt(th: number, t: number) {
  const { ap, y } = slope(MAIN, th, t);
  return { r: ap * hexK(th), y };
}
/** The lip of the main roof's eaves at angle th. */
export function eaveLip(th: number) {
  const { y } = slope(MAIN, th, 0);
  return { r: (EAVE_AP + 0.02) * hexK(th), y: y - 0.24 };
}
/** The cupola roof's smooth surface. */
export function cupolaRoofAt(th: number, t: number) {
  const { ap, y } = slope(CUPOLA, th, t);
  return { r: ap * hexK(th), y };
}

/** Builds roofs of shingles: each vertex knows its row (aS, metres up the slope from the eaves),
 *  where it is along the row (aA, metres), how near a hip or ridge it is (aHip, metres) and
 *  whether it is under the eaves (aT < 0), on the slope (0..1), or past the top (aT > 1). */
export class RoofMesh {
  pos: number[] = [];
  aT: number[] = [];
  aS: number[] = [];
  aA: number[] = [];
  aHip: number[] = [];
  idx: number[] = [];
  /** A grid of rows x cols vertices: f(j, i) gives [x, y, z, t, s, a, hip]. */
  grid(rows: number, cols: number, f: (j: number, i: number) => number[]) {
    const base = this.pos.length / 3;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const v = f(j, i);
        this.pos.push(v[0], v[1], v[2]);
        this.aT.push(v[3]);
        this.aS.push(v[4]);
        this.aA.push(v[5]);
        this.aHip.push(v[6]);
      }
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < cols - 1; i++) {
        const a = base + j * cols + i,
          b = base + (j + 1) * cols + i;
        this.idx.push(a, b, b + 1, a, b + 1, a + 1);
      }
  }
  /** A six-sided hipped roof, laid in rows, old and a little sunken between its hips. */
  hip(S: RoofSpec) {
    const prof: { t: number; under?: [number, number] }[] = [];
    S.under.forEach((u, k) => prof.push({ t: -0.3 + k * (0.28 / S.under.length), under: u }));
    for (let j = 0; j <= S.rows; j++) prof.push({ t: j / S.rows });
    S.over.forEach((u, k) => prof.push({ t: 1.01 + k * 0.01, under: u }));
    const L = Math.hypot(S.eaveAp - S.topAp, S.topY - S.eaveY);
    const A = S.around;
    const seam = -Math.PI / 2; // at the back
    this.grid(prof.length, A + 1, (j, i) => {
      const P = prof[j];
      const th = seam + (i / A) * Math.PI * 2;
      const k = hexK(th);
      let ap: number, y: number;
      if (P.under) {
        ap = P.under[0];
        y = P.under[1] - (P.t < 0 ? S.sag * 0.55 * Math.sin((facetW(th) * Math.PI) / 2) : 0);
      } else {
        ({ ap, y } = slope(S, th, P.t));
        // each row's butt end stands proud of the row above it
        ap += S.butt * (1 - (((P.t * L) / EXPO) % 1));
        // the hip caps, boards laid along each corner
        const hd = hipDist(th, ap);
        ap += 0.05 * (1 - THREE.MathUtils.smoothstep(hd, 0.07, 0.15));
        // laid by hand: not quite straight
        ap += 0.012 * Math.sin(th * 23 + j * 0.7) + 0.01 * Math.sin(th * 41 + j * 0.31);
      }
      const r = ap * k;
      const s = P.t < 0 ? P.t : P.t > 1 ? L + (P.t - 1) * 10 : P.t * L;
      return [Math.cos(th) * r, y, Math.sin(th) * r, P.t, s, (i / A) * Math.PI * 2 * ap * 1.04, hipDist(th, ap)];
    });
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(this.aT, 1));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(this.aS, 1));
    g.setAttribute('aA', new THREE.Float32BufferAttribute(this.aA, 1));
    g.setAttribute('aHip', new THREE.Float32BufferAttribute(this.aHip, 1));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

/** The main roof and the cupola's roof. */
export function roofGeometry() {
  const m = new RoofMesh();
  m.hip(MAIN);
  m.hip(CUPOLA);
  return m.build();
}

/** The porch roof: a steep gable over the door, running back into the main roof. */
export function porchRoofGeometry() {
  const P = PORCH;
  const ridgeY = P.pe + P.pw * P.pitch;
  // run it back until its ridge is well inside the main roof
  let back = AP;
  while (back > 2.5 && roofAt(Math.PI / 2, (EAVE_AP - back) / (EAVE_AP - ROOF_TOP.ap)).y < ridgeY + 0.15) back -= 0.05;
  const z1 = AP + P.front;
  const L = Math.hypot(P.pw, P.pw * P.pitch);
  const m = new RoofMesh();
  const nu = 24,
    nz = 30;
  const thick = 0.14;
  for (const side of [-1, 1]) {
    // the slope: u from the eave (0) to the ridge (1)
    m.grid(nu + 1, nz + 1, (j, i0) => {
      const i = side > 0 ? i0 : nz - i0;
      const u = j / nu;
      const z = back + (z1 - back) * (i / nz);
      const s = u * L;
      let x = side * P.pw * (1 - u);
      let y = P.pe + P.pw * P.pitch * u;
      const off = 0.04 * (1 - ((s / EXPO) % 1)) + 0.05 * (1 - THREE.MathUtils.smoothstep((1 - u) * L, 0.07, 0.15));
      // and pushed out along the slope's normal
      x += side * off * 0.74;
      y += off * 0.67;
      // a little sunken in the middle, as old porches are
      y -= 0.05 * Math.sin(Math.PI * (i / nz)) * Math.sin(Math.PI * u);
      return [x, y, z, 0.5, s, z * 1.0 + side * 7.0, (1 - u) * L];
    });
    // its underside, boarded
    m.grid(nu + 1, nz + 1, (j, i0) => {
      const i = side > 0 ? nz - i0 : i0;
      const u = j / nu;
      const z = back + (z1 - back) * (i / nz);
      return [side * P.pw * (1 - u), P.pe + P.pw * P.pitch * u - thick, z, -0.5, -0.1, z, 9];
    });
    // the fascia along the eave
    m.grid(2, nz + 1, (j, i0) => {
      const i = side > 0 ? i0 : nz - i0;
      const z = back + (z1 - back) * (i / nz);
      return [side * (P.pw + 0.02), P.pe - thick + j * (thick + 0.03), z, -0.1, -0.1, z, 9];
    });
  }
  return { g: m.build(), back, ridgeY };
}

/** Wall i from inside: x from your left to your right as you face it, y up from the floor,
 *  d out from its face into the room. Also the turn that faces a thing (its +z) into the room. */
export function inWall(i: number, x: number, y: number, d = 0) {
  const { n } = wallFrame(i);
  const right = new THREE.Vector3(-n.z, 0, n.x);
  return n
    .clone()
    .multiplyScalar(IN_AP - d)
    .addScaledVector(right, x)
    .setY(FLOOR + y);
}
export function inYaw(i: number) {
  const { n } = wallFrame(i);
  return Math.atan2(-n.x, -n.z);
}

/** A point on the wall: wall i, u along it (left to right seen from outside), v up, off out from its face. */
export function onWall(i: number, u: number, v: number, off = 0.06) {
  const { n, t } = wallFrame(i);
  const ap = COTTAGE.apothem + off;
  return new THREE.Vector3(n.x * ap + t.x * u, v, n.z * ap + t.z * u);
}

/**
 * How much fatter or thinner the great trunk is than a plain tube, at angle `a` round it and
 * height `y`: fluted like an old oak, burred in places, flaring out into its roots at the floor.
 */
export function trunkGnarl(a: number, y: number) {
  let f = 1 + 0.085 * Math.sin(5 * a + 0.35 * y) + 0.045 * Math.sin(11 * a - 0.8 * y + 1.3) + 0.03 * Math.sin(17 * a + 2.1 * y);
  // burrs: swellings here and there
  for (const [ba, by, bs] of [[0.9, 1.7, 0.16], [3.4, 2.6, 0.12], [5.2, 0.9, 0.14], [2.2, 3.6, 0.1], [4.4, 1.9, 0.09]]) {
    const da = Math.atan2(Math.sin(a - ba), Math.cos(a - ba));
    f += bs * Math.exp(-(da * da) / 0.05 - ((y - by) * (y - by)) / 0.09);
  }
  // the flare at the foot, with the flutes running down into it
  f += Math.exp(-(y + 0.1) * 1.9) * (0.35 + 0.18 * Math.sin(5 * a));
  return f;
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
