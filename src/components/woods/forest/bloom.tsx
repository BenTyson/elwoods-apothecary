'use client';

// Forest V5: real three-dimensional flowers beside the trail. Each one is a stem, a
// heart and a ring of petals, built in the shader. They open as the walker comes
// near, track the light, and fold into glowing buds after dark.
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import type { LivePalette } from './palettes';
import { CLEARING, depthAt, inCreek, inFoxRun, type Shared } from './layout';
import { rng } from './textures';

/** Species: petals, petal length/width, open pitch, root and tip colours, heart. */
const SPECIES = [
  // wild rose: five broad cupped petals
  { n: 5, len: 1.0, wid: 0.95, open: 0.32, root: '#f7e3e6', tip: '#e27c9a', heart: '#e9c24a', hr: 0.24, hy: 0.6 },
  // calendula: a full ring of narrow orange petals
  { n: 16, len: 1.0, wid: 0.3, open: 0.1, root: '#e98a22', tip: '#f8c24a', heart: '#9a4f19', hr: 0.3, hy: 0.35 },
  // chamomile / ox-eye: white rays around a gold dome
  { n: 18, len: 1.0, wid: 0.22, open: 0.04, root: '#efe9dc', tip: '#ffffff', heart: '#e7b22a', hr: 0.27, hy: 0.85 },
  // echinacea: drooping rose-pink rays, a tall copper cone
  { n: 13, len: 1.1, wid: 0.3, open: -0.55, root: '#a63b6e', tip: '#ec97bd', heart: '#8b4a1c', hr: 0.33, hy: 1.35 },
  // trillium: three broad white petals
  { n: 3, len: 1.15, wid: 0.72, open: 0.22, root: '#e5ece3', tip: '#ffffff', heart: '#e6cf74', hr: 0.13, hy: 0.6 },
  // wild geranium: five rounded violet petals with dark veins
  { n: 5, len: 0.9, wid: 0.8, open: 0.12, root: '#d9c8f0', tip: '#9b74d4', heart: '#f2e2a0', hr: 0.12, hy: 0.6 },
];

interface Flower {
  x: number;
  z: number;
  h: number;
  size: number;
  sp: number;
  seed: number;
  side: number;
}

function layoutFlowers(count: number): Flower[] {
  const r = rng(5150);
  const out: Flower[] = [];
  let guard = 0;
  const cxC = PATH_JS(CLEARING.z);
  while (out.length < count && guard++ < count * 30) {
    // clumps of a single kind, more of them the deeper you go
    let cz: number, cx: number, side: number;
    if (r() < 0.18) {
      const a = r() * Math.PI * 2;
      const d = 4 + Math.sqrt(r()) * (CLEARING.r - 2);
      cx = cxC + Math.cos(a) * d;
      cz = CLEARING.z + Math.sin(a) * d * 0.85;
      if (Math.abs(cx - PATH_JS(cz)) < 1.2 && cz > CLEARING.z) continue;
      side = cx > PATH_JS(cz) ? 1 : -1;
    } else {
      cz = 6 - r() * 172;
      if (r() > 0.18 + 0.82 * Math.pow(depthAt(cz), 1.1)) continue;
      side = r() < 0.5 ? -1 : 1;
      cx = PATH_JS(cz) + side * (0.85 + Math.pow(r(), 1.5) * 2.4);
    }
    // the species drifts slowly along the trail, so stretches feel like places
    const sp = Math.floor(((Math.sin(cz * 0.09 + side) + Math.sin(cz * 0.023 + 2.0)) * 0.25 + 0.5) * SPECIES.length + r() * 1.4) % SPECIES.length;
    const n = 2 + Math.floor(r() * 5);
    for (let i = 0; i < n && out.length < count; i++) {
      const x = cx + (r() - 0.5) * 0.9;
      const z = cz + (r() - 0.5) * 0.9;
      if (Math.abs(x - PATH_JS(z)) < 0.72) continue;
      if (inCreek(x, z, 0.35) || inFoxRun(x, z, 0.1)) continue;
      const deep = depthAt(z);
      out.push({
        x,
        z,
        h: (sp === 4 || sp === 5 ? 0.5 : 0.62) + r() * 0.38,
        size: (0.085 + r() * 0.06) * (0.9 + deep * 0.35) * (sp === 4 ? 1.15 : 1),
        sp,
        seed: r(),
        side: x > PATH_JS(z) ? 1 : -1,
      });
    }
  }
  return out;
}

// Where a flower's head sits, how it faces, and how open it is right now.
const headGLSL = /* glsl */ `
  uniform float uOpen;
  attribute vec4 aF;   // x, z, stem height, seed
  attribute vec4 aG;   // species, petal fraction, size, side of the path
  vec3 headPos(out vec3 U, out float openAmt) {
    float seed = aF.w;
    vec2 wd = windAt(aF.xy, seed * 6.2831) * 0.05 * aF.z;
    vec3 head = vec3(aF.x + wd.x - aG.w * 0.06 * aF.z, aF.z, aF.y + wd.y);
    // faces turn toward the trail and the walker coming up it
    U = normalize(vec3(-aG.w * 0.5 + wd.x * 3.0, 1.0, 0.38 + wd.y * 3.0));
    float d = length(head.xz - cameraPosition.xz);
    float near = smoothstep(13.0 - seed * 4.0, 4.0 - seed * 1.5, d);
    openAmt = mix(0.12, 1.0, near) * uOpen;
    openAmt += sin(uTime * 0.7 + seed * 20.0) * 0.03 * openAmt;
    return head;
  }`;

export function Blooms({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const flowers = useMemo(() => layoutFlowers(count), [count]);

  const { petals, hearts, stems } = useMemo(() => {
    const fAttr = (rows: number[], n: number) => new THREE.InstancedBufferAttribute(new Float32Array(rows), n);
    // petals: a 4x2 strip, curved and pitched in the shader
    const pg = new THREE.PlaneGeometry(1, 1, 5, 2);
    pg.translate(0.5, 0, 0);
    const pF: number[] = [];
    const pG: number[] = [];
    for (const f of flowers) {
      const S = SPECIES[f.sp];
      for (let i = 0; i < S.n; i++) {
        pF.push(f.x, f.z, f.h, f.seed);
        pG.push(f.sp, (i + f.seed * 0.3) / S.n, f.size, f.side);
      }
    }
    const petals = new THREE.InstancedBufferGeometry();
    petals.index = pg.index;
    petals.attributes.position = pg.attributes.position;
    petals.attributes.uv = pg.attributes.uv;
    petals.setAttribute('aF', fAttr(pF, 4));
    petals.setAttribute('aG', fAttr(pG, 4));
    petals.instanceCount = pF.length / 4;

    const hg = new THREE.IcosahedronGeometry(1, 2);
    const hF: number[] = [];
    const hG: number[] = [];
    for (const f of flowers) {
      hF.push(f.x, f.z, f.h, f.seed);
      hG.push(f.sp, 0, f.size, f.side);
    }
    const hearts = new THREE.InstancedBufferGeometry();
    hearts.index = hg.index;
    hearts.attributes.position = hg.attributes.position;
    hearts.attributes.normal = hg.attributes.normal;
    hearts.setAttribute('aF', fAttr(hF, 4));
    hearts.setAttribute('aG', fAttr(hG, 4));
    hearts.instanceCount = flowers.length;

    const sg = new THREE.CylinderGeometry(1, 1, 1, 5, 6, true);
    sg.translate(0, 0.5, 0);
    const stems = new THREE.InstancedBufferGeometry();
    stems.index = sg.index;
    stems.attributes.position = sg.attributes.position;
    stems.attributes.normal = sg.attributes.normal;
    stems.setAttribute('aF', fAttr(hF, 4));
    stems.setAttribute('aG', fAttr(hG, 4));
    stems.instanceCount = flowers.length;
    return { petals, hearts, stems };
  }, [flowers]);

  const uOpen = useMemo(() => ({ value: 1 }), []);

  const petalMat = useMemo(() => {
    const roots = SPECIES.map((s) => new THREE.Color(s.root));
    const tips = SPECIES.map((s) => new THREE.Color(s.tip));
    const v3 = (c: THREE.Color) => `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`;
    const pick = (arr: string[]) =>
      arr.map((s, i) => (i < arr.length - 1 ? `sp < ${i}.5 ? ${s} : ` : s)).join('');
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...shared, uOpen },
      vertexShader: /* glsl */ `
        ${common}
        ${headGLSL}
        varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; varying float vSp; varying float vOpen; varying float vSeed;
        void main() {
          vec3 U; float openAmt;
          vec3 head = headPos(U, openAmt);
          float sp = aG.x;
          float lenK = ${pick(SPECIES.map((s) => s.len.toFixed(2)))};
          float widK = ${pick(SPECIES.map((s) => s.wid.toFixed(2)))};
          float openPitch = ${pick(SPECIES.map((s) => s.open.toFixed(2)))};
          float idx = aG.y;
          // closed petals stand up around the heart like a bud; open ones lie out
          float pitch = mix(1.38, openPitch + mod(floor(idx * 40.0), 2.0) * 0.07, openAmt);
          float yaw = idx * 6.2831 + aF.w * 6.2831;
          vec3 T = normalize(cross(U, vec3(0.0, 0.0, 1.0)));
          vec3 B = cross(T, U);
          vec3 radial = cos(yaw) * T + sin(yaw) * B;
          vec3 tang = -sin(yaw) * T + cos(yaw) * B;
          float L = aG.z * lenK;
          float W = aG.z * widK;
          float along = position.x * L;
          float across = position.y * W;
          // cupped across the width, curling gently along the length
          float lift = across * across / max(W, 1e-3) * 0.9 + position.x * position.x * L * 0.12 * (1.0 - openAmt * 0.5);
          vec3 fwd = cos(pitch) * radial + sin(pitch) * U;
          vec3 nrm = -sin(pitch) * radial + cos(pitch) * U;
          // the heart sits a little above the petal roots
          vec3 w = head + radial * aG.z * 0.08 + fwd * along + tang * across + nrm * lift;
          vN = nrm;
          vUv = uv;
          vSp = sp;
          vOpen = openAmt;
          vSeed = aF.w;
          vWorld = w;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${common}
        varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; varying float vSp; varying float vOpen; varying float vSeed;
        void main() {
          float sp = vSp;
          float u = vUv.x;
          float v = abs(vUv.y - 0.5) * 2.0;
          // petal outline: rounded, widest toward the tip for roses, slim rays for daisies
          float widest = sp < 0.5 ? 0.62 : sp < 3.5 ? 0.8 : 0.7;
          float hw = sin(3.14159 * pow(clamp(u, 0.0, 1.0), widest));
          hw = pow(hw, sp > 0.5 && sp < 3.5 ? 0.6 : 0.8);
          // a soft notch at the tip of rose and geranium petals
          float notch = (sp < 0.5 || sp > 4.5) ? smoothstep(0.18, 0.0, v) * smoothstep(0.86, 1.0, u) * 0.35 : 0.0;
          if (v > hw || u > 1.0 - notch) discard;
          vec3 root = ${pick(roots.map(v3))};
          vec3 tip = ${pick(tips.map(v3))};
          vec3 col = mix(root, tip, smoothstep(0.05, 0.85, u));
          // veins running out from the heart
          float veins = smoothstep(0.75, 1.0, sin(v * (sp > 4.5 ? 18.0 : 26.0) + u * 2.0));
          col *= 1.0 - veins * (sp > 4.5 ? 0.28 : 0.1) * (1.0 - u * 0.5);
          col *= 0.9 + 0.1 * vSeed;
          vec3 N = normalize(vN);
          vec3 V = normalize(vWorld - cameraPosition);
          float diff = abs(dot(N, uSunDir));
          vec3 lit = col * (uAmbient * 1.35 + 0.28) + col * uSunColor * diff * 0.35;
          // light through the petal when the sun is behind it
          lit += col * uSunColor * pow(max(dot(V, uSunDir), 0.0), 2.5) * 0.9;
          // folded for the night, the paler buds glow like little lanterns
          float pale = sp > 1.5 && sp < 2.5 || sp > 3.5 ? 1.0 : 0.45;
          vec3 glowCol = mix(vec3(0.55, 0.8, 1.0), vec3(0.85, 0.7, 1.0), step(4.5, sp));
          float pulse = 0.7 + 0.3 * sin(uTime * 1.3 + vSeed * 40.0);
          lit = applyFog(lit, vWorld);
          lit += glowCol * pale * uMagic * (1.0 - vOpen) * pulse * 0.55 * (0.4 + 0.6 * u);
          gl_FragColor = vec4(lit, 1.0);
        }`,
    });
  }, [shared, uOpen]);

  const heartMat = useMemo(() => {
    const hearts = SPECIES.map((s) => new THREE.Color(s.heart));
    const v3 = (c: THREE.Color) => `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`;
    const pick = (arr: string[]) =>
      arr.map((s, i) => (i < arr.length - 1 ? `sp < ${i}.5 ? ${s} : ` : s)).join('');
    return new THREE.ShaderMaterial({
      uniforms: { ...shared, uOpen },
      vertexShader: /* glsl */ `
        ${common}
        ${headGLSL}
        varying vec3 vWorld; varying vec3 vN; varying float vSp; varying vec3 vP;
        void main() {
          vec3 U; float openAmt;
          vec3 head = headPos(U, openAmt);
          float sp = aG.x;
          float hr = ${pick(SPECIES.map((s) => s.hr.toFixed(2)))};
          float hy = ${pick(SPECIES.map((s) => s.hy.toFixed(2)))};
          vec3 T = normalize(cross(U, vec3(0.0, 0.0, 1.0)));
          vec3 B = cross(T, U);
          vec3 p = position;
          p.y = p.y > 0.0 ? p.y * hy : p.y * 0.35;
          vec3 w = head + (T * p.x + U * p.y + B * p.z) * aG.z * hr;
          vN = normalize(T * normal.x + U * normal.y + B * normal.z);
          vP = position;
          vSp = sp;
          vWorld = w;
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${common}
        varying vec3 vWorld; varying vec3 vN; varying float vSp; varying vec3 vP;
        void main() {
          float sp = vSp;
          vec3 col = ${pick(hearts.map(v3))};
          // tiny florets in a spiral, the way a real flower heart is packed
          float a = atan(vP.z, vP.x);
          float r = length(vP.xz);
          float florets = smoothstep(0.3, 0.9, sin(a * 13.0 + r * 40.0) * sin(r * 34.0 - a * 8.0));
          col *= 0.75 + 0.35 * florets;
          float diff = max(dot(normalize(vN), uSunDir), 0.0);
          col = col * (uAmbient * 1.3 + 0.3) + col * uSunColor * diff * 0.4;
          gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
        }`,
    });
  }, [shared, uOpen]);

  const stemMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...shared, uOpen, uFern: { value: live.fern } },
        vertexShader: /* glsl */ `
          ${common}
          ${headGLSL}
          varying vec3 vWorld; varying float vY;
          void main() {
            vec3 U; float openAmt;
            vec3 head = headPos(U, openAmt);
            float t = position.y;
            vec3 base = vec3(aF.x, 0.0, aF.y);
            // a gentle curve from the ground up to wherever the head has swayed
            vec3 lean = vec3(head.x - base.x, 0.0, head.z - base.z);
            vec3 w = base + vec3(0.0, t * aF.z, 0.0) + lean * t * t;
            w.xz += position.xz * 0.0045;
            vY = t;
            vWorld = w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uFern;
          varying vec3 vWorld; varying float vY;
          void main() {
            vec3 col = uFern * (0.7 + 0.4 * vY) * (uAmbient * 1.4 + 0.3);
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useFrame(() => {
    // flowers fold up as night comes on
    uOpen.value = 1 - 0.82 * Math.min(1, live.stars);
  });

  return (
    <group>
      <mesh geometry={stems} material={stemMat} frustumCulled={false} />
      <mesh geometry={hearts} material={heartMat} frustumCulled={false} />
      <mesh geometry={petals} material={petalMat} frustumCulled={false} />
    </group>
  );
}

/* ------------------------------------------------------------------------ */
/* Dew-strung spider webs beside the trail, lit up when the light is behind  */
/* ------------------------------------------------------------------------ */

export function Webs({ shared, count }: { shared: Shared; count: number }) {
  const geometry = useMemo(() => {
    const r = rng(6161);
    const g = new THREE.PlaneGeometry(2, 2);
    const data: number[] = [];
    const vary: number[] = [];
    let guard = 0;
    // spaced out along the walk, so each one is a small find rather than a pattern
    const slots = Array.from({ length: count }, (_, i) => 2 - ((i + 0.2 + r() * 0.6) / count) * 160);
    for (const z0 of slots) {
      let placed = false;
      while (!placed && guard++ < 400) {
        const z = z0 + (r() - 0.5) * 6;
        if (inCreek(PATH_JS(z), z, 3)) continue;
        const side = r() < 0.5 ? -1 : 1;
        const high = r() < 0.3;
        const x = PATH_JS(z) + side * (high ? 1.8 + r() * 1.5 : 1.1 + r() * 1.2);
        const size = high ? 0.45 + r() * 0.35 : 0.22 + r() * 0.3;
        data.push(x, z, size, r());
        // aspect, roll, torn sector (start, or -1), height
        vary.push(0.72 + r() * 0.6, (r() - 0.5) * 0.9, r() < 0.55 ? r() * 6.28 : -1, high ? 2.0 + r() * 1.2 : 0.55 + r() * 0.9);
        placed = true;
      }
    }
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    ig.attributes.position = g.attributes.position;
    ig.attributes.uv = g.attributes.uv;
    ig.setAttribute('aW', new THREE.InstancedBufferAttribute(new Float32Array(data), 4));
    ig.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(vary), 4));
    ig.instanceCount = data.length / 4;
    return ig;
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { ...shared },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aW; attribute vec4 aV;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying vec4 vV;
          void main() {
            vSeed = aW.w;
            vV = aV;
            // facing back up the trail, turned a little, trembling in the breeze
            float yaw = (aW.w - 0.5) * 1.1;
            vec2 wd = windAt(aW.xy, aW.w * 6.28) * 0.05;
            vec3 right = vec3(cos(yaw), 0.0, -sin(yaw));
            vec3 p = right * position.x * aW.z * aV.x + vec3(0.0, position.y * aW.z, 0.0);
            p.z += (wd.x + wd.y) * (1.0 - abs(position.x)) * (1.0 - abs(position.y));
            vec3 w = vec3(aW.x, aV.w, aW.y) + p;
            vUv = position.xy;
            vWorld = w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying vec4 vV;
          void main() {
            // each web is its own: tilted, off-centre hub, its own frame and spacing
            float cr = cos(vV.y), sr = sin(vV.y);
            vec2 q = mat2(cr, -sr, sr, cr) * vUv;
            q += vec2(sin(vSeed * 31.0), cos(vSeed * 17.0)) * 0.12;
            float a = atan(q.y, q.x);
            float r = length(q);
            float sides = 3.0 + floor(fract(vSeed * 7.7) * 4.0);
            float edge = 0.74 + 0.16 * cos(a * sides + vSeed * 20.0) + 0.06 * sin(a * 7.0 + vSeed * 9.0);
            if (r > edge + 0.02) discard;
            float N = 12.0 + floor(fract(vSeed * 3.3) * 16.0);
            float ang = a / 6.28318 * N + vSeed * 3.0;
            float spokeD = abs(fract(ang) - 0.5) / N * 6.28318 * r;
            float sp = 0.06 + fract(vSeed * 5.1) * 0.06;
            float sag = (1.0 - abs(fract(ang) - 0.5) * 2.0) * (0.006 + fract(vSeed * 2.3) * 0.02);
            float s = (r + sag) / sp - a / 6.28318;
            float spiralD = abs(fract(s) - 0.5) * sp;
            float px = fwidth(r) * 1.1;
            float spoke = smoothstep(px, 0.0, spokeD);
            float spiral = smoothstep(px, 0.0, spiralD) * step(0.09, r) * smoothstep(edge, edge - 0.06, r);
            // some are torn: a sector with only a few loose threads left
            if (vV.z >= 0.0) {
              float da = abs(mod(a - vV.z + 3.14159, 6.28318) - 3.14159);
              float torn = smoothstep(0.75, 0.55, da);
              spiral *= 1.0 - torn * step(0.25, hash21(vec2(floor(s), 3.0)));
              spoke *= 1.0 - torn * step(0.4, r) * 0.85;
            }
            // the frame threads that hold it to the twigs
            float frameD = abs(r - edge);
            float frame = smoothstep(px * 1.4, 0.0, frameD) * 0.8;
            float hub = smoothstep(0.05, 0.0, r) * 0.5;
            float threads = max(max(max(spoke, spiral), hub), frame);
            // dew beads strung along the spiral, fewer on some webs than others
            vec2 cell = vec2(floor(s), floor(ang * 3.0));
            float beadRate = 0.6 + fract(vSeed * 9.1) * 0.3;
            float bead = step(beadRate, hash21(cell + vSeed * 13.0)) * spiral * smoothstep(0.35, 0.0, abs(fract(ang * 3.0) - 0.5));
            vec3 V = normalize(vWorld - cameraPosition);
            float back = pow(max(dot(V, uSunDir), 0.0), 3.0);
            float glint = 0.22 + back * 2.0;
            vec3 col = (uSunColor * 0.7 + uAmbient * 0.8) * (threads * 0.13 + bead * 1.0) * glint;
            col += vec3(0.35, 0.95, 0.9) * (threads * 0.1 + bead * 0.8) * uMagic;
            float dist = length(vWorld - cameraPosition);
            col *= smoothstep(16.0, 4.0, dist);
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return <mesh geometry={geometry} material={mat} frustumCulled={false} renderOrder={5} />;
}
