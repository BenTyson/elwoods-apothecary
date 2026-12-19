'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { palettes, toLive, lerpLive, type LivePalette } from './palettes';
import { makeDotTexture, makeFernTexture, makeLeafTexture, rng } from './textures';
import type { TimeOfDay } from '@/lib/woods-store';

export const START_Z = 15;
export const END_Z = -150;
const CLEARING = { z: -168, r: 17 };

type Shared = ReturnType<typeof makeShared>;

function makeShared(live: LivePalette) {
  return {
    uTime: { value: 0 },
    uFogColor: { value: live.fog },
    uSunColor: { value: live.sun },
    uSunDir: { value: new THREE.Vector3(0, 0.1, -1).normalize() },
    uFogDensity: { value: live.fogDensity },
    uAmbient: { value: live.ambient },
    uWinter: { value: 0 },
  };
}

export interface ForestProps {
  progress: React.MutableRefObject<number>;
  time: TimeOfDay;
  winter: boolean;
  quality?: 'high' | 'low';
}

export default function ForestCanvas(props: ForestProps) {
  return (
    <Canvas
      flat
      linear
      dpr={[1, props.quality === 'low' ? 1.25 : 1.75]}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      camera={{ fov: 58, near: 0.1, far: 700, position: [PATH_JS(START_Z), 1.7, START_Z] }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <Forest {...props} />
    </Canvas>
  );
}

function Forest({ progress, time, winter, quality = 'high' }: ForestProps) {
  const live = useMemo(() => toLive(palettes[time]), []); // eslint-disable-line react-hooks/exhaustive-deps
  const shared = useMemo(() => makeShared(live), [live]);
  const targetTime = useRef(time);
  targetTime.current = time;
  const scale = quality === 'low' ? 0.55 : 1;

  useEffect(() => {
    shared.uWinter.value = winter ? 1 : 0;
  }, [winter, shared]);

  return (
    <>
      <Driver live={live} shared={shared} targetTime={targetTime} progress={progress} />
      <Sky live={live} shared={shared} />
      <Ground live={live} shared={shared} />
      <Trunks live={live} shared={shared} count={Math.round(1100 * scale)} />
      <Canopy live={live} shared={shared} count={Math.round(520 * scale)} />
      <Ferns live={live} shared={shared} count={Math.round(4200 * scale)} />
      <Mushrooms live={live} shared={shared} count={Math.round(260 * scale)} />
      <Shafts live={live} shared={shared} />
      <Particles live={live} shared={shared} kind="motes" count={Math.round(900 * scale)} />
      <Particles live={live} shared={shared} kind="fireflies" count={Math.round(260 * scale)} />
      {winter && <Particles live={live} shared={shared} kind="snow" count={Math.round(3200 * scale)} />}
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Camera + palette driver                                                   */
/* ------------------------------------------------------------------------ */

function Driver({
  live,
  shared,
  targetTime,
  progress,
}: {
  live: LivePalette;
  shared: Shared;
  targetTime: React.MutableRefObject<TimeOfDay>;
  progress: React.MutableRefObject<number>;
}) {
  const { camera, gl, scene } = useThree();
  const p = useRef(progress.current);
  const look = useRef(new THREE.Vector3());
  const pointer = useRef({ x: 0, y: 0 });
  const bg = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const sway = useRef({ x: 0, y: 0 });

  useFrame((state, dt) => {
    const d = Math.min(dt, 0.05);
    shared.uTime.value = state.clock.elapsedTime;
    lerpLive(live, palettes[targetTime.current], 1 - Math.exp(-d * 1.6));
    shared.uFogDensity.value = live.fogDensity;
    const el = THREE.MathUtils.degToRad(live.sunElevation);
    shared.uSunDir.value.set(0.12, Math.sin(el), -Math.cos(el)).normalize();
    bg.copy(live.fog);
    scene.background = bg;

    // ease progress for a gliding walk
    p.current += (progress.current - p.current) * (1 - Math.exp(-d * 2.4));
    const t = p.current;
    const z = THREE.MathUtils.lerp(START_Z, END_Z, t);
    const bob = Math.sin(z * 1.35) * 0.035 * Math.min(1, Math.abs(progress.current - p.current) * 40);
    camera.position.set(PATH_JS(z), 1.7 + bob, z);

    sway.current.x += (pointer.current.x - sway.current.x) * (1 - Math.exp(-d * 2));
    sway.current.y += (pointer.current.y - sway.current.y) * (1 - Math.exp(-d * 2));
    const ahead = z - 9;
    const idle = Math.sin(state.clock.elapsedTime * 0.25) * 0.25;
    look.current.set(
      PATH_JS(ahead) + sway.current.x * 2.6 + idle,
      2.4 - sway.current.y * 1.3 + Math.sin(state.clock.elapsedTime * 0.31) * 0.08,
      ahead
    );
    camera.lookAt(look.current);
    void gl;
  });
  return null;
}

/* ------------------------------------------------------------------------ */
/* Sky dome                                                                  */
/* ------------------------------------------------------------------------ */

function Sky({ live, shared }: { live: LivePalette; shared: Shared }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          ...shared,
          uTop: { value: live.skyTop },
          uHorizon: { value: live.skyHorizon },
          uGlow: { value: 1 },
          uStars: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_Position = p.xyww;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uTop; uniform vec3 uHorizon; uniform float uGlow; uniform float uStars;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float y = d.y;
            vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.55, y));
            col = mix(col, uFogColor, smoothstep(0.08, -0.12, y));
            float s = max(dot(d, uSunDir), 0.0);
            col += uSunColor * (pow(s, 6.0) * 0.35 + pow(s, 60.0) * 0.6) * uGlow;
            col += uSunColor * smoothstep(0.9993, 0.9997, s) * 1.2;
            // stars
            vec2 g = vec2(atan(d.z, d.x) * 120.0, d.y * 160.0);
            float h = hash21(floor(g));
            float star = step(0.992, h) * smoothstep(0.05, 0.4, y) * (0.6 + 0.4 * sin(uTime * 2.0 + h * 40.0));
            col += vec3(0.85, 0.92, 1.0) * star * uStars;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  useFrame(({ camera }) => {
    ref.current?.position.copy(camera.position);
    mat.uniforms.uGlow.value = live.sunGlow;
    mat.uniforms.uStars.value = live.stars;
  });
  return (
    <mesh ref={ref} material={mat} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[400, 48, 24]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------------ */
/* Ground with the winding path, moss, dappled light and snow                */
/* ------------------------------------------------------------------------ */

function Ground({ live, shared }: { live: LivePalette; shared: Shared }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...shared,
          uGround: { value: live.ground },
          uDirt: { value: live.dirt },
          uMoss: { value: live.moss },
          uDapple: { value: 0.5 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vWorld;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uGround; uniform vec3 uDirt; uniform vec3 uMoss; uniform float uDapple;
          varying vec3 vWorld;
          void main() {
            vec2 p = vWorld.xz;
            float n = fbm(p * 0.09);
            float nm = fbm(p * 0.55 + 3.1);
            float nf = sn01(p * 4.5) * 0.6 + sn01(p * 11.0 + 7.0) * 0.4;
            float dPath = abs(p.x - pathX(p.y));
            float wob = (n - 0.5) * 1.2 + (nm - 0.5) * 0.35;
            float pathMask = 1.0 - smoothstep(0.7, 1.55, dPath + wob);
            float rut = smoothstep(0.9, 0.1, abs(dPath - 0.42 + (nm - 0.5) * 0.2)) * pathMask; // wheel/foot ruts

            vec3 moss = mix(uGround * 0.6, uMoss * 1.08, smoothstep(0.3, 0.72, n));
            moss *= 0.8 + 0.3 * nm;
            moss = mix(moss, uDirt * 1.05, smoothstep(0.62, 0.85, nf) * 0.4); // leaf litter
            vec3 dirt = uDirt * (0.8 + 0.28 * nf) * (0.92 + 0.16 * nm);
            dirt *= 1.0 - rut * 0.12;
            vec3 col = mix(moss, dirt, pathMask);

            // light through the canopy
            float dap = smoothstep(0.56, 0.78, fbm(p * 0.16 + vec2(uTime * 0.012, uTime * 0.008)));
            col *= uAmbient * 1.45 + 0.2;
            col += uSunColor * dap * 0.2 * uDapple;

            // snow: a soft continuous blanket, thinner and trodden on the path
            float cover = smoothstep(0.18, 0.42, n * 0.6 + nm * 0.4 + 0.12);
            float trod = pathMask * (0.55 + 0.35 * smoothstep(0.3, 0.8, nf));
            float snow = cover * (1.0 - trod);
            float sparkle = step(0.985, hash21(floor(p * 60.0))) * 0.6;
            vec3 snowCol = vec3(0.86, 0.9, 0.95) * (0.92 + 0.08 * nf);
            snowCol *= uAmbient * 0.9 + 0.42;
            snowCol += uSunColor * (dap * 0.14 * uDapple + sparkle * 0.25);
            col = mix(col, snowCol, snow * uWinter);
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  useFrame(() => {
    mat.uniforms.uDapple.value = live.dapple;
  });
  return (
    <mesh material={mat} rotation-x={-Math.PI / 2} position={[0, 0, -90]}>
      <planeGeometry args={[420, 520, 1, 1]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------------ */
/* Placement helpers                                                         */
/* ------------------------------------------------------------------------ */

function inClearing(x: number, z: number, pad = 0) {
  const cx = PATH_JS(CLEARING.z);
  return Math.hypot(x - cx, (z - CLEARING.z) * 0.85) < CLEARING.r + pad;
}

/* ------------------------------------------------------------------------ */
/* Tree trunks                                                               */
/* ------------------------------------------------------------------------ */

function Trunks({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { geometry, seeds } = useMemo(() => {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 12, 24, true);
    const seeds = new Float32Array(count);
    return { geometry: geo, seeds };
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...shared,
          uTrunk: { value: live.trunk },
          uMoss: { value: live.moss },
          uRim: { value: 1 },
        },
        vertexShader: /* glsl */ `
          attribute float aSeed;
          varying vec3 vWorld; varying vec3 vN; varying float vSeed; varying float vAng;
          void main() {
            vec3 p = position;
            float h = p.y + 0.5;
            float sx = length(instanceMatrix[0].xyz);
            float sy = length(instanceMatrix[1].xyz);
            float hm = h * sy; // metres up the trunk
            float flare = 1.0 + 1.25 * exp(-hm / 0.7) + 0.25 * exp(-hm / 3.0);
            float taper = 1.0 - 0.5 * h;
            float ang = atan(p.z, p.x);
            // buttress roots
            flare += 0.35 * exp(-hm / 0.5) * pow(abs(sin(ang * 2.5 + aSeed * 9.0)), 3.0);
            p.xz *= flare * taper;
            vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
            float lean = (aSeed - 0.5) * 0.05;
            w.x += hm * hm * lean * 0.08;
            w.z += hm * hm * (fract(aSeed * 7.3) - 0.5) * 0.004;
            vWorld = w.xyz;
            vN = normalize(vec3(p.x, 0.0, p.z));
            vSeed = aSeed;
            vAng = ang;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uTrunk; uniform vec3 uMoss; uniform float uRim;
          varying vec3 vWorld; varying vec3 vN; varying float vSeed; varying float vAng;
          void main() {
            float a = vAng;
            float warp = sn01(vec2(a * 2.0 + vSeed * 31.0, vWorld.y * 0.08)) * 3.0;
            float furrow = abs(sin(a * 9.0 + warp + vSeed * 20.0));
            furrow = pow(furrow, 0.6);
            float fine = sn01(vec2(a * 18.0 + vSeed * 13.0, vWorld.y * 1.4));
            float plates = sn01(vec2(a * 5.0, vWorld.y * 0.5 + vSeed * 9.0));
            float bark = 0.42 + 0.48 * furrow + 0.18 * fine + 0.12 * plates;
            vec3 base = uTrunk * bark * (0.85 + 0.3 * fract(vSeed * 17.0));
            // lichen flecks
            base = mix(base, uMoss * 1.4 + 0.05, smoothstep(0.78, 0.92, fine * plates * 1.6) * 0.35);
            float mossy = smoothstep(2.8, 0.0, vWorld.y + (fine - 0.5) * 1.8) * (0.45 + 0.55 * max(vN.z, 0.0));
            base = mix(base, uMoss * (0.6 + 0.5 * fine), mossy * 0.75);
            // snow caught on the side facing the wind
            float snowy = smoothstep(0.35, 0.9, max(-vN.x, 0.0) * (0.6 + 0.6 * fine)) * uWinter * 0.55 * smoothstep(25.0, 1.0, vWorld.y);
            base = mix(base, vec3(0.86, 0.9, 0.93) * (uAmbient + 0.35), snowy);

            vec3 V = normalize(cameraPosition - vWorld);
            vec3 sunFlat = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
            float ndl = max(dot(vN, sunFlat), 0.0);
            float facing = max(dot(vN, V), 0.0);
            float rim = pow(1.0 - facing, 3.0);
            float back = pow(max(dot(-V, uSunDir), 0.0), 2.0);
            vec3 col = base * (uAmbient * 1.35 + 0.1 + uSunColor * ndl * 0.35);
            col += uSunColor * rim * (0.08 + back * 0.55) * uRim;
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const r = rng(42);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let i = 0;
    let guard = 0;
    while (i < count && guard++ < count * 30) {
      const z = 6 - r() * 250;
      const side = r() < 0.5 ? -1 : 1;
      const big = r() < 0.12;
      const radius = (big ? 0.85 : 0.3) + r() * (big ? 0.55 : 0.42);
      const off = 2.2 + radius * 2.6 + Math.pow(r(), 1.6) * 60;
      const x = PATH_JS(z) + side * off;
      // keep clear of the path where it bends
      if (Math.abs(x - PATH_JS(z + 3)) < 1.8 + radius * 2.4 || Math.abs(x - PATH_JS(z - 3)) < 1.8 + radius * 2.4) continue;
      if (inClearing(x, z, 2)) continue;
      const height = 40 + r() * 20;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2);
      m.compose(new THREE.Vector3(x, height / 2 - 0.4, z), q, new THREE.Vector3(radius, height, radius));
      mesh.setMatrixAt(i, m);
      seeds[i] = r();
      i++;
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  }, [count, geometry, seeds]);

  useFrame(() => {
    mat.uniforms.uRim.value = live.rim;
  });

  return <instancedMesh ref={ref} args={[geometry, mat, count]} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ */
/* Canopy: leafy billboards high overhead                                    */
/* ------------------------------------------------------------------------ */

function Canopy({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const tex = useMemo(() => makeLeafTexture(), []);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    const r = rng(9);
    const offsets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const z = 10 - r() * 260;
      const side = r() < 0.5 ? -1 : 1;
      const off = r() * 40 * (r() < 0.75 ? 1 : 0.15);
      const x = PATH_JS(z) + side * off;
      const y = 11 + r() * 16;
      const s = 7 + r() * 9;
      if (inClearing(x, z, 6)) {
        offsets.set([x, -100, z, 0], i * 4);
        continue;
      }
      offsets.set([x, y, z, s], i * 4);
    }
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    ig.attributes.position = g.attributes.position;
    ig.attributes.uv = g.attributes.uv;
    ig.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 4));
    ig.instanceCount = count;
    return ig;
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: false,
        uniforms: { ...shared, uTex: { value: tex }, uCanopy: { value: live.canopy } },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aOffset;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
          void main() {
            vUv = uv;
            vec3 center = aOffset.xyz;
            float s = aOffset.w;
            vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
            vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            float sway = sin(uTime * 0.4 + center.x * 0.1) * 0.15;
            vec3 w = center + right * (position.x * s + sway) + up * position.y * s * 0.8;
            vWorld = w;
            vSeed = fract(center.x * 0.13 + center.z * 0.07);
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform sampler2D uTex; uniform vec3 uCanopy;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
          void main() {
            float a = texture2D(uTex, vUv).a;
            if (a < 0.42) discard;
            vec3 V = normalize(vWorld - cameraPosition);
            float back = pow(max(dot(V, uSunDir), 0.0), 3.0);
            vec3 col = uCanopy * (0.7 + 0.6 * a + 0.3 * vSeed);
            col += uSunColor * back * (1.0 - a) * 0.45;
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return <mesh geometry={geometry} material={mat} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ */
/* Ferns                                                                     */
/* ------------------------------------------------------------------------ */

function Ferns({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const tex = useMemo(() => makeFernTexture(), []);
  const geometry = useMemo(() => {
    // two crossed quads, base at y = 0
    const base = new THREE.BufferGeometry();
    const P: number[] = [];
    const U: number[] = [];
    const I: number[] = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      const cx = Math.cos(a) * 0.5,
        cz = Math.sin(a) * 0.5;
      const o = P.length / 3;
      P.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz);
      U.push(0, 0, 1, 0, 1, 1, 0, 1);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    base.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    base.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    base.setIndex(I);
    const r = rng(77);
    const data = new Float32Array(count * 4);
    let i = 0;
    while (i < count) {
      const z = 12 - r() * 245;
      const side = r() < 0.5 ? -1 : 1;
      const off = 1.15 + Math.pow(r(), 1.8) * 34;
      const x = PATH_JS(z) + side * off;
      const clear = inClearing(x, z, -3);
      if (clear && r() < 0.85) continue;
      const s = (0.7 + r() * 1.1) * (off < 3 ? 0.8 : 1);
      data.set([x, z, s, r()], i * 4);
      i++;
    }
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = base.index;
    ig.attributes.position = base.attributes.position;
    ig.attributes.uv = base.attributes.uv;
    ig.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4));
    ig.instanceCount = count;
    return ig;
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...shared, uTex: { value: tex }, uFern: { value: live.fern } },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aData;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
          void main() {
            vUv = uv;
            float s = aData.z;
            float rot = aData.w * 6.2831;
            vec3 p = position;
            p.xz = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * p.xz;
            p.x *= 1.9; p.z *= 1.9;
            p *= s;
            vec3 w = vec3(aData.x, 0.0, aData.y) + p;
            float bend = uv.y * uv.y;
            w.x += sin(uTime * 1.1 + aData.x * 0.7 + aData.w * 6.0) * 0.07 * bend * s;
            w.z += cos(uTime * 0.9 + aData.y * 0.5) * 0.05 * bend * s;
            vWorld = w;
            vSeed = aData.w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform sampler2D uTex; uniform vec3 uFern;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
          void main() {
            vec4 t = texture2D(uTex, vUv);
            if (t.a < 0.38) discard;
            vec3 V = normalize(vWorld - cameraPosition);
            float back = pow(max(dot(V, uSunDir), 0.0), 3.0);
            vec3 col = uFern * (0.45 + 0.75 * vUv.y) * (0.75 + 0.5 * vSeed) * (0.65 + 0.5 * t.a);
            col *= uAmbient * 1.4 + 0.25;
            col += uSunColor * uFern * back * 0.9 * vUv.y;
            col = mix(col, vec3(0.82, 0.87, 0.9) * (uAmbient + 0.3), uWinter * 0.3 * smoothstep(0.4, 1.0, vUv.y));
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return <mesh geometry={geometry} material={mat} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ */
/* Glowing mushrooms along the path (dusk and night)                         */
/* ------------------------------------------------------------------------ */

function Mushrooms({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dot = useMemo(() => makeDotTexture(), []);
  const geometry = useMemo(() => {
    // a cap: squashed hemisphere sitting on a thin stem
    const cap = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    cap.scale(1, 0.55, 1);
    cap.translate(0, 1.0, 0);
    const stem = new THREE.CylinderGeometry(0.18, 0.24, 1.0, 8, 1);
    stem.translate(0, 0.5, 0);
    return mergeGeos([stem, cap]);
  }, []);
  const { matrices, halos } = useMemo(() => {
    const r = rng(5);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const matrices: THREE.Matrix4[] = [];
    const halo: number[] = [];
    while (matrices.length < count) {
      // clusters along the path edges, a few deeper in
      const z = 8 - r() * 200;
      const side = r() < 0.5 ? -1 : 1;
      const off = 1.25 + Math.pow(r(), 2.2) * 9;
      const cx = PATH_JS(z) + side * off;
      const n = 2 + Math.floor(r() * 5);
      for (let k = 0; k < n && matrices.length < count; k++) {
        const s = 0.05 + r() * 0.11;
        const x = cx + (r() - 0.5) * 0.5;
        const zz = z + (r() - 0.5) * 0.5;
        q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.35, r() * 6, (r() - 0.5) * 0.35));
        m.compose(new THREE.Vector3(x, 0, zz), q, new THREE.Vector3(s, s * (0.9 + r() * 1.1), s));
        matrices.push(m.clone());
      }
      halo.push(cx, 0.12, z, r());
    }
    const hg = new THREE.BufferGeometry();
    const hp = new Float32Array(halo.length / 4 * 3);
    const hs = new Float32Array(halo.length / 4);
    for (let i = 0; i < halo.length / 4; i++) {
      hp.set([halo[i * 4], halo[i * 4 + 1], halo[i * 4 + 2]], i * 3);
      hs[i] = halo[i * 4 + 3];
    }
    hg.setAttribute('position', new THREE.BufferAttribute(hp, 3));
    hg.setAttribute('aSeed', new THREE.BufferAttribute(hs, 1));
    return { matrices, halos: hg };
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...shared, uGlow: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vWorld; varying float vH; varying float vSeed;
          void main() {
            vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vWorld = w.xyz; vH = position.y;
            vSeed = fract(instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.11);
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform float uGlow;
          varying vec3 vWorld; varying float vH; varying float vSeed;
          void main() {
            float cap = smoothstep(0.95, 1.05, vH);
            vec3 day = mix(vec3(0.78, 0.72, 0.62), vec3(0.66, 0.4, 0.28), cap) * (uAmbient + 0.3);
            vec3 glowCol = mix(vec3(0.6, 0.86, 1.0), vec3(0.62, 1.0, 0.86), vSeed);
            float pulse = 0.8 + 0.2 * sin(uTime * 1.3 + vSeed * 20.0);
            vec3 col = mix(day, glowCol * (0.7 + cap * 1.2) * pulse, uGlow);
            vec3 fogged = applyFog(col, vWorld);
            gl_FragColor = vec4(mix(fogged, col, uGlow * 0.55), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const haloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...shared, uGlow: { value: 0 }, uTex: { value: dot }, uPixel: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float aSeed; uniform float uPixel; varying float vSeed; varying float vD;
          void main() {
            vec4 mv = viewMatrix * vec4(position, 1.0);
            vD = -mv.z; vSeed = aSeed;
            gl_PointSize = min(1.3 * uPixel / max(vD, 0.1), 120.0);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform float uGlow; uniform sampler2D uTex; varying float vSeed; varying float vD;
          void main() {
            float a = texture2D(uTex, gl_PointCoord).a;
            vec3 c = mix(vec3(0.45, 0.75, 1.0), vec3(0.5, 1.0, 0.8), vSeed);
            float pulse = 0.75 + 0.25 * sin(uTime * 1.3 + vSeed * 20.0);
            float fade = smoothstep(70.0, 10.0, vD);
            gl_FragColor = vec4(c * a * a * 0.75 * uGlow * pulse * fade, 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [matrices]);
  const { size, viewport } = useThree();
  useFrame(() => {
    mat.uniforms.uGlow.value = live.mushrooms;
    haloMat.uniforms.uGlow.value = live.mushrooms;
    haloMat.uniforms.uPixel.value = size.height * viewport.dpr;
  });
  return (
    <>
      <instancedMesh ref={ref} args={[geometry, mat, count]} frustumCulled={false} />
      <points geometry={halos} material={haloMat} frustumCulled={false} renderOrder={7} />
    </>
  );
}

function mergeGeos(geos: THREE.BufferGeometry[]) {
  const pos: number[] = [];
  const idx: number[] = [];
  let offset = 0;
  for (const g of geos) {
    const ng = g.index ? g : g;
    const p = ng.attributes.position.array as ArrayLike<number>;
    for (let i = 0; i < p.length; i++) pos.push(p[i]);
    const ix = ng.index ? (ng.index.array as ArrayLike<number>) : Array.from({ length: p.length / 3 }, (_, i) => i);
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + offset);
    offset += p.length / 3;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  return out;
}

/* ------------------------------------------------------------------------ */
/* Light shafts                                                              */
/* ------------------------------------------------------------------------ */

function Shafts({ live, shared }: { live: LivePalette; shared: Shared }) {
  const count = 26;
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0, -0.5, 0); // hang from the top
    const r = rng(3);
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const z = 4 - r() * 200;
      const x = PATH_JS(z) + (r() - 0.5) * 22;
      data.set([x, z, 2 + r() * 4.5, r()], i * 4);
    }
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    ig.attributes.position = g.attributes.position;
    ig.attributes.uv = g.attributes.uv;
    ig.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4));
    ig.instanceCount = count;
    return ig;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { ...shared, uStrength: { value: 0.4 } },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aData;
          varying vec2 vUv; varying float vSeed; varying float vDist;
          void main() {
            vUv = uv;
            vSeed = aData.w;
            float len = 34.0;
            vec3 top = vec3(aData.x, 26.0, aData.y);
            // the beam falls away from the sun
            vec3 dir = normalize(vec3(-uSunDir.x, -max(uSunDir.y, 0.35) - 0.6, -uSunDir.z * 0.9));
            vec3 toCam = normalize(cameraPosition - top);
            vec3 side = normalize(cross(dir, toCam));
            vec3 w = top + dir * (-position.y) * len + side * position.x * aData.z;
            vDist = length(cameraPosition - w);
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform float uStrength;
          varying vec2 vUv; varying float vSeed; varying float vDist;
          void main() {
            float across = 1.0 - pow(abs(vUv.x - 0.5) * 2.0, 1.6);
            float along = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
            float flick = 0.65 + 0.35 * sin(uTime * 0.35 + vSeed * 30.0);
            float streak = 0.7 + 0.3 * vnoise(vec2(vUv.x * 9.0 + vSeed * 10.0, vUv.y * 2.0 + uTime * 0.05));
            float near = smoothstep(1.5, 7.0, vDist) * smoothstep(140.0, 40.0, vDist);
            float a = across * along * flick * streak * near * uStrength * 0.16;
            gl_FragColor = vec4(uSunColor * a, 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  useFrame(() => {
    mat.uniforms.uStrength.value = live.shafts;
  });
  return <mesh geometry={geometry} material={mat} frustumCulled={false} renderOrder={5} />;
}

/* ------------------------------------------------------------------------ */
/* Particles: dust motes, fireflies, snow                                    */
/* ------------------------------------------------------------------------ */

function Particles({
  live,
  shared,
  kind,
  count,
}: {
  live: LivePalette;
  shared: Shared;
  kind: 'motes' | 'fireflies' | 'snow';
  count: number;
}) {
  const tex = useMemo(() => makeDotTexture(), []);
  const geometry = useMemo(() => {
    const r = rng(kind === 'snow' ? 11 : kind === 'motes' ? 12 : 13);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * 2;
      pos[i * 3 + 1] = r();
      pos[i * 3 + 2] = r();
      seed[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, [count, kind]);

  const mat = useMemo(() => {
    const box =
      kind === 'snow' ? 'vec3(26.0, 14.0, 44.0)' : kind === 'fireflies' ? 'vec3(26.0, 4.5, 60.0)' : 'vec3(18.0, 8.0, 34.0)';
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: kind === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { ...shared, uTex: { value: tex }, uAmount: { value: 0 }, uPixel: { value: 1 } },
      vertexShader: /* glsl */ `
        ${common}
        attribute float aSeed;
        uniform float uPixel;
        varying float vSeed; varying float vFade; varying vec3 vWorld;
        void main() {
          vec3 box = ${box};
          vec3 b = position;
          float t = uTime;
          vec3 p;
          ${
            kind === 'snow'
              ? `p.y = fract(b.y - t * (0.035 + aSeed * 0.03)) * box.y;
                 p.x = b.x * box.x * 0.5 + sin(t * 0.6 + aSeed * 30.0) * 0.6;
                 p.z = b.z * box.z;`
              : kind === 'fireflies'
              ? `p.x = b.x * box.x * 0.5 + sin(t * 0.3 + aSeed * 40.0) * 1.2;
                 p.y = 0.3 + b.y * box.y + sin(t * 0.5 + aSeed * 17.0) * 0.4;
                 p.z = b.z * box.z + cos(t * 0.25 + aSeed * 23.0) * 1.2;`
              : `p.x = b.x * box.x * 0.5 + sin(t * 0.08 + aSeed * 40.0) * 1.5;
                 p.y = 0.4 + fract(b.y + t * 0.004 * (aSeed - 0.3)) * box.y;
                 p.z = b.z * box.z + cos(t * 0.06 + aSeed * 23.0) * 1.5;`
          }
          // wrap the volume around the camera so particles are always nearby
          float camZ = cameraPosition.z;
          float z0 = camZ - box.z * 0.85;
          p.z = z0 + mod(p.z - z0 + box.z * 10.0 - camZ * 0.0, box.z);
          p.x += pathX(p.z);
          vWorld = p;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float d = -mv.z;
          vFade = smoothstep(0.4, 2.0, d) * smoothstep(box.z * 0.85, box.z * 0.4, d);
          vSeed = aSeed;
          float size = ${kind === 'snow' ? '0.06 + aSeed * 0.05' : kind === 'fireflies' ? '0.22 + aSeed * 0.12' : '0.03 + aSeed * 0.03'};
          gl_PointSize = min(size * uPixel / max(d, 0.1), ${kind === 'fireflies' ? '42.0' : '24.0'});
          vFade *= smoothstep(1.2, 3.0, d);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        ${common}
        uniform sampler2D uTex; uniform float uAmount;
        varying float vSeed; varying float vFade; varying vec3 vWorld;
        void main() {
          float a = texture2D(uTex, gl_PointCoord).a;
          ${
            kind === 'snow'
              ? `vec3 col = vec3(0.92, 0.95, 1.0) * (uAmbient * 0.9 + 0.45);
                 gl_FragColor = vec4(col, a * vFade * 0.85 * uAmount);`
              : kind === 'fireflies'
              ? `float blink = smoothstep(0.55, 1.0, sin(uTime * (0.9 + vSeed) + vSeed * 50.0) * 0.5 + 0.5);
                 vec3 col = mix(vec3(1.0, 0.82, 0.38), vec3(0.75, 1.0, 0.5), vSeed);
                 gl_FragColor = vec4(col * a * blink * vFade * 1.4 * uAmount, 1.0);`
              : `vec3 V = normalize(vWorld - cameraPosition);
                 float lit = 0.35 + pow(max(dot(V, uSunDir), 0.0), 4.0) * 1.6;
                 gl_FragColor = vec4(uSunColor * a * vFade * lit * 0.55 * uAmount, 1.0);`
          }
        }`,
    });
  }, [kind, tex]); // eslint-disable-line react-hooks/exhaustive-deps

  const { size, viewport } = useThree();
  useFrame(() => {
    mat.uniforms.uPixel.value = size.height * viewport.dpr * 1.1;
    mat.uniforms.uAmount.value = kind === 'snow' ? 1 : kind === 'fireflies' ? live.fireflies : live.motes;
  });
  return <points geometry={geometry} material={mat} frustumCulled={false} renderOrder={6} />;
}
