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

/** The inside face of the walls: hand-hewn logs chinked with lime, sooted high, damp and mossy low. */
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
        // hand-hewn logs laid one on another, chinked with old lime between them: each log
        // rounds away top and bottom, is adzed along its face, checked with long cracks, knotted
        float lh = 0.255;
        float wav = 0.025 * sin(u * 1.1 + floor(v / lh) * 2.3) + 0.012 * sin(u * 3.7 + floor(v / lh));
        float vv = v + wav;
        float li = floor(vv / lh);
        float lf = fract(vv / lh);
        float h1 = hash21(vec2(li, 7.0)), h2 = hash21(vec2(li, 13.0));
        // the chinking: a band of cracked lime mortar, set back in shadow under the log above
        float ch = 0.075 + 0.035 * sn01(vec2(u * 3.0, li));
        float body = smoothstep(ch * 0.5, ch, lf) * smoothstep(1.0, 1.0 - ch * 0.45, lf);
        float lfb = clamp((lf - ch * 0.75) / (1.0 - ch * 1.1), 0.0, 1.0);
        float round_ = sqrt(max(sin(lfb * 3.14159), 0.0));
        float grain = sn01(vec2(u * 3.0 + li * 17.0, lf * 22.0)) * 0.5 + sn01(vec2(u * 0.9 + li * 5.0, lf * 60.0)) * 0.5;
        float adze = sn01(vec2(u * 9.0 + li * 3.0, lf * 2.0));
        vec3 wood = mix(vec3(0.33, 0.22, 0.13), vec3(0.45, 0.33, 0.21), h1);
        wood = mix(wood, vec3(0.4, 0.36, 0.3), step(0.78, h1) * 0.55); // a silvered old log here and there
        wood *= 0.62 + 0.48 * grain;
        wood *= 0.82 + 0.3 * adze;
        // long checks running along the log, and knots
        float chk = smoothstep(0.012, 0.0, abs(lf - 0.35 - 0.3 * h2 - 0.04 * sin(u * 2.0 + li))) * step(0.35, sn01(vec2(u * 1.3, li * 7.0)));
        wood *= 1.0 - 0.7 * chk;
        vec2 kq = vec2(fract(u * 0.55 + h2) - 0.5, (lf - 0.5) * lh * 2.2);
        float knot = smoothstep(0.05, 0.015, length(kq * vec2(1.6, 1.0))) * step(0.55, hash21(vec2(floor(u * 0.55 + h2), li)));
        wood = mix(wood, vec3(0.14, 0.09, 0.05), knot * 0.85);
        // light falls on the top of each log's curve; it turns into shadow below
        wood *= 0.38 + 0.78 * round_ * (0.75 + 0.25 * (1.0 - lfb));
        vec3 chink = vec3(0.64, 0.58, 0.48) * (0.75 + 0.3 * sn01(vec2(u * 40.0, v * 40.0)));
        chink *= 0.45 + 0.55 * smoothstep(1.0, 0.0, lf) ; // in shadow under the log above
        chink = mix(chink, vec3(0.22, 0.17, 0.12), step(0.72, sn01(vec2(u * 6.0, li * 3.0))) * 0.6); // fallen out
        vec3 base = mix(chink, wood, body);
        // soot and age toward the top, damp and moss low down
        base *= 1.0 - 0.32 * smoothstep(uTop - 1.6, uTop, vLocal.y) * n1;
        base = mix(base, vec3(0.2, 0.26, 0.12), smoothstep(0.55, 0.85, n2) * smoothstep(0.5, 0.0, v) * 0.6);
        // the top plate
        base = mix(base, vec3(0.22, 0.15, 0.09) * (0.75 + 0.4 * grain), step(uTop - 0.24, vLocal.y));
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
        vec3 base = vec3(0.34, 0.24, 0.15) * (0.7 + 0.4 * g) * (0.8 + 0.4 * hash21(vec2(plank, 2.0)));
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
 * 5 pressed specimens in frames, 6 tea tins, 7 flame, 8 braided rug, 9 open pages,
 * 10 rubble stone, 11 barrel, 12 old books, 13 an old map, 14 wicker, 15 a jar of loose-leaf
 * tea, 16 burlap, 17 cloth.
 */
export function furnishMaterial(shared: Shared, lamps: Lamps, kind: number, opts: { side?: THREE.Side; plain?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    side: opts.side ?? THREE.FrontSide,
    defines: opts.plain ? { KIND: kind, PLAIN: 1 } : { KIND: kind },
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
          // an old paper label on the front of most, written in faded ink; a cork in some
          float front = abs(u.x - 0.5) * 2.0;
          #ifdef PLAIN
          float lab = 0.0;
          #else
          float lab = step(0.62, front) * step(0.2, u.y) * step(u.y, 0.44) * step(0.25, vSeed);
          #endif
          vec2 lq = vec2((1.0 - front) / 0.38, (u.y - 0.2) / 0.24);
          vec3 paper = mix(vec3(0.86, 0.79, 0.62), vec3(0.74, 0.62, 0.42), fract(vSeed * 13.0)) * (0.85 + 0.15 * sn01(u * 40.0 + vSeed));
          float border = step(min(min(lq.x, 1.0 - lq.x), min(lq.y, 1.0 - lq.y)), 0.07);
          float ink = step(abs(lq.y - 0.55), 0.09) * step(0.15, lq.x) * step(lq.x, 0.85) * step(0.4, sn01(vec2(lq.x * 22.0 + vSeed * 40.0, 2.0)));
          ink += step(abs(lq.y - 0.3), 0.05) * step(0.25, lq.x) * step(lq.x, 0.75) * 0.6;
          vec3 lc = mix(paper, vec3(0.22, 0.12, 0.06), clamp(ink + border * 0.7, 0.0, 1.0) * 0.8);
          base = mix(base, lc, lab);
          emit *= 1.0 - lab;
          #ifdef PLAIN
          float cork = 0.0;
          #else
          float cork = step(0.93, u.y) * step(0.5, fract(vSeed * 7.0));
          #endif
          base = mix(base, vec3(0.45, 0.3, 0.17) * (0.8 + 0.3 * sn01(u * 60.0)), cork);
          emit *= 1.0 - cork;
          spec *= 1.0 - max(lab, cork) * 0.8;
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
          // old fieldstone: rounded irregular stones set deep in dark lime mortar, sooted up high
          vec2 pa = vec2(vWorld.z, vWorld.y), pb = vec2(vWorld.x, vWorld.y), pc = vWorld.xz;
          vec3 an = abs(N);
          vec2 p = (an.y > 0.6 ? pc : (an.x > an.z ? pa : pb)) * vec2(7.5, 10.0);
          vec2 ip = floor(p), fp = fract(p);
          float f1 = 9.0, f2 = 9.0; vec2 id = vec2(0.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = vec2(hash21(ip + g), hash21(ip + g + 17.3)) * 0.8 + 0.1;
            float d = length(g + o - fp);
            if (d < f1) { f2 = f1; f1 = d; id = ip + g; } else if (d < f2) f2 = d;
          }
          float edge = f2 - f1;
          float h = hash21(id * 1.31);
          vec3 st = mix(vec3(0.46, 0.43, 0.38), vec3(0.62, 0.55, 0.45), h);
          st = mix(st, vec3(0.5, 0.36, 0.26), step(0.78, h) * 0.7);
          st = mix(st, vec3(0.34, 0.34, 0.33), step(h, 0.15) * 0.7);
          st *= 0.78 + 0.32 * sn01(p * 3.1 + h * 11.0) + 0.12 * sn01(p * 13.0);
          // rounded: darker toward the joints, a little lichen on some
          st *= 0.62 + 0.38 * smoothstep(0.02, 0.3, edge);
          st = mix(st, vec3(0.42, 0.45, 0.3), step(0.6, sn01(p * 1.7 + 3.0)) * step(0.55, h) * 0.35);
          base = mix(vec3(0.24, 0.2, 0.16) * (0.8 + 0.3 * sn01(p * 20.0)), st, smoothstep(0.025, 0.07, edge));
          base *= 1.0 - 0.4 * smoothstep(0.0, 0.5, vLocal.y) * (0.5 + 0.5 * sn01(p * 0.6));
        #elif KIND == 11
          // a barrel: oak staves bound with iron hoops
          float stave = fract(u.x * 22.0);
          float sh = hash21(vec2(floor(u.x * 22.0), 1.0));
          base = vec3(0.38, 0.25, 0.14) * (0.75 + 0.35 * sh) * (0.7 + 0.4 * sn01(vec2(u.x * 300.0, u.y * 4.0)));
          base *= 0.5 + 0.5 * smoothstep(0.0, 0.08, stave) * smoothstep(1.0, 0.92, stave);
          float hoop = 0.0;
          for (int k = 0; k < 4; k++) { float hy = k == 0 ? 0.12 : k == 1 ? 0.3 : k == 2 ? 0.7 : 0.88; hoop = max(hoop, step(abs(u.y - hy), 0.035)); }
          base = mix(base, vec3(0.12, 0.1, 0.09) * (0.8 + 0.4 * sn01(u * 80.0)), hoop);
          spec = hoop * 0.6;
          if (abs(vLN.y) > 0.5) base = vec3(0.32, 0.22, 0.13) * (0.7 + 0.4 * sn01(vLocal.xz * 30.0));
        #elif KIND == 12
          // an old book: a leather spine with gilt bands and a title, cloth or leather boards, the page edges
          vec3 lp = vLocal;
          if (vLN.z > 0.5) {
            float y = lp.y;
            float band = step(abs(abs(y) - 0.36), 0.025) + step(abs(abs(y) - 0.42), 0.012);
            float title = step(abs(y - 0.12), 0.1) * step(abs(lp.x), 0.3);
            float letters = title * step(0.45, sn01(vec2(lp.x * 9.0 + vSeed * 30.0, y * 14.0)));
            base = vC * (0.75 + 0.3 * sn01(vec2(lp.x, y) * 30.0 + vSeed * 7.0));
            base = mix(base, vC * 0.45, title * step(0.5, vSeed));
            base = mix(base, vec3(0.78, 0.6, 0.3), clamp(band + letters * 0.8, 0.0, 1.0));
            spec = 0.35 + clamp(band, 0.0, 1.0) * 0.8;
          } else if (vLN.z < -0.5 || abs(vLN.y) > 0.5) {
            base = vec3(0.82, 0.75, 0.6) * (0.75 + 0.25 * step(0.5, fract((abs(vLN.y) > 0.5 ? lp.z : lp.y) * 60.0)));
          } else {
            base = vC * (0.6 + 0.3 * sn01(vec2(lp.z, lp.y) * 20.0 + vSeed * 5.0));
          }
        #elif KIND == 13
          // an old map: parchment, coastlines, hatched seas, a compass rose and a border
          vec2 q = u;
          float land = fbm(q * vec2(2.6, 1.9) + vSeed * 10.0) + 0.32 * (0.42 - length((q - vec2(0.42, 0.5)) * vec2(1.0, 1.3)));
          float coast = smoothstep(0.014, 0.004, abs(land - 0.5));
          vec3 parch = vec3(0.82, 0.71, 0.5) * (0.82 + 0.18 * sn01(q * 30.0)) * (1.0 - 0.35 * smoothstep(0.3, 0.75, length(q - 0.5)));
          vec3 m = mix(parch, parch * vec3(0.9, 0.95, 0.85), step(0.5, land));
          // ripple lines off the coast, little trees inland, a dotted path
          float off = 0.5 - land;
          m = mix(m, vec3(0.35, 0.25, 0.14), step(0.0, off) * step(off, 0.09) * step(0.8, fract(off * 44.0)) * 0.55);
          vec2 tc = fract(q * vec2(26.0, 20.0)) - 0.5;
          float tree = step(0.58, land) * step(abs(tc.x), 0.32 - (tc.y + 0.5) * 0.3) * step(abs(tc.y), 0.35) * step(0.45, hash21(floor(q * vec2(26.0, 20.0))));
          m = mix(m, vec3(0.25, 0.28, 0.14), tree * 0.75);
          float path = smoothstep(0.006, 0.0, abs(q.y - 0.5 - 0.12 * sin(q.x * 9.0))) * step(0.5, fract(q.x * 40.0)) * step(0.52, land);
          m = mix(m, vec3(0.5, 0.15, 0.1), path);
          m = mix(m, vec3(0.3, 0.2, 0.1), coast * 0.8);
          vec2 cr = q - vec2(0.78, 0.26);
          float ang = atan(cr.y, cr.x);
          float rose = smoothstep(0.004, 0.0, abs(length(cr) - 0.07)) + step(length(cr), 0.08) * smoothstep(0.02, 0.0, abs(sin(ang * 4.0)) * length(cr));
          m = mix(m, vec3(0.45, 0.18, 0.12), clamp(rose, 0.0, 1.0) * 0.8);
          float bd = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y));
          m = mix(m, vec3(0.3, 0.2, 0.1), step(abs(bd - 0.035), 0.005) * 0.8);
          base = m;
        #elif KIND == 15
          // a big glass jar of loose-leaf tea: the leaf showing through the glass up to where
          // it's been filled, a kraft label tied on, a cork or a tin lid
          float fres = pow(1.0 - abs(dot(N, V)), 2.0);
          float level = 0.4 + 0.38 * fract(vSeed * 5.3);
          float full = step(u.y, level);
          vec2 lq2 = vec2(u.x * 70.0, u.y * 46.0);
          float sp = sn01(lq2) * 0.6 + sn01(lq2 * 2.7 + 3.0) * 0.4;
          float bloom = step(0.86, sn01(lq2 * 0.7 + vSeed * 30.0)) * step(0.4, fract(vSeed * 3.7)); // petals in some blends
          vec3 tea = vC * (0.15 + 1.3 * sp * sp) * (0.7 + 0.3 * smoothstep(level, level - 0.2, u.y));
          tea = mix(tea, mix(vec3(0.95, 0.85, 0.5), vec3(0.85, 0.45, 0.55), fract(vSeed * 11.0)), bloom * 0.8);
          vec3 glassC = vec3(0.07, 0.07, 0.06);
          base = mix(glassC, tea, full * 0.85);
          emit = vec3(1.0, 0.86, 0.62) * fres * 0.25 + vec3(1.0, 0.9, 0.7) * smoothstep(0.08, 0.0, abs(u.x - 0.62)) * 0.12;
          spec = 1.0;
          float front = abs(u.x - 0.5) * 2.0;
          float lab = step(0.86, front) * step(0.28, u.y) * step(u.y, 0.46);
          vec2 lq = vec2((1.0 - front) / 0.14, (u.y - 0.28) / 0.18);
          vec3 paper = vec3(0.68, 0.53, 0.34) * (0.85 + 0.15 * sn01(u * 40.0 + vSeed));
          float ink = step(abs(lq.y - 0.55), 0.1) * step(0.12, lq.x) * step(lq.x, 0.88) * step(0.38, sn01(vec2(lq.x * 18.0 + vSeed * 40.0, 2.0)));
          ink += step(abs(lq.y - 0.28), 0.05) * step(0.3, lq.x) * step(lq.x, 0.7) * 0.6;
          float twine = smoothstep(0.012, 0.0, abs(u.y - 0.6)) ;
          base = mix(base, mix(paper, vec3(0.18, 0.1, 0.05), ink * 0.85), lab);
          base = mix(base, vec3(0.6, 0.48, 0.3), twine * 0.8);
          float lid = step(0.9, u.y);
          base = mix(base, fract(vSeed * 7.0) > 0.5 ? vec3(0.45, 0.31, 0.18) * (0.8 + 0.3 * sn01(u * 60.0)) : vec3(0.28, 0.26, 0.22) * (0.8 + 0.4 * sn01(u * 20.0)), lid);
          emit *= 1.0 - max(max(lab, lid), full * 0.7);
          spec *= 1.0 - max(lab, lid) * 0.8;
        #elif KIND == 16
          // a burlap sack: a coarse weave, stencilled
          float wv = sn01(vec2(vWorld.x + vWorld.z, vWorld.y) * 160.0) * 0.5 + 0.5 * step(0.5, fract((vWorld.x + vWorld.z) * 90.0)) * step(0.5, fract(vWorld.y * 90.0));
          base = vec3(0.55, 0.42, 0.26) * (0.7 + 0.4 * wv) * (0.85 + 0.2 * sn01(vWorld.xy * 9.0));
        #elif KIND == 17
          // cloth: a fine weave, and by the garment one of plaid, stripes, a small print, denim,
          // corduroy, a cable knit or plain linen; deeper in the folds, a hem band at the bottom
          vec3 lp = vLocal;
          float pat = floor(fract(vSeed * 7.13) * 7.0);
          vec2 q = vec2(lp.x + lp.z * 0.6, lp.y);
          float weave = 0.9 + 0.1 * step(0.5, fract(q.x * 220.0)) * step(0.5, fract(q.y * 220.0)) + 0.06 * sn01(q * 90.0);
          vec3 c2 = vC.gbr * 0.7 + 0.15;
          vec3 cc = vC;
          if (pat < 1.0) {
            // plaid: two crossing bands of a second colour and a fine dark line
            float bx = step(0.62, fract(q.x * 5.0)), by = step(0.62, fract(q.y * 5.0));
            cc = mix(vC, c2, (bx + by) * 0.35);
            cc *= 1.0 - 0.35 * max(step(0.94, fract(q.x * 5.0 + 0.3)), step(0.94, fract(q.y * 5.0 + 0.3)));
          } else if (pat < 2.0) {
            cc = mix(vC, vec3(0.88, 0.84, 0.74), step(0.72, fract(q.x * 9.0)) * 0.8);
          } else if (pat < 3.0) {
            // a little floral sprig print
            vec2 g = fract(q * vec2(14.0, 12.0) + vec2(0.5 * step(0.5, fract(q.y * 6.0)), 0.0)) - 0.5;
            float f = smoothstep(0.16, 0.1, length(g));
            cc = mix(vC, mix(vec3(0.92, 0.86, 0.72), vec3(0.75, 0.3, 0.3), step(0.5, hash21(floor(q * vec2(14.0, 12.0))))), f * 0.85);
          } else if (pat < 4.0) {
            // denim: an indigo twill, faded where it wears
            cc = vec3(0.16, 0.22, 0.36) * (0.8 + 0.3 * step(0.5, fract((q.x + q.y) * 160.0))) * (0.85 + 0.4 * sn01(q * 4.0));
          } else if (pat < 5.0) {
            // corduroy wales
            cc = vC * (0.7 + 0.35 * sin(q.x * 300.0) * 0.5 + 0.15);
          } else if (pat < 6.0) {
            // a cable knit
            float cab = abs(fract(q.x * 7.0) - 0.5);
            float twist = sin(q.y * 40.0 + step(0.5, fract(q.x * 3.5)) * 3.14);
            cc = vC * (0.7 + 0.4 * smoothstep(0.1, 0.45, cab + twist * 0.08)) * (0.85 + 0.25 * step(0.5, fract(q.y * 70.0)));
          }
          base = cc * weave * (0.85 + 0.2 * sn01(q * 7.0 + vSeed * 9.0));
          // a hem band
          base *= 1.0 - 0.25 * step(lp.y, 0.035);
          // shade the folds: faces turned away darken more than plain lambert would
          base *= 0.75 + 0.35 * abs(dot(N, V));
        #elif KIND == 14
          // a wicker basket, woven over and under
          float wx = u.x * 60.0, wy = u.y * 14.0;
          float over = step(0.5, fract(floor(wx) * 0.5 + floor(wy) * 0.5));
          float weave = mix(sin(fract(wx) * 3.14159), sin(fract(wy) * 3.14159), over);
          base = vec3(0.62, 0.46, 0.27) * (0.5 + 0.55 * weave) * (0.85 + 0.2 * sn01(u * 50.0));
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
      const lines = name.split('\n');
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (lines.length > 1) {
        g.font = `italic 600 78px ${fam}, Georgia, serif`;
        g.fillText(lines[0], 512, y0 + 82, 820);
        g.font = `italic 600 64px ${fam}, Georgia, serif`;
        g.fillText(lines[1], 512, y0 + 152, 820);
      } else {
        g.font = `italic 600 ${name.length > 12 ? 92 : 118}px ${fam}, Georgia, serif`;
        g.fillText(name, 512, y0 + 118);
      }
      g.shadowBlur = 0;
      // little leaves either side
      for (const s of [-1, 1]) {
        const x = 512 + s * (lines.length > 1 ? 440 : name.length > 12 ? 410 : 360);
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

/** The botanical plates on the herbarium wall: each instance shows one plate of the atlas
 *  (its index in the instance colour's red, out of 16), in a dark, gilt-edged frame. */
export function plateMaterial(shared: Shared, lamps: Lamps, tex: THREE.Texture) {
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
        vec3 V = normalize(cameraPosition - vWorld);
        vec2 u = vUv;
        float edge = min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y));
        float idx = floor(vC.r * 16.0 + 0.5);
        vec2 cell = vec2(mod(idx, 4.0), floor(idx / 4.0));
        vec2 inner = (u - 0.075) / 0.85;
        vec3 plate = texture2D(uMap, (cell + clamp(inner, 0.0, 1.0)) / 4.0).rgb;
        plate *= 1.0 - 0.25 * smoothstep(0.12, 0.075, edge);
        float g = sn01(vec2(u.x * 30.0 + u.y * 4.0, u.y * 30.0 + vSeed * 9.0));
        vec3 frame = vec3(0.17, 0.11, 0.07) * (0.7 + 0.5 * g);
        float gilt = step(abs(edge - 0.062), 0.008) + step(edge, 0.012);
        frame = mix(frame, vec3(0.62, 0.45, 0.2) * (0.7 + 0.4 * g), clamp(gilt, 0.0, 1.0));
        vec3 base = mix(frame, plate, step(0.075, edge));
        if (abs(vLN.z) < 0.5) base = frame;
        vec3 col = base * lampLight(vWorld, N);
        // a little glass over the plate, catching the room's lights
        vec3 R = reflect(-V, N);
        for (int i = 0; i < 8; i++) {
          vec3 L = uIL[i].xyz - vWorld;
          float d2 = dot(L, L);
          col += uILc[i] * pow(max(dot(R, L * inversesqrt(d2 + 1e-4)), 0.0), 60.0) * 0.5 * uIL[i].w / (1.0 + d2 * 0.35);
        }
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** Old filament bulbs strung across the ceiling: a warm core and a soft halo, steady but for a
 *  slow breath. Points, sized by distance (uPx is set each frame from the screen and the view). */
export function bulbMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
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
        vA = 0.85 + 0.15 * sin(uTime * (0.6 + aSeed) + aSeed * 30.0);
        gl_PointSize = uPx * 0.16 / -mv.z;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = exp(-d * d * 3.5) * 0.55 + exp(-d * d * 60.0) * 1.4;
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * a * vA, 1.0);
      }`,
  });
}
