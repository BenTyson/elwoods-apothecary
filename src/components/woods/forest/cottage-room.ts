// The materials of the room inside the cottage: lime-plastered walls over an oak wainscot,
// a boarded ceiling, furniture (wood, coloured glass, brass, cloth, labelled drawers, pressed
// specimens in frames, tea tins, a braided rug, open books), candle flames and the fire,
// shafts of moonlight down through the cupola, the glowing threads of the Wood Wide Web, and
// the painted boards that name each wall. All lit by the room's own lights (lightGLSL's
// roomLight, chosen by where a thing is).
import * as THREE from 'three';
import { common } from './glsl';
import { type Shared } from './layout';
import { lightGLSL } from './cottage-materials';
import { FLOOR, type Lamps } from './cottage-kit';

const vert = /* glsl */ `
  varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying vec3 vLN; varying vec2 vUv; varying vec3 vC; varying float vSeed;
  void main() {
    vUv = uv; vLocal = position; vLN = normal;
    vC = vec3(1.0);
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
  }`;

/** The inside face of the walls: an oak wainscot, lime plaster above, an oak plate at the top. */
export function liningMaterial(shared: Shared, lamps: Lamps, top: number, wainscot = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps, uTop: { value: top }, uWains: { value: wainscot } },
    vertexShader: vert,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      uniform float uTop; uniform float uWains;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying vec3 vLN; varying vec2 vUv; varying vec3 vC; varying float vSeed;
      void main() {
        vec3 N = normalize(vN);
        float u = vLocal.x, v = vLocal.y - ${FLOOR.toFixed(3)};
        float n1 = sn01(vec2(u, v) * 1.7), n2 = sn01(vec2(u, v) * 7.0 + 3.0);
        // lime plaster, warm and uneven, stained with age and smoke toward the top
        float n3 = sn01(vec2(u, v) * 0.9 + 7.0);
        vec3 base = vec3(0.8, 0.71, 0.55) * (0.9 + 0.1 * n1) + vec3(0.03) * (n2 - 0.5);
        base -= vec3(0.07, 0.065, 0.05) * smoothstep(0.5, 0.95, n3);
        base *= 1.0 - 0.25 * smoothstep(uTop - 1.4, uTop, vLocal.y) * n1;
        // the wainscot: upright oak boards to a capping rail
        float wy = 0.98;
        float board = fract((u + 10.0) / 0.19);
        float g = sn01(vec2(u * 40.0, v * 2.5)) * 0.5 + sn01(vec2(u * 6.0, v * 30.0)) * 0.5;
        vec3 oak = vec3(0.3, 0.2, 0.12) * (0.72 + 0.4 * g) * (0.6 + 0.4 * smoothstep(0.0, 0.07, board));
        float wains = step(v, wy) * uWains;
        base = mix(base, oak, wains);
        base = mix(base, vec3(0.24, 0.16, 0.1) * (0.8 + 0.3 * g), step(abs(v - wy - 0.03), 0.04) * uWains);
        // the top plate
        base = mix(base, vec3(0.22, 0.15, 0.09) * (0.75 + 0.4 * g), step(uTop - 0.24, vLocal.y));
        // the deep reveal round the windows and door: worn oak
        base = mix(base, vec3(0.3, 0.21, 0.13) * (0.8 + 0.3 * n2), step(abs(vLN.z), 0.5));
        vec3 col = base * lampLight(vWorld, N);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** The ceiling: boards running up the slope, smoke-darkened toward the top. */
export function ceilingMaterial(shared: Shared, lamps: Lamps) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps },
    vertexShader: /* glsl */ `
      attribute float aS; attribute float aA;
      varying vec3 vWorld; varying vec3 vN; varying float vS; varying float vA;
      void main() {
        vS = aS; vA = aA;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      varying vec3 vWorld; varying vec3 vN; varying float vS; varying float vA;
      void main() {
        vec3 N = normalize(vN);
        float plank = floor(vA / 0.17);
        float f = fract(vA / 0.17);
        float g = sn01(vec2(plank * 3.7, vS * 4.0)) * 0.5 + sn01(vec2(vA * 30.0, vS * 1.5)) * 0.5;
        vec3 base = vec3(0.4, 0.28, 0.17) * (0.7 + 0.4 * g) * (0.85 + 0.3 * hash21(vec2(plank, 2.0)));
        base *= 0.55 + 0.45 * smoothstep(0.0, 0.08, f);
        base = mix(base, vec3(0.13, 0.1, 0.08), smoothstep(0.6, 3.0, vS) * 0.55);
        vec3 col = base * lampLight(vWorld, N);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/**
 * The furnishings, instanced, each tinted by its instance colour. The kinds:
 * 0 wood, 1 coloured glass, 2 metal, 3 matte (cloth, paper, clay, leather), 4 drawer fronts,
 * 5 pressed specimens in frames, 6 tea tins, 7 flame, 8 braided rug, 9 open pages.
 */
export function furnishMaterial(shared: Shared, lamps: Lamps, kind: number, opts: { side?: THREE.Side } = {}) {
  return new THREE.ShaderMaterial({
    side: opts.side ?? THREE.FrontSide,
    defines: { KIND: kind },
    uniforms: { ...shared, ...lamps },
    vertexShader: vert,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying vec3 vLN; varying vec2 vUv; varying vec3 vC; varying float vSeed;
      void main() {
        vec3 N = normalize(vN);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 base = vC;
        vec3 emit = vec3(0.0);
        float spec = 0.0;
        vec2 u = vUv;
        #if KIND == 0
          float g = sn01(vec2((vWorld.x + vWorld.z) * 2.5 + vSeed * 9.0, vWorld.y * 30.0)) * 0.5 + sn01(vec2(vWorld.y * 3.0 + vSeed * 5.0, (vWorld.x - vWorld.z) * 40.0)) * 0.5;
          base *= 0.72 + 0.45 * g;
          spec = 0.12;
        #elif KIND == 1
          // glass, lit through: darker where it holds something, bright at the rims
          float fres = pow(1.0 - abs(dot(N, V)), 2.0);
          float fill = step(u.y, 0.55 + vSeed * 0.3);
          base = vC * (0.3 + 0.25 * fill);
          emit = vC * (0.2 + 0.25 * fill) * (0.8 + uMagic * 0.4) + vec3(1.0, 0.86, 0.62) * fres * 0.3;
          spec = 1.0;
        #elif KIND == 2
          float fres = pow(1.0 - abs(dot(N, V)), 3.0);
          base = vC * (0.65 + 0.35 * sn01(vWorld.xy * 25.0 + vWorld.z * 7.0));
          emit = vC * fres * 0.25;
          spec = 1.3;
        #elif KIND == 3
          base *= 0.84 + 0.26 * sn01(vec2(vWorld.x + vWorld.z, vWorld.y) * 21.0 + vSeed * 9.0);
        #elif KIND == 4
          // a drawer front: a fielded panel, a brass knob, a small paper label in faded ink
          float edge = min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y));
          float g = sn01(vec2(u.x * 3.0 + vSeed * 7.0, u.y * 24.0));
          base = vC * (0.72 + 0.36 * g) * (0.55 + 0.45 * smoothstep(0.03, 0.12, edge));
          vec2 lab = (u - vec2(0.5, 0.66)) / vec2(0.27, 0.13);
          float card = step(max(abs(lab.x), abs(lab.y)), 1.0);
          vec3 paper = vec3(0.86, 0.79, 0.62) * (0.88 + 0.12 * sn01(u * 30.0 + vSeed * 4.0));
          float ink = step(0.5, sn01(vec2(u.x * 70.0 + vSeed * 50.0, 3.0))) * step(abs(lab.y), 0.28) * step(abs(lab.x), 0.78);
          base = mix(base, mix(paper, vec3(0.22, 0.12, 0.06), ink * 0.85), card);
          float knob = length((u - vec2(0.5, 0.3)) * vec2(1.4, 1.0));
          base = mix(base, vec3(0.72, 0.52, 0.24), smoothstep(0.075, 0.06, knob));
          emit += vec3(1.0, 0.8, 0.5) * smoothstep(0.03, 0.0, abs(knob - 0.035)) * 0.25;
          if (abs(vLN.z) < 0.5) base = vC * 0.6;
        #elif KIND == 5
          // a pressed specimen: an oak frame, a cream mount, a plant laid flat and faded
          float edge = min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y));
          float s = vSeed;
          float plant = 0.0;
          for (int k = 0; k < 7; k++) {
            float t = 0.2 + float(k) * 0.095;
            float sx = 0.5 + 0.06 * sin(t * 4.0 + s * 6.0);
            float side = mod(float(k), 2.0) < 1.0 ? -1.0 : 1.0;
            vec2 c = vec2(sx + side * (0.08 + 0.03 * s), t + 0.03);
            vec2 q = u - c;
            float ang = side * (0.6 + s * 0.6);
            q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * q;
            float leaf = step(length(q / vec2(0.03 + 0.025 * s, 0.07 + 0.03 * fract(s * 7.0))), 1.0);
            plant = max(plant, leaf * step(t, 0.66 + 0.14 * s));
          }
          float stemX = 0.5 + 0.06 * sin(u.y * 4.0 + s * 6.0);
          plant = max(plant, step(abs(u.x - stemX), 0.007) * step(0.14, u.y) * step(u.y, 0.82));
          // roots at the foot of some
          plant = max(plant, step(abs(u.x - 0.5 - sin(u.y * 90.0 + s * 20.0) * 0.04 * (0.2 - u.y) * 5.0), 0.005) * step(0.1, u.y) * step(u.y, 0.16) * step(0.4, s));
          vec2 fh = u - vec2(0.5 + 0.06 * sin(3.3 + s * 6.0), 0.84);
          float flower = step(length(fh), 0.045) * step(0.45, s);
          vec3 paper = vec3(0.88, 0.83, 0.7) * (0.9 + 0.1 * sn01(u * 22.0 + s * 9.0));
          vec3 pc = mix(vec3(0.36, 0.42, 0.22), vec3(0.47, 0.37, 0.22), vC.r);
          vec3 inner = mix(paper, pc * (0.8 + 0.3 * sn01(u * 40.0)), plant);
          inner = mix(inner, mix(vec3(0.62, 0.36, 0.48), vec3(0.75, 0.6, 0.3), vC.g), flower);
          // a little label, handwritten
          float lab = step(abs(u.x - 0.5), 0.2) * step(abs(u.y - 0.07), 0.018) * step(0.45, sn01(vec2(u.x * 80.0 + s * 30.0, 1.0)));
          inner = mix(inner, vec3(0.25, 0.17, 0.1), lab * 0.8);
          inner *= 1.0 - 0.3 * smoothstep(0.16, 0.08, edge);
          float g = sn01(vec2(u.x * 20.0 + u.y * 3.0, u.y * 20.0));
          vec3 frame = vec3(0.26, 0.17, 0.1) * (0.75 + 0.4 * g);
          base = mix(frame, inner, step(0.08, edge));
          if (abs(vLN.z) < 0.5) base = frame;
          spec = 0.15;
        #elif KIND == 6
          // a tea tin: coloured, with a cream label band and gold rims
          if (abs(vLN.y) > 0.5) {
            base = vC * 0.55 + vec3(0.12, 0.09, 0.04);
            spec = 0.8;
          } else {
            float band = step(abs(u.y - 0.5), 0.2);
            float rim = step(abs(abs(u.y - 0.5) - 0.24), 0.025) + step(0.95, u.y) + step(u.y, 0.04);
            vec3 lab = vec3(0.87, 0.8, 0.64);
            float ink = step(0.55, sn01(vec2(u.x * 40.0 + vSeed * 20.0, u.y * 6.0))) * step(abs(u.y - 0.52), 0.05) * step(abs(fract(u.x * 2.0) - 0.5), 0.2);
            lab = mix(lab, vC * 0.6, step(abs(u.y - 0.4), 0.02));
            lab = mix(lab, vec3(0.2, 0.12, 0.06), ink);
            base = mix(vC, lab, band);
            base = mix(base, vec3(0.75, 0.56, 0.26), clamp(rim, 0.0, 1.0));
            spec = 0.7;
          }
        #elif KIND == 7
          float fl = 0.85 + 0.15 * sin(uTime * 13.0 + vSeed * 30.0) * sin(uTime * 7.0 + vSeed * 9.0);
          gl_FragColor = vec4(vC * fl * (1.1 + uMagic * 0.3), 1.0);
          return;
        #elif KIND == 8
          // a braided rag rug, round and round
          float rr = length(vLocal.xy);
          float ring = floor(rr / 0.075);
          float a = atan(vLocal.y, vLocal.x);
          float braid = 0.75 + 0.25 * sin(a * rr * 80.0 + ring * 2.0) * sin(fract(rr / 0.075) * 3.14159);
          float h = hash21(vec2(ring, 5.0));
          vec3 c = h < 0.25 ? vec3(0.55, 0.22, 0.14) : h < 0.45 ? vec3(0.66, 0.5, 0.25) : h < 0.65 ? vec3(0.38, 0.42, 0.3) : h < 0.82 ? vec3(0.74, 0.66, 0.52) : vec3(0.36, 0.2, 0.26);
          base = c * braid * (0.55 + 0.45 * smoothstep(0.0, 0.25, fract(rr / 0.075)) * smoothstep(1.0, 0.75, fract(rr / 0.075)));
        #elif KIND == 9
          // open pages: lines of ink, and a small drawing
          vec3 paper = vec3(0.9, 0.84, 0.7) * (0.88 + 0.12 * sn01(u * 18.0 + vSeed * 3.0));
          float line = step(abs(fract(u.y * 16.0) - 0.5), 0.12) * step(0.08, u.x) * step(u.x, 0.92) * step(0.08, u.y) * step(u.y, 0.92);
          line *= step(0.4, sn01(vec2(u.x * 30.0 + floor(u.y * 16.0) * 7.0 + vSeed * 40.0, 1.0)));
          float draw = step(length((u - vec2(0.5, 0.62)) * vec2(1.0, 0.8)), 0.2);
          float sketch = draw * step(0.62, sn01(u * 34.0 + vSeed * 9.0));
          line *= 1.0 - draw * step(0.5, vSeed);
          base = mix(paper, vec3(0.22, 0.14, 0.08), max(line * 0.75, sketch * 0.55 * step(0.5, vSeed)));
          if (abs(vLN.z) < 0.5) base = vec3(0.8, 0.74, 0.6);
        #elif KIND == 10
          // rubble stone laid in courses, the mortar sooted
          vec2 pa = vec2(vWorld.z, vWorld.y), pb = vec2(vWorld.x, vWorld.y), pc = vWorld.xz;
          vec3 an = abs(N);
          vec2 p = an.y > 0.6 ? pc : (an.x > an.z ? pa : pb);
          float row = floor(p.y / 0.17);
          float px = p.x + hash21(vec2(row, 3.0)) * 1.7;
          float w = 0.26 + 0.12 * hash21(vec2(row, 9.0));
          float cell = floor(px / w);
          vec2 f = vec2(fract(px / w), fract(p.y / 0.17));
          float edge = min(min(f.x, 1.0 - f.x) * w, min(f.y, 1.0 - f.y) * 0.17);
          float h = hash21(vec2(cell, row));
          vec3 st = mix(vec3(0.42, 0.38, 0.33), vec3(0.58, 0.52, 0.44), h) * (0.8 + 0.3 * sn01(p * 9.0 + h * 7.0));
          st = mix(st, vec3(0.36, 0.3, 0.24), step(0.8, h) * 0.6);
          base = mix(vec3(0.16, 0.13, 0.1), st, smoothstep(0.006, 0.022, edge));
          base *= 1.0 - 0.35 * smoothstep(0.9, 2.6, vLocal.y * 0.0 + vWorld.y) * sn01(p * 2.0);
        #endif
        vec3 col = base * lampLight(vWorld, N);
        if (spec > 0.0) {
          // the room's lights glinting off it
          vec3 R = reflect(-V, N);
          for (int i = 0; i < 8; i++) {
            vec3 L = uIL[i].xyz - vWorld;
            float d2 = dot(L, L);
            col += uILc[i] * pow(max(dot(R, L * inversesqrt(d2 + 1e-4)), 0.0), 36.0) * spec * uIL[i].w / (1.0 + d2 * 0.35);
          }
        }
        col += emit;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** Window glass seen from inside: faint, cool, with its glazing bars. */
export function innerGlassMaterial(shared: Shared, grid: THREE.Vector2) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, uGrid: { value: grid } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform vec2 uGrid;
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vec2 g = fract(vUv * uGrid);
        float bar = step(g.x, 0.04) + step(0.96, g.x) + step(g.y, 0.025) + step(0.975, g.y);
        float frame = step(0.46, abs(vUv.x - 0.5)) + step(vUv.y, 0.03);
        float solid = clamp(bar + frame, 0.0, 1.0);
        // old glass: a little uneven, catching the warmth of the room
        vec3 glass = mix(vec3(0.05, 0.07, 0.12), vec3(0.32, 0.2, 0.1), 0.25 + 0.2 * sn01(vUv * vec2(3.0, 9.0)));
        vec3 col = mix(glass, vec3(0.16, 0.1, 0.06), solid);
        gl_FragColor = vec4(col, mix(0.22, 1.0, solid));
      }`,
  });
}

/** A shaft of moonlight, with dust turning in it. Additive; fades at its edges and ends. */
export function moonbeamMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float edge = pow(abs(dot(normalize(vN), V)), 1.6);
        float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        float dust = sn01(vec2(vUv.x * 9.0, vUv.y * 14.0 - uTime * 0.05)) * 0.5 + 0.5 * sn01(vWorld.xz * 5.0 + vWorld.y * 3.0 + uTime * 0.07);
        float motes = step(0.93, sn01(vWorld.xy * 40.0 + vec2(0.0, uTime * 0.12))) * 0.8;
        float a = edge * along * (0.06 + 0.06 * dust + motes * 0.12) * (0.6 + uMagic * 0.6);
        gl_FragColor = vec4(vec3(0.55, 0.66, 0.95) * a, 1.0);
      }`,
  });
}

/** The Wood Wide Web: pale threads from the tree's roots, pulses of light running along them. */
export function threadMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      varying vec2 vUv; varying float vSeed; varying vec3 vWorld;
      void main() { vUv = uv; vSeed = aSeed; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec2 vUv; varying float vSeed; varying vec3 vWorld;
      void main() {
        float along = vUv.x;
        float pulse = smoothstep(0.92, 1.0, fract(along * 2.5 - uTime * (0.12 + vSeed * 0.1) + vSeed * 7.0));
        float base = 0.18 + 0.1 * sin(along * 40.0 + vSeed * 30.0);
        vec3 col = mix(vec3(0.45, 0.85, 0.75), vec3(0.95, 0.85, 0.55), pulse) * (base + pulse * 1.6) * (0.55 + uMagic * 0.6);
        gl_FragColor = vec4(col * smoothstep(0.0, 0.03, along), 1.0);
      }`,
  });
}

/** Flames in the hearth: tongues of fire on crossed cards, additive. */
export function fireMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vec2 p = vUv;
        float n = sn01(vec2(p.x * 5.0 + vWorld.x * 3.0, p.y * 3.0 - uTime * 1.6)) * 0.6 + sn01(vec2(p.x * 11.0 - vWorld.z, p.y * 7.0 - uTime * 2.7)) * 0.4;
        float w = (1.0 - p.y) * 0.42 * (0.6 + 0.6 * n);
        float flame = smoothstep(w, w * 0.4, abs(p.x - 0.5 + (n - 0.5) * 0.25 * p.y)) * smoothstep(1.0, 0.25, p.y + (n - 0.5) * 0.3);
        vec3 col = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.85, 0.45), smoothstep(0.2, 0.9, flame) * (1.0 - p.y * 0.6));
        gl_FragColor = vec4(col * flame * 1.4, 1.0);
      }`,
  });
}

/** The painted boards naming each wall: an atlas of six, gold leaf on dark green. */
export function boardAtlas(names: string[]) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 224 * names.length;
  const draw = () => {
    const g = c.getContext('2d')!;
    const fam = getComputedStyle(document.body).getPropertyValue('--ff-display').trim() || 'Cormorant Garamond';
    names.forEach((name, i) => {
      const y0 = i * 224;
      const grd = g.createLinearGradient(0, y0, 0, y0 + 224);
      grd.addColorStop(0, '#20301f');
      grd.addColorStop(1, '#141f14');
      g.fillStyle = grd;
      g.fillRect(0, y0, 1024, 224);
      // the paint worn back to the wood here and there
      for (let k = 0; k < 160; k++) {
        g.fillStyle = `rgba(${90 + Math.random() * 40},${60 + Math.random() * 25},${30},${Math.random() * 0.25})`;
        g.fillRect(Math.random() * 1024, y0 + Math.random() * 224, 2 + Math.random() * 30, 1 + Math.random() * 3);
      }
      g.strokeStyle = '#c9a24e';
      g.lineWidth = 4;
      g.strokeRect(22, y0 + 22, 980, 180);
      g.lineWidth = 1.5;
      g.strokeRect(34, y0 + 34, 956, 156);
      g.fillStyle = '#e2bf6a';
      g.shadowColor = 'rgba(0,0,0,0.6)';
      g.shadowBlur = 6;
      g.font = `italic 600 ${name.length > 12 ? 92 : 118}px ${fam}, Georgia, serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, 512, y0 + 118);
      g.shadowBlur = 0;
      // little leaves either side
      for (const s of [-1, 1]) {
        const x = 512 + s * (name.length > 12 ? 410 : 360);
        g.beginPath();
        g.ellipse(x, y0 + 112, 22, 9, s * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    });
  };
  draw();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  document.fonts?.ready.then(() => {
    draw();
    tex.needsUpdate = true;
  });
  return tex;
}

export function boardMaterial(shared: Shared, lamps: Lamps, tex: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps, uMap: { value: tex } },
    vertexShader: vert,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      uniform sampler2D uMap;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying vec3 vLN; varying vec2 vUv; varying vec3 vC; varying float vSeed;
      void main() {
        vec3 N = normalize(vN);
        vec3 t = texture2D(uMap, vUv).rgb;
        float gold = smoothstep(0.35, 0.6, t.r - t.b);
        vec3 col = t * lampLight(vWorld, N) * 1.2 + vec3(1.0, 0.8, 0.45) * gold * 0.25;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}
