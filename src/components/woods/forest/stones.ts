// Real-looking stones and crystals, as the shop sells them: raw chunks, amethyst clusters and
// geodes, polished towers and spheres, palm stones, tumbled stones. One instanced shader draws
// them all; each instance carries its mineral (and how polished it is) in its colour:
//   r = (mineral + 0.5) / 32, g = polish (0 raw .. 1 glassy), b = a little variation.
// Patterns are worked out in the stone's own space, so a stone keeps its markings as it turns.
import * as THREE from 'three';
import { common } from './glsl';
import type { Shared } from './layout';
import type { Lamps } from './cottage-kit';
import { lightGLSL } from './cottage-materials';

/** The minerals, by index. */
export const MIN = {
  amethyst: 0,
  roseQuartz: 1,
  clearQuartz: 2,
  citrine: 3,
  smoky: 4,
  labradorite: 5,
  amazonite: 6,
  jasper: 7,
  lapis: 8,
  malachite: 9,
  tigerEye: 10,
  fluorite: 11,
  obsidian: 12,
  peacock: 13,
  aventurine: 14,
  orangeCalcite: 15,
  blueLace: 16,
  selenite: 17,
  lepidolite: 18,
  riverStone: 19,
  rhodonite: 20,
  carnelian: 21,
  mossAgate: 22,
  greenCalcite: 23,
  honeyCalcite: 24,
  pyrite: 25,
  milkyQuartz: 26,
  geodeFace: 27,
  matrix: 28,
} as const;

/** Raw chunks are usually these; polished pieces any of the first 27. */
export const RAW_MINERALS = [MIN.amethyst, MIN.roseQuartz, MIN.clearQuartz, MIN.amazonite, MIN.jasper, MIN.lapis, MIN.aventurine, MIN.orangeCalcite, MIN.selenite, MIN.lepidolite, MIN.riverStone, MIN.rhodonite, MIN.peacock, MIN.greenCalcite, MIN.honeyCalcite, MIN.milkyQuartz, MIN.smoky, MIN.labradorite, MIN.carnelian, MIN.pyrite];
export const POLISHED_MINERALS = [MIN.amethyst, MIN.roseQuartz, MIN.clearQuartz, MIN.citrine, MIN.smoky, MIN.labradorite, MIN.amazonite, MIN.jasper, MIN.lapis, MIN.malachite, MIN.tigerEye, MIN.fluorite, MIN.obsidian, MIN.aventurine, MIN.blueLace, MIN.rhodonite, MIN.carnelian, MIN.mossAgate, MIN.honeyCalcite, MIN.lepidolite];

export function stoneColor(mineral: number, polish: number, v = Math.random()) {
  return new THREE.Color().setRGB((mineral + 0.5) / 32, polish, v, THREE.LinearSRGBColorSpace);
}

function rngFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function flat(g: THREE.BufferGeometry) {
  const out = g.index ? g.toNonIndexed() : g;
  out.deleteAttribute('uv');
  out.computeVertexNormals();
  return out;
}

function mergeFlat(geos: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}

/** A broken chunk of rock, about a unit across: lumpy, with a few flat fracture faces. Sits on y = 0. */
export function rockGeometry(seed: number) {
  const r = rngFrom(seed);
  const g = new THREE.IcosahedronGeometry(0.5, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const cuts = Array.from({ length: 4 }, () => ({ n: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), d: 0.22 + r() * 0.18 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.82 + 0.3 * Math.sin(v.x * 7 + seed) * Math.cos(v.z * 6 - seed * 0.7) * 0.5 + 0.18 * Math.sin(v.y * 9 + seed * 1.3);
    v.multiplyScalar(k);
    for (const c of cuts) {
      const dd = v.dot(c.n);
      if (dd > c.d) v.addScaledVector(c.n, c.d - dd);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox!.min.y, 0);
  return flat(g);
}

/** A smooth, slightly irregular pebble (tumbled stone or palm stone), sitting on y = 0. */
export function pebbleGeometry(seed: number) {
  const g = new THREE.SphereGeometry(0.5, 22, 14);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.12 * Math.sin(v.x * 4 + seed) * Math.cos(v.z * 3 + seed * 2) + 0.06 * Math.sin(v.y * 6 + seed));
    v.y *= 0.62;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox!.min.y, 0);
  g.computeVertexNormals();
  return g;
}

/** A polished tower: six sides and a six-faceted point. A unit tall, half a unit across. */
export function towerGeometry() {
  const body = new THREE.CylinderGeometry(0.25, 0.26, 0.74, 6, 1);
  body.translate(0, 0.37, 0);
  const tip = new THREE.ConeGeometry(0.25, 0.26, 6, 1);
  tip.translate(0, 0.74 + 0.13, 0);
  const g = mergeFlat([body, tip]);
  g.scale(1, 1 / 0.87, 1);
  return g;
}

/** One natural crystal point for a cluster: a unit tall, base at y = 0. */
export function pointGeometry() {
  const body = new THREE.CylinderGeometry(0.2, 0.24, 0.7, 6, 1, true);
  body.translate(0, 0.35, 0);
  const tip = new THREE.ConeGeometry(0.2, 0.3, 6, 1, true);
  tip.translate(0, 0.85, 0);
  return mergeFlat([body, tip]);
}

/** A smooth sphere, a unit across, centred. */
export function ballGeometry() {
  return new THREE.SphereGeometry(0.5, 32, 22);
}

/** A geode split open: a rough dome behind, and the crystal-lined face toward +z. Unit across. */
export function geodeGeometries(seed: number) {
  const r = rngFrom(seed);
  const shell = new THREE.SphereGeometry(0.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = shell.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const ph = r() * 9;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.1 * Math.sin(v.x * 9 + ph) * Math.cos(v.z * 8 + ph) + 0.05 * Math.sin(v.y * 14);
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  shell.rotateX(-Math.PI / 2); // the dome bulges back (-z); the open face looks along +z
  const face = new THREE.CircleGeometry(0.49, 40);
  face.translate(0, 0, 0.005);
  return { shell: flat(shell), face };
}

/** The shader: minerals, raw or polished, lit by the room (lamps given) or by the sky. */
export function mineralMaterial(shared: Shared, lamps: Lamps | null, glow = 0) {
  return new THREE.ShaderMaterial({
    defines: { LAMPS: lamps ? 1 : 0 },
    uniforms: { ...shared, ...(lamps ?? {}), uC: { value: new THREE.Color(stoneColor(MIN.amethyst, 0.5, 0.5)) }, uGlow: { value: glow } },
    vertexShader: /* glsl */ `
      uniform vec3 uC;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vP; varying vec3 vPN; varying vec3 vC; varying float vSeed;
      void main() {
        vP = position; vPN = normal;
        vC = uC;
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix;
        #endif
        vec4 w = m * vec4(position, 1.0);
        vSeed = fract(sin(dot(vec3(m[3][0], m[3][1] * 1.7, m[3][2]), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vWorld = w.xyz;
        vN = normalize(mat3(m) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lamps ? lightGLSL : ''}
      uniform float uGlow;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vP; varying vec3 vPN; varying vec3 vC; varying float vSeed;
      float n3(vec3 p) { return (sn01(p.xy) + sn01(p.yz + 3.1) + sn01(p.zx + 7.7)) / 3.0; }
      float glit(vec3 p, float sc, float th) { return step(th, hash21(floor(p.xy * sc) + floor(p.z * sc) * 7.13)); }
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        float nv = abs(dot(N, V));
        float fres = pow(1.0 - nv, 3.0);
        int T = int(floor(vC.r * 32.0));
        float polish = vC.g;
        vec3 p = vP * 6.0 + vec3(vSeed * 37.0, vC.b * 11.0, vSeed * 13.0);
        float nA = n3(p * 0.6), nB = n3(p * 2.1), nC = n3(p * 6.0);
        vec3 base = vec3(0.5);
        vec3 emit = vec3(0.0);
        float trans = 0.0;   // how much light seems to come through it
        float spark = 0.0;   // glitter: druzy points, mica, flecks
        float spec = 0.15 + polish * 0.85;
        if (T == 0) { // amethyst: deep violet, paler in clouds, druzy sparkle when raw
          base = mix(vec3(0.24, 0.1, 0.38), vec3(0.62, 0.45, 0.82), smoothstep(0.3, 0.8, nA));
          trans = 0.35; spark = glit(vP, 70.0, 0.9) * (1.0 - polish);
        } else if (T == 1) { // rose quartz: milky pink, soft clouds
          base = mix(vec3(0.86, 0.6, 0.66), vec3(0.97, 0.8, 0.82), nA); trans = 0.6;
        } else if (T == 2) { // clear quartz: nearly white, with veils and cracks inside
          base = vec3(0.86, 0.9, 0.93) * (0.8 + 0.2 * nB);
          base = mix(base, vec3(1.0), smoothstep(0.02, 0.0, abs(nA - 0.5)) * 0.6);
          trans = 0.75;
        } else if (T == 3) { // citrine: honey to gold
          base = mix(vec3(0.85, 0.5, 0.15), vec3(0.98, 0.84, 0.5), smoothstep(-0.2, 0.6, vP.y + nA * 0.3)); trans = 0.55;
        } else if (T == 4) { // smoky quartz
          base = mix(vec3(0.25, 0.19, 0.15), vec3(0.66, 0.58, 0.5), smoothstep(0.0, 0.9, vP.y + nA * 0.4)); trans = 0.45;
        } else if (T == 5) { // labradorite: dark grey-green, with a flash of blue and gold at some angles
          base = vec3(0.2, 0.23, 0.23) * (0.7 + 0.5 * nB);
          float patchy = smoothstep(0.45, 0.7, n3(p * 0.4 + 2.0));
          float h = fract(dot(N, vec3(0.5, 0.8, 0.3)) * 1.3 + nA * 0.6);
          vec3 flash = mix(vec3(0.15, 0.45, 0.95), mix(vec3(0.2, 0.85, 0.75), vec3(0.95, 0.75, 0.25), smoothstep(0.5, 0.9, h)), smoothstep(0.2, 0.6, h));
          emit += flash * patchy * smoothstep(0.35, 0.9, nv) * (0.35 + 0.4 * polish);
        } else if (T == 6) { // amazonite: soft teal, mottled, white streaks
          base = mix(vec3(0.3, 0.62, 0.56), vec3(0.6, 0.82, 0.76), nB);
          base = mix(base, vec3(0.9), smoothstep(0.9, 1.0, sin(vP.x * 30.0 + nA * 8.0)) * 0.5);
        } else if (T == 7) { // red jasper
          base = mix(vec3(0.42, 0.13, 0.08), vec3(0.62, 0.25, 0.15), nB) * (0.8 + 0.3 * nC);
        } else if (T == 8) { // lapis: deep blue, gold flecks, white veins
          base = mix(vec3(0.08, 0.15, 0.45), vec3(0.16, 0.28, 0.66), nA);
          base = mix(base, vec3(0.8, 0.82, 0.85), smoothstep(0.03, 0.0, abs(nB - 0.55)) * 0.7);
          spark = glit(vP, 55.0, 0.94);
          base = mix(base, vec3(0.8, 0.64, 0.25), spark);
        } else if (T == 9) { // malachite: rings of green
          float b = fract(length(vP.xz * 9.0 + nA * 3.0) + nB * 0.4);
          base = mix(vec3(0.03, 0.3, 0.16), vec3(0.2, 0.62, 0.38), smoothstep(0.3, 0.7, b)) * (0.85 + 0.25 * step(0.8, b));
        } else if (T == 10) { // tiger's eye: golden bands that shimmer as it turns
          float b = sin(vP.y * 40.0 + nA * 6.0);
          base = mix(vec3(0.3, 0.17, 0.05), vec3(0.78, 0.52, 0.18), smoothstep(-0.4, 0.8, b));
          emit += vec3(0.6, 0.4, 0.12) * pow(nv, 4.0) * smoothstep(0.3, 1.0, b) * 0.35;
        } else if (T == 11) { // fluorite: bands of violet, green and clear
          float b = fract(vP.y * 3.0 + nA * 0.6);
          base = b < 0.33 ? vec3(0.45, 0.3, 0.7) : b < 0.6 ? vec3(0.45, 0.75, 0.6) : vec3(0.8, 0.8, 0.88);
          trans = 0.55;
        } else if (T == 12) { // obsidian: black glass
          base = vec3(0.04, 0.04, 0.05); spec = 1.4;
        } else if (T == 13) { // peacock ore: iridescent
          float h = fract(nA * 2.0 + dot(N, vec3(0.3, 0.6, 0.2)));
          base = 0.35 + 0.35 * cos(6.2832 * (h + vec3(0.0, 0.33, 0.67) + 0.5));
          base *= vec3(0.8, 0.6, 1.0) * (0.6 + 0.5 * nC); spec = 0.9;
        } else if (T == 14) { // green aventurine, glittering
          base = mix(vec3(0.18, 0.42, 0.25), vec3(0.4, 0.62, 0.42), nB); spark = glit(vP, 80.0, 0.93);
        } else if (T == 15) { // orange calcite: waxy
          base = mix(vec3(0.85, 0.45, 0.2), vec3(0.98, 0.7, 0.45), nA); trans = 0.4;
        } else if (T == 16) { // blue lace agate
          base = mix(vec3(0.6, 0.7, 0.82), vec3(0.92, 0.94, 0.96), smoothstep(0.4, 0.6, sin(vP.y * 45.0 + nA * 9.0) * 0.5 + 0.5)); trans = 0.3;
        } else if (T == 17) { // selenite: white satin, fibres running its length
          base = vec3(0.92, 0.9, 0.86) * (0.85 + 0.15 * sin(vP.x * 120.0 + nA * 4.0));
          emit += vec3(0.25) * pow(1.0 - abs(dot(N, vec3(0.0, 1.0, 0.0))), 6.0) * nv; trans = 0.5;
        } else if (T == 18) { // lepidolite: lilac, with mica
          base = mix(vec3(0.45, 0.32, 0.55), vec3(0.68, 0.55, 0.75), nB) * (0.8 + 0.3 * nC); spark = glit(vP, 60.0, 0.9);
        } else if (T == 19) { // river stone / granite: grey, speckled
          base = mix(vec3(0.42, 0.41, 0.38), vec3(0.6, 0.58, 0.54), nA);
          base = mix(base, vec3(0.1), step(0.8, nC) * 0.6);
          base = mix(base, vec3(0.85), step(nC, 0.15) * 0.5);
        } else if (T == 20) { // rhodonite: pink, with black veins
          base = mix(vec3(0.72, 0.38, 0.42), vec3(0.85, 0.55, 0.58), nA);
          base = mix(base, vec3(0.08), smoothstep(0.035, 0.0, abs(nB - 0.5)));
        } else if (T == 21) { // carnelian
          base = mix(vec3(0.7, 0.24, 0.08), vec3(0.92, 0.5, 0.25), nA); trans = 0.5;
        } else if (T == 22) { // moss agate: clear, with green moss inside
          base = mix(vec3(0.82, 0.84, 0.8), vec3(0.2, 0.42, 0.22), smoothstep(0.55, 0.75, n3(p * 1.4)));
          trans = 0.45;
        } else if (T == 23) { // green calcite
          base = mix(vec3(0.5, 0.75, 0.55), vec3(0.72, 0.88, 0.7), nA); trans = 0.45;
        } else if (T == 24) { // honey calcite / onyx: pale and waxy, banded
          base = mix(vec3(0.85, 0.78, 0.55), vec3(0.96, 0.93, 0.78), smoothstep(0.3, 0.7, sin(vP.y * 18.0 + nA * 5.0) * 0.5 + 0.5)); trans = 0.55;
        } else if (T == 25) { // pyrite: brassy and bright
          base = vec3(0.62, 0.5, 0.25) * (0.7 + 0.4 * nC); spec = 1.6;
        } else if (T == 26) { // milky quartz
          base = vec3(0.88, 0.86, 0.82) * (0.85 + 0.15 * nB); trans = 0.45; spark = glit(vP, 60.0, 0.95) * (1.0 - polish);
        } else if (T == 27) { // a geode's open face: agate bands round a cavity lined with amethyst druzy
          float rr = length(vP.xy) / 0.49 + (nA - 0.5) * 0.12;
          vec3 druzy = mix(vec3(0.2, 0.08, 0.32), vec3(0.62, 0.42, 0.82), smoothstep(0.2, 0.75, rr)) * (0.7 + 0.5 * nC);
          vec3 band = mix(vec3(0.7, 0.7, 0.72), vec3(0.42, 0.4, 0.42), step(0.5, fract(rr * 22.0)));
          base = rr > 0.82 ? (rr > 0.95 ? vec3(0.36, 0.32, 0.28) : band) : druzy;
          spark = glit(vP * vec3(1.0, 1.0, 0.0), 120.0, 0.88) * step(rr, 0.82);
          base *= mix(1.0, 0.55, smoothstep(0.45, 0.0, rr)); // the deep middle
          trans = 0.2;
        } else { // the grey-white matrix a cluster grows from
          base = mix(vec3(0.55, 0.52, 0.5), vec3(0.78, 0.76, 0.72), nA) * (0.8 + 0.3 * nC);
          spark = glit(vP, 90.0, 0.93) * 0.6;
        }
        base *= 0.9 + 0.2 * vC.b;
        // light: the room's (inside) or the sky's (out on the trail)
        #if LAMPS == 1
          vec3 Lc = lampLight(vWorld, N);
          vec3 Lfill = roomLight(vWorld, vec3(0.0, 1.0, 0.0));
          float lamS = max(dot(N, uSunDir), 0.0);
          Lc += (uAmbient * 1.2 + 0.2 + uSunColor * lamS * 0.4) * skyK(vWorld);
          Lfill += (uAmbient + 0.2) * skyK(vWorld);
        #else
          float lamS = max(dot(N, uSunDir), 0.0);
          vec3 Lc = uAmbient * 1.25 + 0.22 + uSunColor * lamS * 0.5;
          vec3 Lfill = uAmbient + 0.25;
        #endif
        vec3 col = base * Lc * (1.0 - trans * 0.35);
        // light that seems to come through: the far side glowing in the body of the stone
        col += base * Lfill * trans * (0.35 + 0.5 * (1.0 - nv));
        col += base * spark * Lfill * 2.2 * (0.6 + 0.4 * sin(uTime * 2.0 + vWorld.x * 40.0 + vWorld.z * 31.0));
        // a polished face: a sharp reflection of the lights, and a bright rim
        vec3 R = reflect(-V, N);
        #if LAMPS == 1
          for (int i = 0; i < ${8}; i++) {
            vec3 L = uIL[i].xyz - vWorld;
            float d2 = dot(L, L);
            col += uILc[i] * pow(max(dot(R, L * inversesqrt(d2 + 1e-4)), 0.0), 20.0 + polish * 80.0) * spec * uIL[i].w * 1.4 / (1.0 + d2 * 0.3);
          }
        #endif
        col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 30.0 + polish * 60.0) * spec * 0.6;
        col += vec3(1.0, 0.92, 0.8) * fres * (0.04 + polish * 0.2) * (Lfill.r + 0.2);
        col += emit * (Lfill * 0.8 + 0.25);
        // out on the trail, crystals glow softly as the night comes on
        col += base * trans * uGlow * (0.04 + uMagic * 0.7 * (0.8 + 0.2 * sin(uTime * 0.9 + vWorld.x * 3.0)));
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** A small collector of instances: one InstancedMesh per geometry and material. */
export class StoneBatch {
  sets = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4[]; c: THREE.Color[] }>();
  add(geo: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4, c: THREE.Color) {
    const key = geo.uuid + mat.uuid;
    let s = this.sets.get(key);
    if (!s) this.sets.set(key, (s = { geo, mat, m: [], c: [] }));
    s.m.push(m);
    s.c.push(c);
  }
  meshes() {
    return [...this.sets.values()].map((s) => {
      const im = new THREE.InstancedMesh(s.geo, s.mat, s.m.length);
      s.m.forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, s.c[i]);
      });
      im.computeBoundingSphere();
      return im;
    });
  }
}

export type StoneKit = ReturnType<typeof stoneKit>;
/** The shapes, made once. */
export function stoneKit() {
  return {
    rocks: [11, 23, 37, 53, 71, 89].map((s) => rockGeometry(s)),
    pebbles: [3, 7, 13].map((s) => pebbleGeometry(s)),
    tower: towerGeometry(),
    point: pointGeometry(),
    ball: ballGeometry(),
    geodes: [5, 17].map((s) => geodeGeometries(s)),
  };
}

type Add = (geo: THREE.BufferGeometry, m: THREE.Matrix4, c: THREE.Color) => void;
const Y = new THREE.Vector3(0, 1, 0);

/**
 * A cluster of crystal points growing from a lump of matrix, size about `s` across, at `m`
 * (which places its foot). The points lean out from the middle.
 */
export function addCluster(K: StoneKit, add: Add, m: THREE.Matrix4, s: number, mineral: number, r: () => number) {
  const base = new THREE.Matrix4().makeScale(s, s * 0.45, s * 0.8);
  add(K.rocks[Math.floor(r() * K.rocks.length)], m.clone().multiply(base), stoneColor(MIN.matrix, 0.1, r()));
  const n = 16 + Math.floor(r() * 12);
  for (let k = 0; k < n; k++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.32;
    const tilt = d * 2.0 + (r() - 0.5) * 0.4;
    const len = (0.18 + r() * 0.3) * (1.2 - d);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), tilt).multiply(new THREE.Quaternion().setFromAxisAngle(Y, r() * 6.28));
    const pm = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * d * s, s * 0.22, Math.sin(a) * d * s * 0.8), q, new THREE.Vector3(len * s * 0.55, len * s, len * s * 0.55));
    add(K.point, m.clone().multiply(pm), stoneColor(mineral, 0.85, r()));
  }
}

/** A geode split open, facing +z of `m`, `s` across. */
export function addGeode(K: StoneKit, add: Add, m: THREE.Matrix4, s: number, r: () => number) {
  const G = K.geodes[Math.floor(r() * K.geodes.length)];
  const sm = m.clone().multiply(new THREE.Matrix4().makeScale(s, s * (0.85 + r() * 0.2), s * 0.7));
  add(G.shell, sm, stoneColor(MIN.riverStone, 0.05, 0.3 + r() * 0.3));
  add(G.face, sm, stoneColor(MIN.geodeFace, 0.4, r()));
}
