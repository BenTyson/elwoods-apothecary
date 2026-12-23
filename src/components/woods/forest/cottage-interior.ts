// Inside the cottage. One room, six-sided, with the great tree standing in the middle of it,
// its roots spread across the floorboards and its trunk rising up through the ceiling into the
// cupola, where moonlight falls in. Each wall is a part of the shop, furnished old-world:
//   0 Plants      by the window: a tiered stand of pots, hanging planters, a big leafy pot
//   1 Vintage     beside the door: a rail of old clothes, a steamer trunk, a coat stand
//   2 Teas        round the hearth (the chimney's on this wall): fire, kettle, tins and jars
//   3 Herbarium   pressed specimens framed round the window, a desk and an open book, and the
//                 Wood Wide Web: glowing threads running from the roots across the floor to it
//   4 Apothecary  facing you as you come in, behind the tree: a great cabinet of drawers
//   5 Crystals    glass cabinets of crystals, and more on a stepped stand in the window
// Lanterns hang from the beams; everything is lit by the room's lights (see roomLight).
// All in the cottage's own coordinates (+z out through the front door).
import * as THREE from 'three';
import type { Shared } from './layout';
import { CEIL, CUP, FLOOR, H, IN_AP, RoofMesh, WALL_T, WIN, WINDOWS, holesOf, inWall, inYaw, panelGeometry, trunkGnarl, tube, merge, wallFrame, type Lamps } from './cottage-kit';
import { barkMaterial, emissive, glowSprite } from './cottage-materials';
import { plateAtlas } from './cottage-plates';
import { boardAtlas, boardMaterial, bulbMaterial, ceilingMaterial, plateMaterial, fireMaterial, furnishMaterial, innerGlassMaterial, liningMaterial, moonbeamMaterial, threadMaterial } from './cottage-room';
import { greeneryMaterial } from './cottage-vines';
import { lantern } from './cottage-props';
import { MIN, POLISHED_MINERALS, RAW_MINERALS, addCluster, addGeode, mineralMaterial, stoneColor, stoneKit } from './stones';

/** The walls' parts of the shop, in wall order. */
export const ROOM_NAMES = ['Plants', 'Vintage & Upcycled\nClothes', 'Teas', 'Herbarium', 'Apothecary', 'Crystals'];

/** Colours as written (the room's shaders work in the same values). */
const C = (hex: string, k = 1) => {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Color().setRGB((((n >> 16) & 255) / 255) * k, (((n >> 8) & 255) / 255) * k, ((n & 255) / 255) * k, THREE.LinearSRGBColorSpace);
};

/** Instanced batches: one draw for every (geometry, material) pair. */
class Batch {
  sets = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4[]; c: THREE.Color[] }>();
  add(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4, c: THREE.Color) {
    const key = geo.uuid + mat.uuid;
    let s = this.sets.get(key);
    if (!s) this.sets.set(key, (s = { geo, mat, m: [], c: [] }));
    s.m.push(m);
    s.c.push(c);
  }
  meshes() {
    const out: THREE.InstancedMesh[] = [];
    for (const s of this.sets.values()) {
      const im = new THREE.InstancedMesh(s.geo, s.mat, s.m.length);
      s.m.forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, s.c[i]);
      });
      im.computeBoundingSphere();
      out.push(im);
    }
    return out;
  }
}

function lathe(pts: [number, number][], seg = 18) {
  return new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg
  );
}

/**
 * A garment hanging from its shoulders: an oval body (half-width w, half-depth d at each height,
 * top at y=1) with soft folds that deepen toward the hem, and sleeves hanging at the sides.
 */
function garment(profile: [number, number, number][], sleeve: number, folds: number, seed: number) {
  const rows = 26,
    cols = 30;
  const at = (y: number) => {
    let k = 0;
    while (k < profile.length - 2 && profile[k + 1][0] > y) k++;
    const [y0, w0, d0] = profile[k],
      [y1, w1, d1] = profile[k + 1];
    const t = THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1);
    return [w0 + (w1 - w0) * t, d0 + (d1 - d0) * t];
  };
  const pos: number[] = [];
  const idx: number[] = [];
  const top = profile[0][0],
    bot = profile[profile.length - 1][0];
  for (let j = 0; j <= rows; j++) {
    const y = top + (bot - top) * (j / rows);
    const [w, d] = at(y);
    const hem = Math.pow(1 - (y - bot) / (top - bot), 1.4);
    for (let i = 0; i <= cols; i++) {
      const th = (i / cols) * Math.PI * 2;
      const f = Math.sin(th * folds + seed * 7 + y * 2.3) * 0.5 + Math.sin(th * (folds + 3) + seed * 3) * 0.25;
      const rr = 1 + f * 0.16 * hem;
      pos.push(Math.cos(th) * w * rr, y, Math.sin(th) * d * (1 + f * 0.5 * hem));
    }
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i,
        b = a + cols + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setIndex(idx);
  body.computeVertexNormals();
  const parts = [body];
  if (sleeve > 0) {
    const [sw] = at(top - 0.06);
    for (const s of [-1, 1]) {
      const a = new THREE.Vector3(s * sw * 0.92, top - 0.05, 0);
      parts.push(tube([a, a.clone().add(new THREE.Vector3(s * 0.04, -sleeve * 0.5, 0.01)), a.clone().add(new THREE.Vector3(s * 0.05, -sleeve, 0.03))], 0.085, 0.07, 8, 8).g);
    }
  }
  return merge(parts);
}

export function buildInterior(shared: Shared, lamps: Lamps, r: () => number) {
  const group = new THREE.Group();
  const B = new Batch();

  // materials
  const M = {
    wood: furnishMaterial(shared, lamps, 0),
    glass: furnishMaterial(shared, lamps, 1),
    clear: furnishMaterial(shared, lamps, 1, { plain: true }),
    metal: furnishMaterial(shared, lamps, 2),
    matte: furnishMaterial(shared, lamps, 3, { side: THREE.DoubleSide }),
    drawer: furnishMaterial(shared, lamps, 4),
    specimen: furnishMaterial(shared, lamps, 5),
    tin: furnishMaterial(shared, lamps, 6),
    flame: furnishMaterial(shared, lamps, 7),
    rug: furnishMaterial(shared, lamps, 8),
    page: furnishMaterial(shared, lamps, 9),
    stone: furnishMaterial(shared, lamps, 10),
    barrel: furnishMaterial(shared, lamps, 11),
    book: furnishMaterial(shared, lamps, 12),
    map: furnishMaterial(shared, lamps, 13),
    wicker: furnishMaterial(shared, lamps, 14, { side: THREE.DoubleSide }),
    teaJar: furnishMaterial(shared, lamps, 15),
    cloth: furnishMaterial(shared, lamps, 17, { side: THREE.DoubleSide }),
    burlap: furnishMaterial(shared, lamps, 16, { side: THREE.DoubleSide }),
    bark: barkMaterial(shared, lamps, 0),
    oak: barkMaterial(shared, lamps, 2),
    planks: barkMaterial(shared, lamps, 3),
  };
  // geometries, all unit-sized
  const G = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
    rod: new THREE.CylinderGeometry(0.5, 0.5, 1, 7),
    sph: new THREE.SphereGeometry(0.5, 16, 12),
    cone: new THREE.ConeGeometry(0.5, 1, 12),
    pot: new THREE.CylinderGeometry(0.5, 0.36, 1, 16),
    // more pots, centred like the cylinders: one with a thick rim, a round-bellied urn, a low bowl
    potRim: lathe([[0, 0], [0.36, 0], [0.42, 0.7], [0.42, 0.74], [0.5, 0.76], [0.52, 1], [0.44, 1], [0.44, 0.8], [0, 0.8]], 20).translate(0, -0.5, 0),
    urn: lathe([[0, 0], [0.3, 0], [0.34, 0.06], [0.5, 0.4], [0.47, 0.72], [0.36, 0.9], [0.4, 1], [0.34, 1], [0, 0.9]], 20).translate(0, -0.5, 0),
    form: lathe([[0, 0], [0.13, 0.0], [0.16, 0.08], [0.15, 0.22], [0.13, 0.32], [0.18, 0.46], [0.19, 0.52], [0.16, 0.6], [0.09, 0.66], [0.05, 0.7], [0, 0.7]], 24),
    bowl: lathe([[0, 0], [0.3, 0], [0.46, 0.35], [0.5, 1], [0.45, 1], [0, 0.85]], 20).translate(0, -0.5, 0),
    bottle: lathe([
      [0, 0],
      [0.5, 0],
      [0.5, 0.55],
      [0.42, 0.66],
      [0.16, 0.78],
      [0.14, 0.95],
      [0.19, 0.97],
      [0.18, 1.0],
      [0, 1.0],
    ]),
    jar: lathe([
      [0, 0],
      [0.47, 0],
      [0.5, 0.06],
      [0.5, 0.8],
      [0.42, 0.88],
      [0.42, 0.94],
      [0, 0.94],
    ]),
    apo: lathe([
      [0, 0],
      [0.42, 0],
      [0.5, 0.1],
      [0.5, 0.6],
      [0.34, 0.72],
      [0.34, 0.8],
      [0.42, 0.84],
      [0.2, 0.9],
      [0, 0.92],
    ]),
    dress: garment([[1, 0.12, 0.05], [0.94, 0.2, 0.07], [0.82, 0.17, 0.07], [0.66, 0.14, 0.07], [0.56, 0.17, 0.08], [0.2, 0.3, 0.12], [0, 0.34, 0.13]], 0.22, 6, 1),
    coat: garment([[1, 0.12, 0.06], [0.94, 0.23, 0.09], [0.6, 0.22, 0.09], [0.3, 0.24, 0.1], [0, 0.26, 0.1]], 0.6, 5, 2),
    shirt: garment([[1, 0.1, 0.04], [0.92, 0.22, 0.06], [0.4, 0.21, 0.06], [0, 0.22, 0.07]], 0.42, 5, 3),
    barrel: lathe([[0, 0], [0.4, 0], [0.47, 0.25], [0.5, 0.5], [0.47, 0.75], [0.4, 1], [0, 1]], 24),
    ring: new THREE.TorusGeometry(0.5, 0.07, 6, 18),
    hook: new THREE.TorusGeometry(0.5, 0.06, 5, 12, Math.PI),
  };

  /** A thing on wall i: centred at (x, y, d), sized (w, h, t), turned a further `turn` about y. */
  const put = (i: number, geo: THREE.BufferGeometry, mat: THREE.Material, col: THREE.Color, x: number, y: number, d: number, w: number, h: number, t: number, turn = 0, tilt?: THREE.Euler) => {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), inYaw(i) + turn);
    if (tilt) q.multiply(new THREE.Quaternion().setFromEuler(tilt));
    B.add(geo, mat, new THREE.Matrix4().compose(inWall(i, x, y, d), q, new THREE.Vector3(w, h, t)), col);
  };
  /** A thing anywhere in the room, by cottage-local position. */
  const at = (geo: THREE.BufferGeometry, mat: THREE.Material, col: THREE.Color, p: THREE.Vector3, s: THREE.Vector3, q = new THREE.Quaternion()) => B.add(geo, mat, new THREE.Matrix4().compose(p, q, s), col);
  /** A beam or rod from a to b, w by t in section. */
  const beam = (geo: THREE.BufferGeometry, mat: THREE.Material, col: THREE.Color, a: THREE.Vector3, b: THREE.Vector3, w: number, t = w, roll = 0) => {
    const d = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll));
    at(geo, mat, col, a.clone().add(b).multiplyScalar(0.5), new THREE.Vector3(w, d.length(), t), q);
  };

  const OAK = C('#5a3d24'),
    DARK = C('#3b2716'),
    PINE = C('#7a5534'),
    BRASS = C('#b8893f'),
    IRON = C('#2a2623'),
    PAPER = C('#e6d9b8');

  // leaves and flowers for the plants and the herbs: the same cards as the climbers outside
  const leafMats: THREE.Matrix4[] = [];
  const leafCols: THREE.Color[] = [];
  const leafKinds: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const card = (p: THREE.Vector3, n: THREE.Vector3, kind: number, color: THREE.Color, size: number, droop = 0) => {
    const look = n.clone().add(new THREE.Vector3((r() - 0.5) * 1.1, 0.35 + r() * 0.6 - droop, (r() - 0.5) * 1.1));
    const m = new THREE.Matrix4().lookAt(look, new THREE.Vector3(), up);
    const q = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (r() - 0.5) * 2.6 + (droop ? Math.PI : 0)));
    leafMats.push(new THREE.Matrix4().compose(p.clone(), q, new THREE.Vector3(size, size, size)));
    leafCols.push(color);
    leafKinds.push(kind);
  };
  const frond = (b: THREE.Vector3, dir: THREE.Vector3, len: number, color: THREE.Color, lift = 0.35) => {
    const e = lift + r() * 0.6;
    const a = dir.clone().setY(0).normalize().multiplyScalar(Math.cos(e)).add(new THREE.Vector3(0, Math.sin(e), 0)).normalize();
    const x = new THREE.Vector3().crossVectors(a, up).normalize();
    const z = new THREE.Vector3().crossVectors(x, a).normalize();
    const m4 = new THREE.Matrix4().makeBasis(x.multiplyScalar((len * 0.32) / 0.17), a.clone().multiplyScalar(len / 0.17), z);
    m4.setPosition(b.clone().addScaledVector(a, len * 0.5));
    leafMats.push(m4);
    leafCols.push(color);
    leafKinds.push(6);
  };
  const greens = ['#2f5a26', '#3d6c2d', '#477a33', '#2a4a21', '#5a8a3a'];
  const green = () => C(greens[Math.floor(r() * greens.length)], 0.8 + r() * 0.3);
  /** A mound of leaves at p (a pot plant): kind 1 round, 0 ivy, 6 fern. */
  const plant = (p: THREE.Vector3, rad: number, hgt: number, kind: number, flowers?: string[]) => {
    if (kind === 6) {
      const n = 8 + Math.floor(r() * 5);
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2 + r() * 0.5;
        frond(p, new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), (0.35 + r() * 0.25) * hgt * 2.2, green());
      }
      return;
    }
    const count = Math.round(rad * rad * 900 + 25);
    for (let k = 0; k < count; k++) {
      const a = r() * Math.PI * 2;
      const el = Math.acos(1 - r() * 1.05);
      const nrm = new THREE.Vector3(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a));
      const q2 = p.clone().add(new THREE.Vector3(nrm.x * rad * (0.7 + r() * 0.3), nrm.y * hgt * (0.7 + r() * 0.3), nrm.z * rad * (0.7 + r() * 0.3)));
      if (flowers && r() < 0.25) card(q2.clone().addScaledVector(nrm, 0.03), nrm, 2, C(flowers[Math.floor(r() * flowers.length)]), 0.35 + r() * 0.3);
      else card(q2, nrm, kind, green().multiplyScalar(0.75 + nrm.y * 0.35), (kind === 1 ? 0.7 : 0.9) + r() * 0.5);
    }
  };
  /** A pot of some kind, no two alike: terracotta plain or rimmed, glazed stoneware, a cream
   *  urn, a wicker basket, copper or galvanised tin, a low bowl. Centred at p, w across, h high. */
  const TERRA = ['#a65a35', '#b8693f', '#8f4a2c', '#c27a52', '#9a5030'];
  const GLAZE = ['#2f5a5a', '#2a3f6a', '#7a8a6a', '#e8e0cc', '#c9a03a', '#8a3a22', '#3a4a3a', '#d8c8b0'];
  const anyPot = (p: THREE.Vector3, w: number, h: number, q = new THREE.Quaternion()) => {
    const k = r();
    const s = new THREE.Vector3(w, h, w);
    if (k < 0.24) at(G.pot, M.matte, C(TERRA[Math.floor(r() * TERRA.length)], 0.85 + r() * 0.25), p, s, q);
    else if (k < 0.44) at(G.potRim, M.matte, C(TERRA[Math.floor(r() * TERRA.length)], 0.85 + r() * 0.25), p, s, q);
    else if (k < 0.62) at(r() < 0.5 ? G.potRim : G.cyl, M.metal, C(GLAZE[Math.floor(r() * GLAZE.length)], 0.8), p, s, q);
    else if (k < 0.72) at(G.urn, M.matte, C(r() < 0.5 ? '#e6dcc6' : '#cfc2a6'), p, s.multiplyScalar(1.05), q);
    else if (k < 0.82) at(G.pot, M.wicker, C('#ffffff'), p, s, q);
    else if (k < 0.9) at(G.cyl, M.metal, C(r() < 0.5 ? '#b87333' : '#8e969a'), p, s, q);
    else at(G.bowl, M.matte, C(r() < 0.5 ? '#d9d4c8' : '#6a5a4a'), p, new THREE.Vector3(w * 1.25, h * 0.7, w * 1.25), q);
  };
  /** The same, by wall: centred at (x, y, d) on wall i. */
  const potOn = (i: number, x: number, y: number, d: number, w: number, h: number) => anyPot(inWall(i, x, y, d), w, h);
  /** Ivy trailing down from p, swinging out a little. */
  const trail = (p: THREE.Vector3, len: number, out: THREE.Vector3) => {
    const n = Math.round(len * 26);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const q = p.clone().addScaledVector(out, Math.sin(t * 2.2) * 0.06 + t * 0.05).add(new THREE.Vector3((r() - 0.5) * 0.05, -t * len, (r() - 0.5) * 0.05));
      card(q, out, 0, green(), 0.55 + r() * 0.3 - t * 0.2);
    }
  };

  /** Ivy along a line from a to b (a beam, a shelf top), with strands hanging down from it. */
  const ivyLine = (a: THREE.Vector3, b: THREE.Vector3, dens = 34, hang = 0.5, face = new THREE.Vector3(0, 1, 0)) => {
    const L = a.distanceTo(b);
    const n = Math.round(L * dens);
    for (let k = 0; k < n; k++) {
      const p = a.clone().lerp(b, r()).add(new THREE.Vector3((r() - 0.5) * 0.09, (r() - 0.5) * 0.06, (r() - 0.5) * 0.09));
      card(p, face.clone().add(new THREE.Vector3((r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8)).normalize(), r() < 0.04 ? 2 : 0, r() < 0.04 ? C(r() < 0.5 ? '#f3ead0' : '#e8b4c4') : green(), 0.55 + r() * 0.45);
    }
    const strands = Math.round(L * hang * (0.6 + r() * 0.8));
    for (let k = 0; k < strands; k++) {
      const p = a.clone().lerp(b, r());
      trail(p.clone().setY(p.y - 0.04), 0.2 + r() * 0.75, new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize());
    }
  };
  /** Ivy climbing a line upward (a post, a corner), clinging to one side. */
  const ivyClimb = (a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3, dens = 40) => {
    const n = Math.round(a.distanceTo(b) * dens);
    for (let k = 0; k < n; k++) {
      const t = Math.pow(r(), 1.4);
      const p = a.clone().lerp(b, t).addScaledVector(out, 0.04 + r() * 0.05).add(new THREE.Vector3((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12));
      card(p, out.clone().add(new THREE.Vector3((r() - 0.5) * 0.9, 0.3, (r() - 0.5) * 0.9)).normalize(), 0, green(), 0.6 + r() * 0.4 - t * 0.15);
    }
  };
  const LEATHER = ['#5a1f1a', '#2f3a26', '#3a2a1a', '#6a4a2a', '#1f2a3a', '#4a3a2a', '#7a5a32', '#2a1a12', '#6b2a22', '#3d4a3a'];
  /** A row of old books standing on a shelf from x0 to x1 (wall i), their spines out. */
  const bookRow = (i: number, x0: number, x1: number, y: number, d: number, maxH = 0.28) => {
    let x = x0;
    while (x < x1) {
      const t = 0.025 + r() * 0.045;
      if (x + t > x1) break;
      const h = maxH * (0.62 + r() * 0.38);
      const dp = 0.15 + r() * 0.06;
      const lean = r() < 0.06 ? 0.18 : 0;
      put(i, G.box, M.book, C(LEATHER[Math.floor(r() * LEATHER.length)], 0.8 + r() * 0.4), x + t / 2 + lean * h * 0.5, y + h / 2, d, t, h, dp, 0, new THREE.Euler(0, 0, -lean));
      x += t + 0.002 + lean * h;
      if (r() < 0.06) x += 0.04 + r() * 0.06;
    }
  };
  /** A stack of books lying flat. */
  const bookStack = (i: number, x: number, y: number, d: number, n: number) => {
    let yy = y;
    for (let k = 0; k < n; k++) {
      const t = 0.03 + r() * 0.04;
      put(i, G.box, M.book, C(LEATHER[Math.floor(r() * LEATHER.length)], 0.8 + r() * 0.4), x + (r() - 0.5) * 0.04, yy + t / 2, d, t, 0.2 + r() * 0.08, 0.24 + r() * 0.06, (r() - 0.5) * 0.4, new THREE.Euler(0, 0, Math.PI / 2));
      yy += t;
    }
    return yy;
  };
  /** A pot of fern on the floor, or wherever. */
  const fernPot = (p: THREE.Vector3, size: number, col = '#8f4a2c') => {
    at(G.pot, M.matte, C(col), p.clone().setY(p.y + size * 0.45), new THREE.Vector3(size, size * 0.9, size));
    plant(p.clone().setY(p.y + size * 0.9), 0, size * 1.6, 6);
  };

  /* ---------------------------------------------------------------------- */
  /* The room                                                                */
  /* ---------------------------------------------------------------------- */

  // the floor: wide boards, and a braided rug round the tree
  {
    const s = new THREE.Shape();
    const rc = IN_AP / Math.cos(Math.PI / 6) + 0.02;
    for (let k = 0; k <= 6; k++) {
      const a = (k * Math.PI) / 3;
      if (k === 0) s.moveTo(Math.cos(a) * rc, Math.sin(a) * rc);
      else s.lineTo(Math.cos(a) * rc, Math.sin(a) * rc);
    }
    const g = new THREE.ShapeGeometry(s);
    g.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(g, M.planks);
    floor.position.y = FLOOR;
    group.add(floor);
    const rug = new THREE.Mesh(new THREE.RingGeometry(1.25, 2.55, 72, 8), M.rug);
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = FLOOR + 0.012;
    group.add(rug);
  }

  // the walls inside: lime plaster over an oak wainscot, the windows' and door's openings
  const side = 2 * IN_AP * Math.tan(Math.PI / 6);
  const lining = liningMaterial(shared, lamps, H);
  const innerGlass = innerGlassMaterial(shared, new THREE.Vector2(3, 6));
  for (let i = 0; i < 6; i++) {
    const holes = holesOf(i).map((h) => ({ ...h, x: -h.x, y: h.y > 0 ? h.y : FLOOR, h: h.y > 0 ? h.h : h.h - FLOOR }));
    const g = panelGeometry(side + 0.04, FLOOR, H + 0.02, holes, 0.02);
    const m = new THREE.Mesh(g, lining);
    // stood just proud of the walls' inner face, so the two never fight
    m.position.copy(inWall(i, 0, 0, 0.025)).setY(0);
    m.rotation.y = inYaw(i);
    group.add(m);
    // the glass, seen from in here
    for (const h of holes) {
      if (h.y <= FLOOR + 0.01) continue;
      const sh = new THREE.Shape();
      // the same shape as the panes outside
      const hw = h.w / 2,
        rise = h.rise,
        rad = (hw * hw + rise * rise) / (2 * rise),
        cy = h.h - rad,
        a0 = Math.atan2(rad - rise, hw);
      sh.moveTo(-hw, 0);
      sh.lineTo(hw, 0);
      sh.lineTo(hw, h.h - rise);
      sh.absarc(0, cy, rad, a0, Math.PI - a0, false);
      sh.lineTo(-hw, 0);
      const pg = new THREE.ShapeGeometry(sh, 10);
      const uv = pg.attributes.uv as THREE.BufferAttribute;
      const p = pg.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k) / h.w + 0.5, p.getY(k) / h.h);
      const pane = new THREE.Mesh(pg, innerGlass);
      pane.position.copy(inWall(i, h.x, h.y - FLOOR, -WALL_T * 0.5));
      pane.rotation.y = inYaw(i);
      group.add(pane);
      // a deep sill inside
      put(i, G.box, M.wood, OAK, h.x, h.y - FLOOR - 0.03, 0.05, h.w + 0.3, 0.06, 0.2);
    }
  }
  // oak posts in the corners
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const rc = IN_AP / Math.cos(Math.PI / 6) - 0.1;
    at(G.box, M.wood, DARK, new THREE.Vector3(Math.cos(a) * rc, FLOOR + (H - FLOOR) / 2, Math.sin(a) * rc), new THREE.Vector3(0.26, H - FLOOR, 0.26), new THREE.Quaternion().setFromAxisAngle(up, -a));
  }

  // the ceiling, boarded, rising to the cupola; rafters under it; tie beams from each corner to the tree
  {
    const ceil = new RoofMesh();
    const A = 72,
      rows = 12;
    const L = Math.hypot(CEIL.ap0 - CEIL.ap1, CEIL.y1 - CEIL.y0);
    ceil.grid(rows + 1, A + 1, (j, i) => {
      const th = -Math.PI / 2 - (i / A) * Math.PI * 2;
      const t = j / rows;
      const ap = CEIL.ap0 + (CEIL.ap1 - CEIL.ap0) * t;
      const k = 1 / Math.cos(((((th % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6));
      return [Math.cos(th) * ap * k, CEIL.y0 + (CEIL.y1 - CEIL.y0) * t, Math.sin(th) * ap * k, 0.5, t * L, (i / A) * Math.PI * 2 * ap, 9];
    });
    // the cupola's ceiling, high above, round the trunk
    const L2 = Math.hypot(CUP.ap - 0.18 - 0.72, 1.15);
    ceil.grid(7, A + 1, (j, i) => {
      const th = -Math.PI / 2 - (i / A) * Math.PI * 2;
      const t = j / 6;
      const ap = CUP.ap - 0.18 + (0.72 - (CUP.ap - 0.18)) * t;
      const k = 1 / Math.cos(((((th % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6));
      return [Math.cos(th) * ap * k, CUP.y1 + 1.15 * t, Math.sin(th) * ap * k, 0.5, 2.5 + t * L2, (i / A) * Math.PI * 2 * ap, 9];
    });
    const g = ceil.build();
    group.add(new THREE.Mesh(g, ceilingMaterial(shared, lamps)));
    // the cupola's walls, inside, with their windows open to the night
    const cupSide = 2 * (CUP.ap - 0.18) * Math.tan(Math.PI / 6);
    const cupLining = liningMaterial(shared, lamps, CUP.y1, 0);
    const cupHole = { x: 0, y: CUP.win.sill, w: CUP.win.w, h: CUP.win.h, rise: CUP.win.rise };
    const cg = panelGeometry(cupSide + 0.04, CEIL.y1 - 0.1, CUP.y1 + 0.02, [cupHole], 0.02);
    for (let i = 0; i < 6; i++) {
      const { n } = wallFrame(i);
      const m = new THREE.Mesh(cg, cupLining);
      m.position.copy(n.clone().multiplyScalar(CUP.ap - 0.18));
      m.rotation.y = inYaw(i);
      group.add(m);
    }
    // rafters: along each hip, and three across each slope
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const c0 = 1 / Math.cos(Math.PI / 6);
      const p0 = new THREE.Vector3(Math.cos(a) * (CEIL.ap0 - 0.05) * c0, CEIL.y0 - 0.06, Math.sin(a) * (CEIL.ap0 - 0.05) * c0);
      const p1 = new THREE.Vector3(Math.cos(a) * (CEIL.ap1 + 0.05) * c0, CEIL.y1 - 0.08, Math.sin(a) * (CEIL.ap1 + 0.05) * c0);
      beam(G.box, M.wood, DARK, p0, p1, 0.2, 0.18);
      const m = a + Math.PI / 6;
      const n = new THREE.Vector3(Math.cos(m), 0, Math.sin(m));
      const tdir = new THREE.Vector3(-n.z, 0, n.x);
      for (const f of [-0.5, 0, 0.5]) {
        const half0 = CEIL.ap0 * Math.tan(Math.PI / 6),
          half1 = CEIL.ap1 * Math.tan(Math.PI / 6);
        const q0 = n.clone().multiplyScalar(CEIL.ap0 - 0.05).addScaledVector(tdir, f * half0).setY(CEIL.y0 - 0.05);
        const q1 = n.clone().multiplyScalar(CEIL.ap1 + 0.05).addScaledVector(tdir, f * half1).setY(CEIL.y1 - 0.07);
        beam(G.box, M.wood, OAK, q0, q1, 0.13, 0.13);
      }
      // a tie beam from the corner in toward the tree, and the lantern hanging from it
      const tb0 = new THREE.Vector3(Math.cos(a) * (IN_AP * c0 - 0.1), H + 0.05, Math.sin(a) * (IN_AP * c0 - 0.1));
      const tb1 = new THREE.Vector3(Math.cos(a) * 1.05, H + 0.05, Math.sin(a) * 1.05);
      beam(G.box, M.wood, DARK, tb0, tb1, 0.24, 0.26, -a);
    }
    // the wall plate round the top of the walls
    for (let i = 0; i < 6; i++) put(i, G.box, M.wood, DARK, 0, H - FLOOR - 0.1, 0.1, side, 0.24, 0.22);
  }

  // shafts of moonlight down through the cupola's windows, either side of the trunk
  const beams = new THREE.Group();
  {
    const mat = moonbeamMaterial(shared);
    for (const i of [3, 4, 5, 0]) {
      const { n } = wallFrame(i);
      const top = n.clone().multiplyScalar(CUP.ap - 0.3).setY(CUP.win.sill + CUP.win.h * 0.4);
      const tside = new THREE.Vector3(-n.z, 0, n.x).multiplyScalar(i % 2 ? 2.2 : -2.2);
      const foot = n.clone().multiplyScalar(-1.0).add(tside).setY(FLOOR);
      const d = foot.clone().sub(top);
      const g = new THREE.CylinderGeometry(0.42, 0.26, 1, 12, 1, true);
      g.translate(0, -0.5, 0);
      const m = new THREE.Mesh(g, mat);
      m.position.copy(top);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.clone().normalize());
      m.scale.set(1, d.length(), 1);
      beams.add(m);
    }
  }
  group.add(beams);

  /* ---------------------------------------------------------------------- */
  /* The great tree, inside: roots across the floor, the Wood Wide Web       */
  /* ---------------------------------------------------------------------- */
  const rootGeos: THREE.BufferGeometry[] = [];
  const rootEnds: THREE.Vector3[] = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + r() * 0.3;
    const len = 1.6 + r() * 1.5;
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      const d = 0.75 + t * len;
      const aa = a + Math.sin(t * 4 + k) * 0.18;
      const y = FLOOR + 0.55 * (1 - t) * (1 - t) + Math.sin(t * Math.PI) * 0.12 - (t > 0.85 ? (t - 0.85) * 1.6 : 0);
      pts.push(new THREE.Vector3(Math.cos(aa) * d, y, Math.sin(aa) * d));
    }
    rootGeos.push(tube(pts, 0.3, 0.05, 30, 8).g);
    rootEnds.push(pts[4]);
  }
  group.add(new THREE.Mesh(merge(rootGeos), M.bark));

  // the threads: from the roots across the floor to the herbarium wall, and up it
  {
    const geos: THREE.BufferGeometry[] = [];
    const seeds: number[] = [];
    const towards = wallFrame(3).n;
    for (let k = 0; k < 26; k++) {
      const from = rootEnds[Math.floor(r() * rootEnds.length)].clone().setY(FLOOR + 0.015);
      const pts: THREE.Vector3[] = [from];
      let p = from.clone();
      // across the floor to the herbarium wall, either side of its window (the desk's in front of it)
      const sideOff = (r() < 0.5 ? -1 : 1) * (0.85 + r() * 1.5);
      const target = towards
        .clone()
        .multiplyScalar(IN_AP - 0.06)
        .add(new THREE.Vector3(-towards.z, 0, towards.x).multiplyScalar(sideOff));
      const steps = 6;
      const bend = new THREE.Vector3(-towards.z, 0, towards.x).multiplyScalar((r() - 0.5) * 1.2);
      for (let j = 1; j <= steps; j++) {
        const t = j / steps;
        p = from.clone().lerp(target, t).addScaledVector(bend, Math.sin(t * Math.PI)).add(new THREE.Vector3((r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12));
        p.y = FLOOR + 0.015;
        pts.push(p.clone());
      }
      // some climb the wall a little way, like roots up a bank
      if (r() < 0.55) {
        const last = pts[pts.length - 1].clone();
        const lat = new THREE.Vector3(-towards.z, 0, towards.x);
        const sway = (r() - 0.5) * 0.3;
        const top = 0.5 + r() * 0.8;
        for (let j = 1; j <= 3; j++) pts.push(last.clone().addScaledVector(lat, sway * Math.sin(j * 1.3)).setY(FLOOR + (j / 3) * top).addScaledVector(towards, 0.02));
      }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), pts.length * 8, 0.006 + r() * 0.006, 4);
      const s = r();
      seeds.push(...new Array(g.attributes.position.count).fill(s));
      geos.push(g);
    }
    const pos: number[] = [],
      uvs: number[] = [],
      sd: number[] = [];
    let off = 0;
    for (const g0 of geos) {
      const g = g0.toNonIndexed();
      const p = g.attributes.position as THREE.BufferAttribute;
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        uvs.push(uv.getX(i), uv.getY(i));
        sd.push(seeds[off]);
      }
      off += g0.attributes.position.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 1));
    group.add(new THREE.Mesh(g, threadMaterial(shared)));
  }

  /* ---------------------------------------------------------------------- */
  /* Light: lanterns from the tie beams, the hearth, candles                 */
  /* ---------------------------------------------------------------------- */
  const lights: { p: THREE.Vector3; w: number; c: THREE.Color }[] = [];
  const glassMat = emissive(shared, new THREE.Color(1.0, 0.72, 0.4));
  const ironMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.055, 0.05) });
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const p = new THREE.Vector3(Math.cos(a) * 3.5, H - 0.62, Math.sin(a) * 3.5);
    lights.push({ p: p.clone(), w: 1.25, c: new THREE.Color(1.0, 0.7, 0.4) });
    // the two by the door would hang right in front of you as you come in: only their light stays
    if (k === 1 || k === 2) continue;
    const l = lantern(glassMat, ironMat, 0.95);
    l.position.copy(p);
    group.add(l);
    beam(G.rod, M.metal, IRON, p.clone().setY(p.y + 0.32), p.clone().setY(H - 0.08), 0.012);
    const s = glowSprite('#ffb867', 1.6);
    s.position.copy(p);
    group.add(s);
  }

  /* ---------------------------------------------------------------------- */
  /* 4 Apothecary: a great cabinet of drawers and bottles                    */
  /* ---------------------------------------------------------------------- */
  {
    const i = 4;
    const sage = C('#4d5a42');
    // the counter: drawers below, a thick oak top
    put(i, G.box, M.wood, DARK, 0, 0.46, 0.33, 4.5, 0.92, 0.62);
    put(i, G.box, M.wood, OAK, 0, 0.95, 0.35, 4.62, 0.07, 0.7);
    for (let row = 0; row < 2; row++)
      for (let c = 0; c < 8; c++) put(i, G.box, M.drawer, sage, -1.96 + c * 0.56, 0.24 + row * 0.38, 0.645, 0.52, 0.34, 0.025);
    // the hutch: a back, sides, a cornice; a wall of little drawers in the middle,
    // open shelves of bottles either side
    put(i, G.box, M.wood, DARK, 0, 2.05, 0.03, 4.5, 2.1, 0.06);
    for (const x of [-2.22, -1.06, 1.06, 2.22]) put(i, G.box, M.wood, OAK, x, 2.05, 0.2, 0.07, 2.1, 0.36);
    put(i, G.box, M.wood, OAK, 0, 3.1 - FLOOR, 0.24, 4.7, 0.12, 0.46);
    put(i, G.box, M.wood, DARK, 0, 3.0 - FLOOR, 0.22, 4.55, 0.08, 0.4);
    for (let row = 0; row < 6; row++)
      for (let c = 0; c < 7; c++) put(i, G.box, M.drawer, sage.clone().multiplyScalar(0.92 + ((row + c) % 3) * 0.06), -0.9 + c * 0.3, 1.2 + row * 0.235, 0.37, 0.28, 0.215, 0.025);
    // open shelves, and what stands on them
    // old apothecary glass: mostly amber, some near-black cobalt, bottle green and smoke
    const glassCols = ['#6a3510', '#7a4012', '#5a2a0c', '#8a4a16', '#4a220a', '#6e3a14', '#7f4510', '#1a2238', '#142418', '#1c1612'];
    let glows = 0;
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const y = 1.12 + k * 0.5;
        put(i, G.box, M.wood, OAK, s * 1.64, y, 0.2, 1.1, 0.04, 0.36);
        let x = s * 1.64 - 0.48;
        while (x < s * 1.64 + 0.45) {
          const kind = r();
          const w = 0.09 + r() * 0.09;
          const h = kind < 0.5 ? 0.18 + r() * 0.2 : 0.13 + r() * 0.12;
          const col = C(glassCols[Math.floor(r() * glassCols.length)]);
          if (kind < 0.5) put(i, G.bottle, M.glass, col, x + w / 2, y + 0.02 + h / 2 - h / 2, 0.22 + (r() - 0.5) * 0.08, w, h, w);
          else if (kind < 0.72) {
            put(i, G.apo, M.glass, col, x + w / 2, y + 0.02, 0.22, w * 1.2, h, w * 1.2);
          } else if (kind < 0.86 && glows < 8) {
            // a candle burning low in an amber jar
            glows++;
            put(i, G.jar, M.clear, C('#d08a3a'), x + w / 2, y + 0.02, 0.24, 0.13, 0.15, 0.13);
            put(i, G.cone, M.flame, C('#ffcf7a'), x + w / 2, y + 0.12, 0.24, 0.028, 0.07, 0.028);
            const gl = glowSprite('#ffb060', 0.55);
            gl.position.copy(inWall(i, x + w / 2, y + 0.1, 0.24));
            group.add(gl);
          } else put(i, G.jar, M.matte, C(r() < 0.5 ? '#d9cfb8' : '#8f6a45'), x + w / 2, y + 0.02, 0.22, w * 1.1, h * 0.8, w * 1.1);
          x += w + 0.03 + r() * 0.03;
        }
      }
    }
    // on the counter: a brass scale, a mortar and pestle, a row of jars, a ledger, a candle
    put(i, G.cyl, M.metal, BRASS, -1.4, 1.0, 0.35, 0.22, 0.03, 0.22);
    put(i, G.rod, M.metal, BRASS, -1.4, 1.2, 0.35, 0.025, 0.4, 0.025);
    put(i, G.rod, M.metal, BRASS, -1.4, 1.38, 0.35, 0.02, 0.5, 0.02, 0, new THREE.Euler(0, 0, Math.PI / 2));
    for (const s of [-1, 1]) put(i, G.sph, M.metal, BRASS, -1.4 + s * 0.24, 1.26, 0.35, 0.16, 0.05, 0.16);
    put(i, G.pot, M.matte, C('#9a9286'), -0.55, 1.05, 0.42, 0.2, 0.16, 0.2);
    put(i, G.rod, M.matte, C('#b8b0a2'), -0.52, 1.15, 0.42, 0.04, 0.26, 0.04, 0, new THREE.Euler(0.3, 0, 0.35));
    for (let k = 0; k < 5; k++) put(i, G.apo, M.glass, C(glassCols[k % glassCols.length]), 0.2 + k * 0.17, 0.99, 0.28, 0.14, 0.24, 0.14);
    put(i, G.box, M.page, PAPER, 1.35, 1.0, 0.42, 0.5, 0.02, 0.34, 0.15, new THREE.Euler(-Math.PI / 2 + 0.08, 0, 0));
    put(i, G.box, M.wood, C('#5a2018'), 1.35, 0.985, 0.42, 0.54, 0.015, 0.37, 0.15);
    put(i, G.cyl, M.matte, C('#efe6cf'), 1.85, 1.08, 0.35, 0.05, 0.2, 0.05);
    put(i, G.cone, M.flame, C('#ffcf7a'), 1.85, 1.22, 0.35, 0.025, 0.06, 0.025);
    // dried herbs hanging in bunches from a pole across the top
    beam(G.rod, M.wood, OAK, inWall(i, -2.1, 2.92 - 0.06, 0.75), inWall(i, 2.1, 2.92 - 0.06, 0.75), 0.05);
    const dried = ['#7c8456', '#8b7a4a', '#6f6a84', '#9a8a5c', '#5d6b45'];
    for (let k = 0; k < 9; k++) {
      const x = -1.9 + k * 0.47 + (r() - 0.5) * 0.1;
      const top = inWall(i, x, 2.85 - 0.06, 0.75);
      const len = 0.35 + r() * 0.2;
      const col = C(dried[Math.floor(r() * dried.length)]);
      const lav = r() < 0.3;
      for (let j = 0; j < 30; j++) {
        const t = j / 30;
        const p = top.clone().add(new THREE.Vector3((r() - 0.5) * 0.12 * (0.3 + t), -0.04 - t * len, (r() - 0.5) * 0.12 * (0.3 + t)));
        card(p, new THREE.Vector3(r() - 0.5, -0.3, r() - 0.5).normalize(), lav ? 4 : 0, lav ? C('#7a6aa8', 0.8 + r() * 0.3) : col.clone().multiplyScalar(0.8 + r() * 0.3), 0.45 + r() * 0.2, 0.6);
      }
      beam(G.rod, M.matte, C('#b9a37a'), top.clone().setY(top.y + 0.06), top.clone().setY(top.y - 0.05), 0.012);
    }
    // pots along the top of the hutch, ivy and pothos spilling down over the shelves
    {
      const out = wallFrame(i).n.clone().negate();
      for (const x of [-2.0, -1.35, 1.3, 1.95]) {
        potOn(i, x, 3.16 - FLOOR + 0.08, 0.3, 0.2, 0.16);
        const pt = inWall(i, x, 3.16 - FLOOR + 0.16, 0.3);
        plant(pt, 0.12, 0.1, 0);
        for (let k = 0; k < 3; k++) trail(pt.clone().addScaledVector(out, 0.12).add(new THREE.Vector3((r() - 0.5) * 0.15, 0, 0)), 0.5 + r() * 0.9, out);
      }
    }
    // an old barrel on the floor, a crate of bottles packed in straw
    put(i, G.barrel, M.barrel, C('#ffffff'), -1.85, 0.0, 1.0, 0.62, 0.82, 0.62, 0.4);
    put(i, G.cyl, M.wood, OAK, -1.85, 0.83, 1.0, 0.5, 0.02, 0.5);
    put(i, G.bottle, M.glass, C('#3c5f2f'), -1.95, 0.84, 1.0, 0.1, 0.3, 0.1);
    put(i, G.pot, M.wicker, C('#ffffff'), -1.72, 0.92, 1.02, 0.22, 0.16, 0.22);
    for (let k = 0; k < 5; k++) put(i, G.sph, M.matte, C(k % 2 ? '#c94a2a' : '#d9a441'), -1.72 + (r() - 0.5) * 0.1, 0.99, 1.02 + (r() - 0.5) * 0.1, 0.06, 0.06, 0.06);
    {
      const cx = 1.85;
      for (const [w, d, dx, dz] of [[0.62, 0.03, 0, -0.2], [0.62, 0.03, 0, 0.2], [0.03, 0.4, -0.3, 0], [0.03, 0.4, 0.3, 0]] as [number, number, number, number][])
        for (const y of [0.08, 0.22]) put(i, G.box, M.wood, PINE, cx + dx, y, 1.0 + dz, w, 0.11, d);
      put(i, G.box, M.matte, C('#b89a5a'), cx, 0.28, 1.0, 0.58, 0.04, 0.38);
      for (let k = 0; k < 6; k++) put(i, G.bottle, M.glass, C(glassCols[(k * 3) % glassCols.length]), cx - 0.2 + (k % 3) * 0.2, 0.12, 0.9 + Math.floor(k / 3) * 0.2, 0.1, 0.36 + r() * 0.05, 0.1);
    }
    // a library ladder leaning against the hutch
    for (const s of [-1, 1]) beam(G.box, M.wood, OAK, inWall(i, 0.95 + s * 0.2, 0, 0.95), inWall(i, 0.95 + s * 0.2, 2.9, 0.45), 0.05, 0.04);
    for (let k = 1; k < 9; k++) {
      const t = k / 9;
      beam(G.rod, M.wood, OAK, inWall(i, 0.75, t * 2.9, 0.95 - t * 0.5), inWall(i, 1.15, t * 2.9, 0.95 - t * 0.5), 0.03);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* 2 Teas: the hearth, tins and jars, a little table set for tea           */
  /* ---------------------------------------------------------------------- */
  {
    const i = 2;
    const hx = 1.05; // the chimney's behind this wall here
    // the fireplace: stone jambs, an oak lintel, the chimney breast above
    put(i, G.box, M.stone, C('#ffffff'), hx - 0.6, 0.45, 0.24, 0.36, 0.9, 0.48);
    put(i, G.box, M.stone, C('#ffffff'), hx + 0.6, 0.45, 0.24, 0.36, 0.9, 0.48);
    put(i, G.box, M.wood, DARK, hx, 0.98, 0.26, 1.62, 0.18, 0.52);
    put(i, G.box, M.stone, C('#ffffff'), hx, 2.1, 0.17, 1.36, 2.1, 0.34);
    put(i, G.box, M.wood, OAK, hx, 1.33, 0.32, 1.8, 0.07, 0.36);
    put(i, G.box, M.matte, C('#0d0907'), hx, 0.42, 0.06, 0.86, 0.84, 0.04);
    put(i, G.box, M.stone, C('#ffffff'), hx, 0.04, 0.45, 1.7, 0.08, 0.5);
    // logs and fire
    for (let k = 0; k < 3; k++) put(i, G.rod, M.wood, C('#3a2a1c'), hx + (k - 1) * 0.12, 0.14 + (k === 1 ? 0.1 : 0), 0.28, 0.1, 0.62, 0.1, 0, new THREE.Euler(0, 0, Math.PI / 2 + (k - 1) * 0.25));
    const fire = fireMaterial(shared);
    const fg = new THREE.PlaneGeometry(0.7, 0.62);
    fg.translate(0, 0.31, 0);
    for (let k = 0; k < 3; k++) {
      const f = new THREE.Mesh(fg, fire);
      f.position.copy(inWall(i, hx + (k - 1) * 0.08, 0.12, 0.3));
      f.rotation.y = inYaw(i) + (k - 1) * 0.9;
      group.add(f);
    }
    const ember = glowSprite('#ff8a3c', 1.4);
    ember.position.copy(inWall(i, hx, 0.35, 0.45));
    group.add(ember);
    lights.push({ p: inWall(i, hx, 0.45, 0.6), w: 1.7, c: new THREE.Color(1.0, 0.5, 0.2) });
    // an old map of the woods, pinned between the window and the chimney
    put(i, G.box, M.map, C('#ffffff'), 0.02, 2.18, 0.03, 0.56, 0.42, 0.006, 0, new THREE.Euler(0, 0, 0.02));
    for (const [px, py] of [[-0.25, 0.18], [0.25, 0.18], [-0.25, -0.18], [0.25, -0.18]]) put(i, G.sph, M.metal, BRASS, 0.02 + px, 2.18 + py, 0.04, 0.02, 0.02, 0.012);
    // a black kettle on a trivet
    put(i, G.sph, M.metal, IRON, hx + 0.12, 0.3, 0.32, 0.3, 0.24, 0.3);
    put(i, G.cone, M.metal, IRON, hx - 0.06, 0.36, 0.32, 0.05, 0.16, 0.05, 0, new THREE.Euler(0, 0, 0.9));
    put(i, G.hook, M.metal, IRON, hx + 0.12, 0.42, 0.32, 0.22, 0.2, 0.22);
    // on the mantel and a second shelf above it on the chimney breast: big jars of loose leaf
    const tinCols = ['#2f4a35', '#7a2a24', '#23364f', '#b38b3c', '#5b3550', '#3b5b55'];
    const mantelLeaf = ['#7a9a3a', '#3a2214', '#a5502a', '#d9b44a', '#8a1f2a', '#6a8a4a', '#5a3a1e', '#c9a84a', '#4f6a2a'];
    const jarRow = (x0: number, x1: number, y: number, d: number, hMax: number) => {
      let x = x0;
      while (x < x1 - 0.12) {
        const jw = 0.17 + r() * 0.06;
        const jh = hMax * (0.75 + r() * 0.25);
        put(i, G.jar, M.teaJar, C(mantelLeaf[Math.floor(r() * mantelLeaf.length)]), x + jw / 2, y, d + (r() - 0.5) * 0.03, jw, jh, jw);
        x += jw + 0.025;
      }
    };
    jarRow(hx - 0.86, hx + 0.56, 1.37, 0.31, 0.34);
    for (const x of [hx + 0.66, hx + 0.8]) {
      const hgt = 0.18 + r() * 0.12;
      put(i, G.cyl, M.matte, C('#efe6cf'), x, 1.37 + hgt / 2, 0.3, 0.045, hgt, 0.045);
      put(i, G.cone, M.flame, C('#ffcf7a'), x, 1.39 + hgt + 0.03, 0.3, 0.022, 0.055, 0.022);
    }
    put(i, G.box, M.wood, OAK, hx, 1.98, 0.48, 1.42, 0.06, 0.3);
    for (const sx of [-0.5, 0.5]) put(i, G.box, M.metal, IRON, hx + sx, 1.86, 0.4, 0.03, 0.22, 0.14, 0, new THREE.Euler(0.55, 0, 0));
    jarRow(hx - 0.66, hx + 0.68, 2.01, 0.47, 0.36);
    {
      const out = wallFrame(i).n.clone().negate();
      for (let k = 0; k < 3; k++) trail(inWall(i, hx - 0.6 + k * 0.6 + (r() - 0.5) * 0.2, 2.03, 0.62), 0.35 + r() * 0.4, out);
    }
    // shelves and shelves of tea: big glass jars of loose leaf, tins, a plant or two
    const leaf = ['#7a9a3a', '#4f6a2a', '#3a2214', '#a5502a', '#d9b44a', '#8a1f2a', '#7a6aa0', '#6a8a4a', '#5a3a1e', '#c9a84a'];
    const pots = ['#a65a35', '#b8693f', '#8f4a2c', '#d9cfb8'];
    const out = wallFrame(i).n.clone().negate();
    const teaShelf = (cx: number, w: number, y0: number, rows: number, rowH: number, dep = 0.34) => {
      const top = y0 + rows * rowH;
      put(i, G.box, M.wood, DARK, cx, top / 2, 0.03, w, top, 0.05);
      for (const s of [-1, 1]) put(i, G.box, M.wood, OAK, cx + s * (w / 2 - 0.025), top / 2, dep / 2 + 0.02, 0.05, top, dep);
      put(i, G.box, M.wood, OAK, cx, top + 0.03, dep / 2 + 0.03, w + 0.08, 0.06, dep + 0.06);
      for (let k = 0; k < rows; k++) {
        const y = y0 + k * rowH;
        put(i, G.box, M.wood, OAK, cx, y, dep / 2 + 0.01, w - 0.06, 0.035, dep - 0.02);
        let x = cx - w / 2 + 0.06;
        while (x < cx + w / 2 - 0.16) {
          const kind = r();
          if (kind < 0.62) {
            // a big jar of leaf
            const jw = 0.15 + r() * 0.07;
            const jh = Math.min(rowH - 0.07, 0.2 + r() * 0.12);
            put(i, G.jar, M.teaJar, C(leaf[Math.floor(r() * leaf.length)]), x + jw / 2, y + 0.02, dep / 2 + (r() - 0.5) * 0.04, jw, jh, jw);
            x += jw + 0.02;
          } else if (kind < 0.88) {
            // a short stack of tins
            const tw = 0.1 + r() * 0.03;
            const th = 0.12 + r() * 0.06;
            put(i, G.cyl, M.tin, C(tinCols[Math.floor(r() * tinCols.length)]), x + tw / 2, y + 0.02 + th / 2, dep / 2, tw, th, tw);
            if (r() < 0.5 && th * 2 < rowH - 0.06) put(i, G.cyl, M.tin, C(tinCols[Math.floor(r() * tinCols.length)]), x + tw / 2, y + 0.02 + th * 1.5, dep / 2, tw, th, tw);
            x += tw + 0.02;
          } else {
            // a little potted plant, trailing over the shelf's edge
            const pr = 0.06 + r() * 0.02;
            potOn(i, x + pr, y + 0.02 + pr * 0.65, dep / 2, pr * 2, pr * 1.3);
            const pt = inWall(i, x + pr, y + 0.02 + pr * 1.3, dep / 2);
            plant(pt, pr, 0.08, r() < 0.5 ? 0 : 1);
            trail(pt.clone().addScaledVector(out, pr), 0.25 + r() * 0.35, out);
            x += pr * 2 + 0.03;
          }
        }
      }
      // on top: a jar or two, and ivy spilling down the front
      put(i, G.jar, M.teaJar, C(leaf[Math.floor(r() * leaf.length)]), cx - w * 0.25, top + 0.06, dep / 2, 0.2, 0.3, 0.2);
      put(i, G.pot, M.matte, C('#a65a35'), cx + w * 0.2, top + 0.13, dep / 2, 0.18, 0.14, 0.18);
      const pt = inWall(i, cx + w * 0.2, top + 0.2, dep / 2);
      plant(pt, 0.1, 0.08, 0);
      for (let k = 0; k < 3; k++) trail(pt.clone().addScaledVector(out, 0.1).add(new THREE.Vector3((r() - 0.5) * 0.12, 0, 0)), 0.5 + r() * 0.6, out);
    };
    // a tall dresser of tea left of the window, a narrower one right of the hearth,
    // and a low cupboard of jars under the cups between the window and the hearth
    teaShelf(-1.98, 1.12, 0.12, 6, 0.42);
    teaShelf(2.3, 0.72, 0.12, 6, 0.42, 0.3);
    teaShelf(0.02, 0.6, 0.12, 3, 0.4, 0.3);
    // sacks of leaf on the floor, and a tea chest stencilled for the road
    for (const [x, d, sc] of [[-1.25, 0.55, 1], [-1.45, 0.85, 0.8]] as [number, number, number][]) {
      put(i, G.sph, M.burlap, C('#ffffff'), x, 0.22 * sc, d, 0.42 * sc, 0.48 * sc, 0.36 * sc);
      put(i, G.cone, M.burlap, C('#ffffff'), x, 0.5 * sc, d, 0.22 * sc, 0.16 * sc, 0.2 * sc, 0, new THREE.Euler(Math.PI, 0, 0));
      put(i, G.cyl, M.matte, C('#6f5a3a'), x, 0.44 * sc, d, 0.12 * sc, 0.03, 0.12 * sc);
    }
    put(i, G.box, M.wood, C('#7a5a38'), 1.95, 0.22 + 0.0, 0.95, 0.5, 0.44, 0.42, 0.3);
    put(i, G.box, M.page, PAPER, 1.95, 0.24, 0.95, 0.3, 0.16, 0.43, 0.3);
    put(i, G.box, M.metal, IRON, 1.95, 0.42, 0.95, 0.51, 0.02, 0.43, 0.3);
    // under the window: a little round table set for tea, a stool either side
    const tx = -0.85;
    put(i, G.cyl, M.wood, OAK, tx, 0.7, 0.75, 0.75, 0.05, 0.75);
    put(i, G.rod, M.wood, DARK, tx, 0.35, 0.75, 0.08, 0.7, 0.08);
    put(i, G.cyl, M.wood, DARK, tx, 0.03, 0.75, 0.4, 0.05, 0.4);
    put(i, G.sph, M.matte, C('#3d5a6e'), tx - 0.08, 0.81, 0.75, 0.22, 0.17, 0.22);
    put(i, G.cone, M.matte, C('#3d5a6e'), tx + 0.06, 0.83, 0.75, 0.04, 0.12, 0.04, 0, new THREE.Euler(0, 0, -0.9));
    put(i, G.sph, M.matte, C('#3d5a6e'), tx - 0.08, 0.9, 0.75, 0.06, 0.04, 0.06);
    for (const s of [-1, 1]) {
      put(i, G.pot, M.matte, C('#efe7d6'), tx + s * 0.2, 0.76, 0.88, 0.08, 0.06, 0.08, Math.PI);
      put(i, G.cyl, M.matte, C('#efe7d6'), tx + s * 0.2, 0.73, 0.88, 0.14, 0.012, 0.14);
      put(i, G.cyl, M.wood, OAK, tx + s * 0.62, 0.42, 0.85, 0.32, 0.04, 0.32);
      for (const a of [0, 2.1, 4.2]) put(i, G.rod, M.wood, DARK, tx + s * 0.62 + Math.cos(a) * 0.1, 0.2, 0.85 + Math.sin(a) * 0.1, 0.03, 0.42, 0.03);
    }
    // cups on hooks between the window and the hearth
    put(i, G.box, M.wood, OAK, 0.03, 1.72, 0.05, 0.6, 0.07, 0.05);
    for (let k = 0; k < 4; k++) {
      const x = -0.21 + k * 0.16;
      put(i, G.pot, M.matte, C(['#efe7d6', '#c9d6d2', '#e8cfc4', '#efe7d6'][k]), x, 1.6, 0.11, 0.08, 0.08, 0.08, Math.PI);
    }
    // chamomile drying over the window
    const top = inWall(i, -0.85, 2.78, 0.2);
    for (let j = 0; j < 30; j++) {
      const t = j / 30;
      const p = top.clone().add(new THREE.Vector3((r() - 0.5) * 0.4, -t * 0.3, (r() - 0.5) * 0.1));
      card(p, new THREE.Vector3(r() - 0.5, -0.2, r() - 0.5).normalize(), j % 3 ? 0 : 2, j % 3 ? C('#7d8a4e', 0.8) : C('#f3ead0'), 0.4, 0.5);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* 0 Plants: a tiered stand at the window, hanging planters, a big pot     */
  /* ---------------------------------------------------------------------- */
  {
    const i = 0;
    const { n } = wallFrame(i);
    const inward = n.clone().negate();
    const wx = -0.5; // the window, seen from in here
    const tiers = [
      [0.32, 0.85],
      [0.62, 0.6],
      [0.92, 0.35],
    ];
    for (const [y, d] of tiers) {
      put(i, G.box, M.wood, PINE, wx, y, d, 1.9, 0.04, 0.26);
      for (const s of [-1, 1]) put(i, G.box, M.wood, OAK, wx + s * 0.92, y / 2, d, 0.04, y, 0.04);
    }
    const pots = ['#a65a35', '#b8693f', '#8f4a2c', '#c27a52', '#d9cfb8'];
    for (const [y, d] of tiers) {
      let x = wx - 0.85;
      while (x < wx + 0.78) {
        const rad = 0.07 + r() * 0.06;
        const h = rad * (1.3 + r() * 0.4);
        potOn(i, x + rad, y + 0.02 + h / 2, d + (r() - 0.5) * 0.05, rad * 2, h);
        const top = inWall(i, x + rad, y + 0.02 + h, d);
        const kind = r();
        if (kind < 0.3) plant(top, 0.0, 0.5, 6);
        else if (kind < 0.55) plant(top.clone().setY(top.y + 0.05), rad * 1.1, 0.12, 1, r() < 0.4 ? ['#f2c4d2', '#fbf6ea', '#e89ab4'] : undefined);
        else if (kind < 0.75) {
          plant(top.clone().setY(top.y + 0.03), rad, 0.08, 0);
          trail(top, 0.3 + r() * 0.4, inward);
        } else {
          // a succulent: a rosette of fat grey-green leaves
          for (let k = 0; k < 14; k++) {
            const a = (k / 14) * Math.PI * 2;
            const p = top.clone().add(new THREE.Vector3(Math.cos(a) * 0.04, 0.03 + (k % 2) * 0.02, Math.sin(a) * 0.04));
            card(p, new THREE.Vector3(Math.cos(a), 0.9, Math.sin(a)).normalize(), 4, C('#7f9a7a', 0.85 + r() * 0.3), 0.6);
          }
        }
        x += rad * 2 + 0.06 + r() * 0.05;
      }
    }
    // big plants in big pots on the floor: a monstera, a fiddle-leaf fig, a snake plant, a palm
    const upv = new THREE.Vector3(0, 1, 0);
    const bigPot = (x: number, d: number, w: number, h: number) => {
      potOn(i, x, h / 2, d, w, h);
      return inWall(i, x, h * 0.92, d);
    };
    {
      // monstera: stems arching out from the pot, each with one great leaf
      const base = bigPot(1.75, 0.62, 0.5, 0.42);
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2 + r() * 0.4;
        const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        const tip = base.clone().addScaledVector(dir, 0.25 + r() * 0.35).addScaledVector(upv, 0.35 + r() * 0.7);
        const mid = base.clone().lerp(tip, 0.5).addScaledVector(upv, 0.12);
        beam(G.rod, M.matte, C('#4a5a2a'), base, mid, 0.018);
        beam(G.rod, M.matte, C('#4a5a2a'), mid, tip, 0.016);
        card(tip, dir.clone().multiplyScalar(0.7).add(upv).normalize(), 1, C(r() < 0.5 ? '#2f5a24' : '#3d6a2a', 0.85 + r() * 0.3), 3.2 + r() * 1.0);
      }
    }
    {
      // fiddle-leaf fig: a slim trunk, big leaves crowding its top
      const base = bigPot(-1.62, 1.22, 0.44, 0.4);
      const top = base.clone().add(new THREE.Vector3(0.05, 1.35, -0.03));
      beam(G.rod, M.wood, C('#6a5a44'), base, top, 0.04);
      for (let k = 0; k < 34; k++) {
        const t = 0.45 + r() * 0.6;
        const p = base.clone().lerp(top, Math.min(t, 1)).add(new THREE.Vector3((r() - 0.5) * 0.45 * t, (r() - 0.3) * 0.15, (r() - 0.5) * 0.45 * t));
        const n = new THREE.Vector3(r() - 0.5, 0.6, r() - 0.5).normalize();
        card(p, n, 1, C(r() < 0.5 ? '#2c4a1e' : '#3a5a26', 0.8 + r() * 0.3), 2.0 + r() * 0.7);
      }
    }
    {
      // snake plant: stiff upright blades, dark banded green with pale edges
      const base = bigPot(0.62, 0.95, 0.34, 0.3);
      for (let k = 0; k < 11; k++) {
        const a = r() * Math.PI * 2;
        const off = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(r() * 0.09);
        const hgt = 0.45 + r() * 0.5;
        const lean = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.08);
        const face = new THREE.Vector3(Math.cos(a + 1.57), 0, Math.sin(a + 1.57));
        for (let j = 0; j < 9; j++) {
          const t = j / 9;
          const p = base.clone().add(off).addScaledVector(upv, t * hgt).addScaledVector(lean, t * t);
          card(p, face, 4, C(j % 2 ? '#2f4a26' : '#3f5f2e', 0.85 + r() * 0.2), 0.9 - t * 0.5, 0);
        }
      }
    }
    {
      // a parlour palm, its fronds arching low over the front of the stand
      const base = bigPot(-0.6, 1.4, 0.38, 0.34);
      plant(base, 0, 0.62, 6);
      plant(base.clone().setY(base.y + 0.15), 0, 0.45, 6);
    }
    // hanging planters on hooks in the ceiling beams, at different heights: macramé, chains,
    // a basket, a copper pot, a glazed one
    for (const [x, y, d] of [
      [-1.75, 2.15, 0.45],
      [0.6, 2.35, 0.5],
      [1.55, 2.05, 1.1],
      [-1.1, 1.9, 1.55],
      [1.0, 1.75, 1.7],
      [-2.2, 2.4, 1.05],
      [2.2, 2.3, 0.35],
    ]) {
      const p = inWall(i, x, y, d);
      const w = 0.2 + r() * 0.1;
      anyPot(p, w, w * 0.75);
      const hook = new THREE.Vector3(p.x, H + 0.2, p.z);
      at(G.hook, M.metal, IRON, hook.clone().setY(hook.y - 0.04), new THREE.Vector3(0.06, 0.06, 0.06), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)));
      const ropes = r() < 0.5 ? 3 : 4;
      for (let k = 0; k < ropes; k++) {
        const a = (k / ropes) * Math.PI * 2;
        const rim = p.clone().add(new THREE.Vector3(Math.cos(a) * w * 0.48, w * 0.3, Math.sin(a) * w * 0.48));
        const knot = p.clone().add(new THREE.Vector3(Math.cos(a) * w * 0.25, w * 1.4, Math.sin(a) * w * 0.25));
        beam(G.rod, M.matte, C('#d8c8a0'), rim, knot, 0.009);
        beam(G.rod, M.matte, C('#d8c8a0'), knot, hook.clone().setY(hook.y - 0.08), 0.008);
      }
      const kind = r();
      if (kind < 0.55) {
        plant(p.clone().setY(p.y + w * 0.4), w * 0.55, 0.07, 0);
        for (let k = 0; k < 5; k++) trail(p.clone().add(new THREE.Vector3((r() - 0.5) * w, w * 0.35, (r() - 0.5) * w)), 0.4 + r() * 0.8, new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize());
      } else if (kind < 0.8) {
        // a fern spilling over
        const n = 12;
        for (let k = 0; k < n; k++) {
          const ra = (k / n) * Math.PI * 2 + r() * 0.3;
          frond(p.clone().setY(p.y + w * 0.35), new THREE.Vector3(Math.cos(ra), 0, Math.sin(ra)), 0.35 + r() * 0.25, green(), -0.8);
        }
      } else {
        // string of pearls: long fine strands
        for (let k = 0; k < 9; k++) {
          const o = new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize();
          const st = p.clone().addScaledVector(o, w * 0.45).setY(p.y + w * 0.3);
          const len = 0.5 + r() * 0.7;
          for (let j = 0; j < 16; j++) card(st.clone().add(new THREE.Vector3(o.x * 0.02, -j * (len / 16), o.z * 0.02)), o, 1, C('#7f9a62'), 0.28);
        }
      }
    }
    // plank shelves on iron brackets to the right of the window, crowded with pots
    const potShelf = (x0: number, x1: number, y: number, d: number) => {
      put(i, G.box, M.wood, OAK, (x0 + x1) / 2, y, d / 2, x1 - x0, 0.045, d);
      for (const x of [x0 + 0.15, x1 - 0.15]) put(i, G.box, M.metal, IRON, x, y - 0.1, d / 2 - 0.02, 0.025, 0.2, d - 0.04, 0, new THREE.Euler(0.6, 0, 0));
      let x = x0 + 0.05;
      while (x < x1 - 0.14) {
        const pr = 0.055 + r() * 0.045;
        const h = pr * (1.2 + r() * 0.5);
        potOn(i, x + pr, y + 0.02 + h / 2, d / 2, pr * 2, h);
        const top = inWall(i, x + pr, y + 0.02 + h, d / 2);
        const kind = r();
        if (kind < 0.35) {
          plant(top, pr * 0.9, 0.06, 0);
          trail(top.clone().addScaledVector(inward, pr), 0.35 + r() * 0.7, inward);
        } else if (kind < 0.6) plant(top, 0, 0.25 + r() * 0.15, 6);
        else if (kind < 0.8) plant(top.clone().setY(top.y + 0.04), pr * 1.2, 0.1, 1, r() < 0.5 ? ['#f2c4d2', '#fbf6ea', '#f3d27a'] : undefined);
        else {
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            card(top.clone().add(new THREE.Vector3(Math.cos(a) * 0.035, 0.03, Math.sin(a) * 0.035)), new THREE.Vector3(Math.cos(a), 0.9, Math.sin(a)).normalize(), 4, C('#7f9a7a', 0.85 + r() * 0.3), 0.55);
          }
        }
        x += pr * 2 + 0.04 + r() * 0.04;
      }
    };
    for (const y of [1.05, 1.6, 2.15]) potShelf(0.62, 2.25, y, 0.26);
    // a plant ladder leaning against the wall on the left, a pot on every rung
    for (const s of [-1, 1]) beam(G.box, M.wood, PINE, inWall(i, -2.15 + s * 0.32, 0, 0.75), inWall(i, -2.15 + s * 0.32, 2.2, 0.12), 0.05, 0.035);
    for (let k = 0; k < 4; k++) {
      const t = (k + 0.6) / 4.6;
      const y = t * 2.2,
        d = 0.75 - t * 0.63;
      put(i, G.box, M.wood, PINE, -2.15, y, d, 0.68, 0.03, 0.16);
      for (const dx of [-0.17, 0.17]) {
        const pr = 0.07 + r() * 0.025;
        potOn(i, -2.15 + dx, y + 0.015 + pr * 0.65, d, pr * 2, pr * 1.3);
        const top = inWall(i, -2.15 + dx, y + pr * 1.3, d);
        if (r() < 0.5) {
          plant(top, pr, 0.07, 0);
          trail(top.clone().addScaledVector(inward, pr), 0.3 + r() * 0.5, inward);
        } else plant(top, 0, 0.22 + r() * 0.1, 6);
      }
    }
    // ivy climbing the logs between them
    for (const x of [-1.62, 0.55, 2.45]) ivyClimb(inWall(i, x, 0, 0.04), inWall(i, x + (r() - 0.5) * 0.4, 2.6, 0.04), inward, 34);
    // a brass watering can, and a crate of seedlings
    put(i, G.cyl, M.metal, BRASS, 0.85, 0.12, 0.55, 0.2, 0.24, 0.2);
    put(i, G.rod, M.metal, BRASS, 1.02, 0.2, 0.55, 0.025, 0.3, 0.025, 0, new THREE.Euler(0, 0, -0.9));
    put(i, G.hook, M.metal, BRASS, 0.85, 0.24, 0.55, 0.18, 0.16, 0.18, Math.PI / 2);
    put(i, G.box, M.wood, PINE, -2.05, 0.12, 0.45, 0.6, 0.24, 0.4);
    for (let k = 0; k < 6; k++) plant(inWall(i, -2.25 + (k % 3) * 0.2, 0.25, 0.35 + Math.floor(k / 3) * 0.18), 0.05, 0.05, 1);
  }

  /* ---------------------------------------------------------------------- */
  /* 3 Herbarium: old botanical plates, bookcases, a desk                    */
  /* ---------------------------------------------------------------------- */
  {
    const i = 3;
    // old botanical plates, framed, two rows either side of the window
    const plateMat = plateMaterial(shared, lamps, plateAtlas());
    let idx = 0;
    for (const s of [-1, 1])
      for (const y of [2.3, 1.64])
        for (const x of [0.9, 1.42, 1.94]) {
          const c = new THREE.Color().setRGB(idx / 16, 0, 0, THREE.LinearSRGBColorSpace);
          put(i, G.box, plateMat, c, s * x + (r() - 0.5) * 0.02, y + (r() - 0.5) * 0.03, 0.03, 0.44, 0.56, 0.035, 0, new THREE.Euler(0, 0, (r() - 0.5) * 0.025));
          idx++;
        }
    // low bookcases under them, full of old books, a globe and a bell jar on top
    for (const s of [-1, 1]) {
      const bx = s * 1.6;
      put(i, G.box, M.wood, DARK, bx, 0.56, 0.02, 1.66, 1.12, 0.04);
      for (const e of [-1, 1]) put(i, G.box, M.wood, OAK, bx + e * 0.82, 0.56, 0.17, 0.05, 1.12, 0.34);
      put(i, G.box, M.wood, OAK, bx, 1.14, 0.18, 1.74, 0.05, 0.38);
      for (const y of [0.04, 0.58]) {
        put(i, G.box, M.wood, OAK, bx, y, 0.17, 1.6, 0.035, 0.32);
        bookRow(i, bx - 0.78, bx + 0.78, y + 0.02, 0.15, 0.42);
      }
    }
    // the globe, on its stand
    put(i, G.cyl, M.wood, DARK, -1.9, 1.18, 0.2, 0.16, 0.03, 0.16);
    put(i, G.rod, M.metal, BRASS, -1.9, 1.24, 0.2, 0.02, 0.12, 0.02);
    put(i, G.hook, M.metal, BRASS, -1.9, 1.42, 0.2, 0.35, 0.35, 0.35, 1.35, new THREE.Euler(0, 0, -Math.PI / 2 + 0.4));
    put(i, G.sph, M.map, C('#ffffff'), -1.9, 1.42, 0.2, 0.3, 0.3, 0.3, 0.3, new THREE.Euler(0.3, 0, 0.35));
    bookStack(i, -1.3, 1.165, 0.2, 4);
    // a stoneware jug of dried lavender and yarrow
    put(i, G.jar, M.matte, C('#d9cdb4'), 1.85, 1.16, 0.2, 0.17, 0.26, 0.17);
    put(i, G.cyl, M.matte, C('#6a4a30'), 1.85, 1.3, 0.2, 0.172, 0.04, 0.172);
    for (let k = 0; k < 16; k++) {
      const a = r() * Math.PI * 2,
        lean = 0.15 + r() * 0.35;
      const tip = inWall(i, 1.85 + Math.cos(a) * lean * 0.45, 1.42 + 0.3 - lean * 0.2 + r() * 0.08, 0.2 + Math.sin(a) * lean * 0.3);
      beam(G.rod, M.matte, C('#6f7346'), inWall(i, 1.85, 1.38, 0.2), tip, 0.006);
      for (let j = 0; j < 4; j++) card(tip.clone().add(new THREE.Vector3(0, -j * 0.03, 0)), new THREE.Vector3(r() - 0.5, 0.6, r() - 0.5).normalize(), 2, k % 3 ? C('#7d68a8', 0.9) : C('#e8dcb8'), 0.22);
    }
    bookStack(i, 1.3, 1.165, 0.2, 3);
    // the writing desk, its drawers, and an open book of the Wood Wide Web
    put(i, G.box, M.wood, OAK, 0, 0.78, 0.45, 1.25, 0.05, 0.7);
    put(i, G.box, M.wood, DARK, 0, 0.64, 0.45, 1.15, 0.22, 0.62);
    for (const s of [-1, 1]) for (const dd of [-1, 1]) put(i, G.box, M.wood, DARK, s * 0.55, 0.38, 0.45 + dd * 0.26, 0.06, 0.76, 0.06);
    for (const s of [-1, 1]) put(i, G.box, M.drawer, OAK, s * 0.28, 0.64, 0.765, 0.5, 0.18, 0.02);
    for (const s of [-1, 1]) put(i, G.box, M.page, PAPER, s * 0.2, 0.83, 0.5, 0.38, 0.5, 0.012, 0, new THREE.Euler(-Math.PI / 2 + 0.05, s * 0.12, 0));
    put(i, G.box, M.wood, C('#4a2e1a'), 0, 0.81, 0.5, 0.84, 0.03, 0.54);
    bookStack(i, -0.42, 0.805, 0.28, 5);
    // a magnifying glass, an inkwell and a quill, a candle
    put(i, G.ring, M.metal, BRASS, 0.5, 0.82, 0.38, 0.16, 0.16, 0.16, 0, new THREE.Euler(Math.PI / 2, 0, 0));
    put(i, G.rod, M.wood, DARK, 0.56, 0.82, 0.24, 0.03, 0.18, 0.03, 0, new THREE.Euler(Math.PI / 2, 0, 0.5));
    put(i, G.cyl, M.glass, C('#1a1f3a'), -0.18, 0.85, 0.28, 0.09, 0.08, 0.09);
    put(i, G.cone, M.matte, C('#efe9dc'), -0.15, 0.98, 0.27, 0.03, 0.28, 0.01, 0, new THREE.Euler(0.3, 0, -0.3));
    put(i, G.cyl, M.matte, C('#efe6cf'), 0.4, 0.92, 0.62, 0.05, 0.22, 0.05);
    put(i, G.cone, M.flame, C('#ffcf7a'), 0.4, 1.06, 0.62, 0.025, 0.06, 0.025);
    // a fern in a pot on the desk's corner
    put(i, G.pot, M.matte, C('#a65a35'), -0.5, 0.88, 0.62, 0.14, 0.12, 0.14);
    plant(inWall(i, -0.5, 0.95, 0.62), 0, 0.22, 6);
    // a chair pushed in
    put(i, G.box, M.wood, OAK, 0, 0.46, 1.05, 0.48, 0.05, 0.44);
    for (const s of [-1, 1]) for (const dd of [-1, 1]) put(i, G.box, M.wood, DARK, s * 0.2, 0.23, 1.05 + dd * 0.18, 0.04, 0.46, 0.04);
    put(i, G.box, M.wood, OAK, 0, 0.78, 1.26, 0.46, 0.6, 0.04, 0, new THREE.Euler(-0.08, 0, 0));
  }

  /* ---------------------------------------------------------------------- */
  /* 5 Crystals: cubby boxes, a triangle shelf, live-edge shelves and a bench */
  /* ---------------------------------------------------------------------- */
  {
    const i = 5;
    const K = stoneKit();
    const SM = mineralMaterial(shared, lamps);
    const addS = (geo: THREE.BufferGeometry, m: THREE.Matrix4, c: THREE.Color) => B.add(geo, SM, m, c);
    const q0 = (turn = 0) => new THREE.Quaternion().setFromAxisAngle(up, inYaw(i) + turn);
    /** A placement on this wall: the foot of a thing at (x, y, d), turned about y. */
    const wm = (x: number, y: number, d: number, turn = 0) => new THREE.Matrix4().compose(inWall(i, x, y, d), q0(turn), new THREE.Vector3(1, 1, 1));
    const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
    const STAIN = C('#3e2114'),
      STAIN2 = C('#2a160d'),
      WALNUT = C('#5b3a22');
    /** A stone that fits a space w wide and h high, its foot at (x, y, d). */
    const specimen = (x: number, y: number, d: number, w: number, h: number) => {
      const k = r();
      const m = wm(x, y, d, r() * 6.28);
      if (k < 0.5) {
        const sc = Math.min(w, h * 1.4) * (0.9 + r() * 0.25);
        addS(pick(K.rocks), m.multiply(new THREE.Matrix4().makeScale(sc, sc * (0.65 + r() * 0.5), sc * (0.7 + r() * 0.3))), stoneColor(pick(RAW_MINERALS), 0.05 + r() * 0.15, r()));
      } else if (k < 0.62 && h > w * 1.4) {
        const sc = h * 0.95;
        addS(K.tower, m.multiply(new THREE.Matrix4().makeScale(sc * 0.55, sc, sc * 0.55)), stoneColor(pick(POLISHED_MINERALS), 0.9, r()));
      } else if (k < 0.75) {
        addCluster(K, addS, m, Math.min(w, h * 1.6) * 0.95, r() < 0.7 ? MIN.amethyst : r() < 0.5 ? MIN.clearQuartz : MIN.citrine, r);
      } else {
        // a few tumbled stones
        for (let t = 0; t < 3 + Math.floor(r() * 3); t++) {
          const sc = Math.min(w, h) * (0.36 + r() * 0.18);
          addS(pick(K.pebbles), wm(x + (r() - 0.5) * w * 0.5, y, d + (r() - 0.5) * 0.06, r() * 6.28).multiply(new THREE.Matrix4().makeScale(sc, sc, sc * 0.8)), stoneColor(pick(POLISHED_MINERALS), 0.85, r()));
        }
      }
    };
    /** A sphere on a little brass stand. */
    const sphereOnStand = (x: number, y: number, d: number, size: number, mineral: number) => {
      put(i, G.ring, M.metal, BRASS, x, y + size * 0.12, d, size * 0.62, size * 0.62, size * 0.9, 0, new THREE.Euler(Math.PI / 2, 0, 0));
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        put(i, G.rod, M.metal, BRASS, x + Math.cos(a) * size * 0.22, y + size * 0.06, d + Math.sin(a) * size * 0.22, size * 0.05, size * 0.14, size * 0.05);
      }
      addS(K.ball, wm(x, y + size * 0.6, d).multiply(new THREE.Matrix4().makeScale(size, size, size)), stoneColor(mineral, 1, r()));
    };
    /** A live-edge slab, its straight back to the wall, w wide and about dd deep, top at y. */
    const liveEdge = (x: number, y: number, w: number, dd: number, seed: number) => {
      const sh = new THREE.Shape();
      sh.moveTo(-w / 2, 0);
      const n = 24;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const xx = -w / 2 + t * w;
        const edge = dd * (0.8 + 0.2 * Math.sin(t * 9 + seed) * Math.cos(t * 4.3 + seed * 2)) * (1 - 0.35 * Math.pow(Math.abs(t * 2 - 1), 3));
        sh.lineTo(xx, edge);
      }
      sh.lineTo(w / 2, 0);
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
      g.rotateX(Math.PI / 2);
      put(i, g, M.wood, WALNUT, x, y, 0.0, 1, 1, 1);
      // iron brackets beneath
      for (const s of [-1, 1]) put(i, G.box, M.metal, IRON, x + s * w * 0.32, y - 0.12, 0.08, 0.025, 0.22, 0.14);
    };

    // left: a wall of dark-stained cubby boxes, some divided, a stone in every space
    {
      const cx = -1.58,
        bw = 0.43,
        bh = 0.38,
        dep = 0.2,
        y0 = 0.64;
      for (let col = 0; col < 3; col++)
        for (let row = 0; row < 4; row++) {
          const x = cx + (col - 1) * (bw + 0.012);
          const y = y0 + row * (bh + 0.012);
          put(i, G.box, M.wood, STAIN2, x, y + bh / 2, 0.012, bw, bh, 0.02);
          put(i, G.box, M.wood, STAIN, x, y + 0.008, dep / 2, bw, 0.016, dep);
          put(i, G.box, M.wood, STAIN, x, y + bh - 0.008, dep / 2, bw, 0.016, dep);
          for (const e of [-1, 1]) put(i, G.box, M.wood, STAIN, x + e * (bw / 2 - 0.008), y + bh / 2, dep / 2, 0.016, bh, dep);
          // how this box is divided
          const kr = r();
          const kind = kr < 0.45 ? 0 : kr < 0.78 ? 1 : kr < 0.9 ? 3 : 2;
          const cells: [number, number, number, number][] = [];
          if (kind === 0) cells.push([x, y, bw, bh]);
          else if (kind === 1) {
            put(i, G.box, M.wood, STAIN, x, y + bh / 2, dep / 2, 0.012, bh, dep);
            for (const e of [-1, 1]) cells.push([x + e * bw * 0.25, y, bw / 2, bh]);
          } else if (kind === 2) {
            put(i, G.box, M.wood, STAIN, x, y + bh / 2, dep / 2, 0.012, bh, dep);
            put(i, G.box, M.wood, STAIN, x, y + bh / 2, dep / 2, bw, 0.012, dep);
            for (const e of [-1, 1]) for (const f of [0, 1]) cells.push([x + e * bw * 0.25, y + f * bh / 2, bw / 2, bh / 2]);
          } else {
            put(i, G.box, M.wood, STAIN, x - bw / 6, y + bh / 2, dep / 2, 0.012, bh, dep);
            put(i, G.box, M.wood, STAIN, x + bw / 6, y + bh / 2, dep / 2, 0.012, bh, dep);
            for (const e of [-1, 0, 1]) cells.push([x + e * bw / 3, y, bw / 3, bh]);
          }
          for (const [ccx, ccy, cw, ch] of cells) specimen(ccx, ccy + 0.016, dep * 0.5, cw * 0.92, ch * 0.92);
        }
      // more on top of the boxes, the bigger pieces
      const top = y0 + 4 * (bh + 0.012);
      for (let k = 0; k < 4; k++) specimen(cx - 0.5 + k * 0.33 + (r() - 0.5) * 0.04, top, 0.11, 0.32, 0.42);
      // and on the floor below: big amethyst and clear quartz clusters, a basket of tumbled stones
      addCluster(K, addS, wm(-1.9, 0, 0.42, 0.4), 0.62, MIN.amethyst, r);
      addCluster(K, addS, wm(-2.45, 0, 0.5, 1.4), 0.42, MIN.clearQuartz, r);
      put(i, G.pot, M.wicker, C('#ffffff'), -1.1, 0.1, 0.42, 0.42, 0.2, 0.34);
      for (let k = 0; k < 16; k++) {
        const sc = 0.05 + r() * 0.03;
        addS(pick(K.pebbles), wm(-1.1 + (r() - 0.5) * 0.28, 0.17 + r() * 0.04, 0.42 + (r() - 0.5) * 0.2, r() * 6.28).multiply(new THREE.Matrix4().makeScale(sc, sc, sc * 0.8)), stoneColor(pick(POLISHED_MINERALS), 0.85, r()));
      }
    }

    // right: a triangle shelf over two live-edge shelves
    {
      const cx = 1.6,
        yb = 1.42,
        W = 1.15,
        Ht = 1.3,
        dep = 0.18;
      const tri = new THREE.Shape();
      tri.moveTo(-W / 2, 0);
      tri.lineTo(W / 2, 0);
      tri.lineTo(0, Ht);
      tri.closePath();
      put(i, new THREE.ShapeGeometry(tri), M.wood, STAIN2, cx, yb, 0.012, 1, 1, 1);
      const side = Math.hypot(W / 2, Ht);
      for (const s of [-1, 1]) {
        const th = Math.atan2(s * (W / 2), Ht) * 1;
        put(i, G.box, M.wood, STAIN, cx + s * W / 4, yb + Ht / 2, dep / 2, 0.035, side + 0.04, dep, 0, new THREE.Euler(0, 0, th));
      }
      put(i, G.box, M.wood, STAIN, cx, yb, dep / 2, W + 0.04, 0.035, dep);
      const widthAt = (f: number) => W * (1 - f);
      for (const f of [0.22, 0.45, 0.66, 0.84]) put(i, G.box, M.wood, STAIN, cx, yb + f * Ht, dep / 2, widthAt(f) - 0.03, 0.022, dep);
      // the inverted triangle in the middle row: two boards in a V
      for (const s of [-1, 1]) put(i, G.box, M.wood, STAIN, cx + s * 0.11, yb + 0.335 * Ht, dep / 2, 0.02, 0.3, dep, 0, new THREE.Euler(0, 0, s * 0.55));
      const rows: [number, number][] = [
        [0.0, 0.22],
        [0.22, 0.45],
        [0.45, 0.66],
        [0.66, 0.84],
      ];
      for (const [f0, f1] of rows) {
        const wdt = widthAt(f1) - 0.08;
        const n = Math.max(1, Math.round(wdt / 0.2));
        for (let k = 0; k < n; k++) specimen(cx - wdt / 2 + (k + 0.5) * (wdt / n), yb + f0 * Ht + 0.02, dep * 0.5, Math.min(0.2, wdt / n), (f1 - f0) * Ht * 0.92);
      }
      // a single point at the top
      addS(K.tower, wm(cx, yb + 0.85 * Ht, dep * 0.5).multiply(new THREE.Matrix4().makeScale(0.06, 0.13, 0.06)), stoneColor(MIN.clearQuartz, 0.95, 0.5));

      liveEdge(cx, 1.16, 1.3, 0.3, 1.3);
      sphereOnStand(cx - 0.42, 1.16, 0.15, 0.15, MIN.roseQuartz);
      sphereOnStand(cx + 0.1, 1.16, 0.16, 0.12, MIN.labradorite);
      addGeode(K, addS, wm(cx + 0.45, 1.16 + 0.1, 0.13), 0.2, r);
      liveEdge(cx, 0.6, 1.4, 0.34, 4.1);
      for (let k = 0; k < 4; k++) addS(K.tower, wm(cx - 0.5 + k * 0.12, 0.6, 0.15 + (k % 2) * 0.06).multiply(new THREE.Matrix4().makeScale(0.06, 0.12 + r() * 0.1, 0.06)), stoneColor([MIN.fluorite, MIN.amethyst, MIN.citrine, MIN.roseQuartz][k], 0.95, r()));
      addCluster(K, addS, wm(cx + 0.05, 0.6, 0.17), 0.22, MIN.amethyst, r);
      sphereOnStand(cx + 0.48, 0.6, 0.16, 0.14, MIN.malachite);
      // a big geode on the floor, and a tall amethyst cathedral standing in the corner
      addGeode(K, addS, wm(cx + 0.25, 0.25, 0.4, -0.2), 0.5, r);
      put(i, G.box, M.wood, STAIN2, 2.45, 0.04, 0.32, 0.36, 0.08, 0.3);
      addGeode(K, addS, wm(2.45, 0.44, 0.3, -0.35).multiply(new THREE.Matrix4().makeScale(1, 2.0, 1)), 0.42, r);
      // more on the live-edge shelves: a big citrine cluster, a smoky point, raw chunks
      addCluster(K, addS, wm(cx - 0.15, 1.16, 0.17, 0.3), 0.3, MIN.citrine, r);
      addS(K.tower, wm(cx + 0.3, 1.16, 0.12).multiply(new THREE.Matrix4().makeScale(0.11, 0.3, 0.11)), stoneColor(MIN.smoky, 0.95, 0.5));
      addS(pick(K.rocks), wm(cx - 0.62, 0.6, 0.16).multiply(new THREE.Matrix4().makeScale(0.2, 0.16, 0.16)), stoneColor(MIN.amazonite, 0.15, 0.5));
      addS(pick(K.rocks), wm(cx + 0.3, 0.6, 0.2).multiply(new THREE.Matrix4().makeScale(0.17, 0.15, 0.15)), stoneColor(MIN.lapis, 0.2, 0.5));
      addS(pick(K.rocks), wm(cx - 0.4, 0, 0.45).multiply(new THREE.Matrix4().makeScale(0.36, 0.3, 0.3)), stoneColor(MIN.roseQuartz, 0.15, 0.6));
    }

    // under the window: a live-edge bench of the best pieces, and a lamp of a candle
    {
      liveEdge(0, 0.72, 1.55, 0.42, 7.7);
      for (const s of [-1, 1]) put(i, G.cyl, M.wood, C('#3a2716'), s * 0.55, 0.36, 0.22, 0.16, 0.72, 0.16);
      addGeode(K, addS, wm(-0.52, 0.72 + 0.13, 0.22, 0.15), 0.3, r);
      sphereOnStand(-0.12, 0.72, 0.26, 0.17, MIN.amethyst);
      for (let k = 0; k < 4; k++)
        addS(K.tower, wm(0.15 + k * 0.08, 0.72, 0.2 + (k % 2) * 0.08).multiply(new THREE.Matrix4().makeScale(0.07, 0.14 + r() * 0.12, 0.07)), stoneColor([MIN.clearQuartz, MIN.amazonite, MIN.smoky, MIN.honeyCalcite][k], 0.95, r()));
      // a labradorite palm stone and a bowl of tumbled stones
      addS(K.pebbles[0], wm(0.58, 0.72, 0.3, 0.6).multiply(new THREE.Matrix4().makeScale(0.13, 0.12, 0.09)), stoneColor(MIN.labradorite, 1, 0.6));
      put(i, G.pot, M.wood, WALNUT, 0.25, 0.75, 0.38, 0.26, 0.06, 0.26, 0, new THREE.Euler(Math.PI, 0, 0));
      for (let k = 0; k < 9; k++) {
        const sc = 0.04 + r() * 0.02;
        addS(pick(K.pebbles), wm(0.25 + (r() - 0.5) * 0.14, 0.76, 0.38 + (r() - 0.5) * 0.12, r() * 6.28).multiply(new THREE.Matrix4().makeScale(sc, sc, sc * 0.8)), stoneColor(pick(POLISHED_MINERALS), 0.9, r()));
      }
      // an old book on minerals, a candle in a holder
      put(i, G.box, M.book, C('#4a2a1a'), -0.72, 0.74 + 0.03, 0.3, 0.2, 0.05, 0.26, 0.3, new THREE.Euler(0, 0, 0));
      put(i, G.cyl, M.matte, C('#efe6cf'), 0.72, 0.84, 0.22, 0.05, 0.2, 0.05);
      put(i, G.cone, M.flame, C('#ffcf7a'), 0.72, 0.97, 0.22, 0.025, 0.06, 0.025);
      const cg = glowSprite('#ffc27a', 0.5);
      cg.position.copy(inWall(i, 0.72, 0.98, 0.22));
      group.add(cg);
    }
    lights.push({ p: inWall(i, 0, 1.35, 0.7), w: 0.6, c: new THREE.Color(1.0, 0.78, 0.5) });
  }

  /* ---------------------------------------------------------------------- */
  /* 1 Vintage: a rail of old clothes, a steamer trunk, a coat stand         */
  /* ---------------------------------------------------------------------- */
  {
    const i = 1;
    // the rail, on two turned posts, in front of the window on the left
    const rx = -1.95;
    for (const s of [-1, 1]) {
      put(i, G.rod, M.wood, OAK, rx + s * 0.5, 0.9, 0.62, 0.05, 1.8, 0.05);
      put(i, G.box, M.wood, OAK, rx + s * 0.5, 0.03, 0.62, 0.08, 0.05, 0.5);
    }
    put(i, G.rod, M.metal, BRASS, rx, 1.78, 0.62, 0.035, 1.06, 0.035, 0, new THREE.Euler(0, 0, Math.PI / 2));
    const cloth = ['#b8862f', '#8a3b22', '#5f6b47', '#e3d6bd', '#3e526e', '#6a3a4e', '#7a5a3a', '#a8946a', '#2f3d33', '#9c5a3c', '#c9b48a'];
    for (let k = 0; k < 8; k++) {
      const x = rx - 0.43 + k * 0.123 + (r() - 0.5) * 0.03;
      const kind = r();
      const geo = kind < 0.4 ? G.dress : kind < 0.75 ? G.coat : G.shirt;
      const len = geo === G.dress ? 1.0 + r() * 0.25 : geo === G.coat ? 0.95 + r() * 0.15 : 0.62 + r() * 0.1;
      put(i, geo, M.cloth, C(cloth[(k * 7) % cloth.length], 0.85 + r() * 0.3), x, 1.68 - len, 0.62, 1, len, 1, Math.PI / 2 + (r() - 0.5) * 0.25);
      put(i, G.hook, M.wood, PINE, x, 1.7, 0.62, 0.42, 0.1, 0.42, Math.PI / 2);
      put(i, G.rod, M.metal, BRASS, x, 1.75, 0.62, 0.01, 0.07, 0.01);
    }
    // a steamer trunk under the window on the right, a hat and folded jumpers on it
    const tx = 1.95;
    put(i, G.box, M.matte, C('#5a3a26'), tx, 0.27, 0.42, 0.95, 0.5, 0.55);
    for (const x of [-0.3, 0.3]) put(i, G.box, M.metal, BRASS, tx + x, 0.27, 0.42, 0.04, 0.52, 0.57);
    put(i, G.box, M.metal, C('#3a2a1a'), tx, 0.4, 0.42, 0.97, 0.04, 0.57);
    put(i, G.box, M.matte, C('#c9b48a'), tx - 0.15, 0.57, 0.42, 0.4, 0.1, 0.3);
    put(i, G.box, M.matte, C('#6a3a4e'), tx - 0.15, 0.66, 0.42, 0.36, 0.08, 0.28);
    // a round hat box, and a stack of folded knits
    put(i, G.cyl, M.matte, C('#c9a88a'), tx + 0.25, 0.65, 0.42, 0.34, 0.22, 0.34);
    put(i, G.cyl, M.matte, C('#8a3b22'), tx + 0.25, 0.75, 0.42, 0.35, 0.03, 0.35);
    for (let k = 0; k < 3; k++) put(i, G.box, M.cloth, C(['#e3d6bd', '#5f6b47', '#b8862f'][k]), tx - 0.15 + (r() - 0.5) * 0.03, 0.73 + k * 0.07, 0.42, 0.34, 0.065, 0.26, (r() - 0.5) * 0.2);
    // a dressmaker's form by the door, a half-made bodice pinned on it, a tape measure round its neck
    {
      const fx = 1.12,
        fd = 0.95;
      put(i, G.rod, M.wood, DARK, fx, 0.48, fd, 0.03, 0.9, 0.03);
      for (const a of [0.3, 2.4, 4.5]) put(i, G.box, M.wood, DARK, fx + Math.cos(a) * 0.14, 0.04, fd + Math.sin(a) * 0.14, 0.3, 0.035, 0.04, -a);
      put(i, G.form, M.cloth, C('#d9ccb0'), fx, 0.9, fd, 1, 1.05, 0.82);
      put(i, G.sph, M.wood, DARK, fx, 1.66, fd, 0.07, 0.05, 0.07);
      put(i, G.form, M.cloth, C('#7a3a4a'), fx, 1.12, fd, 1.06, 0.48, 0.88);
      for (const s of [-1, 1]) put(i, G.box, M.matte, C('#e8d27a'), fx + s * 0.05, 1.33, fd + 0.11, 0.02, 0.5, 0.004, 0, new THREE.Euler(0.15, 0, s * 0.08));
    }
    // and front and centre, an old treadle sewing machine on its cast-iron stand, for the
    // mending and the making-new
    {
      const mx = -1.0,
        md = 0.32,
        turn = 0;
      const BLK = C('#121010');
      const GOLDC = C('#c9a24a');
      const lpos = (x: number, y: number, z: number) => {
        const v = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
        return [mx + v.x, y, md + v.z] as [number, number, number];
      };
      const at2 = (geo: THREE.BufferGeometry, mat: THREE.Material, col: THREE.Color, x: number, y: number, z: number, w: number, h: number, t: number, tilt?: THREE.Euler) => {
        // the machine itself (everything above the table) a little larger than life, to read
        if (y > 0.775) {
          const k = 1.35;
          x *= k;
          z *= k;
          y = 0.78 + (y - 0.78) * k;
          w *= k;
          h *= k;
          t *= k;
        }
        const [px, py, pz] = lpos(x, y, z);
        put(i, geo, mat, col, px, py, pz, w, h, t, turn, tilt);
      };
      // the oak top and its little drawers
      at2(G.box, M.wood, OAK, 0, 0.76, 0, 0.9, 0.04, 0.46);
      at2(G.box, M.drawer, OAK, -0.3, 0.68, 0.16, 0.24, 0.1, 0.12);
      // the iron frame: two ornate ends with a crossbar, the treadle between them
      for (const s of [-1, 1]) {
        at2(G.box, M.metal, BLK, s * 0.38, 0.38, -0.14, 0.04, 0.74, 0.04);
        at2(G.box, M.metal, BLK, s * 0.38, 0.38, 0.14, 0.04, 0.74, 0.04);
        at2(G.box, M.metal, BLK, s * 0.38, 0.05, 0, 0.05, 0.04, 0.42);
        at2(G.ring, M.metal, BLK, s * 0.38, 0.42, 0, 0.22, 0.22, 0.4, new THREE.Euler(0, Math.PI / 2, 0));
        at2(G.box, M.metal, BLK, s * 0.38, 0.62, 0, 0.04, 0.04, 0.34);
      }
      at2(G.box, M.metal, BLK, 0, 0.16, 0, 0.76, 0.03, 0.03);
      at2(G.box, M.metal, BLK, 0, 0.12, 0.06, 0.5, 0.02, 0.22, new THREE.Euler(-0.2, 0, 0));
      // the big flywheel on the right, and its belt up to the machine
      at2(G.ring, M.metal, BLK, 0.3, 0.4, -0.02, 0.4, 0.4, 0.25, new THREE.Euler(0, Math.PI / 2, 0));
      for (let k = 0; k < 3; k++) at2(G.rod, M.metal, BLK, 0.3, 0.4, -0.02, 0.012, 0.36, 0.012, new THREE.Euler((k * Math.PI) / 3, 0, 0));
      // the machine head: bed, pillar, arm and head, the handwheel, gold scrolls along the arm
      at2(G.box, M.metal, BLK, 0, 0.8, 0, 0.4, 0.035, 0.18);
      at2(G.box, M.metal, BLK, 0.15, 0.92, -0.02, 0.09, 0.22, 0.11);
      at2(G.box, M.metal, BLK, -0.02, 1.04, -0.02, 0.42, 0.08, 0.1);
      at2(G.box, M.metal, BLK, -0.2, 0.95, -0.02, 0.08, 0.18, 0.1);
      at2(G.rod, M.metal, C('#b8b8b0'), -0.21, 0.84, 0.01, 0.008, 0.08, 0.008);
      at2(G.cyl, M.metal, C('#2a2622'), 0.22, 1.0, -0.02, 0.16, 0.03, 0.16, new THREE.Euler(0, 0, Math.PI / 2));
      at2(G.box, M.metal, GOLDC, -0.02, 1.045, 0.031, 0.32, 0.03, 0.003);
      at2(G.box, M.metal, GOLDC, 0.15, 0.92, 0.036, 0.05, 0.14, 0.003);
      at2(G.cyl, M.matte, C('#8a3b22'), 0.05, 1.11, -0.02, 0.035, 0.05, 0.035);
      // cloth under the needle, a pin cushion, scissors, a spool or two
      at2(G.box, M.cloth, C('#5f6b47'), -0.1, 0.785, 0.12, 0.38, 0.012, 0.3, new THREE.Euler(0, 0.3, 0));
      at2(G.sph, M.matte, C('#a83a3a'), 0.36, 0.8, 0.12, 0.08, 0.06, 0.08);
      at2(G.cyl, M.matte, C('#e8d27a'), 0.3, 0.8, -0.14, 0.05, 0.05, 0.05);
      at2(G.cyl, M.matte, C('#3e526e'), 0.37, 0.8, -0.12, 0.05, 0.05, 0.05);
      // and a lamp for the close work
      at2(G.cyl, M.metal, BRASS, -0.36, 0.79, -0.12, 0.08, 0.02, 0.08);
      at2(G.rod, M.metal, BRASS, -0.36, 0.93, -0.12, 0.012, 0.28, 0.012);
      at2(G.cone, M.metal, C('#2f4a35'), -0.3, 1.06, -0.08, 0.12, 0.08, 0.12, new THREE.Euler(0.3, 0, -0.5));
      const [gx, gy, gz] = lpos(-0.28, 1.0, -0.05);
      const lg = glowSprite('#ffc27a', 0.45);
      lg.position.copy(inWall(i, gx, gy, gz));
      group.add(lg);
    }
    // a wicker basket of folded scarves at its foot, ivy creeping in from the window
    put(i, G.pot, M.wicker, C('#ffffff'), -1.3, 0.17, 0.95, 0.42, 0.34, 0.34);
    for (const [c, dx] of [['#8a3b22', -0.08], ['#c9b48a', 0.06], ['#5f6b47', 0]] as [string, number][]) put(i, G.sph, M.cloth, C(c), -1.3 + dx, 0.34, 0.95 + dx, 0.24, 0.1, 0.2);
  }

  /* ---------------------------------------------------------------------- */
  /* The boards naming each wall                                             */
  /* ---------------------------------------------------------------------- */
  {
    const tex = boardAtlas(ROOM_NAMES);
    const mat = boardMaterial(shared, lamps, tex);
    for (let i = 0; i < 6; i++) {
      const bw = i === 1 ? 1.7 : 1.32;
      const g = new THREE.PlaneGeometry(bw, i === 1 ? 0.372 : 0.29);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (5 - i + uv.getY(k)) / 6);
      const m = new THREE.Mesh(g, mat);
      const d = i === 4 ? 0.62 : 0.4;
      const y = i === 1 ? 2.62 : 2.78;
      m.position.copy(inWall(i, 0, y - FLOOR, d));
      m.rotation.y = inYaw(i);
      group.add(m);
      put(i, G.box, M.wood, DARK, 0, y - FLOOR, d - 0.025, bw + 0.06, i === 1 ? 0.42 : 0.34, 0.04);
      for (const s of [-1, 1]) beam(G.rod, M.metal, IRON, inWall(i, s * bw * 0.42, y - FLOOR + (i === 1 ? 0.19 : 0.15), d - 0.02), inWall(i, s * bw * 0.42, H - FLOOR + 0.25, d - 0.02), 0.012);
      // a sprig of ivy along the top of each board
      ivyLine(inWall(i, -bw * 0.5, y - FLOOR + 0.17, d), inWall(i, -bw * (0.1 + r() * 0.3), y - FLOOR + 0.17, d), 40, 1.5);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Old bulbs strung across the ceiling                                     */
  /* ---------------------------------------------------------------------- */
  const bulbPos: number[] = [];
  const bulbSeed: number[] = [];
  {
    const WIRE = C('#15100c');
    const swag = (a: THREE.Vector3, b: THREE.Vector3, sag: number, spacing = 0.3) => {
      const n = Math.max(2, Math.ceil(a.distanceTo(b) / spacing));
      let prev = a.clone();
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const p = a.clone().lerp(b, t);
        p.y -= Math.sin(Math.PI * t) * sag;
        beam(G.rod, M.matte, WIRE, prev, p, 0.008);
        if (k < n) {
          bulbPos.push(p.x, p.y - 0.06, p.z);
          bulbSeed.push(r());
          beam(G.rod, M.matte, WIRE, p, p.clone().setY(p.y - 0.045), 0.012);
        }
        prev = p;
      }
    };
    const c0 = 1 / Math.cos(Math.PI / 6);
    const corner = (k: number, rad: number, y: number) => new THREE.Vector3(Math.cos((k * Math.PI) / 3) * rad, y, Math.sin((k * Math.PI) / 3) * rad);
    // along the top of each wall, corner to corner
    for (let k = 0; k < 6; k++) swag(corner(k, IN_AP * c0 - 0.2, H - 0.06), corner(k + 1, IN_AP * c0 - 0.2, H - 0.06), 0.32);
    // and a ring of swags between the tie beams, round the tree
    for (let k = 0; k < 6; k++) swag(corner(k, 2.5, H - 0.02), corner(k + 1, 2.5, H - 0.02), 0.42, 0.28);
  }
  const bulbMat = bulbMaterial(shared);
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(bulbPos, 3));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(bulbSeed, 1));
    const pts = new THREE.Points(g, bulbMat);
    pts.frustumCulled = false;
    group.add(pts);
  }

  /* ---------------------------------------------------------------------- */
  /* Green everywhere: ivy on the beams and posts, trailing down; ferns,     */
  /* moss and mushrooms among the roots; hanging baskets                     */
  /* ---------------------------------------------------------------------- */
  {
    const c0 = 1 / Math.cos(Math.PI / 6);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      // along the tie beams, most of their length
      const t0 = 0.1 + r() * 0.3;
      ivyLine(dir.clone().multiplyScalar(IN_AP * c0 - 0.3).setY(H + 0.2), dir.clone().multiplyScalar(1.2 + t0 * 2).setY(H + 0.2), 46, 1.2);
      // up the corner posts from the floor, the ivy thinning as it climbs
      if (k !== 1 && k !== 2) ivyClimb(dir.clone().multiplyScalar(IN_AP * c0 - 0.25).setY(FLOOR), dir.clone().multiplyScalar(IN_AP * c0 - 0.25).setY(H), dir.clone().negate(), 26);
      // a little way up the hip rafters
      const p0 = dir.clone().multiplyScalar((CEIL.ap0 - 0.15) * c0).setY(CEIL.y0 + 0.05);
      const p1 = dir.clone().multiplyScalar((CEIL.ap1 + 0.05) * c0).setY(CEIL.y1);
      ivyLine(p0, p0.clone().lerp(p1, 0.25 + r() * 0.35), 26, 0.4, new THREE.Vector3(0, -1, 0));
    }
    // along the top of the walls, in runs
    for (let i = 0; i < 6; i++) {
      const x0 = -side / 2 + 0.2 + r() * 1.2;
      const x1 = side / 2 - 0.2 - r() * 1.2;
      ivyLine(inWall(i, x0, H - FLOOR + 0.02, 0.2), inWall(i, x1, H - FLOOR + 0.02, 0.2), 38, 0.8);
    }
    // round the tops of the windows, inside
    for (let i = 0; i < 6; i++)
      for (const h of holesOf(i)) {
        if (h.y <= 0) continue;
        const x = -h.x;
        ivyLine(inWall(i, x - h.w / 2 - 0.12, h.y + h.h - FLOOR + 0.05, 0.1), inWall(i, x + h.w / 2 * (0.2 + r() * 0.8), h.y + h.h - FLOOR + 0.12, 0.1), 40, 1.2, new THREE.Vector3(0, 0.3, 0).add(wallFrame(i).n.clone().negate()));
      }
    // the ivy climbing the great trunk, in two winding bands
    for (let band = 0; band < 2; band++) {
      const a0 = band * Math.PI + 0.6;
      for (let k = 0; k < 420; k++) {
        const y = FLOOR + 0.2 + Math.pow(r(), 0.8) * (H + 0.6 - FLOOR);
        const tt = (y + 0.3) / 12.25;
        const fi = (y + 0.3) / 1.75;
        const cxx = Math.sin(fi * 0.9) * 0.25,
          czz = Math.cos(fi * 1.3) * 0.2;
        const a = a0 + y * 0.9 + (r() - 0.5) * 0.7;
        const rad = (1.05 + (0.6 - 1.05) * tt) * trunkGnarl(a, y) + 0.04;
        const nrm = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        card(new THREE.Vector3(cxx + nrm.x * rad, y, czz + nrm.z * rad), nrm.clone().add(new THREE.Vector3(0, 0.2, 0)).normalize(), 0, green(), 0.65 + r() * 0.4);
      }
    }
    // on the trunk: shelf fungi in tiers, moss round the flare of its foot, and in the hollow
    // that looks toward the door, a cluster of little glowing mushrooms
    {
      const onTrunk = (a: number, y: number, off = 0) => {
        const fi = (y + 0.3) / 1.75;
        const tt = (y + 0.3) / 12.25;
        const rad = (1.05 + (0.6 - 1.05) * tt) * trunkGnarl(a, y) + off;
        return new THREE.Vector3(Math.sin(fi * 0.9) * 0.25 + Math.cos(a) * rad, y, Math.cos(fi * 1.3) * 0.2 + Math.sin(a) * rad);
      };
      const shelf = new THREE.CylinderGeometry(0.5, 0.5, 1, 18, 1, false, 0, Math.PI);
      for (const [a0, y0, n] of [[0.4, 1.3, 4], [2.6, 2.3, 3], [4.3, 0.75, 3], [5.6, 2.9, 2]] as [number, number, number][])
        for (let k = 0; k < n; k++) {
          const a = a0 + (r() - 0.5) * 0.35;
          const y = y0 + k * 0.13 + r() * 0.04;
          const sz = 0.2 + r() * 0.12 - k * 0.03;
          const p = onTrunk(a, y, -0.02);
          // the half-disc's flat edge against the bark, its round edge out
          const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2);
          at(shelf, M.matte, C(k % 2 ? '#c9a46a' : '#a87a48', 0.85 + r() * 0.3), p, new THREE.Vector3(sz, 0.035 + r() * 0.015, sz * 0.75), q);
          at(shelf, M.matte, C('#e8d8b0'), p.clone().setY(y - 0.022), new THREE.Vector3(sz * 0.92, 0.008, sz * 0.7), q);
        }
      // moss over the flare and the roots' shoulders
      for (let k = 0; k < 380; k++) {
        const a = r() * Math.PI * 2;
        const y = FLOOR + Math.pow(r(), 1.6) * 0.9;
        const p = onTrunk(a, y, 0.02);
        const nrm = new THREE.Vector3(Math.cos(a), 0.9, Math.sin(a)).normalize();
        card(p, nrm, 1, C(r() < 0.5 ? '#3d5a24' : '#5a7a2e', 0.75 + r() * 0.35), 0.4 + r() * 0.35);
      }
      // the hollow's glowing mushrooms (it faces the door, a little to one side)
      const ha = Math.PI / 2 + 0.5;
      for (let k = 0; k < 7; k++) {
        const a = ha + (r() - 0.5) * 0.22;
        const y = 1.83 + r() * 0.08;
        const p = onTrunk(a, y, -0.06 - r() * 0.04);
        const hgt = 0.03 + r() * 0.05;
        at(G.cyl, M.matte, C('#efe2c4'), p.clone().setY(y + hgt / 2), new THREE.Vector3(0.012, hgt, 0.012));
        at(G.sph, M.flame, C('#ffd9a0'), p.clone().setY(y + hgt), new THREE.Vector3(0.05 + hgt * 0.4, 0.025, 0.05 + hgt * 0.4));
      }
      const hg = glowSprite('#ffb870', 0.7);
      hg.position.copy(onTrunk(ha, 2.0, 0.08));
      group.add(hg);
      // and ivy reaching across from it
      for (let k = 0; k < 40; k++) {
        const a = ha + 0.3 + k * 0.012;
        card(onTrunk(a, 2.3 + Math.sin(k * 0.3) * 0.15 + k * 0.008, 0.03), new THREE.Vector3(Math.cos(a), 0.2, Math.sin(a)).normalize(), 0, green(), 0.7);
      }
    }

    // moss on the roots, ferns and little mushrooms between them
    for (let k = 0; k < rootEnds.length; k++) {
      const e = rootEnds[k];
      for (let j = 0; j < 30; j++) {
        const t = r();
        const p = new THREE.Vector3(e.x * (0.35 + t * 0.7), FLOOR + 0.04 + (1 - t) * 0.35 + r() * 0.05, e.z * (0.35 + t * 0.7));
        card(p, new THREE.Vector3((r() - 0.5) * 0.6, 1, (r() - 0.5) * 0.6).normalize(), 1, C(r() < 0.5 ? '#3d5a24' : '#56742e', 0.8 + r() * 0.3), 0.45 + r() * 0.3);
      }
      const ang = Math.atan2(e.z, e.x) + 0.35;
      const fp = new THREE.Vector3(Math.cos(ang) * 1.6, FLOOR, Math.sin(ang) * 1.6);
      if (k % 2 === 0) plant(fp, 0, 0.32 + r() * 0.15, 6);
      if (k % 3 === 1) {
        for (let m = 0; m < 3 + Math.floor(r() * 3); m++) {
          const mp = fp.clone().add(new THREE.Vector3((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3));
          const hgt = 0.04 + r() * 0.06;
          at(G.cyl, M.matte, C('#e8dcc4'), mp.clone().setY(FLOOR + hgt / 2), new THREE.Vector3(0.018, hgt, 0.018));
          at(G.sph, M.matte, C(r() < 0.5 ? '#9a4a2a' : '#c9a46a'), mp.clone().setY(FLOOR + hgt), new THREE.Vector3(0.07 + hgt * 0.4, 0.035, 0.07 + hgt * 0.4));
        }
      }
    }
    // ferns hanging in baskets from three of the tie beams
    for (const k of [0, 3, 4]) {
      const a = (k * Math.PI) / 3 + 0.0;
      const p = new THREE.Vector3(Math.cos(a) * 2.05, H - 0.75, Math.sin(a) * 2.05);
      at(G.pot, M.wicker, C('#ffffff'), p, new THREE.Vector3(0.32, 0.2, 0.32));
      for (let j = 0; j < 3; j++) {
        const ra = (j / 3) * Math.PI * 2;
        beam(G.rod, M.matte, C('#b9a37a'), p.clone().add(new THREE.Vector3(Math.cos(ra) * 0.15, 0.08, Math.sin(ra) * 0.15)), p.clone().setY(H + 0.06), 0.008);
      }
      const n = 16;
      for (let j = 0; j < n; j++) {
        const ra = (j / n) * Math.PI * 2 + r() * 0.3;
        frond(p.clone().setY(p.y + 0.08), new THREE.Vector3(Math.cos(ra), 0, Math.sin(ra)), 0.45 + r() * 0.35, green(), -1.0);
      }
    }
    // pots on every window sill, ivy and string-of-pearls hanging from them
    for (let i = 0; i < 6; i++)
      for (const h of holesOf(i)) {
        if (h.y <= 0.5) continue;
        const sill = h.y - FLOOR;
        const inward = wallFrame(i).n.clone().negate();
        const n = 2 + Math.floor(r() * 2);
        for (let k = 0; k < n; k++) {
          const x = -h.x + (k - (n - 1) / 2) * (h.w / n) + (r() - 0.5) * 0.05;
          const pr = 0.06 + r() * 0.03;
          potOn(i, x, sill + pr * 0.65, -0.08, pr * 2, pr * 1.3);
          const pt = inWall(i, x, sill + pr * 1.3, -0.08);
          const kind = r();
          if (kind < 0.4) plant(pt, pr * 1.2, 0.1, r() < 0.5 ? 0 : 1, r() < 0.4 ? ['#f2c4d2', '#fbf6ea', '#e89ab4', '#f3d27a'] : undefined);
          else if (kind < 0.7) plant(pt, 0, 0.18, 6);
          else plant(pt, pr, 0.06, 1);
          if (r() < 0.6) trail(pt.clone().addScaledVector(inward, pr + 0.04), 0.3 + r() * 0.5, inward);
        }
      }
    // ferns hanging in baskets from the other tie beams too, a pothos trailing from one
    for (const k of [1, 2, 5]) {
      const a = (k * Math.PI) / 3 + 0.0;
      const p = new THREE.Vector3(Math.cos(a) * 2.25, H - 0.62, Math.sin(a) * 2.25);
      at(G.pot, M.matte, C('#b8693f'), p, new THREE.Vector3(0.26, 0.18, 0.26));
      for (let j = 0; j < 3; j++) {
        const ra = (j / 3) * Math.PI * 2;
        beam(G.rod, M.matte, C('#b9a37a'), p.clone().add(new THREE.Vector3(Math.cos(ra) * 0.12, 0.07, Math.sin(ra) * 0.12)), p.clone().setY(H + 0.06), 0.008);
      }
      plant(p.clone().setY(p.y + 0.1), 0.14, 0.08, 0);
      for (let j = 0; j < 7; j++) {
        const ra = r() * Math.PI * 2;
        const o = new THREE.Vector3(Math.cos(ra), 0, Math.sin(ra));
        trail(p.clone().addScaledVector(o, 0.13).setY(p.y + 0.06), 0.4 + r() * 0.7, o);
      }
    }
    // big ferns in pots by the corners
    for (const k of [0, 3, 4, 5]) {
      const a = (k * Math.PI) / 3;
      fernPot(new THREE.Vector3(Math.cos(a) * 3.85, FLOOR, Math.sin(a) * 3.85), 0.4);
    }
  }

  // the leaves and flowers, one instanced mesh
  const leafGeo = new THREE.PlaneGeometry(0.17, 0.17);
  leafGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(leafKinds), 1));
  const leaves = new THREE.InstancedMesh(leafGeo, greeneryMaterial(shared, lamps), leafMats.length);
  leafMats.forEach((m4, k) => {
    leaves.setMatrixAt(k, m4);
    leaves.setColorAt(k, leafCols[k]);
  });
  leaves.computeBoundingSphere();
  group.add(leaves);

  for (const im of B.meshes()) group.add(im);

  // eight lights in all
  while (lights.length < 8) lights.push({ p: new THREE.Vector3(0, -50, 0), w: 0, c: new THREE.Color(0, 0, 0) });
  void WIN;
  void WINDOWS;
  return { group, lights: lights.slice(0, 8), bulbMat };
}
