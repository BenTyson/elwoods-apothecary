// The cottage's materials: lime plaster and oak, thatch, leaded glass, plank doors, bark,
// leaves, lanterns. All lit by the moon and the two lanterns by the door.
import * as THREE from 'three';
import { common } from './glsl';
import { type Shared } from './layout';
import { AP, CUP, EAVE_AP, EAVE_Y, EXPO, FOOT, H, ROOM_LIGHTS, type Lamps } from './cottage-kit';

/* ------------------------------------------------------------------------ */
/* Materials                                                                 */
/* ------------------------------------------------------------------------ */

const fx = (x: number) => x.toFixed(3);
export const lightGLSL = /* glsl */ `
  uniform vec3 uLampA; uniform vec3 uLampB; uniform float uDoor; uniform vec3 uWash;
  uniform vec4 uIL[${ROOM_LIGHTS}]; uniform vec3 uILc[${ROOM_LIGHTS}];
  uniform vec4 uHex; uniform vec4 uHex2;
  // 1 inside the cottage (under its ceiling, up into the cupola), 0 outside
  float cottageIn(vec3 wp) {
    vec2 d = wp.xz - uHex2.zw;
    float a = max(max(abs(dot(d, uHex.xy)), abs(dot(d, uHex.zw))), abs(dot(d, uHex2.xy)));
    float y = wp.y;
    float lim = min(${fx(AP - 0.2)}, ${fx(EAVE_AP - 0.25)} - (y - ${fx(EAVE_Y)}) / 0.62);
    float cup = y < ${fx(CUP.y1 + 0.05)} ? ${fx(CUP.ap - 0.09)} : ${fx(CUP.eaveAp - 0.2)} - (y - ${fx(CUP.eaveY)}) / 0.72;
    lim = max(lim, cup);
    return step(a, lim) * step(-0.5, y);
  }
  // the room inside: a warm, firelit fill, the lanterns and the hearth, and moonlight
  // falling down through the cupola round the tree
  vec3 roomLight(vec3 wp, vec3 N) {
    vec3 c = vec3(0.34, 0.245, 0.16) * (0.7 + 0.3 * N.y);
    for (int i = 0; i < ${ROOM_LIGHTS}; i++) {
      vec3 L = uIL[i].xyz - wp;
      float d2 = dot(L, L);
      float fi = float(i);
      float flick = 1.0 + 0.07 * sin(uTime * (6.0 + fi) + fi * 2.0) * sin(uTime * 2.7 + fi);
      c += uILc[i] * (0.22 + 0.78 * max(dot(N, L * inversesqrt(d2 + 1e-4)), 0.0)) * uIL[i].w * flick / (1.0 + d2 * 0.8);
    }
    vec2 d = wp.xz - uHex2.zw;
    float rc = length(d);
    // the fairy lights wound round the trunk warm its bark, and the floor about its roots
    c += vec3(1.0, 0.64, 0.32) * 0.55 * exp(-pow(max(rc - 1.0, 0.0), 2.0) * 2.5) * smoothstep(0.4, 1.2, wp.y) * smoothstep(3.9, 3.0, wp.y);
    c += vec3(1.0, 0.62, 0.3) * 0.3 * max(N.y, 0.0) * exp(-pow(max(rc - 1.1, 0.0), 2.0) * 1.2) * step(wp.y, 0.6);
    // and the moon comes down through the cupola, faintly, onto the crown above
    c += vec3(0.32, 0.4, 0.62) * (0.1 + max(N.y, 0.0) * 0.5) * exp(-dot(d, d) * 0.3) * (0.2 + uMagic * 0.3) * smoothstep(3.0, 4.5, wp.y);
    return c;
  }
  // the lanterns by the door, and a broad warm wash over the front of the cottage (the
  // lanterns, the windows and the path lights together); inside, the room's own light
  // how much of the sky's light reaches a point: indoors, only a little
  float skyK(vec3 wp) { return 1.0 - 0.85 * cottageIn(wp); }
  vec3 lampLight(vec3 wp, vec3 N) {
    if (cottageIn(wp) > 0.5) return roomLight(wp, N);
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
export function wallMaterial(shared: Shared, lamps: Lamps, allStone = false, top = H, foot = FOOT) {
  return new THREE.ShaderMaterial({
    defines: { ALL_STONE: allStone ? 1 : 0 },
    uniforms: { ...shared, ...lamps, uTop: { value: top }, uFoot: { value: foot } },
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
      uniform float uTop; uniform float uFoot;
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
        float stoneTop = uFoot + (n1 - 0.5) * 0.12;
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
          // hand-split cedar shakes, each row lapping the one below, gone silver and brown
          float row = floor(v / 0.19);
          float f = fract(v / 0.19);
          float x = u / 0.2 + hash21(vec2(row, 7.0)) * 5.0;
          float cI = floor(x + sn01(vec2(row, 2.0)) * 0.6);
          float fx = fract(x);
          float id = hash21(vec2(cI, row));
          vec3 cedar = mix(vec3(0.44, 0.29, 0.18), vec3(0.32, 0.21, 0.13), smoothstep(0.3, 0.75, id));
          cedar = mix(cedar, vec3(0.37, 0.35, 0.31), smoothstep(0.35, 0.8, n1) * 0.5);
          cedar = mix(cedar, vec3(0.22, 0.15, 0.1), step(id, 0.1));
          cedar = mix(cedar, vec3(0.52, 0.34, 0.2), step(0.93, id));
          float grain = sn01(vec2(fx * 8.0 + id * 17.0, f * 1.2 + row)) * 0.6 + sn01(vec2(fx * 28.0, f * 4.0 + id * 5.0)) * 0.4;
          cedar *= 0.76 + 0.38 * grain;
          float gap = smoothstep(0.06, 0.0, fx) + smoothstep(0.94, 1.0, fx);
          cedar *= 1.0 - 0.65 * clamp(gap, 0.0, 1.0);
          cedar *= 1.0 - 0.55 * smoothstep(0.78, 1.0, f); // the shadow under the row above
          cedar *= 1.0 + 0.15 * smoothstep(0.12, 0.0, f); // the butt edge catching the light
          // green creeping up from the ground, and in the damp under the eaves
          float damp = smoothstep(stoneTop + 1.1, stoneTop, v + (n2 - 0.5) * 0.5) * 0.65 + smoothstep(uTop - 0.9, uTop - 0.3, v) * 0.25;
          cedar = mix(cedar, vec3(0.2, 0.28, 0.12) * (0.8 + 0.4 * n2), damp * smoothstep(0.35, 0.75, n1 + gap * 0.3));
          // a plain oak board under the eaves
          float og = sn01(vec2(u * 30.0, v * 2.0)) * 0.5 + sn01(vec2(u * 3.0, v * 40.0)) * 0.5;
          vec3 oak = vec3(0.26, 0.18, 0.11) * (0.75 + 0.45 * og);
          base = mix(cedar, oak, step(uTop - 0.28, v) * step(v, uTop + 0.02));
        }
        // the deep reveal round the windows and door: worn oak
        float reveal = step(abs(vLN.z), 0.5) * step(v, uTop - 0.05);
        base = mix(base, vec3(0.3, 0.21, 0.13) * (0.8 + 0.3 * n2), reveal * step(stoneTop, v));
        // snow on anything flat facing up
        base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.7, 0.95, N.y) * (1.0 - cottageIn(vWorld)));
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = (base * (uAmbient * 1.3 + 0.15) + base * uSunColor * lam * 0.4) * skyK(vWorld);
        col += base * lampLight(vWorld, N);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** The roofs: old wooden shingles, split by hand, weathered silver and brown, mossy and lichened,
 *  with boards along the hips and ridges and dark boarding under the eaves. */
export function thatchMaterial(shared: Shared, lamps: Lamps) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps },
    vertexShader: /* glsl */ `
      attribute float aT; attribute float aS; attribute float aA; attribute float aHip;
      varying vec3 vWorld; varying vec3 vN; varying float vT; varying float vS; varying float vA; varying float vHip;
      void main() {
        vT = aT; vS = aS; vA = aA; vHip = aHip;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      varying vec3 vWorld; varying vec3 vN; varying float vT; varying float vS; varying float vA; varying float vHip;
      void main() {
        vec3 N = normalize(vN);
        float under = step(vT, 0.0);
        float over = step(1.005, vT);
        float cap = max(1.0 - smoothstep(0.1, 0.13, vHip), over) * (1.0 - under);
        float across = vA;
        // rows of shingles; each row offset from the one below, each shingle its own width
        float rowF = vS / ${EXPO.toFixed(2)};
        float row = floor(rowF);
        float f = fract(rowF);
        float x = across / 0.24 + hash21(vec2(row, 3.0)) * 7.0;
        float cI = floor(x + sn01(vec2(row, 1.0)) * 0.6);
        float fx = fract(x);
        float id = hash21(vec2(cI, row));
        // weathered: most a dark silvered grey-brown, some darker, some a warmer cedar
        vec3 wood = mix(vec3(0.33, 0.29, 0.25), vec3(0.25, 0.19, 0.14), smoothstep(0.3, 0.7, id));
        wood = mix(wood, vec3(0.45, 0.29, 0.18), step(0.9, id));
        wood = mix(wood, vec3(0.16, 0.13, 0.1), step(id, 0.1));
        // grain running down each shingle, splits here and there
        float grain = sn01(vec2(fx * 9.0 + id * 20.0, f * 1.5 + row)) * 0.6 + sn01(vec2(fx * 30.0 + id * 9.0, f * 3.0)) * 0.4;
        wood *= 0.75 + 0.4 * grain;
        float split = step(0.985, sn01(vec2(fx * 60.0 + id * 40.0, row * 3.0))) * step(0.4, f);
        wood *= 1.0 - split * 0.6;
        // a slipped or missing shingle now and then, the dark row beneath showing
        float lost = step(0.975, hash21(vec2(cI * 1.7, row + 11.0)));
        // the gaps between shingles, the shadow under each row's butt end
        float gap = smoothstep(0.06, 0.0, fx) + smoothstep(0.94, 1.0, fx);
        wood *= 1.0 - 0.75 * clamp(gap, 0.0, 1.0);
        wood *= 0.45 + 0.55 * smoothstep(0.0, 0.2, f);
        wood *= 1.0 + 0.16 * smoothstep(0.75, 1.0, f);
        wood = mix(wood, vec3(0.07, 0.05, 0.04), lost * smoothstep(0.1, 0.25, f) * 0.85);
        // the boards along the hips and ridges, nailed down
        float board = fract(vS / 0.9 + 0.3);
        vec3 capCol = vec3(0.24, 0.17, 0.11) * (0.75 + 0.4 * sn01(vec2(across * 2.0, vS * 30.0))) * (0.7 + 0.3 * smoothstep(0.0, 0.04, board) * smoothstep(1.0, 0.96, board));
        vec3 base = mix(wood, capCol, cap);
        // the fascia and soffit under the eaves: dark boards
        base = mix(base, vec3(0.18, 0.12, 0.08) * (0.7 + 0.4 * sn01(vec2(across * 3.0, vT * 40.0))), under);
        // moss thick on the lower rows and in the gaps, lichen in pale spots
        float n = sn01(vec2(across * 1.1, vS * 2.2)) * 0.6 + sn01(vec2(across * 4.0, vS * 8.0)) * 0.4;
        float low = 1.0 - smoothstep(0.0, 2.6, vS);
        float moss = smoothstep(0.5, 0.72, n + low * 0.22 + gap * 0.2 + (1.0 - f) * 0.08 + cap * 0.1) * (0.4 + 0.5 * low) * (1.0 - under);
        vec3 mossCol = mix(vec3(0.14, 0.23, 0.07), vec3(0.33, 0.43, 0.14), sn01(vec2(across, vS) * 6.0));
        base = mix(base, mossCol, moss);
        float lichen = smoothstep(0.82, 0.86, sn01(vec2(across * 7.0, vS * 12.0))) * (1.0 - moss) * (1.0 - under);
        base = mix(base, vec3(0.62, 0.64, 0.52), lichen * 0.5);
        // snow lying on each row, thinner where moss shows
        float snow = uWinter * smoothstep(0.32, 0.6, N.y + (grain - 0.5) * 0.25 - moss * 0.3 + f * 0.12) * (0.65 + 0.35 * smoothstep(0.3, 0.7, n)) * (1.0 - under);
        vec3 snowCol = vec3(0.9, 0.93, 0.97) * (0.92 + 0.08 * grain);
        base = mix(base, snowCol, snow);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 c = (base * (uAmbient * 1.35 + 0.14) + base * uSunColor * lam * 0.45) * skyK(vWorld);
        c += base * lampLight(vWorld, N) * 0.9;
        // snow catches the moon
        c += snowCol * snow * vec3(0.32, 0.36, 0.5) * max(N.y, 0.0) * (0.15 + uMagic * 0.55);
        gl_FragColor = vec4(applyFog(c, vWorld), 1.0);
      }`,
  });
}

/** Warm glass in many small panes, lit from inside: shelves of jars stand against the big windows. */
export function windowMaterial(shared: Shared, grid = new THREE.Vector2(3, 6), shelves = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uDoor: { value: 0 }, uGrid: { value: grid }, uShelf: { value: shelves } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform float uDoor; uniform vec2 uGrid; uniform float uShelf;
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        float flick = 0.9 + 0.1 * sin(uTime * 5.0 + vWorld.x) * sin(uTime * 2.3 + vWorld.z);
        vec3 glow = vec3(1.0, 0.68, 0.34) * (0.55 + 0.55 * smoothstep(0.95, 0.15, vUv.y)) * flick * (0.9 + uMagic * 0.6);
        glow *= 0.85 + 0.15 * sn01(vUv * 7.0);
        vec3 col = glow;
        // shelves inside, lined with jars and bottles, dark against the firelight
        if (uShelf > 0.5) {
          for (int k = 0; k < 3; k++) {
            float sy = vUv.y - (0.16 + float(k) * 0.24);
            float cx = vUv.x * 7.0 + float(k) * 3.7;
            float cell = floor(cx), fc = fract(cx);
            float h = 0.05 + 0.11 * hash21(vec2(cell, float(k)));
            float wdt = 0.18 + 0.2 * hash21(vec2(cell, float(k) + 7.0));
            float jar = step(0.0, sy) * step(sy, h) * step(abs(fc - 0.5), wdt) * step(0.3, hash21(vec2(cell, float(k) + 3.0)));
            vec3 tint = mix(vec3(0.55, 0.3, 0.1), vec3(0.3, 0.42, 0.18), hash21(vec2(cell, float(k) + 5.0)));
            col = mix(col, glow * tint * 0.9, jar * 0.75);
            col = mix(col, vec3(0.09, 0.06, 0.04), step(abs(sy + 0.006), 0.009));
          }
        }
        // the glazing bars, and the frame
        vec2 g = fract(vUv * uGrid);
        float bar = step(g.x, 0.045) + step(0.955, g.x) + step(g.y, 0.03) + step(0.97, g.y);
        float frame = step(0.46, abs(vUv.x - 0.5)) + step(vUv.y, 0.03);
        col = mix(col, vec3(0.05, 0.04, 0.03), clamp(bar + frame, 0.0, 1.0));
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
        vec3 col = (base * (uAmbient * 1.3 + 0.15) + base * uSunColor * lam * 0.4) * skyK(vWorld);
        col += base * lampLight(vWorld, N);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

export function barkMaterial(shared: Shared, lamps: Lamps, kind: 0 | 1 | 2 | 3 = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps, uHollow: { value: new THREE.Vector3(0, -10, 0) } },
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
      uniform vec3 uHollow;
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
          base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.7, 0.95, N.y) * (1.0 - cottageIn(vWorld)));
        #elif KIND == 3
          // the porch floor: worn planks, kept dry under the roof
          float plank = floor((vWorld.x + vWorld.z * 0.13) / 0.16);
          float pg = sn01(vec2(plank * 3.1, (vWorld.z - vWorld.x * 0.13) * 6.0)) * 0.5 + sn01(vec2(plank, vWorld.z * 30.0)) * 0.5;
          vec3 base = vec3(0.3, 0.2, 0.12) * (0.7 + 0.45 * pg) * (0.8 + 0.35 * hash21(vec2(plank, 4.0)));
          base *= 0.55 + 0.45 * smoothstep(0.0, 0.08, fract((vWorld.x + vWorld.z * 0.13) / 0.16));
        #else
          float furrow = sn01(vec2((vWorld.x + vWorld.z) * 7.0, vWorld.y * 0.9));
          vec3 base = vec3(0.3, 0.24, 0.19) * (0.5 + 0.6 * furrow) * (0.8 + 0.3 * f);
          base = mix(base, vec3(0.22, 0.32, 0.14), smoothstep(0.6, 0.85, f) * 0.5);
          // the great trunk itself: thick plates of old bark split by deep fissures that wander
          // up it, moss in the fissures and on its north side, pale lichen, and a hollow
          vec2 dc = vWorld.xz - uHex2.zw;
          float rc = length(dc);
          float ang = atan(dc.y, dc.x);
          // long ridges running up the trunk, wandering, splitting and joining, broken across
          // here and there into plates
          float wv = sn01(vec2(ang * 3.0, vWorld.y * 0.7)) * 2.2 + sn01(vec2(ang * 8.0, vWorld.y * 2.1)) * 0.7;
          float xs = ang * 22.0 + wv * 1.1;
          float cell = floor(xs), fx = fract(xs);
          float fw = 0.16 + 0.16 * sn01(vec2(cell * 1.7, vWorld.y * 1.4));
          float brk = smoothstep(0.035, 0.0, abs(fract(vWorld.y * 0.9 + hash21(vec2(cell, 3.0)) * 5.0) - 0.5) - 0.44) * step(0.4, hash21(vec2(cell, 9.0)));
          float fis = smoothstep(0.0, fw, fx) * smoothstep(1.0, 1.0 - fw, fx) * (1.0 - brk * 0.85);
          float ph = hash21(vec2(cell, floor(vWorld.y * 0.9 + hash21(vec2(cell, 3.0)) * 5.0)));
          vec2 bp = vec2(xs, vWorld.y * 3.0);
          vec3 plate = mix(vec3(0.2, 0.16, 0.12), vec3(0.32, 0.27, 0.22), ph) * (0.7 + 0.5 * sn01(bp * vec2(2.0, 4.0) + ph * 9.0));
          plate *= 0.55 + 0.55 * sqrt(max(sin(fx * 3.14159), 0.0)); // each ridge rounds over
          // rough and fibrous: fine splits running up, little cross-checks
          plate *= 0.6 + 0.55 * sn01(vec2(fx * 5.0 + cell * 7.0, vWorld.y * 22.0));
          plate *= 1.0 - 0.45 * step(0.8, sn01(vec2(fx * 3.0 + cell, vWorld.y * 9.0)));
          vec3 trunkB = mix(vec3(0.035, 0.025, 0.018), plate, fis);
          float moss = smoothstep(0.45, 0.75, sn01(vec2(ang * 2.0, vWorld.y * 0.9) + 4.0)) * (0.55 + 0.45 * sin(ang + 0.6)) * smoothstep(4.5, 0.5, vWorld.y);
          trunkB = mix(trunkB, vec3(0.18, 0.27, 0.08) * (0.7 + 0.5 * sn01(bp * 6.0)), clamp(moss * (1.2 - fis * 0.6), 0.0, 1.0) * 0.85);
          float lichen = step(0.82, sn01(bp * 1.3 + 2.0)) * fis;
          trunkB = mix(trunkB, vec3(0.55, 0.58, 0.45), lichen * 0.5);
          // the hollow, a little above head height, warm with something living in it
          float hq = length(vec2(length(vWorld.xz - uHollow.xz) / 0.21, (vWorld.y - uHollow.y) / 0.3));
          float hollow = smoothstep(1.0, 0.9, hq) * step(rc, 1.7);
          float lip = smoothstep(1.35, 1.0, hq) * (1.0 - hollow) * step(rc, 1.7);
          trunkB *= 1.0 + 0.35 * lip;
          trunkB = mix(trunkB, vec3(0.05, 0.03, 0.02) + vec3(0.6, 0.32, 0.12) * smoothstep(0.9, 0.0, hq) * 0.5, hollow);
          float onTrunk = smoothstep(2.2, 1.6, rc) * step(vWorld.y, 9.0);
          base = mix(base, trunkB, onTrunk);
          furrow = mix(furrow, 0.35 + 0.65 * fis, onTrunk);
          base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.55, 0.9, N.y) * 0.9 * (1.0 - cottageIn(vWorld)));
        #endif
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = (base * (uAmbient * 1.3 + 0.15) + base * uSunColor * lam * 0.4) * skyK(vWorld);
        col += base * lampLight(vWorld, N);
        #if KIND == 0
          // the moon catching the old bark, and the fairy lights strung through it
          vec3 V = normalize(cameraPosition - vWorld);
          float inK = cottageIn(vWorld);
          col += vec3(0.55, 0.62, 0.85) * pow(1.0 - max(dot(N, V), 0.0), 2.5) * (0.12 + uMagic * 0.25) * (1.0 - inK);
          // indoors, close up: deep furrows, and dark where the bark turns away
          col *= mix(1.0, (0.35 + 0.95 * furrow * furrow) * (0.55 + 0.45 * max(dot(N, V), 0.0)), inK);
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
        vec3 col = (base * (uAmbient * 1.3 + 0.12) + base * uSunColor * lam * 0.35) * skyK(vWorld);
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
