'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { palettes, toLive, lerpLiveArc, type LivePalette } from './palettes';
import { makeDotTexture, makeFernTexture, makeFoliageTexture, makeGrassTexture, rng } from './textures';
import { Butterflies, Deer, Flowers, Pines, Stones, nearDeer } from './flora';
import { Blooms, Webs } from './bloom';
import { Jay3D } from './bird3d';
import { Fox3D } from './fox3d';
import { Finds, type FindAnchor } from './finds';
import { TeaTable } from './teatable';
import { OptInGrade } from './grade';
import { Cottage, type EntryState } from './cottage';
import { AP, FLOOR, IN_AP, toWorld } from './cottage-kit';
import { Bridge, BRIDGE, Creek, CreekStones } from './creek';
import { START_Z, END_Z, CLEARING, makeShared, inClearing, inCreek, inFoxRun, nearFind, nearJayStump, nearCottage, nearSign, COTTAGE, trunkLayout, branchLayout, depthAt, type Shared } from './layout';
export { START_Z, END_Z };

export interface ForestProps {
  progress: React.MutableRefObject<number>;
  /** Where the visitor is pointing in the clearing (NDC), so the fireflies can gather there. */
  gather?: React.MutableRefObject<{ x: number; y: number; on: number }>;
  /** Where on screen each find along the trail is, for the cards that point them out. */
  finds?: React.MutableRefObject<FindAnchor[]>;
  /** Stepping inside the cottage at the end of the trail. */
  entry?: React.MutableRefObject<EntryState>;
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

function Forest({ progress, gather, finds, entry, winter, quality = 'high' }: ForestProps) {
  const live = useMemo(() => toLive(palettes.dawn), []);
  const shared = useMemo(() => makeShared(live), [live]);
  const scale = quality === 'low' ? 0.55 : 1;

  useEffect(() => {
    shared.uWinter.value = winter ? 1 : 0;
  }, [winter, shared]);

  return (
    <>
      <Driver live={live} shared={shared} progress={progress} entry={entry} />
      <Precompile />
      <OptInGrade quality={quality} entry={entry} />
      <Sky live={live} shared={shared} />
      <Ground live={live} shared={shared} />
      <Trunks live={live} shared={shared} count={Math.round(1100 * scale)} />
      <Flowers live={live} shared={shared} count={Math.round(5200 * scale)} />
      <Cottage shared={shared} entry={entry} />
      {/* what can't be seen from inside the cottage (through its small windows, at night) is
          set aside while you're in there, so turning round the room stays smooth */}
      <Outdoors entry={entry}>
        <Blooms live={live} shared={shared} count={Math.round(560 * scale)} />
        <Pines live={live} shared={shared} trunks={Math.round(1100 * scale)} />
        <Foliage live={live} shared={shared} layer="canopy" count={Math.round(760 * scale)} />
        <Branches live={live} shared={shared} count={Math.round(1100 * scale)} />
        <Foliage live={live} shared={shared} layer="mid" count={Math.round(4000 * scale)} trunks={Math.round(1100 * scale)} />
        <Foliage live={live} shared={shared} layer="shrub" count={Math.round(1500 * scale)} />
        <Ferns live={live} shared={shared} count={Math.round(4200 * scale)} />
        <Ferns live={live} shared={shared} count={Math.round(7000 * scale)} grass />
        <Creek live={live} shared={shared} />
        <CreekStones live={live} shared={shared} />
        <Bridge live={live} shared={shared} />
        <Webs shared={shared} count={quality === 'low' ? 6 : 9} />
        <Stones live={live} shared={shared} count={Math.round(240 * scale)} />
        <Deer live={live} shared={shared} />
        <Fox3D shared={shared} />
        <Jay3D shared={shared} />
        <Finds shared={shared} anchors={finds} />
        <TeaTable shared={shared} />
        <Butterflies live={live} shared={shared} count={Math.round(70 * scale)} />
        <Mushrooms live={live} shared={shared} count={Math.round(260 * scale)} />
        <Mist live={live} shared={shared} />
        <Shafts live={live} shared={shared} />
        <Particles live={live} shared={shared} kind="motes" count={Math.round(900 * scale)} />
        <Particles live={live} shared={shared} kind="leaves" count={Math.round(320 * scale)} />
      </Outdoors>
      <Particles live={live} shared={shared} kind="fireflies" count={Math.round(260 * scale)} gather={gather} />
      {winter && <Particles live={live} shared={shared} kind="snow" count={Math.round(2600 * scale)} />}
    </>
  );
}

/** Hidden while the camera is all the way inside the cottage. */
function Outdoors({ entry, children }: { entry?: React.MutableRefObject<EntryState>; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current || !entry) return;
    const inside = entry.current.k > 0.995 && entry.current.target > 0.5;
    g.current.visible = !inside || (typeof window !== 'undefined' && (window as unknown as { __outsideAlways?: boolean }).__outsideAlways === true);
  });
  return <group ref={g}>{children}</group>;
}

/* ------------------------------------------------------------------------ */
/* Prepare everything up front                                               */
/* ------------------------------------------------------------------------ */

/**
 * The GPU builds each shader the first time something using it is drawn, and on some
 * machines that takes a noticeable moment: if it happens mid-walk (the jay landing, the
 * fox stepping out, a find coming into view) the walk hitches. So while the woods fade in,
 * build every shader and upload every texture in the scene, hidden things included, and
 * again once late arrivals (the fox model) have loaded.
 */
function Precompile() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    const seen = new WeakSet<THREE.Texture>();
    const run = () => {
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) {
          hidden.push(o);
          o.visible = true;
        }
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
          const texs: unknown[] = [(mat as THREE.MeshBasicMaterial).map];
          const u = (mat as THREE.ShaderMaterial).uniforms;
          if (u) for (const k in u) texs.push(u[k]?.value);
          for (const t of texs) {
            if (t instanceof THREE.Texture && t.image && !seen.has(t)) {
              seen.add(t);
              gl.initTexture(t);
            }
          }
        }
      });
      try {
        // starts every build now (in parallel where the browser allows); nothing is drawn
        if (gl.extensions.has('KHR_parallel_shader_compile')) void gl.compileAsync(scene, camera).catch(() => {});
        else gl.compile(scene, camera);
      } finally {
        for (const o of hidden) o.visible = false;
      }
    };
    const ids = [300, 1500, 3200, 5000, 8000, 12000].map((ms) => window.setTimeout(run, ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [gl, scene, camera]);
  return null;
}

/* ------------------------------------------------------------------------ */
/* Camera + palette driver                                                   */
/* ------------------------------------------------------------------------ */

/** Inside the cottage: how far in from the door you stand at first, your eye's height, and how high you look. */
const INSIDE = { door: 0.85, eye: FLOOR + 1.52, lookUp: FLOOR + 2.15 };
function angDiff(a: number, b: number) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function Driver({
  live,
  shared,
  progress,
  entry,
}: {
  live: LivePalette;
  shared: Shared;
  progress: React.MutableRefObject<number>;
  entry?: React.MutableRefObject<EntryState>;
}) {
  const { camera, gl, scene } = useThree();
  const p = useRef(progress.current);
  const look = useRef(new THREE.Vector3());
  const pointer = useRef({ x: 0, y: 0, mouse: false });
  const touchLook = useRef({ yaw: 0, active: false, lock: 0, x: 0, x0: 0, y0: 0, last: 0 });
  const trailYaw = useRef(0);
  const bg = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.mouse = e.pointerType === 'mouse';
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    // on a touch screen, a sideways swipe on the trail turns your head; an up-and-down one
    // still walks you on
    const T = touchLook.current;
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      T.active = true;
      T.lock = 0;
      T.x = T.x0 = e.touches[0].clientX;
      T.y0 = e.touches[0].clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!T.active || e.touches.length !== 1) return;
      const x = e.touches[0].clientX;
      const y = e.touches[0].clientY;
      if (T.lock === 0 && Math.hypot(x - T.x0, y - T.y0) > 10) T.lock = Math.abs(x - T.x0) > Math.abs(y - T.y0) * 1.2 ? 1 : 2;
      if (T.lock === 1) T.yaw = THREE.MathUtils.clamp(T.yaw + ((x - T.x) / window.innerWidth) * 2.4, -1.35, 1.35);
      T.x = x;
    };
    const onEnd = () => {
      T.active = false;
      T.last = performance.now();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  const sway = useRef({ x: 0, y: 0 });
  const vel = useRef(0);
  const stride = useRef(0);
  const roll = useRef(0);
  const smoothLook = useRef<THREE.Vector3 | null>(null);
  const first = useRef(true);
  // the walk up to the cottage door and through it: from where the trail ends, up the
  // stepping stones, under the arch, and a step inside into the warm
  const way = useMemo(() => {
    const n = new THREE.Vector3(COTTAGE.n.x, 0, COTTAGE.n.z);
    const door = new THREE.Vector3(COTTAGE.door.x, 0, COTTAGE.door.z);
    const at = (d: number, y: number) => door.clone().addScaledVector(n, d).setY(y);
    const start = new THREE.Vector3(PATH_JS(END_Z), 1.7, END_Z);
    const curve = new THREE.CatmullRomCurve3([start, at(7, 1.68), at(3, 1.7), at(0.9, 1.74), at(-INSIDE.door, INSIDE.eye)], false, 'centripetal');
    return { curve, n, lookDoor: at(0, 1.5), lookIn: at(-6, INSIDE.lookUp), pos: new THREE.Vector3(), aim: new THREE.Vector3() };
  }, []);
  const entK = useRef(0);
  const roomFovRef = useRef(58);
  // inside, the camera goes round the tree: where it is and where it looks, each as an angle
  // and distance from the trunk (in the cottage's own terms) and a height
  const room = useRef({ a: Math.PI / 2, r: AP - INSIDE.door, y: INSIDE.eye, la: -Math.PI / 2, lr: 1.15, ly: INSIDE.lookUp });

  useFrame((state, dt) => {
    const d = Math.min(dt, 0.05);
    const now = state.clock.elapsedTime;
    shared.uTime.value = now;
    // the light follows how deep you are: the day passes as you walk in
    lerpLiveArc(live, p.current, first.current ? 1 : 1 - Math.exp(-d * 3));
    first.current = false;
    shared.uFogDensity.value = live.fogDensity;
    shared.uMagic.value = live.magic;
    const el = THREE.MathUtils.degToRad(live.sunElevation);
    shared.uSunDir.value.set(0.12, Math.sin(el), -Math.cos(el)).normalize();
    bg.copy(live.fog);
    scene.background = bg;

    // a critically damped spring toward the scroll position: soft starts, soft stops
    const k = 7.5;
    // the jay and the fox lead the way up the trail now, so the walk never stops for them
    const target = progress.current;
    const accel = (target - p.current) * k * k - vel.current * 2 * k;
    vel.current += accel * d;
    p.current += vel.current * d;
    const t = p.current;
    const z = THREE.MathUtils.lerp(START_Z, END_Z, t);
    const speed = Math.min(1, Math.abs(vel.current) * 9); // 0 standing, 1 walking briskly

    // footsteps: a gentle rise and fall, a little side to side
    stride.current += Math.abs(vel.current * (END_Z - START_Z)) * d * 1.15;
    const ph = stride.current * Math.PI;
    const bobY = (Math.abs(Math.sin(ph)) - 0.6) * 0.07 * speed;
    const bobX = Math.sin(ph) * 0.035 * speed;
    const breathe = Math.sin(now * 0.6) * 0.018;
    camera.position.set(PATH_JS(z) + bobX, 1.7 + bobY + breathe + BRIDGE.liftAt(z), z);

    sway.current.x += (pointer.current.x - sway.current.x) * (1 - Math.exp(-d * 1.6));
    sway.current.y += (pointer.current.y - sway.current.y) * (1 - Math.exp(-d * 1.6));
    const ahead = z - 10;
    const idle = Math.sin(now * 0.21) * 0.35 + Math.sin(now * 0.13 + 1.7) * 0.2;
    const mouse = pointer.current.mouse;
    look.current.set(
      PATH_JS(ahead) + (mouse ? 0 : sway.current.x * 1.2) + idle * (1 - speed * 0.6),
      2.5 - (mouse ? 0 : sway.current.y * 0.8) + Math.sin(now * 0.31) * 0.1 + (1 - speed) * 0.25 + THREE.MathUtils.smoothstep(t, 0.86, 0.97) * 1.5,
      ahead
    );
    // smooth the gaze direction (not the point) so it never trails behind the walker
    look.current.sub(camera.position);
    if (!smoothLook.current) smoothLook.current = look.current.clone();
    smoothLook.current.lerp(look.current, 1 - Math.exp(-d * 3.2));
    // look about as you walk, the same way as in the cottage: the mouse toward either edge
    // turns your head well round, a little up and down too; on a phone, swipe sideways
    // (and your gaze drifts back to the trail a moment after you let go)
    const TL = touchLook.current;
    if (!TL.active && performance.now() - TL.last > 1400) TL.yaw *= Math.exp(-d * 0.9);
    const wantYaw = mouse ? -Math.sign(sway.current.x) * Math.pow(Math.abs(sway.current.x), 1.25) * 0.95 : TL.yaw;
    trailYaw.current += (wantYaw - trailYaw.current) * (1 - Math.exp(-d * (mouse ? 6 : 9)));
    const gaze = smoothLook.current.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), trailYaw.current);
    if (mouse) gaze.y -= sway.current.y * 0.32 * Math.hypot(gaze.x, gaze.z);
    look.current.copy(camera.position).add(gaze);

    // stepping inside: walk the stepping stones up to the door and through it
    if (entry) {
      const goIn = entry.current.target > 0.5;
      entK.current = THREE.MathUtils.clamp(entK.current + (goIn ? d / 4.6 : -d / 2.6), 0, 1);
      if (process.env.NODE_ENV !== 'production') {
        // for checking the walk in frame by frame while developing
        const o = (window as unknown as { __entryK?: number }).__entryK;
        if (typeof o === 'number') entK.current = o;
      }
      entry.current.k = entK.current;
    }
    // inside, the camera stays at the door until it has come back from whichever wall it was at
    const R0 = room.current;
    const atDoor = Math.abs(angDiff(R0.a, Math.PI / 2)) < 0.12 && Math.abs(R0.r - (AP - INSIDE.door)) < 0.15 && Math.abs(angDiff(R0.la, -Math.PI / 2)) < 0.12;
    if (entry && entry.current.target < 0.5 && !atDoor) entK.current = 1;
    if (entry) entry.current.k = entK.current;
    const ek = entK.current;
    if (ek > 0) {
      const e = ek * ek * (3 - 2 * ek);
      way.curve.getPoint(e, way.pos);
      way.pos.y += Math.sin(e * 40) * 0.025 * Math.sin(Math.PI * e); // footsteps on the stones
      const w = Math.min(1, ek * 6);
      camera.position.lerp(way.pos, w);
      way.aim.copy(way.lookDoor).lerp(way.lookIn, THREE.MathUtils.smoothstep(e, 0.55, 0.95));
      look.current.lerp(way.aim, w);
    }
    if (ek >= 1 && entry) {
      // in the room: turn to the wall chosen, round the tree
      const v = entry.current.view;
      const phone = ((camera as THREE.PerspectiveCamera).aspect || 1) < 0.9;
      const T =
        v < 0 || entry.current.target < 0.5
          ? phone && entry.current.target > 0.5
            ? // on a narrow screen the trunk would fill it: look past it, toward the apothecary and the crystals
              { a: Math.PI / 2 + 0.12, r: AP - INSIDE.door + 0.15, y: INSIDE.eye, la: -Math.PI / 2 + 0.62, lr: 2.9, ly: INSIDE.lookUp - 0.2 }
            : { a: Math.PI / 2, r: AP - INSIDE.door, y: INSIDE.eye, la: -Math.PI / 2, lr: 1.15, ly: INSIDE.lookUp }
          : (() => {
              const m = ((v + 0.5) * Math.PI) / 3;
              return { a: m, r: phone ? 1.5 : 1.62, y: FLOOR + 1.52, la: m, lr: IN_AP, ly: FLOOR + (phone ? 1.5 : 1.66) };
            })();
      // (heading out, a little quicker: the door's waiting)
      let f = 1 - Math.exp(-d * (entry.current.target < 0.5 ? 3.4 : 2.4));
      if (process.env.NODE_ENV !== 'production' && (window as unknown as { __roomSnap?: boolean }).__roomSnap) f = 1;
      R0.a += angDiff(T.a, R0.a) * f;
      R0.la += angDiff(T.la, R0.la) * f;
      R0.r += (T.r - R0.r) * f;
      R0.y += (T.y - R0.y) * f;
      R0.lr += (T.lr - R0.lr) * f;
      R0.ly += (T.ly - R0.ly) * f;
      // the camera keeps clear of the trunk as it goes round
      const rr = Math.max(R0.r, 1.46);
      const cp = toWorld(Math.cos(R0.a) * rr, R0.y + Math.sin(now * 0.6) * 0.01, Math.sin(R0.a) * rr);
      camera.position.copy(cp);
      const lp = toWorld(Math.cos(R0.la) * R0.lr, R0.ly, Math.sin(R0.la) * R0.lr);
      // look about with the mouse: toward either edge of the screen turns your head that way
      // (well round, the way you'd look along a wall), up and down a little; a touch screen
      // keeps the gentle sway and turns by swiping instead
      const dir = lp.clone().sub(cp);
      if (pointer.current.mouse) {
        const sx = sway.current.x,
          sy = sway.current.y;
        const yaw = -Math.sign(sx) * Math.pow(Math.abs(sx), 1.25) * 0.8;
        dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        dir.y -= sy * 0.3 * Math.hypot(dir.x, dir.z);
        look.current.copy(cp).add(dir);
      } else {
        look.current.copy(lp).add(new THREE.Vector3(0, -sway.current.y * 0.25, 0));
        camera.lookAt(look.current);
        const side = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        look.current.addScaledVector(side, sway.current.x * 0.35);
      }
    } else {
      // outside (and on the way in), the room waits at the door
      Object.assign(R0, { a: Math.PI / 2, r: AP - INSIDE.door, y: INSIDE.eye, la: -Math.PI / 2, lr: 1.15, ly: INSIDE.lookUp });
    }
    camera.lookAt(look.current);

    // in the clearing, frame all four places: a little wider on a tall phone screen,
    // a little closer on a wide one
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = cam.aspect || 1;
    const endFov = aspect < 0.9 ? 84 : aspect > 1.25 ? 50 : 60;
    const into = THREE.MathUtils.smoothstep(t, 0.86, 0.97);
    let fov = 58 + (endFov - 58) * into;
    // walking up to the door, the view narrows back to the eye's; inside, it opens a little
    fov += ((aspect < 0.9 ? 74 : 56) - fov) * THREE.MathUtils.smoothstep(ek, 0.0, 0.6);
    if (entry) {
      const inV = entry.current.view;
      const roomFov = inV < 0 ? (aspect < 0.9 ? 82 : 64) : aspect < 0.9 ? 80 : 62;
      fov += (roomFov - fov) * THREE.MathUtils.smoothstep(ek, 0.8, 1.0);
      roomFovRef.current += (fov - roomFovRef.current) * (1 - Math.exp(-d * 2.5));
      if (ek >= 1) fov = roomFovRef.current;
      else roomFovRef.current = fov;
    }
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    // lean softly into the bends of the path
    const bend = PATH_JS(z - 14) - 2 * PATH_JS(z - 7) + PATH_JS(z);
    const targetRoll = THREE.MathUtils.clamp(-bend * 0.05, -0.045, 0.045) * (0.35 + speed) + Math.sin(ph * 0.5) * 0.006 * speed;
    roll.current += (targetRoll * (1 - Math.min(1, ek * 4)) - roll.current) * (1 - Math.exp(-d * 2.5));
    camera.rotateZ(roll.current);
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
            // a small soft point somewhere in its cell, never the whole square cell
            vec2 sp = fract(g) - 0.5 - (vec2(hash21(floor(g) + 4.3), hash21(floor(g) + 8.9)) - 0.5) * 0.5;
            float pt = smoothstep(0.2, 0.04, length(sp));
            float star = step(0.992, h) * pt * smoothstep(0.05, 0.4, y) * (0.6 + 0.4 * sin(uTime * 2.0 + h * 40.0));
            col += vec3(0.85, 0.92, 1.0) * star * uStars;
            // an aurora drifting over the clearing, deep in the night
            if (uMagic > 0.001) {
              float az = atan(d.z, d.x);
              float wave = sin(az * 3.0 + uTime * 0.05) * 0.06 + sin(az * 7.0 - uTime * 0.08) * 0.03;
              float band = smoothstep(0.08, 0.22, y + wave) * smoothstep(0.62, 0.3, y + wave);
              float rays = sn01(vec2(az * 26.0, uTime * 0.12)) * 0.6 + sn01(vec2(az * 61.0, uTime * 0.2)) * 0.4;
              float curtain = band * smoothstep(0.25, 0.85, rays) * smoothstep(-0.2, 0.6, sin(az * 2.0 + uTime * 0.03));
              vec3 aur = mix(vec3(0.2, 1.0, 0.6), vec3(0.55, 0.35, 1.0), smoothstep(0.18, 0.5, y + wave));
              col += aur * curtain * 0.55 * uMagic;
            }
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
          uLeaf: { value: live.leaf },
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
          uniform vec3 uGround; uniform vec3 uDirt; uniform vec3 uMoss; uniform float uDapple; uniform vec3 uLeaf;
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

            vec3 moss = mix(uGround * 0.6, uMoss * 1.12, smoothstep(0.28, 0.7, n));
            // clover and low leaves scattered through the moss
            float clover = smoothstep(0.62, 0.8, sn01(p * 2.2 + 11.0)) * smoothstep(0.35, 0.6, n);
            moss = mix(moss, uLeaf * 1.15, clover * 0.55);
            moss *= 0.8 + 0.3 * nm;
            // the moss up close: soft tufts, brighter where they catch the light
            float tuft = sn01(p * 9.0) * 0.6 + sn01(p * 23.0 + 3.0) * 0.4;
            moss *= 0.8 + 0.4 * tuft;
            moss = mix(moss, uDirt * 1.05, smoothstep(0.62, 0.85, nf) * 0.4);
            // leaf litter drifted across the forest floor: two layers of fallen leaves
            {
              float drift = smoothstep(0.35, 0.75, fbm(p * 0.22 + 8.0));
              for (int k = 0; k < 2; k++) {
                float sc = k == 0 ? 2.6 : 4.1;
                vec2 lc = p * sc + vec2(3.0 + float(k) * 7.7, 1.0);
                vec2 lid = floor(lc);
                float lh = hash21(lid + float(k) * 13.0);
                float la = lh * 6.28;
                vec2 lf = fract(lc) - 0.5 - (vec2(hash21(lid + 4.0), hash21(lid + 8.0)) - 0.5) * 0.4;
                lf = mat2(cos(la), -sin(la), sin(la), cos(la)) * lf;
                float shape = length(lf * vec2(1.0, 2.0 + lh));
                float leaf = smoothstep(0.24, 0.2, shape) * step(1.0 - drift * 0.75, lh);
                vec3 lcol = mix(vec3(0.48, 0.28, 0.12), vec3(0.7, 0.48, 0.2), hash21(lid + 7.0));
                lcol = mix(lcol, vec3(0.36, 0.3, 0.2), step(0.8, hash21(lid + 9.0)));
                lcol *= 0.75 + 0.35 * smoothstep(-0.1, 0.1, lf.x) - 0.25 * smoothstep(0.03, 0.0, abs(lf.x));
                moss = mix(moss * (1.0 - smoothstep(0.3, 0.2, shape) * 0.25 * step(1.0 - drift * 0.75, lh)), lcol * (uAmbient * 0.5 + 0.6), leaf * 0.85);
              }
            }
            vec3 dirt = uDirt * (0.88 + 0.3 * nf) * (0.92 + 0.16 * nm);
            dirt *= 1.0 - rut * 0.12;
            // the trail up close: pebbles, fallen leaves, and roots that cross it
            {
              vec2 pc = p * 3.6;
              vec2 cid = floor(pc);
              float ph = hash21(cid);
              vec2 pf = fract(pc) - 0.5 - (vec2(hash21(cid + 2.1), hash21(cid + 5.3)) - 0.5) * 0.5;
              float peb = smoothstep(0.2, 0.13, length(pf * vec2(1.0, 1.35))) * step(0.8, ph);
              dirt = mix(dirt, vec3(0.42, 0.39, 0.34) * (0.7 + 0.3 * ph) * (0.8 + 0.45 * smoothstep(0.1, -0.12, pf.y + pf.x * 0.4)), peb * 0.85);
              dirt *= 1.0 - smoothstep(0.24, 0.16, length(pf + vec2(0.04, 0.05))) * step(0.8, ph) * (1.0 - peb) * 0.35;
              vec2 lc = p * 2.3 + 9.0;
              vec2 lid = floor(lc);
              float lh = hash21(lid);
              float la = lh * 6.28;
              vec2 lf = fract(lc) - 0.5;
              lf = mat2(cos(la), -sin(la), sin(la), cos(la)) * lf;
              float leafy = smoothstep(0.22, 0.17, length(lf * vec2(1.0, 2.2))) * step(0.66, lh) * (0.45 + 0.55 * smoothstep(0.2, 1.1, dPath));
              vec3 leafCol = mix(vec3(0.55, 0.36, 0.17), vec3(0.72, 0.52, 0.22), hash21(lid + 7.0)) * (uAmbient * 0.6 + 0.55);
              dirt = mix(dirt, leafCol * (0.8 + 0.3 * nf), leafy * 0.8);
              float rk = floor(p.y / 5.5);
              float rh = hash21(vec2(rk, 17.0));
              float rz = (rk + 0.5) * 5.5 + (rh - 0.5) * 2.0 + sin(p.x * 1.1 + rh * 12.0) * 0.4 + sin(p.x * 3.1 + rh * 5.0) * 0.08;
              float rw = 0.06 + 0.08 * rh * smoothstep(2.4, 0.0, abs(p.x - pathX(p.y) + (rh - 0.5) * 3.0));
              float dr = p.y - rz;
              float root = smoothstep(rw, rw * 0.35, abs(dr)) * step(0.45, rh);
              vec3 rootCol = vec3(0.32, 0.23, 0.16) * (0.55 + 0.9 * smoothstep(-rw, rw, -dr));
              dirt = mix(dirt, rootCol, root);
              dirt *= 1.0 - smoothstep(rw * 2.2, rw, abs(dr - rw * 0.8)) * step(0.45, rh) * (1.0 - root) * 0.4;
            }
            vec3 col = mix(moss, dirt, pathMask);
            // the creek: dark wet mud and pebbles along its banks
            float dc = abs(p.y - creekZ(p.x)) - creekHalf(p.x);
            float bank = smoothstep(1.7 + (n - 0.5) * 1.2, 0.0, dc);
            vec3 mud = uDirt * (0.55 + 0.2 * nf);
            float pebble = smoothstep(0.62, 0.7, vnoise(p * 13.0)) * smoothstep(1.2, 0.2, dc);
            mud = mix(mud, vec3(0.5, 0.49, 0.45) * (0.7 + 0.4 * nm), pebble * 0.8);
            col = mix(col, mud, bank * 0.85);

            // light through the canopy
            float dap = smoothstep(0.56, 0.78, fbm(p * 0.16 + vec2(uTime * 0.012, uTime * 0.008)));
            col *= uAmbient * 1.45 + 0.2;
            col += uSunColor * dap * 0.2 * uDapple;

            // snow: soft drifts that settle on top of the moss tufts, so the ground keeps
            // its texture; moss and fallen leaves show through where it thins out
            float grain = sn01(p * 7.0) * 0.55 + sn01(p * 19.0 + 4.0) * 0.45;
            float lump = fbm(p * 0.7 + 2.0);
            float drifts = n * 0.55 + nm * 0.25 + lump * 0.2;
            float cover = smoothstep(0.4, 0.64, drifts);
            float trod = pathMask * (0.6 + 0.35 * smoothstep(0.3, 0.8, nf));
            float settle = cover * (0.5 + 0.5 * smoothstep(0.3, 0.75, tuft * 0.6 + grain * 0.4));
            float depth = clamp(settle * 1.2, 0.0, 1.0) * (1.0 - trod) * smoothstep(0.0, 1.4, dc);
            // fresh snow has a crisp, grainy edge where it thins out over the moss
            float snow = smoothstep(0.3, 0.46, depth + (grain - 0.5) * 0.22);
            // where it thins out it is a dusting of flakes over the moss, never a clean edge
            float dust = sn01(p * 38.0) * 0.6 + hash21(floor(p * 90.0)) * 0.4;
            snow = max(snow, smoothstep(0.1, 0.3, depth) * step(0.62 - depth * 0.6, dust) * 0.85);
            snow *= 1.0 - smoothstep(0.3, 0.8, pathMask) * 0.92;
            // a cheap slope for the drifts, enough to catch the light
            float h0 = vnoise(p * 0.7 + 2.0);
            float hx = vnoise((p + vec2(0.4, 0.0)) * 0.7 + 2.0) - h0;
            float hz = vnoise((p + vec2(0.0, 0.4)) * 0.7 + 2.0) - h0;
            vec3 sN = normalize(vec3(-hx * 3.0, 1.0, -hz * 3.0));
            float sl = max(dot(sN, uSunDir), 0.0);
            vec2 sc = floor(p * 70.0);
            float sparkle = step(0.99, hash21(sc)) * (0.5 + 0.5 * sin(uTime * 3.0 + hash21(sc + 1.0) * 30.0));
            // snow is far brighter than the ground around it, and takes the sky's colour in shade
            vec3 snowCol = vec3(0.93, 0.95, 0.98) * (0.9 + 0.1 * grain);
            vec3 skyTint = uFogColor / max(max(uFogColor.r, uFogColor.g), max(uFogColor.b, 0.05));
            snowCol *= mix(vec3(1.0), skyTint, 0.15);
            snowCol *= uAmbient * 1.9 + 0.42;
            // the soft bumpy texture of fresh snow
            snowCol *= 0.9 + 0.1 * sn01(p * 6.0) + 0.06 * (sn01(p * 23.0) - 0.5);
            // thin edges and little hollows sit in blue shade
            snowCol *= 0.8 + 0.2 * smoothstep(0.3, 0.7, depth) + 0.1 * (sN.y - 0.9) * 4.0;
            snowCol += uSunColor * (sl * 0.18 + dap * 0.22 * uDapple + sparkle * 0.35 * snow);
            col = mix(col, snowCol, snow * uWinter);
            // foxfire: glowing specks that gather in the moss, breathing slowly, deep in the night
            if (uMagic > 0.001) {
              vec2 cell = floor(p * 9.0);
              float h = hash21(cell);
              vec2 f = fract(p * 9.0) - 0.5 - (vec2(hash21(cell + 3.7), hash21(cell + 9.1)) - 0.5) * 0.6;
              float dot1 = smoothstep(0.2, 0.0, length(f)) * step(0.8, h);
              float patchy = smoothstep(0.36, 0.62, n) * (1.0 - pathMask * 0.85);
              float breathe = 0.55 + 0.45 * sin(uTime * (0.6 + h * 0.9) + h * 40.0);
              vec3 glowCol = mix(vec3(0.25, 1.0, 0.78), vec3(0.55, 0.75, 1.0), step(0.95, h));
              float halo = smoothstep(0.55, 0.9, fbm(p * 0.35 + 5.0)) * patchy * 0.08;
              col += glowCol * (dot1 * patchy * breathe * 1.6 + halo) * uMagic * (1.0 - snow * uWinter * 0.25);
            }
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

/* ------------------------------------------------------------------------ */
/* Tree trunks                                                               */
/* ------------------------------------------------------------------------ */

function Trunks({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { geometry, seeds, species } = useMemo(() => {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 12, 24, true);
    const seeds = new Float32Array(count);
    const species = new Float32Array(count);
    return { geometry: geo, seeds, species };
  }, [count]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          ...shared,
          uTrunk: { value: live.trunk },
          uMoss: { value: live.moss },
          uLeaf: { value: live.leaf },
          uRim: { value: 1 },
        },
        vertexShader: /* glsl */ `
          attribute float aSeed; attribute float aSpecies;
          varying vec3 vWorld; varying vec3 vN; varying float vSeed; varying float vAng; varying float vSpecies; varying float vRad;
          void main() {
            vSpecies = aSpecies;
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
            flare = mix(flare, 1.0 + 0.35 * exp(-hm / 0.6), step(0.5, aSpecies) * step(aSpecies, 1.5)); // aspens barely flare
            taper = mix(taper, 1.0 - 0.75 * h, step(1.5, aSpecies)); // pines taper to a point
            p.xz *= flare * taper;
            vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
            float lean = (aSeed - 0.5) * 0.05;
            w.x += hm * hm * lean * 0.08;
            w.z += hm * hm * (fract(aSeed * 7.3) - 0.5) * 0.004;
            vWorld = w.xyz;
            vN = normalize(vec3(p.x, 0.0, p.z));
            vSeed = aSeed;
            vAng = ang;
            vRad = sx * flare * taper;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uTrunk; uniform vec3 uMoss; uniform float uRim; uniform vec3 uLeaf;
          varying vec3 vWorld; varying vec3 vN; varying float vSeed; varying float vAng; varying float vSpecies; varying float vRad;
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
            // ivy climbing some trunks: leafy patches that thin out with height
            float ivyOn = step(0.45, fract(vSeed * 3.7));
            float ivyShape = sn01(vec2(a * 2.2 + vSeed * 19.0, vWorld.y * 0.22)) + (sn01(vec2(a * 9.0, vWorld.y * 1.6 + vSeed * 5.0)) - 0.5) * 0.5;
            float ivy = ivyOn * smoothstep(0.55, 0.62, ivyShape) * smoothstep(16.0, 3.0, vWorld.y + fine * 4.0);
            float leafy = sn01(vec2(a * 30.0 + vSeed, vWorld.y * 5.0));
            base = mix(base, uLeaf * (0.55 + 0.75 * leafy), ivy * 0.92 * step(vSpecies, 0.5));

            if (vSpecies > 0.5 && vSpecies < 1.5) {
              // aspen: powdery cream-green bark, sparse short lenticels, black eye scars where
              // old branches fell, and a dark rough foot
              float arc = a * vRad; // metres around the trunk
              float lent = smoothstep(0.8, 0.9, sn01(vec2(arc * 9.0 + vSeed * 9.0, vWorld.y * 14.0))) * smoothstep(0.55, 0.75, sn01(vec2(arc * 2.0, vWorld.y * 1.3 + vSeed * 4.0)));
              vec2 ec = vec2(arc / 0.34, vWorld.y / 0.9 + vSeed * 5.0);
              vec2 eid = floor(ec);
              float eh = hash21(eid + vSeed * 17.0);
              vec2 ef = fract(ec) - 0.5;
              ef.x *= 0.34 / 0.9 * 2.2;
              float ew = 0.16 + 0.12 * eh;
              // a chevron: two dark wings falling away from the scar
              float chev = smoothstep(0.035, 0.012, abs(ef.y - 0.05 + abs(ef.x) * 0.55)) * smoothstep(ew, ew * 0.5, abs(ef.x));
              float knot = smoothstep(0.07, 0.04, length(ef * vec2(0.9, 1.6)));
              float eye = max(chev, knot) * step(0.62, eh) * smoothstep(1.2, 2.5, vWorld.y);
              float powder = sn01(vec2(arc * 3.0 + vSeed * 5.0, vWorld.y * 0.6));
              vec3 white = mix(vec3(0.83, 0.84, 0.76), vec3(0.74, 0.79, 0.68), powder * 0.8) * (0.9 + 0.12 * fine);
              white = mix(white, vec3(0.62, 0.6, 0.52), smoothstep(0.65, 0.9, plates) * 0.35); // greyer patches
              white = mix(white, vec3(0.12, 0.11, 0.1), max(lent * 0.6, eye * 0.92));
              // rough, furrowed and dark near the ground
              float foot = smoothstep(1.6 + (fine - 0.5) * 1.2 + vSeed, 0.0, vWorld.y);
              vec3 rough = vec3(0.2, 0.19, 0.17) * (0.7 + 0.6 * furrow * fine);
              white = mix(white, rough, foot);
              white = mix(white, uMoss * 0.9, mossy * 0.35);
              base = white;
            } else if (vSpecies > 1.5) {
              // pine: deep cracks between flaking cinnamon plates
              float pl = sn01(vec2(a * 3.5 + vSeed * 7.0, vWorld.y * 0.55));
              float crack = smoothstep(0.08, 0.0, abs(sn01(vec2(a * 6.0 + vSeed, vWorld.y * 0.35)) - 0.5));
              vec3 bark = mix(vec3(0.3, 0.18, 0.12), vec3(0.6, 0.37, 0.24), pl) * (0.8 + 0.3 * fine);
              base = mix(bark, vec3(0.1, 0.07, 0.05), crack * 0.85);
              base = mix(base, uMoss * 0.8, mossy * 0.3);
            }
            // snow caught on the side facing the wind
            float snowy = smoothstep(0.35, 0.9, max(-vN.x, 0.0) * (0.6 + 0.6 * fine)) * uWinter * 0.55 * smoothstep(25.0, 1.0, vWorld.y);
            base = mix(base, vec3(0.86, 0.9, 0.93) * (uAmbient + 0.35), snowy);

            vec3 V = normalize(cameraPosition - vWorld);
            vec3 sunFlat = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
            float ndl = max(dot(vN, sunFlat), 0.0);
            float facing = max(dot(vN, V), 0.0);
            float rim = pow(1.0 - facing, 3.0);
            float back = pow(max(dot(-V, uSunDir), 0.0), 2.0);
            // round the trunk: the side away from the sun and sky falls into shade
            float wrap = dot(vN, sunFlat) * 0.5 + 0.5;
            float shadeSide = mix(0.62, 1.05, wrap);
            // dark where the trunk meets the ground
            float ao = 0.55 + 0.45 * smoothstep(0.0, 1.4, vWorld.y);
            // patches of sun slipping through the canopy and sliding over the bark
            float fleck = smoothstep(0.62, 0.8, sn01(vec2(vAng * 0.9 + vSeed * 7.0 + uTime * 0.01, vWorld.y * 0.22)));
            vec3 col = base * (uAmbient * 1.35 * shadeSide + 0.1 + uSunColor * ndl * 0.35) * ao;
            col += base * uSunColor * fleck * ndl * 0.55 * smoothstep(0.0, 0.3, uSunDir.y + 0.1);
            col += uSunColor * rim * (0.08 + back * 0.55) * uRim;
            gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const spots = trunkLayout(count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    spots.forEach((t, i) => {
      q.setFromAxisAngle(up, t.seed * Math.PI * 2);
      m.compose(new THREE.Vector3(t.x, t.height / 2 - 0.4, t.z), q, new THREE.Vector3(t.radius, t.height, t.radius));
      mesh.setMatrixAt(i, m);
      seeds[i] = t.seed;
      species[i] = t.species;
    });
    mesh.count = spots.length;
    mesh.instanceMatrix.needsUpdate = true;
    geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geometry.setAttribute('aSpecies', new THREE.InstancedBufferAttribute(species, 1));
  }, [count, geometry, seeds, species]);

  useFrame(() => {
    mat.uniforms.uRim.value = live.rim;
  });

  return <instancedMesh ref={ref} args={[geometry, mat, count]} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ */
/* Branches reaching out from the trunks                                     */
/* ------------------------------------------------------------------------ */

function Branches({ live, shared, count }: { live: LivePalette; shared: Shared; count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { branches } = useMemo(() => branchLayout(count), [count]);
  const geometry = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.3, 1, 1, 6, 1, true);
    g.translate(0, 0.5, 0);
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...shared, uTrunk: { value: live.trunk }, uMoss: { value: live.moss } },
        vertexShader: /* glsl */ `
          ${common}
          varying vec3 vWorld; varying float vH;
          void main() {
            vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vec2 wd = windAt(instanceMatrix[3].xz, instanceMatrix[3].x);
            w.xz += wd * position.y * position.y * 0.12;
            vWorld = w.xyz; vH = position.y;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform vec3 uTrunk; uniform vec3 uMoss;
          varying vec3 vWorld; varying float vH;
          void main() {
            float n = sn01(vWorld.xz * 3.0 + vWorld.y);
            vec3 col = mix(uTrunk * (0.85 + 0.4 * n), uMoss, smoothstep(0.55, 0.8, n) * 0.5);
            col *= uAmbient * 1.45 + 0.22;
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
    const dir = new THREE.Vector3();
    branches.forEach((b, i) => {
      dir.set(b.ex - b.sx, b.ey - b.sy, b.ez - b.sz);
      const len = dir.length();
      q.setFromUnitVectors(up, dir.normalize());
      m.compose(new THREE.Vector3(b.sx, b.sy, b.sz), q, new THREE.Vector3(b.r0, len, b.r0));
      mesh.setMatrixAt(i, m);
    });
    mesh.count = branches.length;
    mesh.instanceMatrix.needsUpdate = true;
  }, [branches]);
  return <instancedMesh ref={ref} args={[geometry, mat, Math.max(1, branches.length)]} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ */
/* Foliage: canopy overhead, leafy branches, and shrubs in the understory    */
/* ------------------------------------------------------------------------ */

type FoliageLayer = 'canopy' | 'mid' | 'shrub';
let foliageTex: THREE.Texture | null = null;

function Foliage({
  live,
  shared,
  layer,
  count,
  trunks = 1100,
}: {
  live: LivePalette;
  shared: Shared;
  layer: FoliageLayer;
  count: number;
  trunks?: number;
}) {
  const tex = useMemo(() => (foliageTex ??= makeFoliageTexture()), []);
  const trunkCount = trunks;
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    const off: number[] = [];
    const dat: number[] = [];
    const r = rng(layer === 'canopy' ? 9 : layer === 'mid' ? 19 : 29);
    if (layer === 'canopy') {
      for (let i = 0; i < count; i++) {
        const z = 10 - r() * 262;
        const side = r() < 0.5 ? -1 : 1;
        const o = r() * 42 * (r() < 0.78 ? 1 : 0.15);
        const x = PATH_JS(z) + side * o;
        const y = 10 + r() * 17;
        const sz = 7 + r() * 10;
        if (inClearing(x, z, 6)) continue;
        off.push(x, y, z, sz);
        dat.push(r(), r() < 0.6 ? 0 : 1, 1.05 + r() * 0.4, 0);
      }
    } else if (layer === 'mid') {
      const { tufts } = branchLayout(trunkCount);
      for (const t of tufts.slice(0, count)) {
        if (inClearing(t.x, t.z, 3)) continue;
        off.push(t.x, t.y, t.z, t.s);
        dat.push(t.seed, t.species === 1 ? 2 : t.seed < 0.75 ? 0 : 1, t.species === 1 ? 0.85 + t.seed * 0.3 : 1.1 + t.seed * 0.4, 0);
      }
    } else {
      let i = 0;
      let guard = 0;
      while (i < count && guard++ < count * 6) {
        const z = 12 - r() * 250;
        const side = r() < 0.5 ? -1 : 1;
        const sz = 1.1 + Math.pow(r(), 1.4) * 2.6;
        const o = 1.7 + sz * 0.45 + Math.pow(r(), 1.5) * 30;
        const x = PATH_JS(z) + side * o;
        if (Math.abs(x - PATH_JS(z + 2)) < 1.5 + sz * 0.4) continue;
        if (inClearing(x, z, -1) && r() < 0.8) continue;
        if (nearDeer(x, z, 3.5 + sz)) continue;
        if (inCreek(x, z, 1.6 + sz)) continue;
        if (inFoxRun(x, z, 0.6 + sz * 0.8)) continue;
        if (nearSign(x, z, sz * 0.5)) continue;
        off.push(x, 0, z, sz);
        dat.push(r(), r() < 0.72 ? 1 : 0, 1.25 + r() * 0.5, 1);
        i++;
      }
    }
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    ig.attributes.position = g.attributes.position;
    ig.attributes.uv = g.attributes.uv;
    ig.setAttribute('aOffset', new THREE.InstancedBufferAttribute(new Float32Array(off), 4));
    ig.setAttribute('aData', new THREE.InstancedBufferAttribute(new Float32Array(dat), 4));
    ig.instanceCount = off.length / 4;
    return ig;
  }, [count, layer, trunkCount]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: {
          ...shared,
          uTex: { value: tex },
          uLeaf: { value: live.leaf },
          uLeafAlt: { value: live.leafAlt },
          uCanopy: { value: live.canopy },
          uDark: { value: layer === 'canopy' ? 0.5 : layer === 'mid' ? 0.12 : 0.0 },
          uAspen: { value: live.aspen },
          uAspenAlt: { value: live.aspenAlt },
          uSway: { value: layer === 'canopy' ? 0.55 : layer === 'mid' ? 0.4 : 0.16 },
        },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aOffset; attribute vec4 aData;
          uniform float uSway;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying float vY; varying float vAspen;
          void main() {
            vec3 c = aOffset.xyz;
            float s = aOffset.w;
            float anchored = aData.w;
            vUv = vec2((uv.x * 0.98 + 0.01 + aData.y) / 3.0, uv.y);
            vAspen = step(1.5, aData.y);
            vY = uv.y;
            vec3 toCam = cameraPosition - c;
            vec3 up = anchored > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            vec3 right = anchored > 0.5
              ? normalize(vec3(toCam.z, 0.0, -toCam.x))
              : vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
            float spin = (aData.x - 0.5) * 0.6;
            vec2 q = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * position.xy;
            if (anchored > 0.5) q = position.xy;
            vec3 w = c + right * q.x * s * aData.z + up * (q.y + anchored * 0.5) * s * (anchored > 0.5 ? 1.0 : 0.85);
            vec2 wd = windAt(c.xz, aData.x * 6.2831);
            float bend = anchored > 0.5 ? uv.y * uv.y : 0.35 + 0.65 * uv.y;
            w.xz += wd * bend * uSway * (0.5 + s * 0.12) * (1.0 + vAspen * 0.6);
            w.y += wd.x * bend * uSway * 0.12 * s * (1.0 - anchored);
            vWorld = w;
            vSeed = aData.x;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform sampler2D uTex; uniform vec3 uLeaf; uniform vec3 uLeafAlt; uniform vec3 uCanopy; uniform float uDark;
          uniform vec3 uAspen; uniform vec3 uAspenAlt;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying float vY; varying float vAspen;
          void main() {
            vec4 t = texture2D(uTex, vUv);
            if (t.a < 0.5) discard;
            float sh = t.r;
            vec3 leaf = mix(uLeaf, uLeafAlt, smoothstep(0.5, 1.0, vSeed) * 0.75 + sh * 0.12);
            leaf = mix(leaf, uCanopy, uDark);
            // every leaf its own green: some yellower, some bluer
            float hv = t.g - 0.5;
            leaf *= vec3(1.0 + hv * 0.22, 1.0 + hv * 0.05, 1.0 - hv * 0.34);
            // aspens: gold and lime, each leaf quaking on its own stalk
            vec3 aspen = mix(uAspen, uAspenAlt, smoothstep(0.25, 0.9, vSeed) * 0.85 + t.g * 0.25);
            float quake = 0.88 + 0.24 * sin(uTime * (5.0 + t.g * 6.0) + t.g * 40.0);
            leaf = mix(leaf, aspen * quake, vAspen);
            vec3 col = leaf * (0.32 + 1.0 * sh) * (0.85 + 0.3 * fract(vSeed * 7.13));
            col *= uAmbient * 1.35 + 0.3;
            vec3 V = normalize(vWorld - cameraPosition);
            float back = pow(max(dot(V, uSunDir), 0.0), 2.5);
            // light glowing through the leaves when you look toward the sun
            col += uSunColor * mix(uLeaf, uLeafAlt, 0.65) * vec3(1.12, 1.1, 0.62) * back * (0.3 + 0.7 * sh) * 1.25;
            col += uSunColor * leaf * sh * sh * 0.4 * clamp(uSunDir.y + 0.25, 0.0, 1.0);
            col = mix(col, vec3(0.86, 0.9, 0.95) * (uAmbient + 0.35), uWinter * 0.14 * smoothstep(0.6, 1.0, sh) * smoothstep(0.35, 1.0, vY));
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

function Ferns({ live, shared, count, grass = false }: { live: LivePalette; shared: Shared; count: number; grass?: boolean }) {
  const tex = useMemo(() => (grass ? makeGrassTexture() : makeFernTexture()), [grass]);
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
    const r = rng(grass ? 177 : 77);
    const data = new Float32Array(count * 4);
    let i = 0;
    while (i < count) {
      const z = 12 - r() * 245;
      const side = r() < 0.5 ? -1 : 1;
      const off = grass ? 0.9 + Math.pow(r(), 2.2) * 22 : 1.15 + Math.pow(r(), 1.8) * 34;
      const x = PATH_JS(z) + side * off;
      const clear = inClearing(x, z, -3);
      if (clear && r() < (grass ? 0.5 : 0.85)) continue;
      if (!grass && nearDeer(x, z, 3.2)) continue;
      if (inCreek(x, z, grass ? -0.3 : 1.1)) continue;
      if (!grass && inFoxRun(x, z, 0.5)) continue;
      if (grass && (nearFind(x, z, 0.1) || nearJayStump(x, z, -0.3) || nearCottage(x, z, -0.4))) continue;
      const s = grass ? 0.28 + r() * 0.45 : (0.7 + r() * 1.1) * (off < 3 ? 0.8 : 1);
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
  }, [count, grass]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...shared, uTex: { value: tex }, uFern: { value: grass ? live.leafAlt : live.fern }, uGrass: { value: grass ? 1 : 0 } },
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
            vec2 wd = windAt(vec2(aData.x, aData.y), aData.w * 6.2831);
            w.xz += wd * 0.16 * bend * s;
            vWorld = w;
            vSeed = aData.w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform sampler2D uTex; uniform vec3 uFern; uniform float uGrass;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
          void main() {
            vec4 t = texture2D(uTex, vUv);
            if (t.a < 0.38) discard;
            if (uGrass > 0.5) {
              vec3 gr = uFern * vec3(1.0 + (t.b - 0.5) * 0.25, 1.0, 1.0 - (t.b - 0.5) * 0.4);
              // dry straw blades through the green, more of them in winter
              float dry = max(t.g, step(0.55, t.b) * uWinter * 0.8);
              gr = mix(gr, vec3(0.6, 0.52, 0.34) * (uAmbient * 0.6 + 0.45), dry * 0.85);
              vec3 g = gr * (0.3 + 0.85 * t.r) * (0.8 + 0.4 * vSeed);
              g *= uAmbient * 1.4 + 0.25;
              vec3 Vg = normalize(vWorld - cameraPosition);
              g += uSunColor * uFern * pow(max(dot(Vg, uSunDir), 0.0), 3.0) * 0.8 * vUv.y;
              g = mix(g, vec3(0.84, 0.88, 0.92) * (uAmbient + 0.3), uWinter * 0.22 * vUv.y);
              gl_FragColor = vec4(applyFog(g, vWorld), 1.0);
              return;
            }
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
        if (inCreek(x, zz, 0.4) || inFoxRun(x, zz, 0.2)) continue;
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
/* Mist drifting low between the trees                                       */
/* ------------------------------------------------------------------------ */

function Mist({ live, shared }: { live: LivePalette; shared: Shared }) {
  const count = 70;
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0, 0.5, 0);
    const r = rng(404);
    const data = new Float32Array(count * 4);
    const size = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const z = 8 - i * 3.4 - r() * 2;
      const x = PATH_JS(z) + (r() - 0.5) * 26;
      data.set([x, z, r(), r()], i * 4);
      size.set([16 + r() * 18, 2.6 + r() * 3.4], i * 2);
    }
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    ig.attributes.position = g.attributes.position;
    ig.attributes.uv = g.attributes.uv;
    ig.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4));
    ig.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2));
    ig.instanceCount = count;
    return ig;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...shared, uMist: { value: 0.8 } },
        vertexShader: /* glsl */ `
          ${common}
          attribute vec4 aData; attribute vec2 aSize;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying float vDist;
          void main() {
            vUv = uv;
            vSeed = aData.z;
            vec3 c = vec3(aData.x + sin(uTime * 0.05 + aData.w * 6.0) * 2.0, 0.0, aData.y);
            vec3 toCam = cameraPosition - c;
            vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x));
            vec3 w = c + right * position.x * aSize.x + vec3(0.0, position.y * aSize.y, 0.0);
            vWorld = w;
            vDist = length(cameraPosition - w);
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          uniform float uMist;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed; varying float vDist;
          void main() {
            vec2 q = vec2(vUv.x * 2.6 + vSeed * 13.0 - uTime * 0.018, vUv.y * 1.1 + uTime * 0.006);
            float n = sn01(q) * 0.65 + sn01(q * 2.3 + 4.0) * 0.35;
            float edge = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
            float vert = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.6);
            float dens = smoothstep(0.35, 0.85, n) * edge * vert;
            float near = smoothstep(2.5, 11.0, vDist) * smoothstep(150.0, 70.0, vDist);
            vec3 V = normalize(vWorld - cameraPosition);
            vec3 col = fogColorFor(V) * 1.04 + uSunColor * 0.04;
            gl_FragColor = vec4(col, dens * near * 0.38 * uMist);
          }`,
      }),
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  useFrame(() => {
    mat.uniforms.uMist.value = live.mist;
  });
  return <mesh geometry={geometry} material={mat} frustumCulled={false} renderOrder={4} />;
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
  gather,
}: {
  live: LivePalette;
  shared: Shared;
  kind: 'motes' | 'fireflies' | 'snow' | 'leaves';
  count: number;
  gather?: React.MutableRefObject<{ x: number; y: number; on: number }>;
}) {
  const tex = useMemo(() => makeDotTexture(), []);
  const geometry = useMemo(() => {
    const r = rng(kind === 'snow' ? 11 : kind === 'motes' ? 12 : kind === 'leaves' ? 14 : 13);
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
      kind === 'snow'
        ? 'vec3(26.0, 14.0, 44.0)'
        : kind === 'fireflies'
        ? 'vec3(26.0, 4.5, 60.0)'
        : kind === 'leaves'
        ? 'vec3(24.0, 13.0, 42.0)'
        : 'vec3(18.0, 8.0, 34.0)';
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: kind === 'snow' || kind === 'leaves' ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { ...shared, uTex: { value: tex }, uAmount: { value: 0 }, uPixel: { value: 1 }, uLeafAlt: { value: live.leafAlt }, uGather: { value: new THREE.Vector3() }, uGatherAmt: { value: 0 } },
      vertexShader: /* glsl */ `
        ${common}
        attribute float aSeed;
        uniform float uPixel; uniform vec3 uGather; uniform float uGatherAmt;
        varying float vSeed; varying float vFade; varying vec3 vWorld; varying float vRot;
        void main() {
          vec3 box = ${box};
          vec3 b = position;
          float t = uTime;
          vec3 p;
          ${
            kind === 'leaves'
              ? `p.y = 0.1 + fract(b.y - t * (0.016 + aSeed * 0.014)) * box.y;
                 vec2 wl = windAt(vec2(b.x * 20.0, b.z * 40.0), aSeed * 6.28);
                 p.x = b.x * box.x * 0.5 + sin(t * 0.7 + aSeed * 30.0) * 0.9 + wl.x * 0.8;
                 p.z = b.z * box.z + cos(t * 0.5 + aSeed * 11.0) * 0.6 + wl.y * 0.6;`
              : kind === 'snow'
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
          ${
            kind === 'fireflies'
              ? `// in the clearing, half of them drift over to whatever the visitor is pointing at
                 if (uGatherAmt > 0.001) {
                   float pick = step(aSeed, 0.22);
                   vec3 orbit = uGather + vec3(sin(t * 1.3 + aSeed * 40.0), cos(t * 1.1 + aSeed * 30.0) * 0.7, cos(t * 0.9 + aSeed * 20.0) * 0.6) * (0.3 + aSeed * 1.4);
                   float k = smoothstep(aSeed * 2.0, aSeed * 2.0 + 0.4, uGatherAmt) * pick;
                   p = mix(p, orbit, k);
                 }`
              : ''
          }
          vWorld = p;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float d = -mv.z;
          vFade = smoothstep(0.4, 2.0, d) * smoothstep(box.z * 0.85, box.z * 0.4, d);
          vSeed = aSeed;
          vRot = t * (0.7 + aSeed * 1.8) + aSeed * 20.0;
          float size = ${
            kind === 'snow' ? '0.06 + aSeed * 0.05' : kind === 'fireflies' ? '0.22 + aSeed * 0.12' : kind === 'leaves' ? '0.1 + aSeed * 0.07' : '0.03 + aSeed * 0.03'
          };
          gl_PointSize = min(size * uPixel / max(d, 0.1), ${kind === 'fireflies' ? '30.0' : kind === 'leaves' ? '36.0' : '24.0'});
          vFade *= smoothstep(1.2, 3.0, d);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        ${common}
        uniform sampler2D uTex; uniform float uAmount; uniform vec3 uLeafAlt;
        varying float vSeed; varying float vFade; varying vec3 vWorld; varying float vRot;
        void main() {
          float a = texture2D(uTex, gl_PointCoord).a;
          ${
            kind === 'leaves'
              ? `vec2 q = gl_PointCoord - 0.5;
                 q = mat2(cos(vRot), -sin(vRot), sin(vRot), cos(vRot)) * q;
                 float flip = max(abs(cos(vRot * 0.63)), 0.22);
                 float dl = length(vec2(q.x / flip, q.y * 2.3));
                 float la = smoothstep(0.5, 0.4, dl);
                 vec3 col = mix(uLeafAlt * 1.25, vec3(0.78, 0.56, 0.24), step(0.62, vSeed));
                 col *= uAmbient * 1.4 + 0.3;
                 vec3 Vl = normalize(vWorld - cameraPosition);
                 col += uSunColor * col * pow(max(dot(Vl, uSunDir), 0.0), 3.0) * 1.5;
                 col = applyFog(col, vWorld);
                 gl_FragColor = vec4(col, la * vFade * uAmount);`
              : kind === 'snow'
              ? `vec3 col = vec3(0.92, 0.95, 1.0) * (uAmbient * 0.9 + 0.45);
                 gl_FragColor = vec4(col, a * vFade * 0.85 * uAmount);`
              : kind === 'fireflies'
              ? `float blink = smoothstep(0.55, 1.0, sin(uTime * (0.9 + vSeed) + vSeed * 50.0) * 0.5 + 0.5);
                 vec3 col = mix(vec3(1.0, 0.82, 0.38), vec3(0.75, 1.0, 0.5), vSeed);
                 // deep in the night some of them burn blue-green, some violet
                 vec3 magicCol = mix(vec3(0.35, 1.0, 0.85), vec3(0.7, 0.55, 1.0), step(0.7, fract(vSeed * 7.3)));
                 col = mix(col, magicCol, uMagic * step(0.45, fract(vSeed * 13.1)));
                 gl_FragColor = vec4(col * a * blink * vFade * 1.4 * uAmount, 1.0);`
              : `vec3 V = normalize(vWorld - cameraPosition);
                 float lit = 0.35 + pow(max(dot(V, uSunDir), 0.0), 4.0) * 1.6;
                 gl_FragColor = vec4(uSunColor * a * vFade * lit * 0.55 * uAmount, 1.0);`
          }
        }`,
    });
  }, [kind, tex]); // eslint-disable-line react-hooks/exhaustive-deps

  const { size, viewport, camera } = useThree();
  const gatherTmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    mat.uniforms.uPixel.value = size.height * viewport.dpr * 1.1;
    if (gather) {
      const g = gather.current;
      const u = mat.uniforms.uGatherAmt;
      u.value += (g.on - u.value) * (1 - Math.exp(-Math.min(dt, 0.05) * (g.on ? 0.9 : 1.6)));
      if (g.on) {
        gatherTmp.set(g.x, g.y, 0.5).unproject(camera).sub(camera.position).normalize();
        mat.uniforms.uGather.value.copy(camera.position).addScaledVector(gatherTmp, 4.5);
      }
    }
    mat.uniforms.uAmount.value =
      kind === 'snow' ? 1 : kind === 'fireflies' ? live.fireflies : kind === 'leaves' ? live.leaves * (shared.uWinter.value > 0.5 ? 0.6 : 1) : live.motes;
  });
  return <points geometry={geometry} material={mat} frustumCulled={false} renderOrder={6} />;
}
