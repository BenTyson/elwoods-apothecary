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
import { CEIL, CUP, FLOOR, H, IN_AP, RoofMesh, WALL_T, WIN, WINDOWS, holesOf, inWall, inYaw, panelGeometry, tube, merge, wallFrame, type Lamps } from './cottage-kit';
import { barkMaterial, emissive, glowSprite } from './cottage-materials';
import { boardAtlas, boardMaterial, ceilingMaterial, fireMaterial, furnishMaterial, innerGlassMaterial, liningMaterial, moonbeamMaterial, threadMaterial } from './cottage-room';
import { greeneryMaterial } from './cottage-vines';
import { lantern } from './cottage-props';
import { clusterGeometry, crystalMaterial } from './finds';

/** The walls' parts of the shop, in wall order. */
export const ROOM_NAMES = ['Plants', 'Vintage', 'Teas', 'Herbarium', 'Apothecary', 'Crystals'];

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

export function buildInterior(shared: Shared, lamps: Lamps, r: () => number) {
  const group = new THREE.Group();
  const B = new Batch();

  // materials
  const M = {
    wood: furnishMaterial(shared, lamps, 0),
    glass: furnishMaterial(shared, lamps, 1),
    metal: furnishMaterial(shared, lamps, 2),
    matte: furnishMaterial(shared, lamps, 3, { side: THREE.DoubleSide }),
    drawer: furnishMaterial(shared, lamps, 4),
    specimen: furnishMaterial(shared, lamps, 5),
    tin: furnishMaterial(shared, lamps, 6),
    flame: furnishMaterial(shared, lamps, 7),
    rug: furnishMaterial(shared, lamps, 8),
    page: furnishMaterial(shared, lamps, 9),
    stone: furnishMaterial(shared, lamps, 10),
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
    dress: lathe(
      [
        [0.0, -0.02],
        [0.56, 0],
        [0.5, 0.18],
        [0.3, 0.6],
        [0.2, 0.7],
        [0.26, 0.8],
        [0.4, 0.9],
        [0.42, 0.94],
        [0.16, 1.0],
        [0.0, 1.0],
      ],
      14
    ),
    coat: lathe(
      [
        [0.0, -0.02],
        [0.4, 0],
        [0.4, 0.4],
        [0.34, 0.66],
        [0.44, 0.88],
        [0.46, 0.94],
        [0.16, 1.0],
        [0.0, 1.0],
      ],
      14
    ),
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
  /** Ivy trailing down from p, swinging out a little. */
  const trail = (p: THREE.Vector3, len: number, out: THREE.Vector3) => {
    const n = Math.round(len * 26);
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const q = p.clone().addScaledVector(out, Math.sin(t * 2.2) * 0.06 + t * 0.05).add(new THREE.Vector3((r() - 0.5) * 0.05, -t * len, (r() - 0.5) * 0.05));
      card(q, out, 0, green(), 0.55 + r() * 0.3 - t * 0.2);
    }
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
  // the walls are timber-framed: oak studs over the plaster, a rail, and braces where there's room
  {
    const v0 = 0.98,
      v1 = H - FLOOR - 0.24,
      vr = 2.05;
    for (let i = 0; i < 6; i++) {
      if (i === 3) continue; // the herbarium's frames cover its wall
      const holes = holesOf(i).map((h) => ({ x: -h.x, w: h.w }));
      if (i === 2) holes.push({ x: 1.05, w: 1.5 }); // the chimney breast
      const clear = (x: number, pad: number) => holes.every((h) => Math.abs(x - h.x) > h.w / 2 + pad);
      const xs: number[] = [];
      for (let x = -side / 2 + 0.5; x <= side / 2 - 0.5 + 1e-6; x += (side - 1.0) / 5) if (clear(x, 0.14)) xs.push(x);
      for (const x of xs) put(i, G.box, M.wood, DARK, x, (v0 + v1) / 2, 0.045, 0.13, v1 - v0, 0.05);
      const ends = [-side / 2 + 0.12, ...xs, side / 2 - 0.12];
      for (let k = 0; k < ends.length - 1; k++) {
        const a = ends[k],
          b = ends[k + 1];
        const segClear = holes.every((h) => h.x + h.w / 2 + 0.06 < a || h.x - h.w / 2 - 0.06 > b);
        if (!segClear) continue;
        put(i, G.box, M.wood, DARK, (a + b) / 2, vr, 0.045, b - a, 0.12, 0.05);
        // a brace across the lower panel, leaning one way then the other
        const dx = (b - a) * 0.82,
          dy = vr - v0 - 0.1;
        const L = Math.hypot(dx, dy);
        const th = Math.atan2(-dx, dy) * (k % 2 ? -1 : 1);
        put(i, G.box, M.wood, DARK, (a + b) / 2, (vr + v0) / 2, 0.042, 0.11, L, 0.045, 0, new THREE.Euler(0, 0, th));
      }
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
    const glassCols = ['#8a4a14', '#a8641e', '#28406e', '#3c5f2f', '#6a1f24', '#c7b48a', '#2f6b6a'];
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
          else if (kind < 0.8) {
            put(i, G.apo, M.glass, col, x + w / 2, y + 0.02, 0.22, w * 1.2, h, w * 1.2);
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
    // a black kettle on a trivet
    put(i, G.sph, M.metal, IRON, hx + 0.12, 0.3, 0.32, 0.3, 0.24, 0.3);
    put(i, G.cone, M.metal, IRON, hx - 0.06, 0.36, 0.32, 0.05, 0.16, 0.05, 0, new THREE.Euler(0, 0, 0.9));
    put(i, G.hook, M.metal, IRON, hx + 0.12, 0.42, 0.32, 0.22, 0.2, 0.22);
    // on the mantel: a teapot, tins, candles
    const tinCols = ['#2f4a35', '#7a2a24', '#23364f', '#b38b3c', '#5b3550', '#3b5b55'];
    put(i, G.sph, M.matte, C('#e6dcc6'), hx - 0.5, 1.45, 0.3, 0.2, 0.17, 0.2);
    put(i, G.cone, M.matte, C('#e6dcc6'), hx - 0.37, 1.47, 0.3, 0.04, 0.12, 0.04, 0, new THREE.Euler(0, 0, -0.9));
    put(i, G.sph, M.matte, C('#e6dcc6'), hx - 0.5, 1.55, 0.3, 0.035, 0.035, 0.035);
    put(i, G.ring, M.matte, C('#e6dcc6'), hx - 0.63, 1.46, 0.3, 0.12, 0.12, 0.3);
    for (let k = 0; k < 4; k++) put(i, G.cyl, M.tin, C(tinCols[k]), hx - 0.15 + k * 0.17, 1.46, 0.3, 0.12, 0.19, 0.12);
    for (const x of [hx + 0.62, hx + 0.75]) {
      const hgt = 0.18 + r() * 0.12;
      put(i, G.cyl, M.matte, C('#efe6cf'), x, 1.37 + hgt / 2, 0.3, 0.045, hgt, 0.045);
      put(i, G.cone, M.flame, C('#ffcf7a'), x, 1.39 + hgt + 0.03, 0.3, 0.022, 0.055, 0.022);
    }
    // the tea shelves, left of the window: tins and jars of leaf
    const sx = -1.95;
    put(i, G.box, M.wood, DARK, sx, 1.25, 0.04, 0.95, 2.5, 0.05);
    for (const s of [-1, 1]) put(i, G.box, M.wood, OAK, sx + s * 0.46, 1.25, 0.18, 0.05, 2.5, 0.32);
    const leaf = ['#6b7a3a', '#3e4a24', '#8a5a2a', '#5a2c1a', '#a89a5a', '#2a3a20'];
    for (let k = 0; k < 5; k++) {
      const y = 0.15 + k * 0.5;
      put(i, G.box, M.wood, OAK, sx, y, 0.18, 0.88, 0.035, 0.3);
      let x = sx - 0.38;
      while (x < sx + 0.36) {
        const tin = r() < 0.55;
        const w = tin ? 0.11 + r() * 0.03 : 0.12 + r() * 0.04;
        const h = tin ? 0.15 + r() * 0.08 : 0.17 + r() * 0.06;
        if (tin) put(i, G.cyl, M.tin, C(tinCols[Math.floor(r() * tinCols.length)]), x + w / 2, y + 0.02 + h / 2, 0.18, w, h, w);
        else {
          put(i, G.jar, M.glass, C(leaf[Math.floor(r() * leaf.length)]), x + w / 2, y + 0.02, 0.18, w, h, w);
          put(i, G.cyl, M.matte, C('#a07a50'), x + w / 2, y + 0.02 + h * 0.96, 0.18, w * 0.82, 0.03, w * 0.82);
        }
        x += w + 0.025;
      }
    }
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
        put(i, G.pot, M.matte, C(pots[Math.floor(r() * pots.length)]), x + rad, y + 0.02 + h / 2, d + (r() - 0.5) * 0.05, rad * 2, h, rad * 2);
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
    // a big leafy plant in a tall pot in the corner
    put(i, G.pot, M.matte, C('#8f4a2c'), 1.75, 0.22, 0.6, 0.48, 0.44, 0.48);
    const base = inWall(i, 1.75, 0.44, 0.6);
    for (let k = 0; k < 7; k++) {
      const a = r() * Math.PI * 2;
      const hgt = 0.6 + r() * 1.0;
      const tip = base.clone().add(new THREE.Vector3(Math.cos(a) * 0.35, hgt, Math.sin(a) * 0.35));
      beam(G.rod, M.matte, C('#4a5a2a'), base, tip, 0.02);
      for (let j = 0; j < 3; j++) card(tip.clone().add(new THREE.Vector3((r() - 0.5) * 0.15, (r() - 0.5) * 0.1, (r() - 0.5) * 0.15)), new THREE.Vector3(Math.cos(a), 0.4, Math.sin(a)).normalize(), 1, green(), 2.4 + r() * 0.8);
    }
    // hanging planters on ropes from the ceiling, ivy trailing down
    for (const [x, y, d] of [
      [-1.75, 2.15, 0.45],
      [0.6, 2.35, 0.5],
      [1.55, 2.05, 1.1],
    ]) {
      const p = inWall(i, x, y, d);
      put(i, G.pot, M.matte, C(pots[Math.floor(r() * 3)]), x, y, d, 0.24, 0.18, 0.24);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        beam(G.rod, M.matte, C('#c9b48a'), p.clone().add(new THREE.Vector3(Math.cos(a) * 0.1, 0.06, Math.sin(a) * 0.1)), p.clone().setY(H + 0.2), 0.008);
      }
      plant(p.clone().setY(p.y + 0.1), 0.13, 0.08, 0);
      for (let k = 0; k < 4; k++) trail(p.clone().add(new THREE.Vector3((r() - 0.5) * 0.2, 0.08, (r() - 0.5) * 0.2)), 0.4 + r() * 0.6, new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize());
    }
    // a brass watering can, and a crate of seedlings
    put(i, G.cyl, M.metal, BRASS, 0.85, 0.12, 0.55, 0.2, 0.24, 0.2);
    put(i, G.rod, M.metal, BRASS, 1.02, 0.2, 0.55, 0.025, 0.3, 0.025, 0, new THREE.Euler(0, 0, -0.9));
    put(i, G.hook, M.metal, BRASS, 0.85, 0.24, 0.55, 0.18, 0.16, 0.18, Math.PI / 2);
    put(i, G.box, M.wood, PINE, -2.05, 0.12, 0.45, 0.6, 0.24, 0.4);
    for (let k = 0; k < 6; k++) plant(inWall(i, -2.25 + (k % 3) * 0.2, 0.25, 0.35 + Math.floor(k / 3) * 0.18), 0.05, 0.05, 1);
  }

  /* ---------------------------------------------------------------------- */
  /* 3 Herbarium: pressed specimens framed round the window, a desk          */
  /* ---------------------------------------------------------------------- */
  {
    const i = 3;
    for (const x of [-2.0, -1.25, 1.25, 2.0])
      for (const y of [1.08, 1.72, 2.36]) {
        const c = new THREE.Color().setRGB(r(), r(), 0, THREE.LinearSRGBColorSpace);
        put(i, G.box, M.specimen, c, x + (r() - 0.5) * 0.04, y + (r() - 0.5) * 0.04, 0.025, 0.56, 0.6, 0.035, 0, new THREE.Euler(0, 0, (r() - 0.5) * 0.03));
      }
    // the writing desk, its drawers, and an open book of the Wood Wide Web
    put(i, G.box, M.wood, OAK, 0, 0.78, 0.45, 1.55, 0.05, 0.7);
    put(i, G.box, M.wood, DARK, 0, 0.64, 0.45, 1.45, 0.22, 0.62);
    for (const s of [-1, 1]) for (const dd of [-1, 1]) put(i, G.box, M.wood, DARK, s * 0.68, 0.38, 0.45 + dd * 0.26, 0.06, 0.76, 0.06);
    for (const s of [-1, 1]) put(i, G.box, M.drawer, OAK, s * 0.36, 0.64, 0.765, 0.62, 0.18, 0.02);
    for (const s of [-1, 1]) put(i, G.box, M.page, PAPER, s * 0.2, 0.83, 0.5, 0.38, 0.5, 0.012, 0, new THREE.Euler(-Math.PI / 2 + 0.05, s * 0.12, 0));
    put(i, G.box, M.wood, C('#4a2e1a'), 0, 0.81, 0.5, 0.84, 0.03, 0.54);
    // a magnifying glass, an inkwell and a quill, a candle
    put(i, G.ring, M.metal, BRASS, 0.55, 0.82, 0.38, 0.16, 0.16, 0.16, 0, new THREE.Euler(Math.PI / 2, 0, 0));
    put(i, G.rod, M.wood, DARK, 0.62, 0.82, 0.24, 0.03, 0.18, 0.03, 0, new THREE.Euler(Math.PI / 2, 0, 0.5));
    put(i, G.cyl, M.glass, C('#1a1f3a'), -0.58, 0.85, 0.34, 0.09, 0.08, 0.09);
    put(i, G.cone, M.matte, C('#efe9dc'), -0.55, 0.98, 0.33, 0.03, 0.28, 0.01, 0, new THREE.Euler(0.3, 0, -0.3));
    put(i, G.cyl, M.matte, C('#efe6cf'), -0.4, 0.92, 0.6, 0.05, 0.22, 0.05);
    put(i, G.cone, M.flame, C('#ffcf7a'), -0.4, 1.06, 0.6, 0.025, 0.06, 0.025);
    // a chair pushed in
    put(i, G.box, M.wood, OAK, 0, 0.46, 1.05, 0.48, 0.05, 0.44);
    for (const s of [-1, 1]) for (const dd of [-1, 1]) put(i, G.box, M.wood, DARK, s * 0.2, 0.23, 1.05 + dd * 0.18, 0.04, 0.46, 0.04);
    put(i, G.box, M.wood, OAK, 0, 0.78, 1.26, 0.46, 0.6, 0.04, 0, new THREE.Euler(-0.08, 0, 0));
  }

  /* ---------------------------------------------------------------------- */
  /* 5 Crystals: glass cabinets, and a stepped stand in the window           */
  /* ---------------------------------------------------------------------- */
  const crystalMeshes: THREE.Mesh[] = [];
  {
    const i = 5;
    const kinds: [string, string, string?][] = [
      ['#7a3fb0', '#e3b8ff'],
      ['#c9a0b8', '#ffe6f2'],
      ['#e8eef5', '#ffffff'],
      ['#3d7a6a', '#9ff0d8'],
      ['#c98a2e', '#ffe2a0'],
      ['#2a3f7a', '#a8c4ff', 'iridescent'],
    ];
    const mats = kinds.map(([a, b, sheen]) => crystalMaterial(shared, { colors: [a, b], sheen } as unknown as Parameters<typeof crystalMaterial>[1]));
    const geos = [0, 1, 2, 3].map((k) => clusterGeometry(31 + k * 17));
    const crystal = (x: number, y: number, d: number, s: number) => {
      const m = new THREE.Mesh(geos[Math.floor(r() * geos.length)], mats[Math.floor(r() * mats.length)]);
      m.position.copy(inWall(i, x, y, d));
      m.rotation.y = r() * 6.28;
      m.scale.setScalar(s);
      group.add(m);
      crystalMeshes.push(m);
    };
    // two tall cabinets, glazed, with shelves of crystals and tumbled stones
    for (const s of [-1, 1]) {
      const cx = s * 1.65;
      put(i, G.box, M.wood, DARK, cx, 1.2, 0.03, 1.0, 2.4, 0.05);
      for (const e of [-1, 1]) put(i, G.box, M.wood, OAK, cx + e * 0.49, 1.2, 0.22, 0.05, 2.4, 0.42);
      put(i, G.box, M.wood, OAK, cx, 2.43, 0.23, 1.08, 0.08, 0.46);
      put(i, G.box, M.wood, OAK, cx, 0.05, 0.22, 1.0, 0.1, 0.44);
      for (let k = 0; k < 4; k++) {
        const y = 0.38 + k * 0.52;
        put(i, G.box, M.wood, OAK, cx, y, 0.22, 0.94, 0.03, 0.4);
        crystal(cx - 0.22, y + 0.02, 0.22, 0.22 + r() * 0.1);
        crystal(cx + 0.2, y + 0.02, 0.24, 0.18 + r() * 0.1);
        for (let t = 0; t < 4; t++) {
          const tc = ['#e2b9d4', '#7a3fb0', '#3d7a6a', '#c98a2e', '#1c1c1c', '#d8d2c4'][Math.floor(r() * 6)];
          put(i, G.sph, M.glass, C(tc), cx - 0.05 + (r() - 0.5) * 0.25, y + 0.04, 0.14 + r() * 0.1, 0.06 + r() * 0.03, 0.045, 0.06);
        }
      }
      // the glass doors, with their glazing bars
      const door = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 2.3), innerGlassMaterial(shared, new THREE.Vector2(2, 4)));
      door.position.copy(inWall(i, cx, 1.2, 0.44));
      door.rotation.y = inYaw(i);
      group.add(door);
      // a candle on top
      put(i, G.cyl, M.matte, C('#efe6cf'), cx, 2.58, 0.25, 0.06, 0.22, 0.06);
      put(i, G.cone, M.flame, C('#ffcf7a'), cx, 2.73, 0.25, 0.028, 0.07, 0.028);
    }
    // the stepped stand under the window: the biggest clusters, and a crystal ball
    for (let k = 0; k < 3; k++) put(i, G.box, M.wood, OAK, 0, 0.2 + k * 0.28, 0.55 - k * 0.15, 1.1 - k * 0.2, 0.06, 0.3);
    for (let k = 0; k < 3; k++) for (let j = 0; j < 2 + (k < 2 ? 1 : 0); j++) crystal(-0.4 + k * 0.1 + j * 0.35, 0.23 + k * 0.28, 0.55 - k * 0.15, 0.4 + r() * 0.25);
    put(i, G.cyl, M.metal, BRASS, 0, 0.88, 0.25, 0.14, 0.08, 0.14);
    put(i, G.sph, M.glass, C('#9fb6d8'), 0, 1.0, 0.25, 0.2, 0.2, 0.2);
    const ballGlow = glowSprite('#b9c8ff', 0.8);
    ballGlow.position.copy(inWall(i, 0, 1.0, 0.25));
    group.add(ballGlow);
    lights.push({ p: inWall(i, 0, 1.3, 0.6), w: 0.45, c: new THREE.Color(0.75, 0.7, 1.0) });
  }

  /* ---------------------------------------------------------------------- */
  /* 1 Vintage: a rail of old clothes, a steamer trunk, a coat stand         */
  /* ---------------------------------------------------------------------- */
  {
    const i = 1;
    // the rail, on two turned posts, in front of the window on the left
    const rx = -1.75;
    for (const s of [-1, 1]) {
      put(i, G.rod, M.wood, OAK, rx + s * 0.72, 0.9, 0.62, 0.05, 1.8, 0.05);
      put(i, G.box, M.wood, OAK, rx + s * 0.72, 0.03, 0.62, 0.08, 0.05, 0.5);
    }
    put(i, G.rod, M.metal, BRASS, rx, 1.78, 0.62, 0.035, 1.5, 0.035, 0, new THREE.Euler(0, 0, Math.PI / 2));
    const cloth = ['#b8862f', '#8a3b22', '#5f6b47', '#e3d6bd', '#3e526e', '#6a3a4e', '#7a5a3a'];
    for (let k = 0; k < 7; k++) {
      const x = rx - 0.6 + k * 0.2 + (r() - 0.5) * 0.04;
      const dress = r() < 0.55;
      const len = dress ? 0.95 + r() * 0.3 : 0.8 + r() * 0.2;
      put(i, dress ? G.dress : G.coat, M.matte, C(cloth[k % cloth.length]), x, 1.72 - len, 0.62, dress ? 0.5 : 0.55, len, 0.09, Math.PI / 2 + (r() - 0.5) * 0.2);
      put(i, G.hook, M.wood, PINE, x, 1.72, 0.62, 0.32, 0.12, 0.32, Math.PI / 2);
    }
    // a steamer trunk under the window on the right, a hat and folded jumpers on it
    const tx = 1.95;
    put(i, G.box, M.matte, C('#5a3a26'), tx, 0.27, 0.42, 0.95, 0.5, 0.55);
    for (const x of [-0.3, 0.3]) put(i, G.box, M.metal, BRASS, tx + x, 0.27, 0.42, 0.04, 0.52, 0.57);
    put(i, G.box, M.metal, C('#3a2a1a'), tx, 0.4, 0.42, 0.97, 0.04, 0.57);
    put(i, G.box, M.matte, C('#c9b48a'), tx - 0.15, 0.57, 0.42, 0.4, 0.1, 0.3);
    put(i, G.box, M.matte, C('#6a3a4e'), tx - 0.15, 0.66, 0.42, 0.36, 0.08, 0.28);
    put(i, G.cyl, M.matte, C('#3a2c22'), tx + 0.25, 0.54, 0.42, 0.42, 0.02, 0.42);
    put(i, G.cyl, M.matte, C('#3a2c22'), tx + 0.25, 0.6, 0.42, 0.22, 0.12, 0.22);
    put(i, G.cyl, M.matte, C('#8a3b22'), tx + 0.25, 0.57, 0.42, 0.23, 0.03, 0.23);
    // a coat stand by the door, a scarf and a hat on it
    const cx = 1.1;
    put(i, G.rod, M.wood, DARK, cx, 0.95, 0.75, 0.05, 1.9, 0.05);
    for (const a of [0, 2.1, 4.2]) {
      put(i, G.box, M.wood, DARK, cx + Math.cos(a) * 0.16, 0.04, 0.75 + Math.sin(a) * 0.16, 0.36, 0.04, 0.05, -a);
      put(i, G.rod, M.wood, DARK, cx + Math.cos(a + 1) * 0.1, 1.82, 0.75 + Math.sin(a + 1) * 0.1, 0.025, 0.22, 0.025, 0, new THREE.Euler(Math.sin(a + 1) * 0.6, 0, -Math.cos(a + 1) * 0.6));
    }
    put(i, G.box, M.matte, C('#b8862f'), cx + 0.06, 1.45, 0.82, 0.12, 0.7, 0.05, 0.3);
    put(i, G.cyl, M.matte, C('#2c2a2a'), cx, 1.94, 0.75, 0.38, 0.02, 0.38);
    put(i, G.cyl, M.matte, C('#2c2a2a'), cx, 2.01, 0.75, 0.2, 0.13, 0.2);
    // an oval mirror leaning in the corner
    put(i, G.cyl, M.metal, BRASS, -0.98, 0.95, 0.22, 0.62, 0.04, 1.5, 0, new THREE.Euler(Math.PI / 2 - 0.12, 0, 0));
    put(i, G.cyl, M.glass, C('#6f7c86'), -0.98, 0.95, 0.245, 0.53, 0.04, 1.39, 0, new THREE.Euler(Math.PI / 2 - 0.12, 0, 0));
  }

  /* ---------------------------------------------------------------------- */
  /* The boards naming each wall                                             */
  /* ---------------------------------------------------------------------- */
  {
    const tex = boardAtlas(ROOM_NAMES);
    const mat = boardMaterial(shared, lamps, tex);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.PlaneGeometry(1.32, 0.29);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < uv.count; k++) uv.setY(k, (5 - i + uv.getY(k)) / 6);
      const m = new THREE.Mesh(g, mat);
      const d = i === 4 ? 0.62 : 0.4;
      const y = i === 1 ? 2.62 : 2.78;
      m.position.copy(inWall(i, 0, y - FLOOR, d));
      m.rotation.y = inYaw(i);
      group.add(m);
      put(i, G.box, M.wood, DARK, 0, y - FLOOR, d - 0.025, 1.38, 0.34, 0.04);
      for (const s of [-1, 1]) beam(G.rod, M.metal, IRON, inWall(i, s * 0.55, y - FLOOR + 0.15, d - 0.02), inWall(i, s * 0.55, H - FLOOR + 0.25, d - 0.02), 0.012);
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
  return { group, lights: lights.slice(0, 8), crystals: crystalMeshes };
}
