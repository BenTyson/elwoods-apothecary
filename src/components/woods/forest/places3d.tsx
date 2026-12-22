'use client';

// The clearing at the end of the trail: four real places in the woods instead of four
// cards. A tea table under a string of lanterns, a hollow of great glowing crystals, an
// apothecary's shelf of jars and drying herbs, and an old tree whose roots light up the
// ground around it. Each one brightens when its card is hovered (see ClearingPlaces).

import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { END_Z, PLACE_SPOTS, type Shared } from './layout';
import { rng } from './textures';
import {
  clusterGeometry,
  crystalMaterial,
  cupGeometry,
  cupMaterial,
  glowMaterial,
  paintTinLabel,
  steamMaterial,
  stoneGeometry,
  stoneMaterial,
  tinMaterial,
  type FindAnchor,
} from './finds';
import { blends } from '@/data/shop/blends';
import { getCrystal } from '@/data/shop/crystals';

export interface ClearingState {
  anchors: FindAnchor[];
  /** Which place's card the visitor is on (-1 for none). */
  hover: number;
}

/** Where each card points: the top of each place. */
const ANCHOR_UP = { tea: 2.35, crystals: 2.9, apothecary: 2.15, roots: 3.1 } as const;

const CAM = { x: PATH_JS(END_Z), z: END_Z };

/* ------------------------------------------------------------------------ */
/* Wood: bark, cut rings and planks                                          */
/* ------------------------------------------------------------------------ */

function woodMaterial(shared: Shared, kind: 0 | 1 | 2, tint = new THREE.Color(0.42, 0.3, 0.2)) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uKind: { value: kind }, uTint: { value: tint }, uVein: { value: 0 }, uBoost: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      void main() {
        vLocal = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform float uKind; uniform vec3 uTint; uniform float uVein; uniform float uBoost;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      void main() {
        vec3 N = normalize(vN);
        vec3 base;
        if (uKind < 0.5) {
          // bark: furrows running up the trunk
          float a = atan(vLocal.z, vLocal.x);
          float warp = sn01(vec2(a * 2.0, vWorld.y * 0.3)) * 2.5;
          float furrow = pow(abs(sin(a * 11.0 + warp)), 0.6);
          float fine = sn01(vec2(a * 20.0, vWorld.y * 3.0));
          base = uTint * (0.45 + 0.45 * furrow + 0.2 * fine);
          float mossy = smoothstep(0.9, 0.0, vWorld.y + (fine - 0.5) * 0.6) * 0.7;
          base = mix(base, vec3(0.22, 0.34, 0.13) * (0.8 + 0.4 * fine), mossy);
        } else if (uKind < 1.5) {
          // a cut top: growth rings
          float r = length(vLocal.xz);
          float ring = abs(sin(r * 55.0 + sn01(vLocal.xz * 6.0) * 3.0));
          base = mix(vec3(0.62, 0.48, 0.32), vec3(0.45, 0.32, 0.2), smoothstep(0.3, 1.0, ring));
          base *= 0.85 + 0.2 * sn01(vLocal.xz * 20.0);
        } else {
          // planks: grain along their length
          float g = sn01(vec2(vWorld.x * 1.5 + vWorld.z * 1.5, vWorld.y * 40.0 + vWorld.z * 9.0));
          base = uTint * (0.75 + 0.4 * g);
        }
        base = mix(base, vec3(0.88, 0.91, 0.95), uWinter * smoothstep(0.75, 0.95, N.y) * 0.8);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.3 + 0.16) + base * uSunColor * lam * 0.4;
        // the old tree: light running up the veins in its bark from the roots
        if (uVein > 0.5) {
          float a = atan(vLocal.z, vLocal.x);
          float line = smoothstep(0.05, 0.0, abs(fract(a * 1.9 + sn01(vec2(a, vWorld.y * 0.4)) * 0.6) - 0.5) - 0.02);
          float rise = 0.5 + 0.5 * sin(vWorld.y * 2.2 - uTime * 1.6 + a * 3.0);
          col += vec3(0.45, 0.78, 1.0) * line * rise * smoothstep(5.0, 0.2, vWorld.y) * (0.25 + uMagic * 0.9 + uBoost * 0.8);
        }
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** A soft, glowing dot of light, always facing you: lanterns and will-o'-the-wisps. */
let glowTex: THREE.Texture | null = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.NoColorSpace;
  return glowTex;
}
function glowSprite(color: string, size: number) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

function emissiveMaterial(shared: Shared, color: string) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uC: { value: new THREE.Color(color) }, uBoost: { value: 0 }, uSeed: { value: Math.random() * 10 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform vec3 uC; uniform float uBoost; uniform float uSeed;
      varying vec3 vN; varying vec3 vWorld;
      void main() {
        float flick = 0.88 + 0.12 * sin(uTime * 7.0 + uSeed * 9.0) * sin(uTime * 3.1 + uSeed);
        vec3 V = normalize(cameraPosition - vWorld);
        float core = pow(abs(dot(normalize(vN), V)), 0.6);
        vec3 col = uC * (0.55 + 0.6 * core) * flick * (0.7 + uMagic * 0.5 + uBoost * 0.4);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/* ------------------------------------------------------------------------ */
/* The Tea Grove: a stump table set for tea, under a string of lanterns      */
/* ------------------------------------------------------------------------ */

function kettleGeometry() {
  const pts = [
    [0, 0],
    [0.12, 0],
    [0.16, 0.05],
    [0.175, 0.1],
    [0.16, 0.16],
    [0.11, 0.2],
    [0.075, 0.215],
    [0.07, 0.235],
    [0.03, 0.245],
    [0.025, 0.27],
    [0, 0.275],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.LatheGeometry(pts, 32);
  const spout = new THREE.CylinderGeometry(0.014, 0.03, 0.2, 12, 1, true);
  spout.rotateZ(-0.9);
  spout.translate(0.21, 0.15, 0);
  const handle = new THREE.TorusGeometry(0.12, 0.011, 8, 24, Math.PI);
  handle.rotateY(Math.PI / 2);
  handle.translate(0, 0.24, 0);
  return [body, spout, handle];
}

function ironMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vWorld);
        vec3 base = vec3(0.16, 0.15, 0.14) * (0.85 + 0.3 * sn01(vWorld.xy * 60.0));
        vec3 col = base * (uAmbient * 1.2 + 0.2);
        vec3 R = reflect(-V, N);
        col += vec3(1.0, 0.75, 0.45) * pow(max(dot(R, normalize(vec3(0.0, 1.0, 0.3))), 0.0), 18.0) * 0.5; // lantern light
        col += uSunColor * pow(max(dot(R, uSunDir), 0.0), 20.0) * 0.3;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

function TeaGrove({ shared, boost }: { shared: Shared; boost: React.MutableRefObject<number> }) {
  const parts = useMemo(() => {
    const tins = blends.slice(0, 3).map((b) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 320;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.NoColorSpace;
      const paint = () => {
        paintTinLabel(canvas, b.name, b.label, b.liquor);
        tex.needsUpdate = true;
      };
      paint();
      document.fonts?.ready.then(paint);
      return tinMaterial(shared, tex, b.label);
    });
    const lanterns = new THREE.Group();
    const lampMats: THREE.ShaderMaterial[] = [];
    const sprites: THREE.Sprite[] = [];
    // a string of lanterns between two poles, sagging in the middle
    const a = new THREE.Vector3(-1.55, 2.25, -0.45),
      b = new THREE.Vector3(1.55, 2.3, -0.35);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * 0.42;
      p.z += Math.sin(t * Math.PI) * 0.25;
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const stringGeo = new THREE.TubeGeometry(curve, 40, 0.007, 5);
    const lampGeo = new THREE.SphereGeometry(0.07, 16, 12);
    lampGeo.scale(1, 1.25, 1);
    const colors = ['#ffc77a', '#ffb062', '#ffd9a0', '#ff9f6a', '#ffcf86', '#ffe0b0', '#ffb36e'];
    for (let i = 0; i < 7; i++) {
      const p = curve.getPoint((i + 0.5) / 7);
      const m = emissiveMaterial(shared, colors[i]);
      lampMats.push(m);
      const lamp = new THREE.Mesh(lampGeo, m);
      lamp.position.set(p.x, p.y - 0.1, p.z);
      lanterns.add(lamp);
      const sp = glowSprite(colors[i], 0.5);
      sp.position.copy(lamp.position);
      sprites.push(sp);
      lanterns.add(sp);
    }
    const [kBody, kSpout, kHandle] = kettleGeometry();
    return {
      stump: new THREE.CylinderGeometry(0.74, 0.86, 0.72, 32, 2),
      stumpMats: [woodMaterial(shared, 0), woodMaterial(shared, 1), woodMaterial(shared, 1)],
      tinGeo: new THREE.CylinderGeometry(0.088, 0.088, 0.21, 40, 1, true),
      lidGeo: new THREE.CylinderGeometry(0.091, 0.091, 0.03, 40),
      tins,
      kBody,
      kSpout,
      kHandle,
      iron: ironMaterial(shared),
      cupGeo: cupGeometry(),
      cupMat: cupMaterial(shared, blends[0]?.liquor ?? '#c99b54'),
      steamGeo: new THREE.PlaneGeometry(0.34, 0.9),
      steam: [steamMaterial(shared, 0.2), steamMaterial(shared, 0.7)],
      poleGeo: new THREE.CylinderGeometry(0.035, 0.05, 2.4, 10),
      poleMat: woodMaterial(shared, 2, new THREE.Color(0.38, 0.27, 0.18)),
      stringGeo,
      stringMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.07, 0.06) }),
      lanterns,
      lampMats,
      sprites,
      glowGeo: new THREE.PlaneGeometry(6, 6),
      glowMat: glowMaterial(shared, '#ffb46a'),
    };
  }, [shared]);
  const steamRefs = useRef<(THREE.Mesh | null)[]>([]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const k = boost.current;
    parts.lampMats.forEach((m) => (m.uniforms.uBoost.value = k));
    parts.sprites.forEach((s, i) => s.scale.setScalar(0.42 + k * 0.3 + Math.sin(performance.now() * 0.004 + i) * 0.02));
    parts.glowMat.uniforms.uBoost.value = k;
    for (const m of steamRefs.current) {
      if (!m) continue;
      const p = m.getWorldPosition(tmp);
      const parentYaw = (m.parent?.rotation.y ?? 0) + (m.parent?.parent?.rotation.y ?? 0);
      m.rotation.set(0, Math.atan2(camera.position.x - p.x, camera.position.z - p.z) - parentYaw, 0);
    }
  });
  const top = 0.72;
  return (
    <>
      <mesh geometry={parts.glowGeo} material={parts.glowMat} rotation-x={-Math.PI / 2} position={[0, 0.03, 0]} />
      <mesh geometry={parts.stump} material={parts.stumpMats} position={[0, top / 2, 0]} />
      {parts.tins.map((m, i) => (
        <group key={i} position={[[-0.38, -0.12, 0.34][i], top, [-0.12, -0.34, -0.26][i]]} rotation={[0, [0.3, -0.2, 0.5][i], 0]}>
          <mesh geometry={parts.tinGeo} material={m} position={[0, 0.105, 0]} />
          <mesh geometry={parts.lidGeo} material={m} position={[0, 0.225, 0]} />
        </group>
      ))}
      <group position={[0.1, top, 0.12]} rotation={[0, -0.6, 0]}>
        <mesh geometry={parts.kBody} material={parts.iron} />
        <mesh geometry={parts.kSpout} material={parts.iron} />
        <mesh geometry={parts.kHandle} material={parts.iron} />
        {parts.steam.map((m, i) => (
          <mesh
            key={i}
            ref={(r) => {
              steamRefs.current[i] = r;
            }}
            geometry={parts.steamGeo}
            material={m}
            position={[0.3 + i * 0.04, 0.68 + i * 0.1, 0]}
          />
        ))}
      </group>
      <mesh geometry={parts.cupGeo} material={parts.cupMat} position={[0.45, top, 0.32]} scale={1.3} />
      <mesh geometry={parts.cupGeo} material={parts.cupMat} position={[-0.42, top, 0.4]} scale={1.3} />
      <mesh geometry={parts.poleGeo} material={parts.poleMat} position={[-1.55, 1.2, -0.45]} />
      <mesh geometry={parts.poleGeo} material={parts.poleMat} position={[1.55, 1.2, -0.35]} />
      <mesh geometry={parts.stringGeo} material={parts.stringMat} />
      <primitive object={parts.lanterns} />
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* The Crystal Hollow: great crystals growing in a ring of mossy boulders    */
/* ------------------------------------------------------------------------ */

function CrystalHollow({ shared, boost }: { shared: Shared; boost: React.MutableRefObject<number> }) {
  const parts = useMemo(() => {
    const am = crystalMaterial(shared, getCrystal('amethyst-point'));
    const qz = crystalMaterial(shared, getCrystal('clear-quartz-point'));
    const fl = crystalMaterial(shared, getCrystal('fluorite'));
    return {
      stone: [stoneGeometry(3), stoneGeometry(7), stoneGeometry(11)],
      stoneMat: stoneMaterial(shared),
      cl: [clusterGeometry(5), clusterGeometry(19), clusterGeometry(41)],
      mats: [am, qz, fl],
      glowGeo: new THREE.PlaneGeometry(12, 12),
      glowMat: glowMaterial(shared, '#b88cff'),
      wisp: glowSprite('#c9a8ff', 2.2),
    };
  }, [shared]);
  useFrame(() => {
    const k = boost.current;
    parts.mats.forEach((m) => (m.uniforms.uBoost.value = k));
    parts.glowMat.uniforms.uBoost.value = k;
    parts.wisp.scale.setScalar(2.2 + k * 1.2);
  });
  return (
    <>
      <mesh geometry={parts.glowGeo} material={parts.glowMat} rotation-x={-Math.PI / 2} position={[0, 0.04, 0]} />
      <mesh geometry={parts.stone[0]} material={parts.stoneMat} position={[-1.7, 0, -0.9]} scale={[1.5, 1.4, 1.2]} rotation={[0, 0.6, 0]} />
      <mesh geometry={parts.stone[1]} material={parts.stoneMat} position={[1.6, 0, -1.0]} scale={[1.4, 1.2, 1.3]} rotation={[0, 2.1, 0]} />
      <mesh geometry={parts.stone[2]} material={parts.stoneMat} position={[0.1, 0, -1.9]} scale={[2.0, 1.7, 1.3]} rotation={[0, 1.2, 0]} />
      <mesh geometry={parts.cl[0]} material={parts.mats[0]} position={[0, 0.05, 0]} scale={3.6} />
      <mesh geometry={parts.cl[1]} material={parts.mats[1]} position={[-1.15, 0.05, 0.55]} scale={1.8} rotation={[0, 1.3, 0.12]} />
      <mesh geometry={parts.cl[2]} material={parts.mats[2]} position={[1.2, 0.05, 0.45]} scale={1.5} rotation={[0, 2.6, -0.15]} />
      <mesh geometry={parts.cl[1]} material={parts.mats[0]} position={[0.55, 0.02, 1.15]} scale={0.8} rotation={[0, 0.4, 0.3]} />
      <mesh geometry={parts.cl[2]} material={parts.mats[1]} position={[-0.6, 0.02, 1.2]} scale={0.7} rotation={[0, 3.9, -0.3]} />
      <primitive object={parts.wisp} position={[0, 1.6, 0.2]} />
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* The Apothecary: a shelf of glowing jars, herbs hung up to dry             */
/* ------------------------------------------------------------------------ */

function jarGeometry() {
  const pts = [
    [0, 0],
    [0.9, 0],
    [1, 0.08],
    [1, 0.78],
    [0.85, 0.86],
    [0.62, 0.9],
    [0.62, 1],
    [0, 1],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 20);
}

function jarMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uBoost: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying float vY; varying vec3 vC; varying float vLevel;
      void main() {
        vY = position.y;
        vC = instanceColor;
        vLevel = 0.35 + fract(instanceColor.r * 7.0 + instanceColor.b * 3.0) * 0.4;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform float uBoost;
      varying vec3 vWorld; varying vec3 vN; varying float vY; varying vec3 vC; varying float vLevel;
      void main() {
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - abs(dot(N, V)), 2.0);
        vec3 col;
        if (vY > 0.88) {
          col = vec3(0.5, 0.36, 0.22) * (uAmbient * 1.2 + 0.2); // cork
        } else if (vY < vLevel) {
          // tinctures and dried things inside, lit from within as the night comes
          col = vC * (0.25 + uAmbient.g * 0.6) + vC * (0.15 + uMagic * 0.75 + uBoost * 0.6) * (0.6 + 0.4 * sin(uTime * 0.8 + vC.r * 20.0));
        } else {
          col = vec3(0.6, 0.7, 0.68) * (uAmbient * 0.6 + 0.12) + vC * 0.08;
        }
        col += vec3(0.85, 0.95, 1.0) * fres * 0.35;
        col += vec3(1.0, 0.85, 0.6) * pow(max(dot(reflect(-V, N), normalize(vec3(0.3, 0.8, 0.5))), 0.0), 40.0) * 0.6;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

function herbMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying vec3 vC;
      void main() {
        vLocal = position; vC = instanceColor;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying vec3 vC;
      void main() {
        float a = atan(vLocal.z, vLocal.x);
        float stems = sn01(vec2(a * 9.0, vLocal.y * 30.0)) * 0.5 + 0.5 * abs(sin(a * 14.0));
        vec3 base = vC * (0.6 + 0.6 * stems);
        base = mix(base, vec3(0.75, 0.68, 0.5), smoothstep(-0.07, -0.03, vLocal.y) * 0.8); // twine
        float lam = max(dot(normalize(vN), uSunDir), 0.0);
        // lit warm from the little lamp on the shelf below
        vec3 col = base * (uAmbient * 1.3 + 0.3) + base * uSunColor * lam * 0.3 + base * vec3(1.0, 0.8, 0.55) * 0.18;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

function Apothecary({ shared, boost }: { shared: Shared; boost: React.MutableRefObject<number> }) {
  const parts = useMemo(() => {
    const r = rng(311);
    const jarGeo = jarGeometry();
    const jarMat = jarMaterial(shared);
    const jarColors = ['#9fd8a8', '#e7b36a', '#c97b8e', '#a8c7f0', '#d9e08a', '#b591e6', '#f0c3a0', '#7fc3b5'];
    const jars: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    const shelves = [0.06, 0.66, 1.26];
    for (const y of shelves) {
      let x = -0.66;
      while (x < 0.62) {
        const rad = 0.055 + r() * 0.04;
        const h = 0.14 + r() * 0.14;
        if (x + rad > 0.66) break;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(x + rad, y + 0.04, (r() - 0.5) * 0.12),
          new THREE.Quaternion(),
          new THREE.Vector3(rad, h, rad)
        );
        jars.push({ m, c: new THREE.Color(jarColors[Math.floor(r() * jarColors.length)]) });
        x += rad * 2 + 0.03 + r() * 0.05;
      }
    }
    const jarMesh = new THREE.InstancedMesh(jarGeo, jarMat, jars.length);
    jars.forEach((j, i) => {
      jarMesh.setMatrixAt(i, j.m);
      jarMesh.setColorAt(i, j.c);
    });
    // bundles of herbs hung head down from the top beam
    const herbGeo = new THREE.ConeGeometry(0.06, 0.3, 12, 4);
    herbGeo.rotateX(Math.PI);
    herbGeo.translate(0, -0.2, 0);
    // a loose, leafy bundle rather than a neat cone
    {
      const hp = herbGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < hp.count; i++) {
        const x = hp.getX(i),
          y = hp.getY(i),
          z = hp.getZ(i);
        const w = 1 + 0.35 * Math.sin(Math.atan2(z, x) * 5 + y * 30) * Math.min(1, -y * 4);
        hp.setXYZ(i, x * w, y, z * w);
      }
      herbGeo.computeVertexNormals();
    }
    const herbMat = herbMaterial(shared);
    const herbColors = ['#7d9a5a', '#a28a5c', '#6f8f72', '#b09a6a', '#8a7aa6', '#97a065'];
    const herbs = new THREE.InstancedMesh(herbGeo, herbMat, 6);
    for (let i = 0; i < 6; i++) {
      herbs.setMatrixAt(
        i,
        new THREE.Matrix4().compose(
          new THREE.Vector3(-0.62 + i * 0.25, 1.86 - r() * 0.05, 0.2),
          new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.15, r() * 6, (r() - 0.5) * 0.15)),
          new THREE.Vector3(1, 0.8 + r() * 0.5, 1)
        )
      );
      herbs.setColorAt(i, new THREE.Color(herbColors[i]));
    }
    return {
      jarMesh,
      jarMat,
      herbs,
      post: new THREE.BoxGeometry(0.07, 2.0, 0.07),
      shelf: new THREE.BoxGeometry(1.62, 0.045, 0.46),
      beam: new THREE.BoxGeometry(1.75, 0.07, 0.07),
      wood: woodMaterial(shared, 2, new THREE.Color(0.4, 0.29, 0.19)),
      lamp: glowSprite('#ffcf8a', 1.0),
      glowGeo: new THREE.PlaneGeometry(5, 5),
      glowMat: glowMaterial(shared, '#9fe0c0'),
      shelves,
    };
  }, [shared]);
  useFrame(() => {
    const k = boost.current;
    parts.jarMat.uniforms.uBoost.value = k;
    parts.glowMat.uniforms.uBoost.value = k;
    parts.lamp.scale.setScalar(0.9 + k * 0.5);
  });
  return (
    <>
      <mesh geometry={parts.glowGeo} material={parts.glowMat} rotation-x={-Math.PI / 2} position={[0, 0.03, 0.3]} />
      {[-0.78, 0.78].map((x) =>
        [-0.2, 0.2].map((z) => <mesh key={`${x}${z}`} geometry={parts.post} material={parts.wood} position={[x, 1.0, z]} />)
      )}
      {parts.shelves.map((y) => (
        <mesh key={y} geometry={parts.shelf} material={parts.wood} position={[0, y + 0.02, 0]} />
      ))}
      <mesh geometry={parts.beam} material={parts.wood} position={[0, 1.96, 0.2]} />
      <mesh geometry={parts.beam} material={parts.wood} position={[0, 1.96, -0.2]} />
      <primitive object={parts.jarMesh} />
      <primitive object={parts.herbs} />
      <primitive object={parts.lamp} position={[0.55, 1.45, 0.1]} />
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* The Wood Wide Web: an old tree whose roots light the ground               */
/* ------------------------------------------------------------------------ */

function rootNetMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uBoost: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform float uBoost;
      varying vec2 vUv;
      // distance to the nearest edge of a cellular pattern: thin lines that branch and join
      float edges(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        float d1 = 9.0, d2 = 9.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          vec2 o = vec2(hash21(i + g), hash21(i + g + 17.0));
          float d = length(g + o - f);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
        }
        return d2 - d1;
      }
      void main() {
        vec2 p = (vUv - 0.5) * 18.0; // metres
        float r = length(p);
        float a = atan(p.y, p.x);
        // stretch the cells outward from the trunk so the lines run like roots
        vec2 q = vec2(a * 3.2, log(r + 0.6) * 3.0);
        float e = edges(q + vec2(0.0, sn01(p * 0.3) * 0.8));
        float line = smoothstep(0.09, 0.0, e) * smoothstep(0.7, 1.4, r) * smoothstep(9.0, 3.5, r);
        float fine = smoothstep(0.05, 0.0, edges(p * 1.4 + 3.0)) * smoothstep(1.0, 2.0, r) * smoothstep(7.0, 2.5, r) * 0.5;
        // pulses of light travelling out from the tree along the roots
        float pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(r * 1.6 - uTime * 1.8 + a * 0.5), 3.0);
        float k = (line + fine) * pulse * (0.12 + uMagic * 0.8 + uBoost * 0.7);
        gl_FragColor = vec4(vec3(0.42, 0.78, 1.0) * k, 1.0);
      }`,
  });
}

function OldTree({ shared, boost }: { shared: Shared; boost: React.MutableRefObject<number> }) {
  const parts = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(1, 1, 1, 28, 30, true);
    // flare into buttress roots at the base, taper upward
    const pos = trunk.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const hm = (y + 0.5) * 26;
      const ang = Math.atan2(z, x);
      let f = 1 + 1.4 * Math.exp(-hm / 0.9) + 0.25 * Math.exp(-hm / 4);
      f += 0.6 * Math.exp(-hm / 0.7) * Math.pow(Math.abs(Math.sin(ang * 2.5 + 0.7)), 3);
      f *= 1 - 0.45 * (y + 0.5);
      pos.setXYZ(i, x * f * 0.8, y * 26 + 13 - 0.3, z * f * 0.8);
    }
    trunk.computeVertexNormals();
    const bark = woodMaterial(shared, 0, new THREE.Color(0.36, 0.28, 0.22));
    bark.uniforms.uVein.value = 1;
    // surface roots snaking out over the ground
    const r = rng(808);
    const roots: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.5;
      const len = 2.4 + r() * 2.2;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        const d = 0.8 + t * len;
        const wob = Math.sin(t * 5 + i) * 0.25 * t;
        pts.push(new THREE.Vector3(Math.cos(a + wob / d) * d, 0.16 * (1 - t) - 0.02, Math.sin(a + wob / d) * d));
      }
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.16, 8);
      // taper toward the tip
      const tp = tube.attributes.position as THREE.BufferAttribute;
      const center = new THREE.CatmullRomCurve3(pts);
      for (let v = 0; v < tp.count; v++) {
        const seg = Math.floor(v / 9) / 24;
        const c = center.getPoint(Math.min(1, seg));
        const s = 1 - seg * 0.8;
        tp.setXYZ(v, c.x + (tp.getX(v) - c.x) * s, c.y + (tp.getY(v) - c.y) * s, c.z + (tp.getZ(v) - c.z) * s);
      }
      tube.computeVertexNormals();
      roots.push(tube);
    }
    // glowing mushrooms around the roots
    const capGeo = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    capGeo.scale(1, 0.55, 1);
    const shroomMat = emissiveMaterial(shared, '#7fe0ff');
    const shrooms = new THREE.InstancedMesh(capGeo, shroomMat, 16);
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2;
      const d = 1.4 + r() * 3.2;
      const s = 0.05 + r() * 0.07;
      shrooms.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * d, 0.04 + s * 0.4, Math.sin(a) * d), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
    }
    return {
      trunk,
      bark,
      roots,
      rootMat: bark,
      shrooms,
      shroomMat,
      netGeo: new THREE.PlaneGeometry(18, 18),
      netMat: rootNetMaterial(shared),
    };
  }, [shared]);
  useFrame(() => {
    const k = boost.current;
    parts.bark.uniforms.uBoost.value = k;
    parts.netMat.uniforms.uBoost.value = k;
    parts.shroomMat.uniforms.uBoost.value = k;
  });
  return (
    <>
      <mesh geometry={parts.netGeo} material={parts.netMat} rotation-x={-Math.PI / 2} position={[0, 0.035, 0]} />
      <mesh geometry={parts.trunk} material={parts.bark} />
      {parts.roots.map((g, i) => (
        <mesh key={i} geometry={g} material={parts.rootMat} />
      ))}
      <primitive object={parts.shrooms} />
    </>
  );
}

/* ------------------------------------------------------------------------ */

export function ClearingPlaces({ shared, state }: { shared: Shared; state?: React.MutableRefObject<ClearingState> }) {
  const { size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  const boosts = useMemo(() => PLACE_SPOTS.map(() => ({ current: 0 })), []);
  const faces = useMemo(() => PLACE_SPOTS.map((s) => Math.atan2(CAM.x - s.x, CAM.z - s.z)), []);
  useFrame(({ camera }, dt) => {
    const st = state?.current;
    PLACE_SPOTS.forEach((s, i) => {
      const target = st && st.hover === i ? 1 : 0;
      boosts[i].current += (target - boosts[i].current) * (1 - Math.exp(-Math.min(dt, 0.05) * 5));
      if (!st) return;
      const a = st.anchors[i] ?? (st.anchors[i] = { x: 0, y: 0, o: 0 });
      v.set(s.x, ANCHOR_UP[s.key], s.z).project(camera);
      a.o = v.z < 1 ? 1 : 0;
      a.x = ((v.x + 1) / 2) * size.width;
      a.y = ((1 - v.y) / 2) * size.height;
    });
  });
  const parts = [TeaGrove, CrystalHollow, Apothecary, OldTree];
  return (
    <>
      {PLACE_SPOTS.map((s, i) => {
        const P = parts[i];
        return (
          <group key={s.key} position={[s.x, 0, s.z]} rotation={[0, faces[i], 0]}>
            <P shared={shared} boost={boosts[i]} />
          </group>
        );
      })}
    </>
  );
}
