// Everything green growing on the cottage: old wisteria trunks twisting up the corners and
// hanging their flowers from the eaves, climbing roses round the front windows, ivy up every
// wall and trailing off the thatch, star jasmine over the door, and moss cushions on the roof.
// The stems are one merged mesh; every leaf and flower is one instanced card.
import * as THREE from 'three';
import { common } from './glsl';
import type { Shared } from './layout';
import { lightGLSL } from './cottage-materials';
import { PROPS } from './cottage-props';
import { DOOR, EAVE_R, EAVE_Y, H, R, WIN, hexF, merge, onWall, roofAt, tube, wallFrame, type Lamps } from './cottage-kit';

/** Leaf and flower kinds, drawn by the card's shader. */
const K = { ivy: 0, round: 1, star: 2, rose: 3, wisteria: 4, roseLeaf: 5, frond: 6 } as const;

export function greeneryMaterial(shared: Shared, lamps: Lamps) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, ...lamps },
    vertexShader: /* glsl */ `
      ${common}
      attribute float aKind;
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; varying vec3 vC; varying float vK;
      void main() {
        vUv = uv; vC = instanceColor; vK = aKind;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        // hanging flowers and leaves stir in the air
        float loose = aKind > 3.5 && aKind < 4.5 ? 0.06 : 0.02;
        w.xz += windAt(w.xz * 3.0, w.y + aKind) * loose * (0.4 + uv.y);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; varying vec3 vC; varying float vK;
      void main() {
        vec2 q = vUv - vec2(0.5, 0.45);
        float a = atan(q.x, q.y);
        float l = length(q);
        float shape;
        float shade = 1.0;
        float k = floor(vK + 0.5);
        if (k < 0.5) {
          // ivy: five soft points
          shape = length(q * vec2(1.0, 0.95)) - (0.29 + 0.1 * cos(a * 5.0) - 0.08 * smoothstep(2.4, 3.1, abs(a)));
          shade = 1.0 - 0.35 * smoothstep(0.025, 0.0, abs(q.x)) * step(0.0, q.y);
          shade *= 1.0 - 0.25 * smoothstep(0.03, 0.0, abs(abs(q.x) - q.y * 0.7)) * step(0.0, q.y);
        } else if (k < 1.5) {
          // a small round leaf
          shape = length(q * vec2(1.35, 1.0)) - 0.3;
          shade = 1.0 - 0.3 * smoothstep(0.02, 0.0, abs(q.x));
        } else if (k < 2.5) {
          // star jasmine: five narrow petals
          shape = l - (0.13 + 0.2 * pow(abs(cos(a * 2.5)), 3.0));
          shade = 0.85 + 0.3 * smoothstep(0.2, 0.02, l);
        } else if (k < 3.5) {
          // an old rose, petals cupped round a dark heart
          shape = l - (0.31 + 0.035 * cos(a * 5.0));
          shade = 0.7 + 0.3 * sin(l * 55.0 - a * 1.5) * 0.5 + 0.25;
          shade *= 0.55 + 0.45 * smoothstep(0.0, 0.2, l);
        } else if (k < 4.5) {
          // a wisteria floret
          shape = length(q * vec2(1.2, 1.5)) - 0.3;
          shade = 0.8 + 0.3 * smoothstep(0.3, 0.0, l);
        } else if (k > 5.5) {
          // a fern frond: a stem with leaflets, tapering to its tip
          float y = vUv.y;
          float w = 0.46 * sin(3.14159 * pow(y, 0.8)) * (0.55 + 0.45 * abs(sin(y * 46.0)));
          shape = abs(vUv.x - 0.5) - w * 0.5;
          shade = 0.8 + 0.3 * smoothstep(0.0, 0.2, abs(vUv.x - 0.5)) - 0.25 * smoothstep(0.015, 0.0, abs(vUv.x - 0.5));
        } else {
          // a rose leaf, pointed and toothed
          float w = 0.27 * (1.0 - smoothstep(0.0, 0.4, abs(q.y + 0.02)) * 0.85) + 0.012 * sin(q.y * 90.0);
          shape = abs(q.x) - w;
          shade = 1.0 - 0.35 * smoothstep(0.02, 0.0, abs(q.x));
        }
        if (shape > 0.0) discard;
        vec3 N = normalize(vN);
        if (!gl_FrontFacing) N = -N;
        vec3 base = vC * shade * (0.8 + 0.3 * smoothstep(-0.2, 0.0, shape));
        float flower = step(1.5, k) * step(k, 4.5);
        float lam = max(dot(N, uSunDir), 0.0) * 0.7 + 0.3;
        vec3 col = base * (uAmbient * 1.3 + 0.12 + flower * 0.08) + base * uSunColor * lam * 0.35;
        col += base * lampLight(vWorld, N);
        // pale flowers glow a little in the moonlight
        col += base * flower * vec3(0.25, 0.27, 0.38) * uMagic * 0.35;
        col = mix(col, vec3(0.9, 0.93, 0.97) * (uAmbient + 0.35), uWinter * step(0.6, N.y) * 0.45 * (1.0 - flower));
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** The holes in each wall that the growth should mostly keep clear of: [u0, u1, v0, v1]. */
function holesOf(wall: number): [number, number, number, number][] {
  const win = (u: number): [number, number, number, number] => [u - WIN.w / 2 + 0.06, u + WIN.w / 2 - 0.06, WIN.sill + 0.05, WIN.sill + WIN.h - 0.05];
  if (wall === 1) return [[-DOOR.w / 2 - 0.05, DOOR.w / 2 + 0.05, -1, DOOR.h + 0.1], win(-1.75), win(1.75)];
  if (wall === 0 || wall === 3 || wall === 5) return [win(0)];
  return [];
}
function keepClear(wall: number, u: number, v: number) {
  for (const [u0, u1, v0, v1] of holesOf(wall)) {
    if (u > u0 && u < u1 && v > v0 && v < v1) return u - u0 < u1 - u ? u0 - 0.02 : u1 + 0.02;
  }
  return u;
}

export function growGreenery(r: () => number) {
  const stems: THREE.BufferGeometry[] = [];
  const mats: THREE.Matrix4[] = [];
  const cols: THREE.Color[] = [];
  const kinds: number[] = [];
  const pal = {
    ivy: ['#2b5222', '#355f27', '#40702d', '#24461d', '#4f7d33', '#3a5a26'],
    rose: ['#b8355a', '#d4607e', '#e59aaa', '#a3233f', '#f0c2c8'],
    roseLeaf: ['#2e4a22', '#38592a', '#2a4020'],
    wisteria: ['#9a86d6', '#b6a2e6', '#8470c4', '#c9b8ee', '#7a62b8'],
    round: ['#3d6a2c', '#4a7a35', '#355a27'],
  };
  const pick = (a: string[]) => new THREE.Color(a[Math.floor(r() * a.length)]);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const tmp = new THREE.Vector3();

  /** A card at p facing out along n, tilted and turned at random. */
  const card = (p: THREE.Vector3, n: THREE.Vector3, kind: number, color: THREE.Color, size: number, droop = 0) => {
    tmp.copy(n).add(new THREE.Vector3((r() - 0.5) * 1.1, 0.35 + r() * 0.6 - droop, (r() - 0.5) * 1.1));
    m.lookAt(tmp, new THREE.Vector3(), up);
    q.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (r() - 0.5) * 2.6 + (droop ? Math.PI : 0)));
    mats.push(new THREE.Matrix4().compose(p.clone(), q.clone(), new THREE.Vector3(size, size, size)));
    cols.push(color);
    kinds.push(kind);
  };

  /** A fern frond rising from b, arching out along dir. */
  const frond = (b: THREE.Vector3, dir: THREE.Vector3, len: number, color: THREE.Color) => {
    const e = 0.35 + r() * 0.6;
    const a = dir.clone().setY(0).normalize().multiplyScalar(Math.cos(e)).add(new THREE.Vector3(0, Math.sin(e), 0)).normalize();
    const x = new THREE.Vector3().crossVectors(a, up).normalize();
    const z = new THREE.Vector3().crossVectors(x, a).normalize();
    const w = len * 0.32;
    const m4 = new THREE.Matrix4().makeBasis(x.multiplyScalar(w / 0.17), a.clone().multiplyScalar(len / 0.17), z);
    m4.setPosition(b.clone().addScaledVector(a, len * 0.5));
    mats.push(m4);
    cols.push(color);
    kinds.push(K.frond);
  };
  /** A clump of fern at p. */
  const fern = (p: THREE.Vector3, size = 1) => {
    const n = 6 + Math.floor(r() * 5);
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * Math.PI * 2 + r() * 0.5;
      frond(p.clone().add(new THREE.Vector3(Math.cos(ang) * 0.05, 0.02, Math.sin(ang) * 0.05)), new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), (0.45 + r() * 0.35) * size, new THREE.Color(r() < 0.5 ? '#3f6b2a' : '#4d7a30').multiplyScalar(0.85 + r() * 0.3));
    }
  };
  /** A shrub at p: leaves over a rounded mound, some in flower. */
  const shrub = (p: THREE.Vector3, rad: number, hgt: number, flowers: string[] | null) => {
    const count = Math.round(rad * rad * 420 + 60);
    const leafKind = r() < 0.5 ? K.round : K.ivy;
    const greens = leafKind === K.round ? ['#2f5524', '#3a6329', '#29481f', '#456f30'] : pal.ivy;
    for (let k = 0; k < count; k++) {
      const a = r() * Math.PI * 2;
      const el = Math.acos(1 - r() * 1.1); // the upper part of the mound
      const nrm = new THREE.Vector3(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a));
      const q2 = p.clone().add(new THREE.Vector3(nrm.x * rad * (0.85 + r() * 0.2), nrm.y * hgt * (0.85 + r() * 0.2), nrm.z * rad * (0.85 + r() * 0.2)));
      if (flowers && r() < 0.22) card(q2.clone().addScaledVector(nrm, 0.04), nrm, K.star, new THREE.Color(flowers[Math.floor(r() * flowers.length)]), 0.45 + r() * 0.35);
      else card(q2, nrm, leafKind, pick(greens).multiplyScalar(0.7 + nrm.y * 0.4), 0.8 + r() * 0.6);
    }
  };

  type Dress = 'ivy' | 'rose' | 'jasmine' | 'wisteria' | 'bare';
  /** A stem along pts (cottage-local), its leaves facing out along n, and what grows on it. */
  const stem = (pts: THREE.Vector3[], r0: number, n: THREE.Vector3 | ((p: THREE.Vector3) => THREE.Vector3), dress: Dress, density = 30) => {
    const { g, curve } = tube(pts, r0, r0 * 0.3, Math.max(8, Math.round(pts.length * 5)), 6);
    stems.push(g);
    const len = curve.getLength();
    const count = Math.round(len * density);
    for (let k = 0; k < count; k++) {
      const t = r();
      const p = curve.getPoint(t).add(new THREE.Vector3((r() - 0.5) * 0.24, (r() - 0.5) * 0.24, (r() - 0.5) * 0.24));
      const nn = typeof n === 'function' ? n(p) : n;
      const p2 = p.clone().addScaledVector(nn, 0.03 + r() * 0.05);
      const s = (0.75 + r() * 0.75) * (1 - t * 0.35);
      if (dress === 'rose') {
        card(p2, nn, K.roseLeaf, pick(pal.roseLeaf), s * 0.85);
        if (r() < 0.3) card(p2.clone().addScaledVector(nn, 0.04), nn, K.rose, pick(pal.rose), 0.7 + r() * 0.45);
      } else if (dress === 'wisteria') {
        card(p2, nn, K.round, pick(pal.round), s * 0.7);
      } else if (dress !== 'bare') {
        card(p2, nn, K.ivy, pick(pal.ivy), s);
        if (dress === 'jasmine' && r() < 0.28) card(p2.clone().addScaledVector(nn, 0.03), nn, K.star, new THREE.Color(r() < 0.8 ? '#fbf6ea' : '#f4e3f0'), 0.35 + r() * 0.25);
      }
    }
    return curve;
  };

  /** A drooping raceme of wisteria hanging from p. */
  const raceme = (p: THREE.Vector3, n: THREE.Vector3) => {
    const len = 0.38 + r() * 0.4;
    const sway = new THREE.Vector3((r() - 0.5) * 0.1, 0, (r() - 0.5) * 0.1);
    const white = r() < 0.12;
    const florets = 16 + Math.floor(r() * 10);
    for (let k = 0; k < florets; k++) {
      const t = Math.pow(k / florets, 0.85);
      const rad = (1 - t) * 0.09 + 0.015;
      const a = k * 2.4;
      const c = p.clone().add(new THREE.Vector3(Math.cos(a) * rad, -t * len, Math.sin(a) * rad)).addScaledVector(sway, t * t);
      const col = white ? new THREE.Color('#f3eefa') : pick(pal.wisteria).lerp(new THREE.Color('#5a3f9e'), t * 0.5);
      card(c, n, K.wisteria, col, (0.56 - t * 0.26) * (0.9 + r() * 0.3), 0.6);
    }
  };

  /** A climber up wall `wall` from u0: meandering, branching, keeping mostly off the glass. */
  const climb = (wall: number, u0: number, dress: Dress, r0 = 0.045, top = H - 0.1) => {
    const { n } = wallFrame(wall);
    const main: THREE.Vector3[] = [];
    let u = u0;
    const steps = 9;
    for (let k = 0; k <= steps; k++) {
      const v = (k / steps) * top;
      u += (r() - 0.5) * 0.45;
      u = Math.max(-R / 2 + 0.12, Math.min(R / 2 - 0.12, u));
      main.push(onWall(wall, keepClear(wall, u, v), v, 0.05 + r() * 0.04));
    }
    stem(main, r0, n, dress);
    // side shoots reaching up and out
    const shoots = 2 + Math.floor(r() * 3);
    for (let s = 0; s < shoots; s++) {
      const k = 2 + Math.floor(r() * (steps - 3));
      const v0 = (k / steps) * top;
      let su = keepClear(wall, u0, v0);
      const dir = r() < 0.5 ? -1 : 1;
      const pts: THREE.Vector3[] = [main[k].clone()];
      for (let j = 1; j <= 4; j++) {
        su += dir * (0.18 + r() * 0.15);
        const v = Math.min(top, v0 + j * (0.12 + r() * 0.15));
        pts.push(onWall(wall, keepClear(wall, Math.max(-R / 2 + 0.1, Math.min(R / 2 - 0.1, su)), v), v, 0.06 + r() * 0.04));
      }
      stem(pts, r0 * 0.6, n, dress);
    }
  };

  // Old wisteria trunks twist up the two front corners and the two beside them; from the top
  // of each, a branch runs along under the eaves with flowers hanging all along it.
  const corner = (c: number) => new THREE.Vector3(Math.cos((c * Math.PI) / 3), 0, Math.sin((c * Math.PI) / 3));
  for (const c of [1, 2, 0, 3]) {
    const dir = corner(c);
    const base = dir.clone().multiplyScalar(R + 0.12);
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const a = t * 9 + c;
      pts.push(base.clone().addScaledVector(dir, Math.cos(a) * 0.12).addScaledVector(side, Math.sin(a) * 0.16).setY(t * (H - 0.15)));
    }
    stem(pts, 0.12, dir, 'wisteria', 14);
    // a second, thinner trunk wound round the first
    const pts2 = pts.map((p, k) => p.clone().addScaledVector(side, Math.cos(k * 1.3) * 0.13).addScaledVector(dir, Math.sin(k * 1.3) * 0.08));
    stem(pts2, 0.07, dir, 'bare');
    // along under the eaves of both walls that meet at this corner
    for (const wall of [c, (c + 5) % 6]) {
      if (wall === 4) continue;
      const { n } = wallFrame(wall);
      const fromStart = wall === c; // corner c is the start (u = -R/2) of wall c
      const length = 1.6 + r() * 1.4;
      const branch: THREE.Vector3[] = [];
      for (let k = 0; k <= 6; k++) {
        const along = (k / 6) * length;
        const u = fromStart ? -R / 2 + along : R / 2 - along;
        branch.push(onWall(wall, u, H - 0.18 - Math.sin(k * 1.9 + c) * 0.1, 0.14 + Math.sin(k) * 0.04));
      }
      const curve = stem(branch, 0.06, n, 'wisteria', 18);
      const racemes = Math.round(length * 12);
      for (let k = 0; k < racemes; k++) {
        const p = curve.getPoint(0.08 + r() * 0.92).addScaledVector(n, (r() - 0.3) * 0.25);
        p.y -= 0.02 + r() * 0.08;
        raceme(p, n);
      }
    }
  }

  // Climbing roses either side of the front windows, arching over them; ivy everywhere else.
  climb(1, -2.55, 'rose', 0.05);
  climb(1, 2.5, 'rose', 0.05);
  climb(1, -1.05, 'jasmine', 0.035);
  climb(1, 1.08, 'jasmine', 0.035);
  for (const s of [-1, 1]) {
    // the rose arching over each window
    const arch: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * Math.PI;
      arch.push(onWall(1, s * 1.75 + Math.cos(a) * s * 0.7, WIN.sill + WIN.h - 0.1 + Math.sin(a) * 0.38, 0.09));
    }
    stem(arch, 0.035, wallFrame(1).n, 'rose', 34);
  }
  for (const [wall, u0, dress] of [
    [0, -1.4, 'ivy'],
    [0, 1.3, 'jasmine'],
    [0, -0.6, 'ivy'],
    [2, -1.8, 'ivy'],
    [2, 0.4, 'ivy'],
    [2, 1.7, 'jasmine'],
    [5, -1.2, 'ivy'],
    [5, 1.5, 'ivy'],
    [3, -1.3, 'ivy'],
    [3, 1.2, 'ivy'],
    [4, 0, 'ivy'],
  ] as [number, number, Dress][])
    climb(wall, u0, dress, 0.04 + r() * 0.02);

  // jasmine round the door arch, from both sides, meeting at the top
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const rr = DOOR.w / 2 + 0.42;
      let u: number, v: number;
      if (t < 0.45) {
        u = side * (rr + Math.sin(t * 20) * 0.06);
        v = (t / 0.45) * (DOOR.h - DOOR.w / 2);
      } else {
        const a = ((t - 0.45) / 0.55) * (Math.PI / 2) * 1.12;
        u = side * Math.cos(a) * rr;
        v = DOOR.h - DOOR.w / 2 + Math.sin(a) * rr;
      }
      pts.push(onWall(1, u, v, 0.15 + Math.sin(t * 9 + side) * 0.03));
    }
    stem(pts, 0.06, wallFrame(1).n, 'jasmine', 40);
  }

  // Ivy trailing down off the thatch all round, shorter over the door.
  const radial = (p: THREE.Vector3) => new THREE.Vector3(p.x, 0, p.z).normalize();
  for (let k = 0; k < 64; k++) {
    const th = (k / 64) * Math.PI * 2 + (r() - 0.5) * 0.08;
    const front = Math.abs(((th - Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (front > 2.3 && r() < 0.6) continue; // the back, out of sight
    const nearDoor = front < 0.28;
    const len = nearDoor ? 0.15 + r() * 0.2 : 0.3 + r() * (r() < 0.3 ? 1.3 : 0.6);
    const lip = (EAVE_R + 0.1) * hexF(th);
    const top = new THREE.Vector3(Math.cos(th) * lip, EAVE_Y - 0.14, Math.sin(th) * lip);
    const pts = [top.clone().setY(EAVE_Y + 0.04).addScaledVector(radial(top), -0.12), top];
    for (let j = 1; j <= 3; j++) pts.push(top.clone().addScaledVector(radial(top), (r() - 0.6) * 0.1 * j).setY(top.y - (j / 3) * len));
    stem(pts, 0.022, radial, 'ivy', 34);
  }
  // and creeping up from the eaves over the lower courses here and there
  for (let k = 0; k < 44; k++) {
    const th = Math.PI / 2 + (r() - 0.5) * 3.8;
    if (Math.abs(th - Math.PI / 2) < 0.3) continue;
    const pts: THREE.Vector3[] = [];
    let a = th;
    const reach = 0.12 + r() * 0.4;
    for (let j = 0; j <= 5; j++) {
      const t = -0.02 + (j / 5) * reach;
      a += (r() - 0.5) * 0.05;
      const { r: rr, y } = roofAt(a, t);
      pts.push(new THREE.Vector3(Math.cos(a) * (rr + 0.12), y + 0.05, Math.sin(a) * (rr + 0.12)));
    }
    stem(pts, 0.025, (p) => radial(p).setY(0.8).normalize(), 'ivy', 40);
  }

  // window boxes spilling over with flowers, ivy trailing down their fronts
  for (const [wall, u] of PROPS.boxes) {
    const { n } = wallFrame(wall);
    const reds = ['#c8334a', '#e0577a', '#f2a1b4', '#fbf3ea', '#d9485f'];
    for (let k = 0; k < 26; k++) {
      const p = onWall(wall, u + (r() - 0.5) * (WIN.w + 0.05), WIN.sill - 0.02 + r() * 0.16, 0.08 + r() * 0.16);
      if (r() < 0.45) card(p, n, K.rose, new THREE.Color(reds[Math.floor(r() * reds.length)]), 0.4 + r() * 0.3);
      else card(p, n, K.round, pick(pal.round), 0.55 + r() * 0.4);
    }
    for (let k = 0; k < 3; k++) {
      const u0 = u + (k - 1) * 0.3 + (r() - 0.5) * 0.1;
      const pts = [onWall(wall, u0, WIN.sill - 0.04, 0.26)];
      const len = 0.3 + r() * 0.35;
      for (let j = 1; j <= 3; j++) pts.push(onWall(wall, u0 + (r() - 0.5) * 0.08, WIN.sill - 0.04 - (j / 3) * len, 0.27 + j * 0.01));
      stem(pts, 0.012, n, 'ivy', 44);
    }
  }
  // herbs in the pots by the door: sage, and lavender standing up through it
  {
    const { n } = wallFrame(1);
    for (const [u, out, rad] of PROPS.pots) {
      const top = onWall(1, u, rad * 1.5, out);
      for (let k = 0; k < 22; k++) {
        const a = r() * 6.28,
          d = Math.sqrt(r()) * rad * 0.9;
        const p = top.clone().add(new THREE.Vector3(Math.cos(a) * d, r() * 0.18, Math.sin(a) * d));
        card(p, n, K.round, new THREE.Color(r() < 0.5 ? '#6f8a62' : '#58744d'), 0.4 + r() * 0.3);
      }
      if (rad > 0.14)
        for (let sp = 0; sp < 7; sp++) {
          const a = r() * 6.28,
            d = r() * rad * 0.6;
          const base = top.clone().add(new THREE.Vector3(Math.cos(a) * d, 0.12, Math.sin(a) * d));
          for (let k = 0; k < 8; k++) card(base.clone().add(new THREE.Vector3((r() - 0.5) * 0.02, 0.1 + k * 0.025, (r() - 0.5) * 0.02)), n, K.wisteria, new THREE.Color(k > 5 ? '#8f7cc9' : '#7462b0'), 0.22);
        }
    }
  }

  // shrubs and ferns round the foot of the walls, keeping clear of the door and the woodpile
  const blooms = [
    ['#a9c4ea', '#c8b6e6', '#8fb0e0'], // hydrangea blues
    ['#f2c4d2', '#e89ab4', '#fbe6ee'], // pinks
    ['#fbf6ea', '#f3ecd8'], // white
    null,
    null,
  ];
  const ring: [number, number][] = [
    [1, -2.35],
    [1, 2.35],
    [2, 0.6],
    [2, 2.0],
    [0, 0.9],
    [0, 2.3],
    [5, -1.6],
    [5, 1.0],
    [3, -0.8],
    [3, 1.5],
    [4, -1.0],
    [4, 1.2],
  ];
  for (const [wall, u] of ring) {
    const { n } = wallFrame(wall);
    const p = onWall(wall, u + (r() - 0.5) * 0.3, 0.05, 0.45 + r() * 0.2);
    shrub(p, 0.45 + r() * 0.3, 0.55 + r() * 0.35, blooms[Math.floor(r() * blooms.length)]);
    fern(onWall(wall, u + (r() < 0.5 ? -0.75 : 0.75), 0, 0.55 + r() * 0.4), 0.9 + r() * 0.4);
    void n;
  }
  // ferns by the doorstep and along the stones
  for (const [u, out] of [
    [-1.45, 0.95],
    [1.5, 0.9],
    [-1.9, 1.7],
    [2.0, 1.8],
    [-1.3, 2.9],
    [1.4, 3.3],
  ])
    fern(onWall(1, u, 0, out), 0.9 + r() * 0.5);

  const vineGeo = merge(stems);
  const leafGeo = new THREE.PlaneGeometry(0.17, 0.17);
  leafGeo.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(kinds), 1));
  return { vineGeo, leafGeo, mats, cols };
}
