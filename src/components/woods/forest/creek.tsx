'use client';

// Forest V5: a creek winding across the trail near the end of the walk, crossed on an
// old plank bridge with a lantern that is lit from dusk.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { common, CREEK_HALF_JS, CREEK_JS, CREEK_Z0, PATH_JS } from './glsl';
import type { LivePalette } from './palettes';
import type { Shared } from './layout';
import { makeDotTexture, rng } from './textures';

/* ------------------------------------------------------------------------ */
/* Where the trail meets the creek, and the bridge that spans it             */
/* ------------------------------------------------------------------------ */

function crossing() {
  let z = CREEK_Z0;
  let x = PATH_JS(z);
  for (let i = 0; i < 8; i++) {
    x = PATH_JS(z);
    z = CREEK_JS(x);
  }
  const slope = (PATH_JS(z - 0.5) - PATH_JS(z + 0.5)) / -1; // dx/dz
  return { x, z, yaw: Math.atan(slope) };
}

const C = crossing();
const HALF_LEN = 4.2;
const DECK_W = 1.9;
/** Height of the deck's walking surface at t (0 = near bank, 1 = far bank). */
const deckY = (t: number) => 0.14 + 0.46 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));

export const BRIDGE = {
  x: C.x,
  z: C.z,
  yaw: C.yaw,
  halfLen: HALF_LEN,
  /** Extra height the walker gains on the bridge, for a camera at depth z. */
  liftAt(z: number) {
    const hz = HALF_LEN * Math.cos(C.yaw);
    const t = (C.z + hz - z) / (2 * hz);
    if (t < -0.06 || t > 1.06) return 0;
    const edge = Math.min(1, Math.min(t + 0.06, 1.06 - t) / 0.12);
    return (deckY(t) + 0.04) * edge;
  },
};

/* ------------------------------------------------------------------------ */
/* Running water                                                             */
/* ------------------------------------------------------------------------ */

export function Creek({ live, shared }: { live: LivePalette; shared: Shared }) {
  const geometry = useMemo(() => {
    const P: number[] = [];
    const A: number[] = [];
    const I: number[] = [];
    const x0 = C.x - 60;
    const steps = 240;
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (i / steps) * 120;
      const cz = CREEK_JS(x);
      const h = CREEK_HALF_JS(x) + 0.25;
      P.push(x, 0.045, cz - h, x, 0.045, cz + h);
      A.push(-1, 1);
      if (i < steps) {
        const o = i * 2;
        I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aAcross', new THREE.Float32BufferAttribute(A, 1));
    g.setIndex(I);
    return g;
  }, []);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          ...shared,
          uTop: { value: live.skyTop },
          uHorizon: { value: live.skyHorizon },
          uDirt: { value: live.dirt },
          uFern: { value: live.fern },
          uLantern: { value: 0 },
          uLanternPos: { value: new THREE.Vector3() },
        },
        vertexShader: /* glsl */ `
          attribute float aAcross;
          varying vec3 vWorld; varying float vAcross;
          void main() {
            vAcross = aAcross;
            vec4 w = modelMatrix * vec4(position, 1.0);
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uDirt; uniform vec3 uFern;
          uniform float uLantern; uniform vec3 uLanternPos;
          varying vec3 vWorld; varying float vAcross;
          float waves(vec2 p) {
            // the creek runs toward +x: ripples drift downstream, finer ones faster
            float a = snoise(vec2(p.x * 0.55 - uTime * 0.55, p.y * 1.6));
            float b = snoise(vec2(p.x * 1.6 - uTime * 1.25, p.y * 3.4 + 4.0));
            float c = snoise(vec2(p.x * 4.2 - uTime * 2.4, p.y * 6.0 - 2.0));
            return a * 0.5 + b * 0.3 + c * 0.2;
          }
          void main() {
            vec2 p = vWorld.xz;
            float across = abs((p.y - creekZ(p.x)) / creekHalf(p.x));
            float e = 0.06;
            float h0 = waves(p);
            vec3 N = normalize(vec3((h0 - waves(p + vec2(e, 0.0))) * 0.9, 1.0, (h0 - waves(p + vec2(0.0, e))) * 0.9));
            vec3 V = normalize(cameraPosition - vWorld);
            float fres = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
            vec3 R = reflect(-V, N);
            // reflections: sky through the gaps, dark trunks and leaves elsewhere
            vec3 sky = mix(uHorizon, uTop, smoothstep(0.0, 0.6, R.y));
            float gaps = smoothstep(0.45, 0.75, sn01(R.xz / max(R.y, 0.15) * 0.8 + 3.0));
            vec3 refl = mix(uFern * 0.25 * (uAmbient * 1.4 + 0.2), sky, 0.25 + 0.6 * gaps);
            // looking down into it: dark and green-brown, the bed showing at the shallow edges
            vec3 deep = mix(vec3(0.03, 0.06, 0.055), uFern * 0.3, 0.35) * (uAmbient * 1.6 + 0.25);
            vec3 bed = uDirt * 0.75 * (0.8 + 0.4 * sn01(p * 3.0)) * (uAmbient * 1.5 + 0.25);
            vec3 body = mix(deep, bed, smoothstep(0.45, 1.0, across));
            vec3 col = mix(body, refl, fres);
            // sun (or moon) glints on the ripples
            col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 90.0) * 1.6;
            col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 12.0) * 0.12;
            // foam where the water catches the banks and stones
            float foam = smoothstep(0.72, 0.98, across) * smoothstep(0.45, 0.85, sn01(vec2(p.x * 2.4 - uTime * 1.3, p.y * 5.0)));
            foam += smoothstep(0.65, 0.95, sn01(vec2(p.x * 1.1 - uTime * 0.9, p.y * 2.3))) * 0.12;
            col = mix(col, vec3(0.85, 0.9, 0.9) * (uAmbient * 1.2 + 0.35), foam * 0.55);
            // the lantern's light dancing on the water
            float ld = length(vWorld - uLanternPos);
            col += vec3(1.0, 0.68, 0.32) * uLantern * (0.25 + 0.75 * pow(max(dot(R, normalize(uLanternPos - vWorld)), 0.0), 20.0)) * 1.4 / (1.0 + ld * ld * 0.5);
            // deep in the night, sparks of light drift downstream in the water
            if (uMagic > 0.001) {
              vec2 q = vec2(p.x - uTime * 0.5, p.y) * 5.0;
              vec2 cell = floor(q);
              float hsh = hash21(cell);
              vec2 f = fract(q) - 0.5;
              float spark = smoothstep(0.14, 0.0, length(f)) * step(0.9, hsh) * (0.5 + 0.5 * sin(uTime * 2.0 + hsh * 50.0));
              col += vec3(0.3, 1.0, 0.85) * spark * uMagic * (1.0 - across * 0.6);
              col += vec3(0.1, 0.35, 0.45) * uMagic * 0.18 * (1.0 - across);
            }
            col = applyFog(col, vWorld);
            float alpha = smoothstep(1.12, 0.92, across);
            gl_FragColor = vec4(col, alpha);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useFrame(() => {
    mat.uniforms.uLantern.value = lanternOn(live);
    mat.uniforms.uLanternPos.value.copy(LANTERN_POS);
  });

  return <mesh geometry={geometry} material={mat} frustumCulled={false} renderOrder={1} />;
}

/* ------------------------------------------------------------------------ */
/* The old bridge                                                            */
/* ------------------------------------------------------------------------ */

const lanternOn = (live: LivePalette) => Math.min(1, live.fireflies * 0.8 + live.stars * 0.4);

// bridge-local space: x across, y up, z along (negative toward the far bank)
const toWorld = (lx: number, ly: number, lz: number) => {
  const c = Math.cos(C.yaw),
    s = Math.sin(C.yaw);
  // local +z points back toward the walker; yaw turns it to follow the trail
  return new THREE.Vector3(C.x + lx * c + lz * s, ly, C.z - lx * s + lz * c);
};
const along = (t: number) => HALF_LEN - t * 2 * HALF_LEN;
const LANTERN_POS = toWorld(1.08, deckY(0.02) + 1.06, along(0.02) - 0.05);

export function Bridge({ live, shared }: { live: LivePalette; shared: Shared }) {
  const boxes = useRef<THREE.InstancedMesh>(null);
  const logs = useRef<THREE.InstancedMesh>(null);
  const boxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const logGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 9, 3, false);
    return g;
  }, []);

  const { boxM, logM } = useMemo(() => {
    const r = rng(4242);
    const boxM: THREE.Matrix4[] = [];
    const logM: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), C.yaw);
    const e = new THREE.Euler();
    const put = (list: THREE.Matrix4[], pos: THREE.Vector3, rot: THREE.Euler, scale: THREE.Vector3) => {
      q.setFromEuler(rot).premultiply(yawQ);
      list.push(new THREE.Matrix4().compose(pos, q, scale));
    };
    const slopeAt = (t: number) => Math.atan2(deckY(t + 0.01) - deckY(t - 0.01), 0.02 * 2 * HALF_LEN);
    // planks, laid across the span, each a little different
    const n = 30;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      if (i === 17) continue; // one missing plank, it is an old bridge
      const w = DECK_W * (0.86 + r() * 0.14);
      const sideShift = (r() - 0.5) * 0.12;
      e.set(slopeAt(t) + (r() - 0.5) * 0.03, (r() - 0.5) * 0.05, (r() - 0.5) * 0.03);
      put(boxM, toWorld(sideShift, deckY(t) - 0.03, along(t)), e, new THREE.Vector3(w, 0.06, 0.24 + r() * 0.04));
    }
    // two log stringers under the deck, following the arch
    const seg = 10;
    for (const side of [-1, 1]) {
      for (let i = 0; i < seg; i++) {
        const t0 = i / seg,
          t1 = (i + 1) / seg;
        const a = toWorld(side * 0.68, deckY(t0) - 0.15, along(t0));
        const b = toWorld(side * 0.68, deckY(t1) - 0.15, along(t1));
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const dir = b.clone().sub(a);
        const len = dir.length();
        const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        logM.push(new THREE.Matrix4().compose(mid, qq, new THREE.Vector3(0.13, len + 0.02, 0.13)));
      }
    }
    // posts and hand rails
    const postT = [0.02, 0.34, 0.66, 0.98];
    for (const side of [-1, 1]) {
      const tops: THREE.Vector3[] = [];
      for (const t of postT) {
        const lean = (r() - 0.5) * 0.08;
        const h = 1.05 + (r() - 0.5) * 0.1;
        const base = toWorld(side * (DECK_W * 0.5 + 0.02), deckY(t) - 0.2, along(t));
        const top = toWorld(side * (DECK_W * 0.5 + 0.02 + lean), deckY(t) + h - 0.2, along(t));
        const mid = base.clone().add(top).multiplyScalar(0.5);
        const dir = top.clone().sub(base);
        const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        logM.push(new THREE.Matrix4().compose(mid, qq, new THREE.Vector3(0.075, dir.length(), 0.075)));
        tops.push(top.clone().add(new THREE.Vector3(0, -0.06, 0)));
      }
      for (let i = 0; i < tops.length - 1; i++) {
        for (const drop of [0, 0.45]) {
          const a = tops[i].clone().add(new THREE.Vector3(0, -drop, 0));
          const b = tops[i + 1].clone().add(new THREE.Vector3(0, -drop + (r() - 0.5) * 0.05, 0));
          const mid = a.clone().add(b).multiplyScalar(0.5);
          const dir = b.clone().sub(a);
          const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
          logM.push(new THREE.Matrix4().compose(mid, qq, new THREE.Vector3(drop ? 0.04 : 0.055, dir.length() + 0.08, drop ? 0.04 : 0.055)));
        }
      }
    }
    // the lantern's little hook arm
    const hookBase = toWorld(DECK_W * 0.5 + 0.02, deckY(0.02) + 0.82, along(0.02));
    const hookEnd = LANTERN_POS.clone().add(new THREE.Vector3(0, 0.22, 0));
    {
      const mid = hookBase.clone().add(hookEnd).multiplyScalar(0.5);
      const dir = hookEnd.clone().sub(hookBase);
      const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      logM.push(new THREE.Matrix4().compose(mid, qq, new THREE.Vector3(0.02, dir.length(), 0.02)));
    }
    return { boxM, logM };
  }, []);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...shared,
          uMoss: { value: live.moss },
          uGrainAxis: { value: 0 },
          uLantern: { value: 0 },
          uLanternPos: { value: LANTERN_POS.clone() },
        },
        vertexShader: /* glsl */ `
          varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying float vSeed;
          void main() {
            vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vWorld = w.xyz; vLocal = position;
            vSeed = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.99, 78.23, 37.71))) * 43758.55);
            vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uMoss; uniform float uGrainAxis; uniform float uLantern; uniform vec3 uLanternPos;
          varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying float vSeed;
          void main() {
            float along = uGrainAxis > 0.5 ? vLocal.y : vLocal.x;
            float acrossG = uGrainAxis > 0.5 ? atan(vLocal.z, vLocal.x) * 0.3 : vLocal.z;
            float n = sn01(vWorld.xz * 3.0 + vWorld.y * 2.0);
            float f = sn01(vWorld.xz * 11.0 + vWorld.y * 9.0);
            // weathered silver-brown timber with long grain and dark cracks
            float grain = 0.5 + 0.5 * sin(acrossG * 90.0 + sn01(vec2(along * 3.0, acrossG * 8.0)) * 7.0);
            vec3 wood = mix(vec3(0.33, 0.27, 0.21), vec3(0.52, 0.49, 0.44), n * 0.7 + grain * 0.3);
            wood *= 0.85 + 0.25 * f;
            // no two boards weathered alike: some silvered, some dark and half rotten
            wood *= 0.72 + 0.45 * vSeed;
            wood = mix(wood, vec3(0.2, 0.16, 0.12) * (0.8 + 0.4 * f), step(0.86, vSeed) * 0.6);
            // darker toward the board ends where the water gets in
            wood *= 1.0 - smoothstep(0.32, 0.5, abs(along)) * 0.25 * (1.0 - uGrainAxis);
            float crack = smoothstep(0.93, 1.0, sin(acrossG * 37.0 + n * 4.0));
            wood *= 1.0 - crack * 0.45;
            float up = vN.y;
            float moss = smoothstep(0.35, 0.8, up * 0.6 + (n - 0.5) * 0.9 + 0.25) * smoothstep(0.3, 0.7, f + 0.2);
            vec3 base = mix(wood, uMoss * (0.75 + 0.5 * f), moss * 0.7);
            // snow banks up at the board ends and along the rails; the middle is trodden
            float edge = uGrainAxis > 0.5 ? 1.0 : smoothstep(0.18, 0.4, abs(along) + (f - 0.5) * 0.25);
            float snow = uWinter * smoothstep(0.6, 0.9, up + (f - 0.5) * 0.4) * edge;
            base = mix(base, vec3(0.88, 0.91, 0.96) * 1.15, snow * 0.9);
            float ndl = max(dot(vN, uSunDir), 0.0);
            vec3 col = base * (uAmbient * 1.4 + 0.2 + uSunColor * ndl * 0.4);
            float ld = length(vWorld - uLanternPos);
            col += base * vec3(1.0, 0.66, 0.3) * uLantern * 2.2 / (1.0 + ld * ld * 1.4);
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const logMat = useMemo(() => {
    const m2 = mat.clone();
    m2.uniforms = { ...mat.uniforms, uGrainAxis: { value: 1 } };
    return m2;
  }, [mat]);

  // the lantern: warm glass and a soft halo
  const haloTex = useMemo(() => makeDotTexture(), []);
  const lantern = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.SpriteMaterial>(null);

  useEffect(() => {
    boxM.forEach((m, i) => boxes.current?.setMatrixAt(i, m));
    logM.forEach((m, i) => logs.current?.setMatrixAt(i, m));
    if (boxes.current) boxes.current.instanceMatrix.needsUpdate = true;
    if (logs.current) logs.current.instanceMatrix.needsUpdate = true;
  }, [boxM, logM]);

  useFrame(({ clock }) => {
    const on = lanternOn(live);
    const flicker = 0.88 + 0.08 * Math.sin(clock.elapsedTime * 13.0) + 0.06 * Math.sin(clock.elapsedTime * 7.3 + 1.0);
    mat.uniforms.uLantern.value = on * flicker;
    if (lantern.current) lantern.current.color.setRGB(0.25 + on * 1.1 * flicker, 0.2 + on * 0.7 * flicker, 0.14 + on * 0.3);
    if (halo.current) halo.current.opacity = on * flicker * 0.85;
  });

  return (
    <group>
      <instancedMesh args={[boxGeo, mat, boxM.length]} ref={boxes} frustumCulled={false} />
      <instancedMesh args={[logGeo, logMat, logM.length]} ref={logs} frustumCulled={false} />
      <mesh position={LANTERN_POS}>
        <boxGeometry args={[0.13, 0.2, 0.13]} />
        <meshBasicMaterial ref={lantern} toneMapped={false} />
      </mesh>
      <mesh position={LANTERN_POS.clone().add(new THREE.Vector3(0, 0.13, 0))}>
        <coneGeometry args={[0.11, 0.08, 4]} />
        <meshBasicMaterial color="#1a1512" />
      </mesh>
      <sprite position={LANTERN_POS} scale={[1.6, 1.6, 1]}>
        <spriteMaterial ref={halo} map={haloTex} color="#ffb25e" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

/* ------------------------------------------------------------------------ */
/* Stones in and along the creek                                             */
/* ------------------------------------------------------------------------ */

export function CreekStones({ live, shared }: { live: LivePalette; shared: Shared }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 3);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = 1 + 0.14 * Math.sin(v.x * 3.3 + v.y * 1.9) * Math.cos(v.z * 2.1) + 0.06 * Math.sin(v.x * 7.1 + v.z * 5.3);
      v.multiplyScalar(n);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const mats = useMemo(() => {
    const r = rng(9090);
    const out: THREE.Matrix4[] = [];
    let guard = 0;
    while (out.length < 70 && guard++ < 2000) {
      const x = C.x + (r() - 0.5) * 56;
      // keep the water under the bridge open
      if (Math.abs(x - C.x) < 2.6) continue;
      const cz = CREEK_JS(x);
      const h = CREEK_HALF_JS(x);
      const inWater = r() < 0.55;
      const across = inWater ? (r() - 0.5) * 2 * h * 0.85 : (r() < 0.5 ? -1 : 1) * (h + r() * 0.9);
      const s = inWater ? 0.12 + Math.pow(r(), 2) * 0.45 : 0.15 + Math.pow(r(), 2) * 0.6;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.5, r() * 6.28, r() * 0.5));
      out.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, s * (inWater ? 0.05 : 0.25), cz + across),
          q,
          new THREE.Vector3(s * (1 + r() * 0.5), s * (0.45 + r() * 0.3), s * (1 + r() * 0.4))
        )
      );
    }
    // abutment stones at both ends of the bridge
    for (const t of [-0.06, 1.06])
      for (const side of [-1, 1]) {
        const p = toWorld(side * 0.75, 0.05, along(t));
        out.push(new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(0.55, 0.38, 0.5)));
      }
    return out;
  }, []);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...shared, uMoss: { value: live.moss } },
        vertexShader: /* glsl */ `
          varying vec3 vWorld; varying vec3 vN;
          void main() {
            vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vWorld = w.xyz;
            vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uMoss;
          varying vec3 vWorld; varying vec3 vN;
          void main() {
            float n = sn01(vWorld.xz * 2.6 + vWorld.y * 3.0);
            float f = sn01(vWorld.xz * 10.0 + vWorld.y * 8.0);
            vec3 stone = vec3(0.47, 0.47, 0.44) * (0.7 + 0.35 * n) * (0.9 + 0.2 * f);
            // wet and dark near the waterline, moss up top
            float wet = smoothstep(0.22, 0.02, vWorld.y);
            stone *= 1.0 - wet * 0.45;
            float moss = smoothstep(0.35, 0.75, vN.y + (n - 0.5) * 0.6) * smoothstep(0.05, 0.2, vWorld.y);
            vec3 base = mix(stone, uMoss * (0.8 + 0.4 * f), moss * 0.8);
            base = mix(base, vec3(0.86, 0.9, 0.95), uWinter * smoothstep(0.6, 0.9, vN.y + (f - 0.5) * 0.3) * smoothstep(0.1, 0.25, vWorld.y) * 0.8);
            float ndl = max(dot(vN, uSunDir), 0.0);
            vec3 col = base * (uAmbient * 1.4 + 0.18 + uSunColor * ndl * 0.4);
            // a glint of wet stone
            vec3 V = normalize(cameraPosition - vWorld);
            col += uSunColor * pow(max(dot(reflect(-uSunDir, vN), V), 0.0), 30.0) * wet * 0.5;
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    mats.forEach((m, i) => ref.current?.setMatrixAt(i, m));
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [mats]);

  return <instancedMesh ref={ref} args={[geo, mat, mats.length]} frustumCulled={false} />;
}
