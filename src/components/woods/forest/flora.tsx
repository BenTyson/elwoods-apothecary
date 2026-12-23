'use client';

// Forest V3: pines, wildflowers, boulders and fallen logs, butterflies and a deer.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import type { LivePalette } from './palettes';
import { CLEARING, DEER_SPOTS, depthAt, inClearing, inCreek, inFoxRun, nearCottage, COTTAGE, trunkLayout, type Shared } from './layout';
export { nearDeer } from './layout';
import { FLOWER_KINDS, makeBoughTexture, makeDeerTexture, makeFlowerTexture, rng } from './textures';

/* ------------------------------------------------------------------------ */
/* Pines: stacked tiers of drooping, needled boughs                          */
/* ------------------------------------------------------------------------ */

let boughTex: THREE.Texture | null = null;

export function Pines({ live, shared, trunks }: { live: LivePalette; shared: Shared; trunks: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { tiers, boughs } = useMemo(() => {
    const r = rng(1201);
    const out: { x: number; y: number; z: number; rad: number; h: number; seed: number; core: number }[] = [];
    const bo: number[] = [];
    for (const t of trunkLayout(trunks)) {
      if (t.species !== 2) continue;
      const nearPath = t.off < 7;
      const base = nearPath ? 5.5 + r() * 2 : 2.2 + r() * 3;
      const top = t.height * (0.92 + r() * 0.06);
      const n = 7 + Math.floor(r() * 4);
      const R = (2.3 + r() * 1.6) * (nearPath ? 0.75 : 1);
      // the nearer pines get real boughs around a dark core; the far ones stay as cones
      const full = t.off < 20;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const y = base + (top - base) * Math.pow(k, 0.92);
        const rad = R * Math.pow(1 - k, 0.85) + 0.35;
        const h = ((top - base) / n) * (1.9 - k * 0.5);
        const seedT = r();
        // (under real boughs, the lowest dark core would stand on the ground like a tent)
        if (!(full && i === 0)) out.push({ x: t.x, y: y - h * 0.15, z: t.z, rad: full ? rad * 0.62 : rad, h, seed: seedT, core: full ? 1 : 0 });
        if (!full) continue;
        // two whorls of boughs per tier, the upper one shorter, overlapping like shingles
        for (let wv = 0; wv < 2; wv++) {
          const nb = Math.round((wv ? 7 : 9) + rad * (wv ? 2.2 : 3.0));
          const spin = r() * 6.283;
          for (let b = 0; b < nb; b++) {
            const ang = spin + (b / nb) * 6.283 + (r() - 0.5) * 0.5;
            const L = (rad * (0.78 + r() * 0.3) + 0.3) * (wv ? 0.72 : 1);
            const W = L * (0.55 + r() * 0.25);
            const droop = 0.14 + r() * 0.18 + (1 - k) * 0.18;
            const by = y - h * 0.15 + Math.min(h * 0.75, droop * L + 0.35) + (wv ? h * 0.4 : 0) + (r() - 0.5) * 0.25;
            const sd = r();
            const bx = t.x + Math.cos(ang) * t.radius * 0.5;
            const bz = t.z + Math.sin(ang) * t.radius * 0.5;
            bo.push(bx, by, bz, ang, L, W, droop, sd, 0);
            if (r() < 0.45) bo.push(bx, by, bz, ang + (r() - 0.5) * 0.3, L * 0.9, W * 0.7, droop * 1.2, sd, 1);
          }
        }
      }
    }
    return { tiers: out, boughs: bo };
  }, [trunks]);

  const geometry = useMemo(() => {
    const g = new THREE.ConeGeometry(1, 1, 36, 5, true);
    g.translate(0, 0.5, 0);
    return g;
  }, []);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...shared, uPine: { value: live.pine } },
        vertexShader: /* glsl */ `
          ${common}
          attribute float aCore;
          varying vec3 vWorld; varying float vH; varying float vAng; varying float vSeed; varying vec3 vN; varying float vCore;
          void main() {
            vec3 p = position;
            float h = p.y;                 // 0 at the skirt, 1 at the tip
            float ang = atan(p.z, p.x);
            float seed = fract(instanceMatrix[3].x * 0.173 + instanceMatrix[3].y * 0.31 + instanceMatrix[3].z * 0.057);
            // ragged bough tips, drooping skirt
            float jag = 0.84 + 0.14 * sin(ang * 9.0 + seed * 20.0) + 0.08 * sin(ang * 23.0 + seed * 7.0) + 0.04 * sin(ang * 41.0);
            float rim = 1.0 - h;
            p.xz *= mix(1.0, jag, rim);
            p.y -= rim * rim * 0.22 * (0.7 + 0.6 * sin(ang * 9.0 + seed * 20.0));
            vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
            vec2 wd = windAt(instanceMatrix[3].xz, seed * 6.0);
            w.xz += wd * rim * 0.12 * (instanceMatrix[3].y * 0.05 + 0.4);
            vWorld = w.xyz; vH = h; vAng = ang; vSeed = seed; vCore = aCore;
            vN = normalize(vec3(p.x, 0.55, p.z));
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uPine;
          varying vec3 vWorld; varying float vH; varying float vAng; varying float vSeed; varying vec3 vN; varying float vCore;
          void main() {
            // needles: fine streaks running down each bough
            float needles = sn01(vec2(vAng * 46.0 + vSeed * 20.0, vH * 9.0));
            // a ragged fringe of needle tips along the skirt, and gaps between boughs
            float tips = sn01(vec2(vAng * 120.0 + vSeed * 50.0, vH * 30.0));
            if (vH < 0.16 && tips > 0.35 + vH * 4.0) discard;
            if (sn01(vec2(vAng * 9.0 + vSeed * 13.0, vH * 2.5)) > 0.8 && vH < 0.55 && tips > 0.45) discard;
            float clumps = sn01(vec2(vAng * 6.0 + vSeed * 9.0, vH * 3.0));
            float shade = 0.45 + 0.4 * needles + 0.25 * clumps;
            shade *= mix(0.55, 1.08, smoothstep(0.0, 0.7, vH)); // dark under the skirt
            // the shaded heart of a tree with real boughs: dark and soft, no bright streaks
            shade = mix(shade, 0.42 + 0.12 * clumps, vCore * 0.75) * (1.0 - vCore * 0.35);
            vec3 col = uPine * shade;
            float ndl = max(dot(vN, normalize(uSunDir + vec3(0.0, 0.3, 0.0))), 0.0);
            col *= uAmbient * 1.35 + 0.28 + uSunColor * ndl * 0.35;
            vec3 V = normalize(vWorld - cameraPosition);
            col += uSunColor * uPine * pow(max(dot(V, uSunDir), 0.0), 3.0) * (1.0 - vH) * 0.6 * (1.0 - vCore * 0.7);
            // snow resting on the upper face of each tier
            float snow = uWinter * smoothstep(0.35, 0.75, vH + clumps * 0.35 - 0.2) * smoothstep(0.55, 0.85, needles * 0.5 + clumps * 0.6);
            col = mix(col, vec3(0.86, 0.9, 0.95) * (uAmbient * 0.85 + 0.4), snow * 0.75 * (1.0 - vCore * 0.5));
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const core = new Float32Array(tiers.length);
    tiers.forEach((t, i) => {
      q.setFromAxisAngle(up, t.seed * Math.PI * 2);
      m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.rad, t.h, t.rad));
      mesh.setMatrixAt(i, m);
      core[i] = t.core;
    });
    geometry.setAttribute('aCore', new THREE.InstancedBufferAttribute(core, 1));
    mesh.count = tiers.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [tiers, geometry]);

  return (
    <>
      <instancedMesh ref={ref} args={[geometry, mat, Math.max(1, tiers.length)]} frustumCulled={false} />
      <Boughs live={live} shared={shared} data={boughs} />
    </>
  );
}

/** Fir boughs: a flat spray and a tilted one crossed under it, bending down toward the tip. */
function Boughs({ live, shared, data }: { live: LivePalette; shared: Shared; data: number[] }) {
  const tex = useMemo(() => (boughTex ??= makeBoughTexture()), []);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 4, 1);
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    ig.attributes.position = g.attributes.position;
    const n = data.length / 9;
    const a = new Float32Array(n * 4);
    const b = new Float32Array(n * 4);
    const k = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 4; j++) {
        a[i * 4 + j] = data[i * 9 + j];
        b[i * 4 + j] = data[i * 9 + 4 + j];
      }
      k[i] = data[i * 9 + 8];
    }
    ig.setAttribute('aBase', new THREE.InstancedBufferAttribute(a, 4));
    ig.setAttribute('aShape', new THREE.InstancedBufferAttribute(b, 4));
    ig.setAttribute('aKind', new THREE.InstancedBufferAttribute(k, 1));
    ig.instanceCount = n;
    return ig;
  }, [data]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...shared, uPine: { value: live.pine }, uTex: { value: tex } },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aBase; attribute vec4 aShape; attribute float aKind;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying float vAbove; varying float vKind;
          void main() {
            float u = position.x + 0.5;
            float v = position.y;
            float L = aShape.x, W = aShape.y, droop = aShape.z, seed = aShape.w;
            vec3 lp;
            float sag = droop * L * u * u - 0.05 * L * u * u * u * u;
            if (aKind < 0.5) {
              lp = vec3(u * L, -sag - v * v * W * 0.45, v * W);
              float roll = (seed - 0.5) * 0.7;
              lp.yz = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * lp.yz;
            }
            else lp = vec3(u * L, -sag + v * W * 0.5 - W * 0.08, v * W * 0.35);
            float c = cos(aBase.w), s = sin(aBase.w);
            vec3 w = aBase.xyz + vec3(lp.x * c - lp.z * s, lp.y, lp.x * s + lp.z * c);
            vec2 wd = windAt(aBase.xz, seed * 6.2831);
            w.xz += wd * u * u * (0.18 + aBase.y * 0.006);
            w.y += wd.x * u * u * 0.08;
            vUv = vec2(u, v + 0.5);
            vWorld = w;
            vSeed = seed;
            vKind = aKind;
            vAbove = clamp((cameraPosition.y - w.y) * 0.6 + 0.5, 0.0, 1.0);
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uPine; uniform sampler2D uTex;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying float vAbove; varying float vKind;
          void main() {
            vec4 t = texture2D(uTex, vUv);
            if (t.a < 0.42) discard;
            float lit = t.r;
            vec3 col = uPine * (0.32 + 1.0 * lit) * (0.86 + 0.28 * fract(vSeed * 7.31));
            col *= vec3(1.0 + (t.g - 0.5) * 0.14, 1.0, 1.0 - (t.g - 0.5) * 0.2);
            // fresh growth at the tips, a softer, brighter green
            col = mix(col, uPine * vec3(1.45, 1.85, 1.15) * (0.7 + 0.5 * lit), t.b * 0.65);
            // the underside and the heart of the bough are in shade
            col *= mix(0.68, 1.0, vAbove * (1.0 - vKind * 0.4));
            col *= 0.5 + 0.5 * smoothstep(0.05, 0.55, vUv.x);
            col *= uAmbient * 1.35 + 0.3 + uSunColor * 0.32 * clamp(uSunDir.y + 0.2, 0.0, 1.0) * lit;
            vec3 V = normalize(vWorld - cameraPosition);
            col += uSunColor * uPine * vec3(1.2, 1.3, 0.8) * pow(max(dot(V, uSunDir), 0.0), 3.0) * 0.8 * lit * smoothstep(0.3, 0.9, vUv.x);
            float snow = uWinter * smoothstep(0.45, 0.8, lit) * (1.0 - vKind) * 0.7;
            col = mix(col, vec3(0.86, 0.9, 0.95) * (uAmbient * 0.85 + 0.4), snow);
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return <mesh geometry={geometry} material={mat} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ */
/* Wildflowers: sparse at the treeline, a meadow by the clearing             */
/* ------------------------------------------------------------------------ */

export function Flowers({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const tex = useMemo(() => makeFlowerTexture(), []);
  const geometry = useMemo(() => {
    const P: number[] = [];
    const U: number[] = [];
    const I: number[] = [];
    for (let k = 0; k < 2; k++) {
      const a = (k / 2) * Math.PI + 0.4;
      const cx = Math.cos(a) * 0.5,
        cz = Math.sin(a) * 0.5;
      const o = P.length / 3;
      P.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz);
      U.push(0, 0, 1, 0, 1, 1, 0, 1);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const r = rng(2024);
    const data: number[] = [];
    let guard = 0;
    const cx = PATH_JS(CLEARING.z);
    while (data.length / 4 < count && guard++ < count * 20) {
      let x: number, z: number;
      if (r() < 0.22) {
        // the meadow in the clearing
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * (CLEARING.r + 4);
        x = cx + Math.cos(a) * d;
        z = CLEARING.z + Math.sin(a) * d / 0.85;
        if (Math.abs(x - PATH_JS(z)) < 0.9 && z > CLEARING.z) continue;
      } else {
        z = 10 - r() * 190;
        // more flowers the deeper you go
        if (r() > 0.12 + 0.88 * Math.pow(depthAt(z), 1.3)) continue;
        const side = r() < 0.5 ? -1 : 1;
        const off = 0.95 + Math.pow(r(), 1.7) * 18;
        x = PATH_JS(z) + side * off;
      }
      if (inCreek(x, z, 0.3) || nearCottage(x, z, 0.2)) continue;
      // drifts: flowers grow in clumps of one kind
      let kind = Math.floor(((Math.sin(x * 0.21) + Math.sin(z * 0.17 + 1.3)) * 0.25 + 0.5) * FLOWER_KINDS + (Math.sin(z * 0.031) * 0.5 + 0.5) * 5 + r() * 1.4) % FLOWER_KINDS;
      // in front of the cottage, a cottage garden: mostly low and mixed rather than tall
      // drifts of spikes (lupine, foxglove, fireweed, lavender) hiding the front of it
      if (Math.hypot(x - COTTAGE.door.x, z - COTTAGE.door.z) < 16 && [1, 4, 6, 9].includes(kind) && r() < 0.85) kind = [0, 2, 3, 5, 7, 8, 10, 11, 2, 7][Math.floor(r() * 10)];
      const s = (0.38 + r() * 0.42) * (0.85 + 0.5 * depthAt(z));
      data.push(x, z, s, kind + r() * 0.99);
    }
    const ig = new THREE.InstancedBufferGeometry();
    ig.setIndex(I);
    ig.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    ig.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    ig.setAttribute('aData', new THREE.InstancedBufferAttribute(new Float32Array(data), 4));
    ig.instanceCount = data.length / 4;
    return ig;
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...shared, uTex: { value: tex }, uGlow: { value: 0 } },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aData;
          varying vec2 vUv; varying vec3 vWorld; varying float vKind; varying float vSeed;
          void main() {
            float kind = floor(aData.w);
            vSeed = fract(aData.w);
            float col4 = mod(kind, 4.0);
            float row = floor(kind / 4.0);
            vUv = vec2((uv.x * 0.96 + 0.02 + col4) / 4.0, (uv.y * 0.97 + 0.015 + (2.0 - row)) / 3.0);
            vKind = kind;
            float rot = vSeed * 6.2831;
            vec3 p = position;
            p.xz = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * p.xz;
            p *= aData.z;
            if (kind == 4.0 || kind == 6.0) p.y *= 1.5;
            vec3 w = vec3(aData.x, 0.0, aData.y) + p;
            vec2 wd = windAt(vec2(aData.x, aData.y), vSeed * 6.2831);
            w.xz += wd * 0.1 * uv.y * uv.y * aData.z;
            vWorld = w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform sampler2D uTex; uniform float uGlow;
          varying vec2 vUv; varying vec3 vWorld; varying float vKind; varying float vSeed;
          void main() {
            vec4 t = texture2D(uTex, vUv);
            if (t.a < 0.5) discard;
            vec3 base = t.rgb;
            float petal = max(step(0.1, max(base.r, base.b) - base.g), step(0.78, min(base.r, min(base.g, base.b))));
            vec3 col = base * (uAmbient * 1.45 + 0.35);
            vec3 V = normalize(vWorld - cameraPosition);
            col += uSunColor * base * pow(max(dot(V, uSunDir), 0.0), 3.0) * 0.8;
            vec3 fogged = applyFog(col, vWorld);
            // at night the blue bells and white stars glow softly
            // bluebells, forget-me-nots, daisies and yarrow
            float k = vKind;
            float blue = (abs(k - 3.0) < 0.5 || abs(k - 11.0) < 0.5) ? 1.0 : 0.0;
            float white = (k < 0.5 || abs(k - 5.0) < 0.5) ? 0.6 : 0.0;
            float glows = (blue + white) * petal;
            vec3 glowCol = mix(vec3(0.5, 0.75, 1.0), vec3(0.75, 0.95, 1.0), step(0.5, white));
            float pulse = 0.75 + 0.25 * sin(uTime * 1.1 + vSeed * 30.0);
            fogged = mix(fogged, glowCol * 1.15 * pulse, glows * uGlow * 0.85);
            gl_FragColor = vec4(fogged, 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  useFrame(() => {
    mat.uniforms.uGlow.value = live.mushrooms;
  });
  return <mesh geometry={geometry} material={mat} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ */
/* Boulders and fallen logs, softened with moss                              */
/* ------------------------------------------------------------------------ */

export function Stones({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const rocks = useRef<THREE.InstancedMesh>(null);
  const logs = useRef<THREE.InstancedMesh>(null);
  const rockGeo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 3);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n =
        1 +
        0.18 * Math.sin(v.x * 3.1 + v.y * 1.7) * Math.cos(v.z * 2.3) +
        0.08 * Math.sin(v.x * 7.3 + v.z * 5.1) +
        0.05 * Math.cos(v.y * 9.0 + v.x * 4.0);
      v.multiplyScalar(n);
      if (v.y < -0.2) v.y = -0.2 + (v.y + 0.2) * 0.3;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const logGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 12, 6, false);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);

  const { rockM, logM } = useMemo(() => {
    const r = rng(777);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const rockM: THREE.Matrix4[] = [];
    const logM: THREE.Matrix4[] = [];
    let guard = 0;
    while (rockM.length < count && guard++ < count * 20) {
      const z = 8 - r() * 200;
      const side = r() < 0.5 ? -1 : 1;
      const s = 0.25 + Math.pow(r(), 2.2) * 1.8;
      const off = 1.6 + s * 1.1 + Math.pow(r(), 1.4) * 30;
      const x = PATH_JS(z) + side * off;
      if (inClearing(x, z, 1) && r() < 0.7) continue;
      if (inCreek(x, z, s * 1.3 + 0.3) || inFoxRun(x, z, s * 1.3)) continue;
      e.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, s * 0.12, z), q, new THREE.Vector3(s * (1 + r() * 0.6), s * (0.5 + r() * 0.4), s * (1 + r() * 0.5)));
      rockM.push(m.clone());
    }
    guard = 0;
    const logCount = Math.round(count * 0.3);
    while (logM.length < logCount && guard++ < logCount * 30) {
      const z = 6 - r() * 200;
      const side = r() < 0.5 ? -1 : 1;
      const len = 3 + r() * 6;
      const rad = 0.18 + r() * 0.3;
      const off = 2.6 + len * 0.5 + Math.pow(r(), 1.3) * 26;
      const x = PATH_JS(z) + side * off;
      if (inClearing(x, z, 3)) continue;
      if (inCreek(x, z, len * 0.55 + 1) || inFoxRun(x, z, len * 0.55)) continue;
      // lie mostly along the trail so they never block it
      const yaw = (r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : Math.PI / 2) * (off > 9 ? 1 : 0);
      e.set(0, yaw, (r() - 0.5) * 0.08);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, rad * 0.7, z), q, new THREE.Vector3(len, rad, rad));
      logM.push(m.clone());
    }
    return { rockM, logM };
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...shared, uMoss: { value: live.moss }, uTrunk: { value: live.trunk }, uIsLog: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
          void main() {
            vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vWorld = w.xyz; vLocal = position;
            vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uMoss; uniform vec3 uTrunk; uniform float uIsLog;
          varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
          void main() {
            float n = sn01(vWorld.xz * 2.2 + vWorld.y * 3.0);
            float f = sn01(vWorld.xz * 9.0 + vWorld.y * 7.0);
            vec3 stone = vec3(0.5, 0.5, 0.47) * (0.7 + 0.35 * n) * (0.9 + 0.2 * f);
            stone = mix(stone, vec3(0.62, 0.64, 0.5), smoothstep(0.7, 0.85, f) * 0.4); // lichen
            float ring = abs(sin(length(vLocal.yz) * 40.0));
            vec3 wood = uTrunk * (0.75 + 0.4 * abs(sin(vLocal.x * 30.0 + n * 6.0)) * 0.6 + 0.2 * f);
            float endcap = step(0.98, abs(vLocal.x * 2.0));
            wood = mix(wood, vec3(0.55, 0.42, 0.3) * (0.7 + 0.3 * ring), endcap);
            vec3 base = mix(stone, wood, uIsLog);
            // moss on the tops and the shaded sides
            float up = vN.y;
            float moss = smoothstep(0.15, 0.6, up + (n - 0.5) * 0.6);
            base = mix(base, uMoss * (0.75 + 0.5 * f), moss * 0.85);
            float snow = uWinter * smoothstep(0.55, 0.85, up + (f - 0.5) * 0.4);
            base = mix(base, vec3(0.86, 0.9, 0.95), snow * 0.8);
            float ndl = max(dot(vN, uSunDir), 0.0);
            vec3 col = base * (uAmbient * 1.4 + 0.18 + uSunColor * ndl * 0.35);
            col *= 0.75 + 0.25 * smoothstep(-0.4, 0.4, up); // contact shade underneath
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const logMat = useMemo(() => {
    const m2 = mat.clone();
    m2.uniforms = { ...mat.uniforms, uIsLog: { value: 1 } };
    return m2;
  }, [mat]);

  useEffect(() => {
    rockM.forEach((m, i) => rocks.current?.setMatrixAt(i, m));
    logM.forEach((m, i) => logs.current?.setMatrixAt(i, m));
    if (rocks.current) {
      rocks.current.count = rockM.length;
      rocks.current.instanceMatrix.needsUpdate = true;
    }
    if (logs.current) {
      logs.current.count = logM.length;
      logs.current.instanceMatrix.needsUpdate = true;
    }
  }, [rockM, logM]);

  return (
    <>
      <instancedMesh ref={rocks} args={[rockGeo, mat, Math.max(1, rockM.length)]} frustumCulled={false} />
      <instancedMesh ref={logs} args={[logGeo, logMat, Math.max(1, logM.length)]} frustumCulled={false} />
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Butterflies, drawn to the flowers deeper in                                */
/* ------------------------------------------------------------------------ */

export function Butterflies({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const geometry = useMemo(() => {
    // two wings hinged on the body axis (local z)
    const P = [0, 0, -0.5, 1, 0, -0.5, 1, 0, 0.5, 0, 0, 0.5, 0, 0, -0.5, -1, 0, -0.5, -1, 0, 0.5, 0, 0, 0.5];
    const U = [0.5, 0, 1, 0, 1, 1, 0.5, 1, 0.5, 0, 0, 0, 0, 1, 0.5, 1];
    const I = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7];
    const r = rng(616);
    const data: number[] = [];
    let guard = 0;
    while (data.length / 4 < count && guard++ < count * 40) {
      const z = 4 - r() * 190;
      if (r() > 0.15 + 0.85 * depthAt(z)) continue;
      const side = r() < 0.5 ? -1 : 1;
      const x = PATH_JS(z) + side * (1.2 + r() * 9);
      data.push(x, z, 0.6 + r() * 1.4, Math.floor(r() * 3) + r() * 0.99);
    }
    const ig = new THREE.InstancedBufferGeometry();
    ig.setIndex(I);
    ig.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    ig.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    ig.setAttribute('aData', new THREE.InstancedBufferAttribute(new Float32Array(data), 4));
    ig.instanceCount = data.length / 4;
    return ig;
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: { ...shared, uAmount: { value: 0 } },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aData;
          varying vec2 vUv; varying float vKind; varying vec3 vWorld; varying float vSide;
          void main() {
            vUv = uv;
            vKind = floor(aData.w);
            float sd = fract(aData.w) * 50.0;
            float t = uTime * (0.35 + fract(sd) * 0.25) + sd;
            // a lazy figure-of-eight around its flower patch, rising and dipping
            vec3 c = vec3(aData.x + sin(t) * 1.6, aData.z + sin(t * 2.3) * 0.25 + sin(t * 5.1) * 0.08, aData.y + sin(t * 2.0) * 0.9);
            vec3 vel = normalize(vec3(cos(t) * 1.6, 0.0, cos(t * 2.0) * 1.8) + 0.0001);
            float flap = sin(uTime * 13.0 + sd * 3.0) * 1.05 + 0.25;
            vec3 p = position;
            vSide = sign(p.x);
            float ax = abs(p.x);
            vec3 local = vec3(sign(p.x) * ax * cos(flap), ax * sin(flap), p.z);
            local *= 0.17;
            float yaw = atan(vel.x, vel.z);
            local.xz = mat2(cos(yaw), sin(yaw), -sin(yaw), cos(yaw)) * local.xz;
            vec3 w = c + local;
            vWorld = w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform float uAmount;
          varying vec2 vUv; varying float vKind; varying vec3 vWorld; varying float vSide;
          void main() {
            // wing outline: a broad forewing and a rounder hindwing
            vec2 q = vec2(abs(vUv.x - 0.5) * 2.0, vUv.y);
            float fore = length((q - vec2(0.55, 0.68)) / vec2(0.5, 0.36));
            float hind = length((q - vec2(0.42, 0.28)) / vec2(0.38, 0.3));
            float wing = min(fore, hind);
            if (wing > 1.0 || q.x < 0.04) discard;
            vec3 a = vKind < 0.5 ? vec3(0.95, 0.55, 0.12) : vKind < 1.5 ? vec3(0.35, 0.62, 0.98) : vec3(0.98, 0.92, 0.62);
            vec3 col = mix(a, vec3(0.08, 0.06, 0.05), smoothstep(0.72, 0.9, wing));
            col = mix(col, vec3(0.97), step(0.9, sin(q.x * 30.0) * sin(q.y * 26.0)) * smoothstep(0.75, 0.9, wing));
            col *= uAmbient * 1.3 + 0.45;
            vec3 V = normalize(vWorld - cameraPosition);
            col += uSunColor * a * pow(max(dot(V, uSunDir), 0.0), 2.0) * 0.6;
            gl_FragColor = vec4(applyFog(col, vWorld), uAmount);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  useFrame(() => {
    mat.uniforms.uAmount.value = Math.max(0, 1 - live.fireflies * 1.4) * (1 - shared.uWinter.value * 0.2);
  });
  return <mesh geometry={geometry} material={mat} frustumCulled={false} renderOrder={3} />;
}

/* ------------------------------------------------------------------------ */
/* A deer grazing in the mist, deep along the trail                          */
/* ------------------------------------------------------------------------ */

export function Deer({ live, shared }: { live: LivePalette; shared: Shared }) {
  const tex = useMemo(() => makeDeerTexture(), []);
  const spots = useMemo(() => DEER_SPOTS.map((d, i) => ({ ...d, flip: d.side > 0 ? -1 : 1, phase: [0, 3.1, 5.2][i] ?? i })), []);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0, 0.5, 0);
    const data: number[] = [];
    for (const s of spots) data.push(PATH_JS(s.z) + s.side * s.off, s.z, s.flip, s.phase);
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    ig.attributes.position = g.attributes.position;
    ig.attributes.uv = g.attributes.uv;
    ig.setAttribute('aData', new THREE.InstancedBufferAttribute(new Float32Array(data), 4));
    ig.instanceCount = spots.length;
    return ig;
  }, [spots]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...shared, uTex: { value: tex }, uTrunk: { value: live.trunk } },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aData;
          varying vec2 vUv; varying vec3 vWorld; varying float vFrame;
          void main() {
            // the deer stands side-on to the trail; it lifts its head now and then
            float cycle = mod(uTime + aData.w * 7.0, 14.0);
            vFrame = step(9.5, cycle);
            vec2 u = uv;
            if (aData.z < 0.0) u.x = 1.0 - u.x;
            vUv = vec2((u.x + vFrame) * 0.5, u.y);
            vec3 c = vec3(aData.x, 0.0, aData.y);
            // turn broadside to the walker so it never reads edge-on
            vec3 toCam = cameraPosition - c; toCam.y = 0.0;
            vec3 right = normalize(vec3(-toCam.z, 0.0, toCam.x));
            vec3 w = c + right * position.x * 2.3 + vec3(0.0, position.y * 1.75, 0.0);
            vWorld = w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform sampler2D uTex; uniform vec3 uTrunk;
          varying vec2 vUv; varying vec3 vWorld; varying float vFrame;
          void main() {
            vec4 t = texture2D(uTex, vUv);
            if (t.a < 0.5) discard;
            vec3 coat = mix(vec3(0.17, 0.11, 0.07), vec3(0.62, 0.44, 0.27), t.r);
            coat = mix(coat, vec3(0.86, 0.82, 0.74), t.g); // pale belly, throat and rump
            coat = mix(coat, vec3(0.04, 0.03, 0.03), t.b); // eye, nose and hooves
            // a soft shadow pooled under the belly
            coat *= 0.75 + 0.25 * smoothstep(0.08, 0.35, vUv.y);
            vec3 col = coat * (uAmbient * 1.35 + 0.2);
            vec3 V = normalize(vWorld - cameraPosition);
            col += uSunColor * pow(max(dot(V, uSunDir), 0.0), 3.0) * 0.4 * t.r;
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return <mesh geometry={geometry} material={mat} frustumCulled={false} />;
}
