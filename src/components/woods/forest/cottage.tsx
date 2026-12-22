'use client';

// The cottage at the end of the trail. Old-world and six-sided, one wall for each room
// inside: a rubble-stone base, a dark oak frame with lime-plaster infill, a deep thatched
// roof gone mossy (snowed on in winter), and the great tree that stands in the middle of
// the cottage rising up through the roof. Gnarled vines climb the walls and close over the
// door, leaded windows glow, smoke curls from the chimney and two lanterns light the step.
// When the visitor steps inside, the door swings open on warm light (see Driver in
// ForestScene for the walk up to it).

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { COTTAGE, END_Z, type Shared } from './layout';
import { rng } from './textures';
import { glowMaterial, steamMaterial, stoneGeometry, stoneMaterial } from './finds';

export interface EntryState {
  /** 1 to go in, 0 to stay (or come back) outside. */
  target: number;
  /** How far along the way in: 0 at the end of the walk, 1 through the door. */
  k: number;
}

const { R, H } = COTTAGE;
const DOOR = { w: 1.3, h: 2.35 }; // the arch's springing is at h - w / 2
const WIN = { w: 0.86, h: 1.05, sill: 1.3 };
const WALL_T = 0.42;
const EAVE_R = R + 0.95,
  EAVE_Y = H + 0.2;
const TOP_R = 1.55,
  TOP_Y = 8.9;
const WARM = new THREE.Color(1.0, 0.7, 0.38);

/** World position from cottage-local coordinates (local +z out through the front door). */
const _c = Math.cos(COTTAGE.yaw),
  _s = Math.sin(COTTAGE.yaw);
function toWorld(x: number, y: number, z: number) {
  return new THREE.Vector3(COTTAGE.x + x * _c + z * _s, y, COTTAGE.z - x * _s + z * _c);
}

/** Wall i runs between corners i and i+1; wall 1 is the front, with the door. */
function wallFrame(i: number) {
  const a0 = (i * Math.PI) / 3,
    a1 = ((i + 1) * Math.PI) / 3;
  const mid = (a0 + a1) / 2;
  // corners sit at angle a measured from local +x toward local +z
  const n = new THREE.Vector3(Math.cos(mid), 0, Math.sin(mid));
  const t = new THREE.Vector3(-Math.sin(mid), 0, Math.cos(mid)).negate(); // left to right seen from outside
  return { n, t, mid };
}

/* ------------------------------------------------------------------------ */
/* Materials                                                                 */
/* ------------------------------------------------------------------------ */

const lightGLSL = /* glsl */ `
  uniform vec3 uLampA; uniform vec3 uLampB; uniform float uDoor;
  // the lanterns by the door, and the light spilling out of it once it opens
  vec3 lampLight(vec3 wp, vec3 N) {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      vec3 L = (i == 0 ? uLampA : uLampB) - wp;
      float d2 = dot(L, L);
      c += vec3(1.0, 0.68, 0.36) * (0.35 + 0.65 * max(dot(N, normalize(L)), 0.0)) * 1.6 / (1.0 + d2 * 0.9);
    }
    return c;
  }
`;

function wallMaterial(shared: Shared, lamps: { uLampA: { value: THREE.Vector3 }; uLampB: { value: THREE.Vector3 }; uDoor: { value: number } }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps, uLen: { value: R } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying vec3 vLN;
      void main() {
        vLocal = position; vLN = normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      uniform float uLen;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying vec3 vLN;
      // distance to the edges of irregular stones
      vec2 cells(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        float d1 = 9.0, d2 = 9.0; float id = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          vec2 o = 0.5 + 0.4 * (vec2(hash21(i + g), hash21(i + g + 9.0)) - 0.5);
          float d = length(g + o - f);
          if (d < d1) { d2 = d1; d1 = d; id = hash21(i + g + 3.0); } else if (d < d2) { d2 = d; }
        }
        return vec2(d2 - d1, id);
      }
      void main() {
        vec3 N = normalize(vN);
        float u = vLocal.x, v = vLocal.y;
        float n1 = sn01(vec2(u, v) * 2.3), n2 = sn01(vec2(u, v) * 9.0 + 4.0);
        vec3 base;
        float stoneTop = 0.95 + (n1 - 0.5) * 0.12;
        if (v < stoneTop) {
          // a rubble-stone footing
          vec2 c = cells(vec2(u * 2.4, v * 3.4));
          base = mix(vec3(0.46, 0.43, 0.38), vec3(0.6, 0.57, 0.5), c.y) * (0.8 + 0.3 * n2);
          base = mix(base, vec3(0.62, 0.64, 0.5), smoothstep(0.7, 0.85, n2) * 0.4); // lichen
          base *= 0.55 + 0.45 * smoothstep(0.02, 0.09, c.x); // mortar
          base = mix(base, vec3(0.2, 0.32, 0.12) * (0.8 + 0.4 * n2), smoothstep(0.45, 0.0, v + (n1 - 0.5) * 0.4) * 0.8);
        } else {
          // oak frame: sill, top plate, a rail, posts, and a brace in each bay
          float half_ = uLen * 0.5;
          float beam = 0.0;
          beam = max(beam, step(v, stoneTop + 0.2));
          beam = max(beam, step(${(H - 0.24).toFixed(2)}, v));
          beam = max(beam, step(abs(v - 2.15), 0.08));
          float bay = 1.4;
          float k = floor((u + half_) / bay);
          float fu = (u + half_) - k * bay;
          beam = max(beam, step(fu, 0.1) + step(bay - 0.1, fu));
          beam = max(beam, step(half_ - 0.16, abs(u)));
          // braces: one diagonal per bay below the rail, leaning alternately
          float s = mod(k, 2.0) < 1.0 ? 1.0 : -1.0;
          float bu = (s > 0.0 ? fu : bay - fu) / bay;
          float bv = (v - stoneTop - 0.2) / (2.07 - stoneTop - 0.2);
          beam = max(beam, step(abs(bu - bv), 0.07) * step(0.0, bv) * step(bv, 1.0));
          beam = clamp(beam, 0.0, 1.0);
          // lime plaster, stained and patched, greener toward the ground
          vec3 plaster = vec3(0.84, 0.78, 0.64) * (0.88 + 0.12 * n1) - vec3(0.08, 0.07, 0.04) * smoothstep(0.55, 0.85, n2);
          plaster = mix(plaster, vec3(0.5, 0.55, 0.38), smoothstep(1.8, 0.9, v) * 0.25 * n1);
          float grain = sn01(vec2(u * 30.0, v * 2.0)) * 0.5 + sn01(vec2(u * 3.0, v * 40.0)) * 0.5;
          vec3 oak = vec3(0.24, 0.17, 0.11) * (0.75 + 0.45 * grain);
          base = mix(plaster, oak, beam);
        }
        // the deep reveal round the windows and door: worn oak
        float reveal = step(abs(vLN.z), 0.5) * step(v, ${(H - 0.05).toFixed(2)});
        base = mix(base, vec3(0.3, 0.21, 0.13) * (0.8 + 0.3 * n2), reveal * step(stoneTop, v));
        // snow on anything flat facing up
        base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.7, 0.95, N.y));
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.3 + 0.15) + base * uSunColor * lam * 0.4;
        col += base * lampLight(vWorld, N);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

function thatchMaterial(shared: Shared, lamps: { uLampA: { value: THREE.Vector3 }; uLampB: { value: THREE.Vector3 }; uDoor: { value: number } }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps, uC: { value: new THREE.Vector2(COTTAGE.x, COTTAGE.z) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      uniform vec2 uC;
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec3 N = normalize(vN);
        vec2 d = vWorld.xz - uC;
        float across = atan(d.y, d.x) * length(d);
        float down = vWorld.y;
        // courses of straw laid in rows, strands running down the slope
        float course = fract(down / 0.42 + sn01(vec2(across * 0.5, down)) * 0.3);
        float strands = sn01(vec2(across * 34.0, down * 2.0)) * 0.6 + sn01(vec2(across * 80.0, down * 4.0)) * 0.4;
        vec3 straw = mix(vec3(0.42, 0.36, 0.27), vec3(0.62, 0.52, 0.36), strands);
        straw *= 0.65 + 0.35 * smoothstep(0.0, 0.5, course); // the shadow under each row
        float n = sn01(vec2(across * 1.6, down * 2.2)) * 0.6 + sn01(vec2(across, down) * 5.0) * 0.4;
        float low = smoothstep(${(EAVE_Y + 2.5).toFixed(2)}, ${EAVE_Y.toFixed(2)}, down);
        float moss = smoothstep(0.55, 0.75, n + low * 0.15) * (0.35 + 0.4 * low);
        straw = mix(straw, vec3(0.2, 0.28, 0.12) * (0.8 + 0.5 * strands), moss); // moss
        straw *= 0.85 + 0.15 * sn01(vec2(across, down) * 3.0);
        // snow lies thick on the thatch, thinner where the moss breaks through
        float snow = uWinter * smoothstep(0.3, 0.62, N.y + (strands - 0.5) * 0.35 - moss * 0.25) * (0.75 + 0.25 * smoothstep(0.3, 0.7, n));
        vec3 snowCol = vec3(0.9, 0.93, 0.97) * (0.9 + 0.1 * strands);
        vec3 base = mix(straw, snowCol, snow);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.35 + 0.14) + base * uSunColor * lam * 0.45;
        col += base * lampLight(vWorld, N) * 0.8;
        // snow catches the moon
        col += snowCol * snow * vec3(0.32, 0.36, 0.5) * max(N.y, 0.0) * (0.15 + uMagic * 0.55);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** Warm glass: leaded diamond panes lit from inside. */
function windowMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uDoor: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform float uDoor;
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vec2 p = vUv * vec2(4.0, 5.0);
        float a = abs(fract(p.x + p.y) - 0.5), b = abs(fract(p.x - p.y) - 0.5);
        float lead = smoothstep(0.42, 0.47, max(a, b));
        float frame = step(0.47, abs(vUv.x - 0.5)) + step(0.47, abs(vUv.y - 0.5)) + step(abs(vUv.x - 0.5), 0.025);
        float flick = 0.9 + 0.1 * sin(uTime * 5.0 + vWorld.x) * sin(uTime * 2.3 + vWorld.z);
        vec3 glow = vec3(1.0, 0.68, 0.34) * (0.55 + 0.5 * smoothstep(0.9, 0.1, vUv.y)) * flick * (0.7 + uMagic * 0.5);
        glow *= 0.85 + 0.15 * sn01(vUv * 7.0);
        vec3 col = mix(glow, vec3(0.06, 0.045, 0.03), max(lead * 0.9, clamp(frame, 0.0, 1.0)));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function doorMaterial(shared: Shared, lamps: { uLampA: { value: THREE.Vector3 }; uLampB: { value: THREE.Vector3 }; uDoor: { value: number } }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      void main() {
        vLocal = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      void main() {
        vec3 N = normalize(vN);
        float x = vLocal.x, y = vLocal.y;
        // vertical planks, each its own shade, with a groove between
        float plank = floor(x / 0.18);
        float fx = fract(x / 0.18);
        float grain = sn01(vec2(x * 40.0 + plank * 7.0, y * 3.0)) * 0.6 + sn01(vec2(x * 9.0, y * 30.0)) * 0.4;
        vec3 base = vec3(0.33, 0.21, 0.12) * (0.75 + 0.35 * grain) * (0.85 + 0.3 * hash21(vec2(plank, 2.0)));
        base *= 0.6 + 0.4 * smoothstep(0.0, 0.06, fx) * smoothstep(1.0, 0.94, fx);
        // iron strap hinges and their nails
        float strap = (step(abs(y - 0.45), 0.045) + step(abs(y - 1.75), 0.045)) * step(x, 0.95);
        base = mix(base, vec3(0.09, 0.085, 0.08), strap);
        // moss creeping up from the step
        base = mix(base, vec3(0.2, 0.3, 0.12), smoothstep(0.35, 0.0, y + (grain - 0.5) * 0.2) * 0.6);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.3 + 0.15) + base * uSunColor * lam * 0.4;
        col += base * lampLight(vWorld, N);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

function barkMaterial(shared: Shared, lamps: { uLampA: { value: THREE.Vector3 }; uLampB: { value: THREE.Vector3 }; uDoor: { value: number } }, kind: 0 | 1 | 2 = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps },
    defines: { KIND: kind },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec3 N = normalize(vN);
        float f = sn01(vWorld.xz * 6.0 + vWorld.y * 1.3) * 0.5 + sn01(vec2(vWorld.x + vWorld.z, vWorld.y * 9.0)) * 0.5;
        #if KIND == 1
          // vine
          vec3 base = mix(vec3(0.22, 0.17, 0.11), vec3(0.3, 0.3, 0.16), f) * (0.8 + 0.3 * f);
        #elif KIND == 2
          // old oak, the corner posts and lantern posts: grain running up, split and silvered
          float grain = sn01(vec2((vWorld.x + vWorld.z) * 40.0, vWorld.y * 2.0));
          vec3 base = vec3(0.26, 0.19, 0.12) * (0.7 + 0.5 * grain) * (0.85 + 0.25 * f);
          base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.7, 0.95, N.y));
        #else
          float furrow = sn01(vec2((vWorld.x + vWorld.z) * 7.0, vWorld.y * 0.9));
          vec3 base = vec3(0.3, 0.24, 0.19) * (0.5 + 0.6 * furrow) * (0.8 + 0.3 * f);
          base = mix(base, vec3(0.22, 0.32, 0.14), smoothstep(0.6, 0.85, f) * 0.5);
          base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.55, 0.9, N.y) * 0.9);
        #endif
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.3 + 0.15) + base * uSunColor * lam * 0.4;
        col += base * lampLight(vWorld, N);
        #if KIND == 0
          // the moon catching the old bark, and the fairy lights strung through it
          vec3 V = normalize(cameraPosition - vWorld);
          col += vec3(0.55, 0.62, 0.85) * pow(1.0 - max(dot(N, V), 0.0), 2.5) * (0.12 + uMagic * 0.25);
          col += base * vec3(1.0, 0.72, 0.4) * smoothstep(8.0, 11.0, vWorld.y) * 0.5 * (0.4 + uMagic);
        #endif
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** Ivy leaves on the vines (and a few small white flowers), as instanced cards. */
function leafMaterial(shared: Shared, lamps: { uLampA: { value: THREE.Vector3 }; uLampB: { value: THREE.Vector3 }; uDoor: { value: number } }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, ...lamps },
    vertexShader: /* glsl */ `
      ${common}
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; varying vec3 vC;
      void main() {
        vUv = uv; vC = instanceColor;
        vec3 p = position;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
        w.xz += windAt(w.xz * 3.0, w.y) * 0.02 * uv.y;
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * vec3(0.0, 0.0, 1.0));
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; varying vec3 vC;
      void main() {
        vec2 q = vUv - vec2(0.5, 0.42);
        float flower = step(0.9, vC.r * vC.g * vC.b);
        float shape;
        if (flower > 0.5) {
          float a = atan(q.y, q.x);
          shape = length(q) - (0.22 + 0.12 * cos(a * 5.0));
        } else {
          // an ivy leaf: three soft lobes
          float a = atan(q.x, q.y);
          shape = length(q * vec2(1.0, 0.95)) - (0.3 + 0.12 * cos(a * 3.0) - 0.08 * smoothstep(2.4, 3.1, abs(a)));
        }
        if (shape > 0.0) discard;
        vec3 N = normalize(vN);
        if (!gl_FrontFacing) N = -N;
        vec3 base = vC * (0.75 + 0.35 * smoothstep(-0.25, 0.0, shape));
        base *= 1.0 - 0.3 * smoothstep(0.03, 0.0, abs(q.x)) * (1.0 - flower); // the midrib
        float lam = max(dot(N, uSunDir), 0.0) * 0.7 + 0.3;
        vec3 col = base * (uAmbient * 1.3 + 0.12) + base * uSunColor * lam * 0.35;
        col += base * lampLight(vWorld, N);
        col = mix(col, vec3(0.9, 0.93, 0.97) * (uAmbient + 0.35), uWinter * step(0.5, N.y) * 0.5 * (1.0 - flower));
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

function canopyMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        w.xz += windAt(w.xz * 0.2, w.y * 0.3) * 0.12 * max(w.y - 10.0, 0.0) * 0.2;
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        float leaves = sn01(vWorld.xz * 3.0 + vWorld.y * 2.0) * 0.5 + sn01(vWorld.xy * 9.0 + vWorld.z * 4.0) * 0.3 + sn01(vWorld.zy * 23.0 + vWorld.x * 7.0) * 0.2;
        vec3 base = mix(vec3(0.07, 0.15, 0.07), vec3(0.22, 0.36, 0.13), leaves);
        base *= 0.55 + 0.45 * max(N.y, 0.0);
        base = mix(base, vec3(0.88, 0.91, 0.95), uWinter * smoothstep(0.5, 0.85, N.y + (leaves - 0.5) * 0.6) * 0.8);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.25 + 0.12) + base * uSunColor * lam * 0.45;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
        col += mix(uSunColor, vec3(0.5, 0.58, 0.85), uMagic) * rim * (0.1 + 0.18 * uMagic) * (0.6 + 0.8 * leaves);
        // the fairy lights inside the crown warm its underside
        col += base * vec3(1.0, 0.7, 0.38) * max(-N.y, 0.0) * (0.6 + uMagic * 1.2);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

function emissive(shared: Shared, color: THREE.Color) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uC: { value: color } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN;
      void main() { vUv = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform vec3 uC;
      varying vec2 vUv; varying vec3 vN;
      void main() {
        float flick = 0.9 + 0.1 * sin(uTime * 7.0) * sin(uTime * 2.9 + 1.3);
        // the lantern's dark iron frame round its glass
        float frame = step(0.42, abs(vUv.x - 0.5)) + step(0.44, abs(vUv.y - 0.5));
        vec3 col = mix(uC * flick * (0.8 + uMagic * 0.4), vec3(0.05), clamp(frame, 0.0, 1.0) * step(abs(vN.y), 0.5));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

let glowTex: THREE.Texture | null = null;
function glowSprite(color: string, size: number) {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.2, 'rgba(255,255,255,0.6)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(c);
    glowTex.colorSpace = THREE.NoColorSpace;
  }
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })
  );
  s.scale.setScalar(size);
  return s;
}

/* ------------------------------------------------------------------------ */
/* Geometry                                                                  */
/* ------------------------------------------------------------------------ */

function archPath(path: THREE.Path | THREE.Shape, cx: number, w: number, h: number, y0 = 0) {
  const r = w / 2;
  path.moveTo(cx - r, y0);
  path.lineTo(cx + r, y0);
  path.lineTo(cx + r, y0 + h - r);
  path.absarc(cx, y0 + h - r, r, 0, Math.PI, false);
  path.lineTo(cx - r, y0);
}

/** One wall, extruded, with holes for its door and windows. Local x along the wall, y up, z out. */
function wallGeometry(kind: 'door' | 'window' | 'blank') {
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

function roofGeometry() {
  // a deep thatch over the six walls, rounded at the corners the way old thatch is, with a
  // thick rolled edge at the eaves, a soft swell partway up, and a collar where the great
  // tree comes through; a little lumpy everywhere, as if laid by hand
  const A = 72;
  const hexF = (th: number) => {
    const w = Math.PI / 3;
    const m = ((th % w) + w) % w;
    // 1 at a corner, cos 30 midway along a wall for a true hexagon: soften it toward round
    return 0.33 + 0.65 * (Math.cos(Math.PI / 6) / Math.cos(m - Math.PI / 6));
  };
  // the profile, from the wall top out under the eaves, round the edge and up to the tree
  const prof: [number, number, number][] = [
    [R * 0.97, H - 0.05, 0],
    [EAVE_R - 0.1, EAVE_Y - 0.62, 0.3],
    [EAVE_R + 0.14, EAVE_Y - 0.3, 0.6],
    [EAVE_R + 0.06, EAVE_Y + 0.02, 0.8],
  ];
  const N = 12;
  for (let j = 1; j <= N; j++) {
    const t = j / N;
    const r = EAVE_R + (TOP_R - EAVE_R) * t + Math.sin(Math.PI * t) * 0.55;
    const y = EAVE_Y + (TOP_Y - EAVE_Y) * Math.pow(t, 0.92);
    prof.push([r, y, 1]);
  }
  prof.push([TOP_R - 0.05, TOP_Y + 0.4, 0.6], [TOP_R - 0.5, TOP_Y + 0.5, 0.3]);
  const pos: number[] = [];
  for (let j = 0; j < prof.length; j++) {
    const [r, y, lump] = prof[j];
    for (let i = 0; i <= A; i++) {
      const th = (i / A) * Math.PI * 2;
      const thw = i === A ? 0 : th; // the seam closes exactly
      const f = hexF(thw);
      const bump = lump * (0.09 * Math.sin(thw * 7 + j * 0.9) + 0.06 * Math.sin(thw * 17 + j * 2.3) + 0.05 * Math.cos(thw * 3 + j * 1.7));
      const rr = r * f + bump;
      const yy = y + (j >= 2 && j <= 4 ? 0.08 * Math.sin(thw * 5 + 1) : 0) + bump * 0.4;
      pos.push(Math.cos(thw) * rr, yy, Math.sin(thw) * rr);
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
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A tapering tube along a curve. */
function tube(points: THREE.Vector3[], r0: number, r1: number, seg = 24, radial = 7) {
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

function merge(geos: THREE.BufferGeometry[]) {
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

/* ------------------------------------------------------------------------ */

export function Cottage({ shared, entry }: { shared: Shared; entry?: React.MutableRefObject<EntryState> }) {
  const door = useRef<THREE.Group>(null);
  const smoke = useRef<(THREE.Mesh | null)[]>([]);
  const built = useMemo(() => {
    const r = rng(1902);
    const lamps = {
      uLampA: { value: new THREE.Vector3() },
      uLampB: { value: new THREE.Vector3() },
      uDoor: { value: 0 },
    };
    const wallMat = wallMaterial(shared, lamps);
    const winMat = windowMaterial(shared);
    // walls: 1 is the front (door); the back (4) is blank; 2 carries the chimney
    const kinds: ('door' | 'window' | 'blank')[] = ['window', 'door', 'blank', 'window', 'blank', 'window'];
    const walls = kinds.map((k, i) => {
      const { g, holes } = wallGeometry(k);
      const { n, mid } = wallFrame(i);
      const ap = COTTAGE.apothem;
      // place: wall's local z out along n, local x along the wall
      const yaw = Math.atan2(n.x, n.z);
      return { g, holes, pos: new THREE.Vector3(n.x * ap, 0, n.z * ap), yaw, kind: k, mid };
    });
    const paneGeo = new THREE.ShapeGeometry(
      (() => {
        const s = new THREE.Shape();
        archPath(s, 0, WIN.w, WIN.h);
        return s;
      })(),
      10
    );
    // ShapeGeometry's uv is the shape's own coordinates: map them to 0..1 over the window
    {
      const uv = paneGeo.attributes.uv as THREE.BufferAttribute;
      const p = paneGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / WIN.w + 0.5, p.getY(i) / WIN.h);
    }
    // the light inside, seen through the open door
    const doorGlowGeo = new THREE.ShapeGeometry(
      (() => {
        const s = new THREE.Shape();
        archPath(s, 0, DOOR.w + 0.02, DOOR.h + 0.01);
        return s;
      })(),
      10
    );
    {
      const uv = doorGlowGeo.attributes.uv as THREE.BufferAttribute;
      const p = doorGlowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / DOOR.w + 0.5, p.getY(i) / DOOR.h);
    }
    const doorGlowMat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uOpen: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        ${common}
        uniform float uOpen;
        varying vec2 vUv;
        void main() {
          float flick = 0.92 + 0.08 * sin(uTime * 6.0) * sin(uTime * 2.1);
          vec3 col = vec3(1.0, 0.74, 0.42) * (0.75 + 0.45 * smoothstep(1.0, 0.2, vUv.y)) * flick;
          col = mix(vec3(0.05, 0.035, 0.025), col, 0.25 + 0.75 * uOpen);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    // the door: arched planks, hinged on its left edge
    const doorShape = new THREE.Shape();
    archPath(doorShape, DOOR.w / 2, DOOR.w - 0.03, DOOR.h - 0.02);
    const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.09, bevelEnabled: false, curveSegments: 12 });
    const doorMat = doorMaterial(shared, lamps);
    const ringGeo = new THREE.TorusGeometry(0.08, 0.012, 8, 20);
    const iron = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.055, 0.05) });
    // a stone arch round the door
    const archShape = new THREE.Shape();
    archPath(archShape, 0, DOOR.w + 0.56, DOOR.h + 0.28);
    const archHole = new THREE.Path();
    archPath(archHole, 0, DOOR.w, DOOR.h);
    archShape.holes.push(archHole);
    const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 12 });
    // window sills
    const sillGeo = new THREE.BoxGeometry(WIN.w + 0.24, 0.08, 0.26);

    const roofGeo = roofGeometry();
    const thatchMat = thatchMaterial(shared, lamps);

    // the great tree, rising up through the middle of the roof
    const trunkPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 7; i++) {
      const y = -0.3 + i * 1.75;
      trunkPts.push(new THREE.Vector3(Math.sin(i * 0.9) * 0.25, y, Math.cos(i * 1.3) * 0.2));
    }
    const trunk = tube(trunkPts, 1.05, 0.6, 40, 18).g;
    const branches: THREE.BufferGeometry[] = [trunk];
    const tips: THREE.Vector3[] = [];
    // great limbs leave the trunk just above the thatch and reach out over the eaves,
    // gnarled, dipping and rising again, the way an old oak's do
    const limbs: THREE.Vector3[][] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.35;
      const y0 = 9.4 + r() * 2.6;
      const len = 5 + r() * 3.2;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        const d = 0.3 + t * len;
        const aa = a + Math.sin(t * 3 + i) * 0.25;
        pts.push(new THREE.Vector3(Math.cos(aa) * d, y0 + t * (1.2 + r() * 1.6) - Math.sin(t * Math.PI) * 0.8 + Math.sin(t * 6 + i) * 0.25, Math.sin(aa) * d));
      }
      branches.push(tube(pts, 0.42, 0.08, 14, 8).g);
      limbs.push(pts);
      tips.push(pts[5], pts[3]);
    }
    const treeGeo = merge(branches);
    const barkMat = barkMaterial(shared, lamps);
    const blob = new THREE.IcosahedronGeometry(1, 2);
    {
      const p = blob.attributes.position as THREE.BufferAttribute;
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        v.multiplyScalar(1 + 0.2 * Math.sin(v.x * 5 + v.y * 3) * Math.cos(v.z * 4) + 0.1 * Math.sin(v.x * 11 + v.z * 9) * Math.cos(v.y * 10));
        p.setXYZ(i, v.x, v.y * 0.62, v.z);
      }
      blob.computeVertexNormals();
    }
    // the crown: clumps of leaves along each limb, thickest toward its end
    const clumps: THREE.Matrix4[] = [];
    const rot = new THREE.Quaternion();
    for (const L of limbs) {
      for (const [k, s0] of [[5, 2.0], [4, 1.7], [3, 1.4]] as [number, number][]) {
        const s = s0 + r() * 0.8;
        rot.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28);
        const c = L[k].clone().add(new THREE.Vector3((r() - 0.5) * 0.8, 0.6 + r() * 0.5, (r() - 0.5) * 0.8));
        clumps.push(new THREE.Matrix4().compose(c, rot.clone(), new THREE.Vector3(s, s * 0.85, s)));
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const s = 2.4 + r();
      clumps.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 2.6, 13.6 + r() * 1.2, Math.sin(a) * 2.6), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.85, s)));
    }
    const canopy = new THREE.InstancedMesh(blob, canopyMaterial(shared), clumps.length);
    clumps.forEach((m4, i) => canopy.setMatrixAt(i, m4));
    void tips;
    // fairy lights strung from limb to limb, sagging between them
    const bulbs: number[] = [];
    const seeds: number[] = [];
    for (let i = 0; i < limbs.length; i++) {
      const a = limbs[i][3 + (i % 2)],
        b = limbs[(i + 1) % limbs.length][3 + ((i + 1) % 2)];
      const n = 11;
      for (let k = 1; k < n; k++) {
        const t = k / n;
        bulbs.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 1.1, a.z + (b.z - a.z) * t);
        seeds.push(r());
      }
      // and a few trailing down from each limb's end
      const e = limbs[i][5];
      for (let k = 0; k < 4; k++) {
        bulbs.push(e.x + (r() - 0.5) * 0.4, e.y - 0.3 - k * 0.45, e.z + (r() - 0.5) * 0.4);
        seeds.push(r());
      }
    }
    const bulbGeo = new THREE.BufferGeometry();
    bulbGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3));
    bulbGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    const bulbMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...shared, uPx: { value: 900 } },
      vertexShader: /* glsl */ `
        ${common}
        uniform float uPx;
        attribute float aSeed;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.65 + 0.35 * sin(uTime * (1.2 + aSeed * 2.0) + aSeed * 40.0);
          vA = tw * (0.6 + uMagic * 0.9) * exp(-length(mv.xyz) * uFogDensity * 0.4);
          gl_PointSize = uPx * 0.3 / -mv.z;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-d * d * 5.0) + 0.6 * exp(-d * d * 40.0);
          gl_FragColor = vec4(vec3(1.0, 0.78, 0.46) * a * vA, 1.0);
        }`,
    });
    const bulbPts = new THREE.Points(bulbGeo, bulbMat);
    bulbPts.frustumCulled = false;

    // gnarled vines: over the door, up the walls, along the eaves
    const vineGeos: THREE.BufferGeometry[] = [];
    const leafSpots: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
    const onWall = (i: number, u: number, v: number, off = 0.06) => {
      const { n, t } = wallFrame(i);
      const ap = COTTAGE.apothem + off;
      return new THREE.Vector3(n.x * ap + t.x * u, v, n.z * ap + t.z * u);
    };
    const addVine = (pts: THREE.Vector3[], wall: number, r0: number) => {
      const { g, curve } = tube(pts, r0, r0 * 0.35, 40, 6);
      vineGeos.push(g);
      const { n } = wallFrame(wall);
      const count = Math.round(curve.getLength() * 26);
      for (let k = 0; k < count; k++) {
        const p = curve.getPoint(r()).add(new THREE.Vector3((r() - 0.5) * 0.3, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3));
        leafSpots.push({ p, n });
      }
    };
    // the arch over the door, from both sides
    for (const side of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 9; k++) {
        const t = k / 9;
        let u: number, v: number;
        const rr = DOOR.w / 2 + 0.42;
        if (t < 0.45) {
          u = side * (rr + Math.sin(t * 20) * 0.06);
          v = (t / 0.45) * (DOOR.h - DOOR.w / 2);
        } else {
          const a = ((t - 0.45) / 0.55) * (Math.PI / 2) * 1.15;
          u = side * Math.cos(a) * rr;
          v = DOOR.h - DOOR.w / 2 + Math.sin(a) * rr;
        }
        pts.push(onWall(1, u, v, 0.14 + Math.sin(t * 9 + side) * 0.03));
      }
      addVine(pts, 1, 0.07);
    }
    // climbing the walls from the ground to the eaves
    for (const [wall, u0] of [
      [1, -2.6],
      [1, 2.65],
      [0, -1.2],
      [0, 1.9],
      [2, -0.6],
      [5, 0.8],
      [5, -1.9],
      [3, 0.2],
    ] as [number, number][]) {
      const pts: THREE.Vector3[] = [];
      let u = u0;
      for (let k = 0; k <= 7; k++) {
        const v = (k / 7) * (H + 0.05);
        u += (r() - 0.5) * 0.55;
        pts.push(onWall(wall, Math.max(-R / 2 + 0.1, Math.min(R / 2 - 0.1, u)), v, 0.05 + r() * 0.04));
      }
      addVine(pts, wall, 0.045 + r() * 0.03);
    }
    // along the eaves of the front and its neighbours
    for (const wall of [0, 1, 2]) {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 8; k++) pts.push(onWall(wall, -R / 2 + (k / 8) * R, H - 0.15 - Math.sin(k * 1.7) * 0.12, 0.1));
      addVine(pts, wall, 0.035);
    }
    const vineGeo = merge(vineGeos);
    const vineMat = barkMaterial(shared, lamps, 1);
    const oakMat = barkMaterial(shared, lamps, 2);
    const leafGeo = new THREE.PlaneGeometry(0.17, 0.17);
    const leaves = new THREE.InstancedMesh(leafGeo, leafMaterial(shared, lamps), leafSpots.length);
    const greens = ['#2f5a24', '#3e6b2a', '#4c7a31', '#2a4d22', '#5b8237'].map((c) => new THREE.Color(c));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    leafSpots.forEach((l, i) => {
      // face out from the wall, tilted and turned at random
      const look = new THREE.Matrix4().lookAt(new THREE.Vector3(), l.n.clone().add(new THREE.Vector3((r() - 0.5) * 1.2, 0.4 + r() * 0.6, (r() - 0.5) * 1.2)), new THREE.Vector3(0, 1, 0));
      q.setFromRotationMatrix(look).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (r() - 0.5) * 2.5));
      const s = 0.7 + r() * 0.8;
      m.compose(l.p, q, new THREE.Vector3(s, s, s));
      leaves.setMatrixAt(i, m);
      leaves.setColorAt(i, r() < 0.05 ? new THREE.Color(1, 0.98, 0.93) : greens[Math.floor(r() * greens.length)]);
    });

    // the chimney, on the wall to the front's left, and its smoke
    const chim = wallFrame(2);
    const chimPos = new THREE.Vector3(chim.n.x * (COTTAGE.apothem - 0.1), 0, chim.n.z * (COTTAGE.apothem - 0.1)).add(chim.t.clone().multiplyScalar(-0.9));
    const chimGeo = new THREE.BoxGeometry(1.0, 9.0, 1.0);
    chimGeo.translate(0, 4.5, 0);
    const chimMat = stoneMaterial(shared);
    const smokeMats = [0, 1, 2].map((i) => steamMaterial(shared, i * 0.31 + 0.2));
    const smokeGeo = new THREE.PlaneGeometry(2.4, 6);

    // lanterns on posts either side of the door, and the stepping stones up to it
    const lampPost = new THREE.BoxGeometry(0.13, 1.9, 0.13);
    const lampGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.36, 6);
    const capGeo = new THREE.ConeGeometry(0.21, 0.13, 6);
    capGeo.translate(0, 0.245, 0);
    const baseGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 6);
    baseGeo.translate(0, -0.18, 0);
    const lampMat = emissive(shared, WARM);
    const ap = COTTAGE.apothem;
    const lampLocal = [-1, 1].map((s) => new THREE.Vector3(s * 1.25, 0, ap + 0.75));
    lamps.uLampA.value.copy(toWorld(lampLocal[0].x, 2.05, lampLocal[0].z));
    lamps.uLampB.value.copy(toWorld(lampLocal[1].x, 2.05, lampLocal[1].z));
    const lampSprites = lampLocal.map((p) => {
      const s = glowSprite('#ffb867', 2.4);
      s.position.set(p.x, 2.05, p.z);
      return s;
    });
    const stepGeo = stoneGeometry(5);
    const stepMat = stoneMaterial(shared);
    const steps: THREE.Matrix4[] = [];
    // from the door straight back toward the end of the walk
    const back = new THREE.Vector3(PATH_JS(END_Z) - COTTAGE.door.x, 0, END_Z - COTTAGE.door.z);
    const dist = back.length();
    back.normalize();
    for (let d = 0.9; d < dist - 1; d += 0.85 + r() * 0.2) {
      const w = toWorld(0, 0, ap).add(back.clone().multiplyScalar(d)).add(new THREE.Vector3((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.2));
      const s = 0.36 + r() * 0.1;
      steps.push(new THREE.Matrix4().compose(new THREE.Vector3(w.x, 0.0, w.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(s, 0.2, s * 0.85)));
    }
    // one mesh of all the stones (their material draws plain meshes, not instances)
    const stepMesh = new THREE.Mesh(merge(steps.map((m4) => stepGeo.clone().applyMatrix4(m4))), stepMat);
    const spill = glowMaterial(shared, '#6a3e1c');
    spill.uniforms.uFall.value = 4.5;

    // stone quoins at each corner, covering where the walls meet
    const quoinGeo = new THREE.BoxGeometry(0.34, H + 0.1, 0.34);
    quoinGeo.translate(0, (H + 0.1) / 2, 0);
    const quoins = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i * Math.PI) / 3;
      return new THREE.Vector3(Math.cos(a) * (R - 0.16), 0, Math.sin(a) * (R - 0.16));
    });
    return {
      capGeo,
      baseGeo,
      oakMat,
      bulbPts,
      quoinGeo,
      quoins,
      lamps,
      wallMat,
      winMat,
      walls,
      paneGeo,
      doorGlowGeo,
      doorGlowMat,
      doorGeo,
      doorMat,
      ringGeo,
      iron,
      archGeo,
      archMat: stoneMaterial(shared),
      sillGeo,
      roofGeo,
      thatchMat,
      treeGeo,
      barkMat,
      canopy,
      vineGeo,
      vineMat,
      leaves,
      chimPos,
      chimGeo,
      chimMat,
      smokeMats,
      smokeGeo,
      lampPost,
      lampGeo,
      lampMat,
      lampLocal,
      lampSprites,
      stepMesh,
      spill,
      spillGeo: new THREE.PlaneGeometry(7, 7),
    };
  }, [shared]);

  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size, gl }) => {
    const k = entry?.current.k ?? 0;
    // the door swings in as you reach it
    const open = THREE.MathUtils.smoothstep(k, 0.32, 0.62);
    if (door.current) door.current.rotation.y = open * 1.75;
    built.doorGlowMat.uniforms.uOpen.value = open;
    built.spill.uniforms.uBoost.value = open * 1.4;
    (built.bulbPts.material as THREE.ShaderMaterial).uniforms.uPx.value = size.height * gl.getPixelRatio() / Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360) * 0.5;
    // smoke plumes turn to face you
    for (const sm of smoke.current) {
      if (!sm) continue;
      sm.getWorldPosition(tmp);
      sm.rotation.y = Math.atan2(camera.position.x - tmp.x, camera.position.z - tmp.z) - COTTAGE.yaw;
    }
  });

  const ap = COTTAGE.apothem;
  return (
    <>
    <group position={[COTTAGE.x, 0, COTTAGE.z]} rotation={[0, COTTAGE.yaw, 0]}>
      {built.walls.map((w, i) => (
        <group key={i} position={w.pos} rotation={[0, w.yaw, 0]}>
          <mesh geometry={w.g} material={built.wallMat} />
          {w.holes.map((h, j) => (
            <group key={j}>
              <mesh geometry={built.paneGeo} material={built.winMat} position={[h.x, h.y, -WALL_T * 0.55]} />
              <mesh geometry={built.sillGeo} material={built.archMat} position={[h.x, h.y - 0.04, 0.06]} />
            </group>
          ))}
          {w.kind === 'door' && (
            <>
              <mesh geometry={built.archGeo} material={built.archMat} position={[0, 0, -0.04]} />
              <mesh geometry={built.doorGlowGeo} material={built.doorGlowMat} position={[0, 0, -WALL_T - 0.6]} scale={[2.2, 1.35, 1]} />
              <group ref={door} position={[-DOOR.w / 2, 0.01, -0.28]}>
                <mesh geometry={built.doorGeo} material={built.doorMat} position={[0, 0, -0.045]} />
                <mesh geometry={built.ringGeo} material={built.iron} position={[DOOR.w - 0.22, 1.05, 0.06]} />
              </group>
            </>
          )}
        </group>
      ))}
      <mesh geometry={built.roofGeo} material={built.thatchMat} />
      <mesh geometry={built.treeGeo} material={built.barkMat} />
      <primitive object={built.canopy} />
      <primitive object={built.bulbPts} />
      <mesh geometry={built.vineGeo} material={built.vineMat} />
      <primitive object={built.leaves} />
      <mesh geometry={built.chimGeo} material={built.chimMat} position={built.chimPos} />
      {built.smokeMats.map((mat, i) => (
        <mesh
          key={i}
          ref={(r) => {
            smoke.current[i] = r;
          }}
          geometry={built.smokeGeo}
          material={mat}
          position={[built.chimPos.x + (i - 1) * 0.25, 9.0 + 2.6 + i * 1.3, built.chimPos.z]}
        />
      ))}
      {built.lampLocal.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <mesh geometry={built.lampPost} material={built.oakMat} position={[0, 0.95, 0]} />
          <mesh geometry={built.lampGeo} material={built.lampMat} position={[0, 2.05, 0]} />
          <mesh geometry={built.capGeo} material={built.iron} position={[0, 2.05, 0]} />
          <mesh geometry={built.baseGeo} material={built.iron} position={[0, 2.05, 0]} />
          <primitive object={built.lampSprites[i]} position={[0, 2.05, 0]} />
        </group>
      ))}
      <mesh geometry={built.spillGeo} material={built.spill} rotation-x={-Math.PI / 2} position={[0, 0.04, ap + 1.6]} />
      {built.quoins.map((q, i) => (
        <mesh key={`q${i}`} geometry={built.quoinGeo} material={built.oakMat} position={q} />
      ))}
    </group>
    <primitive object={built.stepMesh} />
    </>
  );
}
