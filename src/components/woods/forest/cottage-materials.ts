// The cottage's materials: lime plaster and oak, thatch, leaded glass, plank doors, bark,
// leaves, lanterns. All lit by the moon and the two lanterns by the door.
import * as THREE from 'three';
import { common } from './glsl';
import { type Shared } from './layout';
import { H, R, COURSES, type Lamps } from './cottage-kit';

/* ------------------------------------------------------------------------ */
/* Materials                                                                 */
/* ------------------------------------------------------------------------ */

export const lightGLSL = /* glsl */ `
  uniform vec3 uLampA; uniform vec3 uLampB; uniform float uDoor; uniform vec3 uWash;
  // the lanterns by the door, and a broad warm wash over the front of the cottage (the
  // lanterns, the windows and the path lights together)
  vec3 lampLight(vec3 wp, vec3 N) {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      vec3 L = (i == 0 ? uLampA : uLampB) - wp;
      float d2 = dot(L, L);
      c += vec3(1.0, 0.68, 0.36) * (0.35 + 0.65 * max(dot(N, normalize(L)), 0.0)) * 2.6 / (1.0 + d2 * 0.5);
    }
    vec3 W = uWash - wp;
    c += vec3(1.0, 0.72, 0.45) * max(dot(N, normalize(W)), 0.0) * 1.15 / (1.0 + dot(W, W) * 0.045);
    return c;
  }
`;

/** The walls (or, with allStone, the chimney: rubble stone all the way up). */
export function wallMaterial(shared: Shared, lamps: Lamps, allStone = false) {
  return new THREE.ShaderMaterial({
    defines: { ALL_STONE: allStone ? 1 : 0 },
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
        #if ALL_STONE == 1
          u = vLocal.x + vLocal.z;
        #endif
        float n1 = sn01(vec2(u, v) * 2.3), n2 = sn01(vec2(u, v) * 9.0 + 4.0);
        vec3 base;
        float stoneTop = 0.95 + (n1 - 0.5) * 0.12;
        #if ALL_STONE == 1
          stoneTop = 99.0;
        #endif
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

/** The roof: old wooden shingles, split by hand, weathered silver and brown, mossy low down. */
export function thatchMaterial(shared: Shared, lamps: Lamps) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps },
    vertexShader: /* glsl */ `
      attribute float aT; attribute float aTh;
      varying vec3 vWorld; varying vec3 vN; varying float vT; varying float vTh;
      void main() {
        vT = aT; vTh = aTh;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      varying vec3 vWorld; varying vec3 vN; varying float vT; varying float vTh;
      void main() {
        vec3 N = normalize(vN);
        float t = vT;
        float across = vTh * mix(6.2, 1.8, clamp(t, 0.0, 1.0)); // metres round the roof, roughly
        float ridge = step(0.86, t);
        float underEave = step(t, 0.0);
        // rows of shingles; each row offset from the one below, each shingle its own width
        float rowF = t * ${COURSES.toFixed(1)};
        float row = floor(rowF);
        float f = fract(rowF);
        float x = across / 0.27 + hash21(vec2(row, 3.0)) * 7.0;
        float col = floor(x + sn01(vec2(row, 1.0)) * 0.6);
        float fx = fract(x);
        float id = hash21(vec2(col, row));
        // weathered: most silvered grey-brown, some darker, some a warmer new-ish cedar
        vec3 wood = mix(vec3(0.38, 0.33, 0.28), vec3(0.3, 0.22, 0.15), smoothstep(0.3, 0.7, id));
        wood = mix(wood, vec3(0.5, 0.33, 0.2), step(0.9, id));
        wood = mix(wood, vec3(0.2, 0.15, 0.11), step(id, 0.08));
        // grain running down each shingle, splits here and there
        float grain = sn01(vec2(fx * 9.0 + id * 20.0, f * 1.5 + row)) * 0.6 + sn01(vec2(fx * 30.0 + id * 9.0, f * 3.0)) * 0.4;
        wood *= 0.75 + 0.4 * grain;
        float split = step(0.985, sn01(vec2(fx * 60.0 + id * 40.0, row * 3.0))) * step(0.4, f);
        wood *= 1.0 - split * 0.6;
        // the gaps between shingles, the shadow under each row's butt end, the curled-up corners
        float gap = smoothstep(0.05, 0.0, fx) + smoothstep(0.95, 1.0, fx);
        wood *= 1.0 - 0.75 * clamp(gap, 0.0, 1.0) * (1.0 - ridge);
        wood *= mix(0.45 + 0.55 * smoothstep(0.0, 0.18, f), 1.0, ridge);
        wood *= 1.0 + 0.18 * smoothstep(0.75, 1.0, f) * (1.0 - ridge);
        // the ridge cap: boards laid round, with a row of nails
        float board = fract(across / 0.9 + 0.3);
        vec3 cap = vec3(0.28, 0.2, 0.13) * (0.75 + 0.4 * sn01(vec2(across * 2.0, t * 60.0))) * (0.7 + 0.3 * smoothstep(0.0, 0.03, board) * smoothstep(1.0, 0.97, board));
        cap *= 1.0 - 0.5 * step(0.99, sn01(vec2(across * 18.0, 2.0))) * step(abs(t - 0.88), 0.006);
        vec3 base = mix(wood, cap, ridge);
        // the fascia and soffit under the eaves: dark boards
        base = mix(base, vec3(0.2, 0.14, 0.09) * (0.7 + 0.4 * sn01(vec2(across * 3.0, t * 40.0))), underEave);
        // moss on the lower rows and in the gaps, lichen in pale spots
        float n = sn01(vec2(across * 1.2, t * 9.0)) * 0.6 + sn01(vec2(across * 4.0, t * 30.0)) * 0.4;
        float low = 1.0 - smoothstep(0.0, 0.5, t);
        float moss = smoothstep(0.52, 0.74, n + low * 0.2 + gap * 0.2 + (1.0 - f) * 0.08) * (0.35 + 0.55 * low) * (1.0 - ridge) * (1.0 - underEave);
        vec3 mossCol = mix(vec3(0.15, 0.24, 0.08), vec3(0.32, 0.42, 0.14), sn01(vec2(across, t * 4.0) * 14.0));
        base = mix(base, mossCol, moss);
        float lichen = smoothstep(0.82, 0.86, sn01(vec2(across * 7.0, t * 50.0))) * (1.0 - moss) * (1.0 - underEave);
        base = mix(base, vec3(0.62, 0.64, 0.52), lichen * 0.5);
        // snow on the roof, lying on each row, thinner where moss and the warm ridge show
        float snow = uWinter * smoothstep(0.32, 0.6, N.y + (grain - 0.5) * 0.25 - moss * 0.3 + f * 0.12) * (0.65 + 0.35 * smoothstep(0.3, 0.7, n)) * (1.0 - underEave);
        vec3 snowCol = vec3(0.9, 0.93, 0.97) * (0.92 + 0.08 * grain);
        base = mix(base, snowCol, snow);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 c = base * (uAmbient * 1.35 + 0.14) + base * uSunColor * lam * 0.45;
        c += base * lampLight(vWorld, N) * 0.9;
        // snow catches the moon
        c += snowCol * snow * vec3(0.32, 0.36, 0.5) * max(N.y, 0.0) * (0.15 + uMagic * 0.55);
        gl_FragColor = vec4(applyFog(c, vWorld), 1.0);
      }`,
  });
}

/** Warm glass: leaded diamond panes lit from inside. */
export function windowMaterial(shared: Shared) {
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
        vec3 glow = vec3(1.0, 0.68, 0.34) * (0.6 + 0.5 * smoothstep(0.9, 0.1, vUv.y)) * flick * (0.9 + uMagic * 0.6);
        glow *= 0.85 + 0.15 * sn01(vUv * 7.0);
        vec3 col = mix(glow, vec3(0.06, 0.045, 0.03), max(lead * 0.9, clamp(frame, 0.0, 1.0)));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** Plank doors and shutters; paint (with its amount in w) for old painted shutters. */
export function doorMaterial(shared: Shared, lamps: Lamps, paint = new THREE.Vector4(0, 0, 0, 0)) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps, uPaint: { value: paint } },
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
      uniform vec4 uPaint;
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
        // old paint, flaking off along the grain
        float flake = smoothstep(0.42, 0.6, grain + sn01(vec2(x * 14.0, y * 9.0)) * 0.5 - 0.25);
        base = mix(base, uPaint.rgb * (0.8 + 0.3 * grain), uPaint.w * flake * (1.0 - strap));
        // moss creeping up from the step
        base = mix(base, vec3(0.2, 0.3, 0.12), smoothstep(0.35, 0.0, y + (grain - 0.5) * 0.2) * 0.6);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.3 + 0.15) + base * uSunColor * lam * 0.4;
        col += base * lampLight(vWorld, N);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

export function barkMaterial(shared: Shared, lamps: Lamps, kind: 0 | 1 | 2 = 0) {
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
export function leafMaterial(shared: Shared, lamps: Lamps) {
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

export function canopyMaterial(shared: Shared) {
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

export function emissive(shared: Shared, color: THREE.Color) {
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
export function glowSprite(color: string, size: number) {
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
