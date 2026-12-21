'use client';

// Forest V6: chance meetings on the trail. A bluebird darts across ahead of you in the
// late morning, and at golden hour a fox trots out of the undergrowth, stops in the
// middle of the trail to look your way, and goes on. Both are painted sprite sheets,
// seen side-on as they cross, played when the walker reaches the right spot.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import type { LivePalette } from './palettes';
import { FOX_RUN, type Shared } from './layout';
import { BIRD_COLS, BIRD_FEET_V, BIRD_H, BIRD_PAD, BIRD_ROWS, BIRD_W, FOX_FRAMES, FOX_H, FOX_PAD, FOX_W, paintBirdSheet, paintFoxSheet } from './fauna-paint';

/* ------------------------------------------------------------------------ */
/* Painted sprite sheets (see fauna-paint.ts)                                 */
/* ------------------------------------------------------------------------ */

/**
 * A texture for a painted sheet. Painting takes a moment, so it happens when the browser
 * is idle after the forest has appeared, not while the page is loading.
 */
function useSheet(paint: () => HTMLCanvasElement, w: number, h: number) {
  const tex = useMemo(() => {
    const blank = document.createElement('canvas');
    blank.width = w;
    blank.height = h;
    const t = new THREE.CanvasTexture(blank);
    t.colorSpace = THREE.NoColorSpace;
    t.premultiplyAlpha = true;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    return t;
  }, [w, h]);
  useEffect(() => {
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      tex.image = paint();
      tex.needsUpdate = true;
    };
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const id = ric ? ric(run, { timeout: 4000 }) : window.setTimeout(run, 1500);
    return () => {
      done = true;
      if (!ric) clearTimeout(id);
    };
  }, [tex, paint]);
  return tex;
}

/* ------------------------------------------------------------------------ */
/* A sprite that crosses the trail once the walker reaches a spot            */
/* ------------------------------------------------------------------------ */

/**
 * A painted sheet laid out as a grid of frames (cols x rows), with the rim masks in the
 * same grid below it. cellH and rimOff are the frame height and the rim grid's offset as
 * fractions of the whole sheet's height.
 */
function spriteMaterial(shared: Shared, tex: THREE.Texture, cols: number, rows: number, cellH: number, rimOff: number, rimK: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      ...shared,
      uTex: { value: tex },
      uFrame: { value: 0 },
      uFlip: { value: 1 },
      uPos: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector2(1, 1) },
      uFade: { value: 0 },
      uCellH: { value: cellH },
      uRimOff: { value: rimOff },
      uRimK: { value: rimK },
    },
    vertexShader: /* glsl */ `
      ${common}
      uniform float uFrame; uniform float uFlip; uniform vec3 uPos; uniform vec2 uSize;
      varying vec2 vUv; varying vec3 vWorld; varying float vRow;
      void main() {
        vec2 u = uv;
        if (uFlip < 0.0) u.x = 1.0 - u.x;
        float c = mod(uFrame, ${cols.toFixed(1)});
        vRow = floor(uFrame / ${cols.toFixed(1)} + 0.001);
        vUv = vec2((u.x + c) / ${cols.toFixed(1)}, u.y);
        // stand broadside to the walker
        vec3 toCam = cameraPosition - uPos; toCam.y = 0.0;
        vec3 right = normalize(vec3(-toCam.z, 0.0, toCam.x));
        vec3 w = uPos + right * position.x * uSize.x + vec3(0.0, position.y * uSize.y, 0.0);
        vWorld = w;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D uTex; uniform float uFade; uniform float uCellH; uniform float uRimOff; uniform float uRimK;
      varying vec2 vUv; varying vec3 vWorld; varying float vRow;
      void main() {
        // the painted animal in its cell, and its rim mask in the matching cell below
        float v = 1.0 - (vRow + 1.0 - vUv.y) * uCellH;
        vec4 t = texture2D(uTex, vec2(vUv.x, v));
        if (t.a < 0.02) discard;
        float rim = texture2D(uTex, vec2(vUv.x, v - uRimOff)).r;
        vec3 alb = t.rgb / t.a;
        // ambient from the forest around it, a little brighter on top where the sky reaches
        vec3 col = alb * (uAmbient * 1.25 + 0.3) * (0.9 + 0.2 * vUv.y);
        // the coat's edges catch the sun, strongest when it is low and behind the animal
        vec3 V = normalize(vWorld - cameraPosition);
        float back = pow(max(dot(V, uSunDir), 0.0), 2.0);
        col += uSunColor * (alb * 0.6 + 0.25) * rim * (0.35 + 1.4 * back) * uRimK;
        col += uSunColor * alb * back * 0.35;
        // and, in the enchanted dark, a faint glow of foxfire on the fur
        col += vec3(0.35, 0.9, 0.7) * rim * uMagic * 0.25;
        float a = t.a * uFade;
        gl_FragColor = vec4(applyFog(col, vWorld) * a, a);
      }`,
  });
}

/**
 * The walker pauses for a moment to watch: while an animal's key moment plays, the camera
 * will not walk closer than these depths. Read by the camera driver.
 */
export const HOLD: { fox: number | null; bird: number | null } = { fox: null, bird: null };

/**
 * Tracks one crossing. It starts when the walker reaches the trigger and plays in real
 * time, but never falls behind the walker: if they move quickly, the animation is carried
 * forward by how far they have come.
 */
export function useCrossing(triggerZ: number) {
  return useRef({ armed: true, t: -1, triggerZ });
}

/** Piecewise-linear map from distance walked since the trigger to animation time (flat after the last key). */
function walkTime(s: number, keys: [number, number][]) {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [s0, t0] = keys[i - 1];
    const [s1, t1] = keys[i];
    if (s <= s1) return t0 + ((s - s0) / (s1 - s0)) * (t1 - t0);
  }
  return keys[keys.length - 1][1];
}

export function crossingTime(st: { armed: boolean; t: number; triggerZ: number }, camZ: number, dt: number, keys: [number, number][], rearm = 5) {
  if (camZ > st.triggerZ + rearm) {
    st.armed = true;
    st.t = -1;
  }
  if (st.armed && camZ < st.triggerZ) {
    st.armed = false;
    st.t = 0;
  }
  if (st.t < 0) return -1;
  st.t = Math.max(st.t + Math.min(dt, 0.1), walkTime(st.triggerZ - camZ, keys));
  return st.t;
}

/** A soft shadow on the ground beneath an animal. */
export const SHADOW_GEO = /* @__PURE__ */ (() => (typeof window === 'undefined' ? null : new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)))();
export function makeShadowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; varying vec2 vUv;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        float a = (1.0 - smoothstep(0.15, 1.0, d)) * uOpacity;
        gl_FragColor = vec4(0.05, 0.03, 0.02, a);
      }`,
  });
}

export function Fox({ shared }: { live: LivePalette; shared: Shared }) {
  const tex = useSheet(paintFoxSheet, FOX_W * FOX_FRAMES, FOX_H * 2 + FOX_PAD);
  const mat = useMemo(() => {
    const ch = FOX_H * 2 + FOX_PAD;
    return spriteMaterial(shared, tex, FOX_FRAMES, 1, FOX_H / ch, (FOX_H + FOX_PAD) / ch, 1);
  }, [shared, tex]);
  // the paws sit 12/200 of the way up the frame; drop the plane so they touch the trail
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).translate(0, 0.5 - 12 / 200, 0), []);
  const shadowGeo = SHADOW_GEO!;
  const shadowMat = useMemo(() => makeShadowMaterial(), []);
  const shadow = useRef<THREE.Mesh>(null);

  const AHEAD = 18;
  const st = useCrossing(FOX_RUN.z + AHEAD);
  const T1 = 2.9, // trot in to the middle of the trail
    T2 = 0.9, // stop, alert
    T3 = 1.6, // look at the walker
    T4 = 3.0; // trot on
  // however fast you walk, it has reached the trail by the time you are 8 m out
  const keys: [number, number][] = [
    [0, 0],
    [AHEAD - 8, T1],
  ];
  useFrame(({ camera, clock }, dt) => {
    const now = clock.elapsedTime;
    const t = crossingTime(st.current, camera.position.z, dt, keys);
    // you stop about 6 m away while it looks at you
    HOLD.fox = t >= 0 && t < T1 + T2 + T3 ? FOX_RUN.z + 6 : null;
    if (t < 0 || t > T1 + T2 + T3 + T4 || camera.position.z < FOX_RUN.z + 1.2) {
      mat.uniforms.uFade.value = 0;
      shadowMat.uniforms.uOpacity.value = 0;
      return;
    }
    const z = FOX_RUN.z;
    const px = PATH_JS(z);
    const span = FOX_RUN.half;
    let x: number;
    let frame: number;
    if (t < T1) {
      const u = t / T1;
      x = px - span + span * (u * 0.92 + 0.08 * Math.sin(u * Math.PI * 0.5));
      frame = Math.floor((now * 11) % 6);
    } else if (t < T1 + T2) {
      x = px;
      frame = 6;
    } else if (t < T1 + T2 + T3) {
      x = px;
      frame = 7;
    } else {
      const u = (t - T1 - T2 - T3) / T4;
      x = px + span * u;
      frame = Math.floor((now * 11) % 6);
    }
    mat.uniforms.uFrame.value = frame;
    mat.uniforms.uFlip.value = -1;
    mat.uniforms.uPos.value.set(x, 0, z);
    mat.uniforms.uSize.value.set(2.0, 1.25);
    const total = T1 + T2 + T3 + T4;
    mat.uniforms.uFade.value = Math.min(1, t / 0.3, (total - t) / 0.5);
    shadowMat.uniforms.uOpacity.value = mat.uniforms.uFade.value * 0.42;
    shadow.current?.position.set(x, 0.03, z);
  });
  return (
    <>
      <mesh ref={shadow} geometry={shadowGeo} material={shadowMat} scale={[1.4, 1, 0.46]} frustumCulled={false} renderOrder={1} />
      <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />
    </>
  );
}

export function Bird({ shared }: { live: LivePalette; shared: Shared }) {
  const tex = useSheet(paintBirdSheet, BIRD_W * BIRD_COLS, BIRD_H * BIRD_ROWS * 2 + BIRD_PAD);
  const mat = useMemo(() => {
    const ch = BIRD_H * BIRD_ROWS * 2 + BIRD_PAD;
    return spriteMaterial(shared, tex, BIRD_COLS, BIRD_ROWS, BIRD_H / ch, (BIRD_H * BIRD_ROWS + BIRD_PAD) / ch, 0.85);
  }, [shared, tex]);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const shadowGeo = SHADOW_GEO!;
  const shadowMat = useMemo(() => makeShadowMaterial(), []);
  const shadow = useRef<THREE.Mesh>(null);
  const TRIGGER = -24;
  const LAND = -38; // where it lands on the trail
  const st = useCrossing(TRIGGER);
  const SX = 2.4;
  const SY = 1.8;
  const FLY = 2.0, // swooping in to land
    STAND = 0.7, // crest up, looking about
    PECK = 0.9, // two quick pecks at the acorn
    ACORN = 1.1, // stands with the acorn in its bill
    AWAY = 1.6; // and off into the trees with it
  const D = FLY + STAND + PECK + ACORN + AWAY;
  const GROUND_Y = (0.5 - BIRD_FEET_V) * SY;
  // it is nearly down by the time you reach the spot where you stop to watch
  const keys: [number, number][] = [
    [0, 0],
    [TRIGGER - LAND - 5.5, FLY * 0.85],
  ];
  useFrame(({ camera, clock }, dt) => {
    const now = clock.elapsedTime;
    const t = crossingTime(st.current, camera.position.z, dt, keys);
    // you stop about 4 m short of it while it is on the ground
    HOLD.bird = t >= 0 && t < D - AWAY + 0.1 ? LAND + 4.2 : null;
    if (t < 0 || t > D || camera.position.z < LAND + 1) {
      mat.uniforms.uFade.value = 0;
      shadowMat.uniforms.uOpacity.value = 0;
      return;
    }
    const land: [number, number, number] = [PATH_JS(LAND) + 0.35, GROUND_Y, LAND];
    let x = land[0],
      y = land[1],
      z = land[2],
      frame = 9,
      shadowK = 1;
    const flap = (rate: number) => Math.floor((now * rate) % 8);
    if (t < FLY) {
      // a long swoop down from the right, a glide, and a flare of the wings to land
      const u = t / FLY;
      const s = 1 - Math.pow(1 - u, 2.2);
      x = land[0] + 8 * (1 - s);
      z = land[2] - 1.6 * (1 - s);
      y = land[1] + 0.12 + 3.1 * Math.pow(1 - s, 1.5);
      frame = u < 0.62 ? flap(24) : u < 0.86 ? 8 : 0;
      shadowK = Math.max(0, 1 - (y - land[1]) / 2.5);
    } else if (t < FLY + STAND) {
      frame = 9;
    } else if (t < FLY + STAND + PECK) {
      const k = (t - FLY - STAND) / PECK;
      frame = k < 0.25 || (k > 0.5 && k < 0.75) ? 10 : 9;
    } else if (t < FLY + STAND + PECK + ACORN) {
      const k = (t - FLY - STAND - PECK) / ACORN;
      frame = 11;
      // a little hop, pleased with itself
      if (k > 0.45 && k < 0.65) y += Math.sin(((k - 0.45) / 0.2) * Math.PI) * 0.08;
    } else {
      // off, up and away to the left with its prize
      const u = (t - D + AWAY) / AWAY;
      const s = u * u;
      x = land[0] - 9 * s;
      z = land[2] - 2 * s;
      y = land[1] + 0.12 + 3.6 * Math.pow(u, 1.4);
      frame = flap(28);
      shadowK = Math.max(0, 1 - (y - land[1]) / 2.5);
    }
    mat.uniforms.uFrame.value = frame;
    mat.uniforms.uFlip.value = 1;
    mat.uniforms.uPos.value.set(x, y, z);
    mat.uniforms.uSize.value.set(SX, SY);
    mat.uniforms.uFade.value = Math.min(1, t / 0.25, (D - t) / 0.3);
    shadowMat.uniforms.uOpacity.value = mat.uniforms.uFade.value * 0.38 * shadowK;
    shadow.current?.position.set(x + 0.05, 0.03, z);
  });
  return (
    <>
      <mesh ref={shadow} geometry={shadowGeo} material={shadowMat} scale={[0.7, 1, 0.26]} frustumCulled={false} renderOrder={1} />
      <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />
    </>
  );
}
