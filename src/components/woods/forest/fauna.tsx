'use client';

// Forest V6: chance meetings on the trail. A bluebird darts across ahead of you in the
// late morning, and at golden hour a fox trots out of the undergrowth, stops in the
// middle of the trail to look your way, and goes on. Both are painted sprite sheets,
// seen side-on as they cross, played when the walker reaches the right spot.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import type { LivePalette } from './palettes';
import { FOX_RUN, type Shared } from './layout';

/* ------------------------------------------------------------------------ */
/* Painted sprite sheets                                                     */
/* ------------------------------------------------------------------------ */

const FOX_FRAMES = 8; // 6 trot, 1 standing alert, 1 looking back over the shoulder
const FOX_W = 320;
const FOX_H = 200;

function makeFoxSheet() {
  const c = document.createElement('canvas');
  c.width = FOX_W * FOX_FRAMES;
  c.height = FOX_H;
  const g = c.getContext('2d')!;
  const orange = '#c9622a';
  const dark = '#2a1c16';
  const cream = '#f1e6d6';
  for (let f = 0; f < FOX_FRAMES; f++) {
    const stand = f >= 6;
    const look = f === 7;
    const ph = (f / 6) * Math.PI * 2;
    const bob = stand ? 0 : Math.sin(ph * 2) * 2.2;
    g.save();
    g.translate(f * FOX_W, bob);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // a leg: shoulder/hip, knee, foot; orange above, black stockings below
    const leg = (x0: number, y0: number, swing: number, front: boolean, shade: number) => {
      const lift = Math.max(0, -Math.cos(swing)) * (stand ? 0 : 1);
      const th = stand ? 0.04 : Math.sin(swing) * 0.5;
      const L1 = front ? 36 : 36;
      const L2 = front ? 42 : 44;
      const kx = x0 + Math.sin(th) * L1;
      const ky = y0 + Math.cos(th) * L1;
      const bend = (front ? -1 : 1) * (0.15 + lift * 0.9);
      const fx = kx + Math.sin(th + bend) * L2;
      const fy = Math.min(188, ky + Math.cos(th + bend) * L2);
      const tone = (hex: string) => {
        const n = parseInt(hex.slice(1), 16);
        const k = shade;
        return `rgb(${((n >> 16) & 255) * k | 0},${((n >> 8) & 255) * k | 0},${(n & 255) * k | 0})`;
      };
      g.strokeStyle = tone(orange);
      g.lineWidth = front ? 16 : 21;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(kx, ky);
      g.stroke();
      g.strokeStyle = tone(dark);
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(kx - Math.sin(th) * 8, ky - Math.cos(th) * 8);
      g.lineTo(kx, ky);
      g.lineTo(fx, fy);
      g.stroke();
      g.fillStyle = tone(dark);
      g.beginPath();
      g.ellipse(fx + 4, fy, 7, 4, 0, 0, Math.PI * 2);
      g.fill();
    };
    // far legs, in shadow
    leg(212, 104, ph + Math.PI, true, 0.62);
    leg(112, 100, ph, false, 0.62);
    // the brush: big, low, swinging a little, white at the tip
    const sw = stand ? -6 : Math.sin(ph) * 5;
    const tail = g.createLinearGradient(20, 0, 110, 0);
    tail.addColorStop(0, '#b4521f');
    tail.addColorStop(1, orange);
    g.fillStyle = tail;
    g.beginPath();
    g.moveTo(104, 84);
    g.bezierCurveTo(70, 76, 34, 86 + sw, 14, 112 + sw);
    g.bezierCurveTo(26, 128 + sw, 62, 118 + sw, 106, 104);
    g.closePath();
    g.fill();
    g.fillStyle = cream;
    g.beginPath();
    g.ellipse(18, 112 + sw, 11, 8, -0.5, 0, Math.PI * 2);
    g.fill();
    // body
    const body = g.createLinearGradient(0, 70, 0, 124);
    body.addColorStop(0, '#a94c1d');
    body.addColorStop(0.45, orange);
    body.addColorStop(1, '#d98a52');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(98, 92);
    g.bezierCurveTo(104, 72, 170, 70, 214, 76);
    g.bezierCurveTo(236, 80, 242, 108, 226, 122);
    g.bezierCurveTo(200, 128, 150, 120, 116, 118);
    g.bezierCurveTo(98, 114, 92, 102, 98, 92);
    g.fill();
    // pale belly and chest
    g.fillStyle = cream;
    g.beginPath();
    g.ellipse(170, 117, 40, 5, 0, 0, Math.PI * 2);
    g.fill();
    // near legs
    leg(214, 106, ph, true, 1);
    leg(114, 102, ph + Math.PI, false, 1);
    // neck and head: raised and alert when standing, turned toward the walker when looking
    const hx = stand ? 262 : 258;
    const hy = stand ? 52 : 66 + Math.sin(ph * 2) * 1.5;
    g.fillStyle = orange;
    g.beginPath();
    g.moveTo(206, 78);
    g.quadraticCurveTo(230, 60, hx - 6, hy - 4);
    g.lineTo(hx + 6, hy + 14);
    g.quadraticCurveTo(244, 100, 226, 112);
    g.closePath();
    g.fill();
    g.fillStyle = cream;
    g.beginPath();
    g.moveTo(232, 104);
    g.quadraticCurveTo(250, 92, hx + 4, hy + 14);
    g.lineTo(hx - 2, hy + 18);
    g.quadraticCurveTo(244, 104, 232, 112);
    g.closePath();
    g.fill();
    g.save();
    g.translate(hx, hy);
    if (look) {
      // facing us: a broad mask, both ears up, white cheeks
      g.fillStyle = orange;
      g.beginPath();
      g.ellipse(0, 4, 17, 15, 0, 0, Math.PI * 2);
      g.fill();
      for (const sx of [-1, 1]) {
        g.fillStyle = dark;
        g.beginPath();
        g.moveTo(sx * 6, -6);
        g.lineTo(sx * 17, -30);
        g.lineTo(sx * 18, -4);
        g.closePath();
        g.fill();
        g.fillStyle = cream;
        g.beginPath();
        g.ellipse(sx * 9, 12, 8, 6, sx * 0.4, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#141010';
        g.beginPath();
        g.ellipse(sx * 6.5, 1, 2.6, 2, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = cream;
      g.beginPath();
      g.moveTo(-6, 8);
      g.lineTo(6, 8);
      g.lineTo(0, 22);
      g.closePath();
      g.fill();
      g.fillStyle = '#141010';
      g.beginPath();
      g.ellipse(0, 21, 3, 2.4, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      // profile: tall ears, long fine muzzle
      g.fillStyle = dark;
      g.beginPath();
      g.moveTo(-8, -4);
      g.lineTo(-6, -30);
      g.lineTo(6, -6);
      g.closePath();
      g.fill();
      g.fillStyle = orange;
      g.beginPath();
      g.moveTo(-14, 0);
      g.bezierCurveTo(-12, -14, 10, -12, 16, 0);
      g.lineTo(36, 8);
      g.quadraticCurveTo(30, 14, 14, 14);
      g.quadraticCurveTo(-8, 18, -14, 0);
      g.fill();
      g.fillStyle = cream;
      g.beginPath();
      g.moveTo(6, 10);
      g.quadraticCurveTo(24, 14, 34, 10);
      g.quadraticCurveTo(26, 18, 8, 16);
      g.closePath();
      g.fill();
      g.fillStyle = '#141010';
      g.beginPath();
      g.ellipse(36, 8, 3, 2.4, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(6, -1, 2.4, 1.8, 0.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

const BIRD_FRAMES = 5; // wings up, half up, spread, down, tucked
const BIRD_W = 256;
const BIRD_H = 192;

function makeBirdSheet() {
  const c = document.createElement('canvas');
  c.width = BIRD_W * BIRD_FRAMES;
  c.height = BIRD_H;
  const g = c.getContext('2d')!;
  const azure = '#3b86d8';
  const deep = '#1d4b98';
  for (let f = 0; f < BIRD_FRAMES; f++) {
    g.save();
    g.translate(f * BIRD_W, 0);
    // wing tip for each frame, relative to the shoulder at (138, 92)
    const tips = [
      [-34, -80],
      [-56, -46],
      [-70, -4],
      [-40, 62],
      [-60, 4],
    ];
    const [tx, ty] = tips[f];
    const sx = 138,
      sy = 92;
    const wing = (shade: number, ox: number, oy: number) => {
      const grd = g.createLinearGradient(sx, sy, sx + tx, sy + ty);
      grd.addColorStop(0, shade < 1 ? '#2a5fa8' : azure);
      grd.addColorStop(0.65, shade < 1 ? '#17407e' : '#2f72c4');
      grd.addColorStop(1, shade < 1 ? '#0f2c5a' : deep);
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(sx + 12 + ox, sy + oy);
      // leading edge out to the tip, then back along the fanned flight feathers
      g.quadraticCurveTo(sx + tx * 0.4 + 10 + ox, sy + ty * 0.55 + oy - 6, sx + tx + ox, sy + ty + oy);
      const n = 6;
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const bx = sx + tx * (1 - t) - 22 * t + ox;
        const by = sy + ty * (1 - t) + 4 * t + oy;
        const nx = -ty,
          ny = tx;
        const len = Math.hypot(nx, ny) || 1;
        g.lineTo(bx + (nx / len) * 9 * (1 - t * 0.4), by + (ny / len) * 9 * (1 - t * 0.4));
        g.lineTo(bx, by);
      }
      g.closePath();
      g.fill();
    };
    if (f !== 4) wing(0.7, 6, -2); // far wing
    // tail: long and forked
    g.fillStyle = deep;
    g.beginPath();
    g.moveTo(104, 94);
    g.lineTo(38, 98);
    g.lineTo(54, 104);
    g.lineTo(40, 110);
    g.lineTo(108, 102);
    g.closePath();
    g.fill();
    // body: azure back, rust breast, pale belly
    const body = g.createLinearGradient(0, 78, 0, 112);
    body.addColorStop(0, azure);
    body.addColorStop(0.5, '#c2703a');
    body.addColorStop(1, '#e8dccb');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(100, 96);
    g.bezierCurveTo(118, 78, 160, 74, 180, 84);
    g.bezierCurveTo(186, 96, 170, 110, 140, 110);
    g.bezierCurveTo(118, 110, 104, 104, 100, 96);
    g.fill();
    // head
    g.fillStyle = azure;
    g.beginPath();
    g.ellipse(184, 82, 15, 13, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#222';
    g.beginPath();
    g.moveTo(197, 80);
    g.lineTo(211, 84);
    g.lineTo(197, 87);
    g.closePath();
    g.fill();
    g.fillStyle = '#0c0c10';
    g.beginPath();
    g.arc(188, 80, 2.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.beginPath();
    g.arc(188.8, 79.2, 0.9, 0, Math.PI * 2);
    g.fill();
    wing(1, 0, 0); // near wing
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

/* ------------------------------------------------------------------------ */
/* A sprite that crosses the trail once the walker reaches a spot            */
/* ------------------------------------------------------------------------ */

function spriteMaterial(shared: Shared, tex: THREE.Texture, frames: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      ...shared,
      uTex: { value: tex },
      uFrame: { value: 0 },
      uFlip: { value: 1 },
      uPos: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector2(1, 1) },
      uFade: { value: 0 },
    },
    vertexShader: /* glsl */ `
      ${common}
      uniform float uFrame; uniform float uFlip; uniform vec3 uPos; uniform vec2 uSize;
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vec2 u = uv;
        if (uFlip < 0.0) u.x = 1.0 - u.x;
        vUv = vec2((u.x + uFrame) / ${frames.toFixed(1)}, u.y);
        // stand broadside to the walker
        vec3 toCam = cameraPosition - uPos; toCam.y = 0.0;
        vec3 right = normalize(vec3(-toCam.z, 0.0, toCam.x));
        vec3 w = uPos + right * position.x * uSize.x + vec3(0.0, position.y * uSize.y, 0.0);
        vWorld = w;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D uTex; uniform float uFade;
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vec4 t = texture2D(uTex, vUv);
        if (t.a < 0.45) discard;
        vec3 col = t.rgb * (uAmbient * 1.25 + 0.32);
        // warm rim light when the sun is low behind it
        vec3 V = normalize(vWorld - cameraPosition);
        col += uSunColor * t.rgb * pow(max(dot(V, uSunDir), 0.0), 2.0) * 0.8;
        gl_FragColor = vec4(applyFog(col, vWorld), smoothstep(0.45, 0.6, t.a) * uFade);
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
function useCrossing(triggerZ: number) {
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

function crossingTime(st: { armed: boolean; t: number; triggerZ: number }, camZ: number, dt: number, keys: [number, number][], rearm = 5) {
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

export function Fox({ shared }: { live: LivePalette; shared: Shared }) {
  const tex = useMemo(() => makeFoxSheet(), []);
  const mat = useMemo(() => spriteMaterial(shared, tex, FOX_FRAMES), [shared, tex]);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), []);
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
    mat.uniforms.uSize.value.set(1.8, 1.12);
    const total = T1 + T2 + T3 + T4;
    mat.uniforms.uFade.value = Math.min(1, t / 0.3, (total - t) / 0.5);
  });
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />;
}

export function Bird({ shared }: { live: LivePalette; shared: Shared }) {
  const tex = useMemo(() => makeBirdSheet(), []);
  const mat = useMemo(() => spriteMaterial(shared, tex, BIRD_FRAMES), [shared, tex]);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const TRIGGER = -24;
  const CROSS = -38; // where it crosses the trail
  const st = useCrossing(TRIGGER);
  const D = 4.2;
  // it is coming in over the trail by the time you are 8 m from where it crosses
  const keys: [number, number][] = [
    [0, 0],
    [TRIGGER - CROSS - 8, D * 0.35],
  ];
  useFrame(({ camera, clock }, dt) => {
    const now = clock.elapsedTime;
    const t = crossingTime(st.current, camera.position.z, dt, keys);
    // a short beat to watch it pass over the trail
    HOLD.bird = t >= 0 && t < D * 0.75 ? CROSS + 6 : null;
    if (t < 0 || t > D || camera.position.z < CROSS + 1) {
      mat.uniforms.uFade.value = 0;
      return;
    }
    const u = t / D;
    // swoops in from the right, dips low over the trail (under the words on screen), and climbs away into the trees
    const z = CROSS + 1 - u * 2;
    const px = PATH_JS(z);
    const x = px + 9 - u * 18;
    const y = 2.6 - Math.sin(u * Math.PI) * 2.0 + u * 1.0;
    // bounding flight: a burst of wingbeats, then a short glide with wings tucked
    const cyc = (now * 1.6) % 1;
    let frame: number;
    if (cyc < 0.62) frame = [0, 1, 2, 3, 2, 1][Math.floor((now * 22) % 6)];
    else frame = 4;
    mat.uniforms.uFrame.value = frame;
    mat.uniforms.uFlip.value = 1;
    mat.uniforms.uPos.value.set(x, y, z);
    mat.uniforms.uSize.value.set(1.9, 1.42);
    mat.uniforms.uFade.value = Math.min(1, t / 0.25, (D - t) / 0.3);
  });
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />;
}
