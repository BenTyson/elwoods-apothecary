'use client';

// Things you come across on the walk: real teas and crystals from the shop, set out just
// off the trail, each with a small card that fades in as you approach (drawn in the DOM by
// TrailFindLabels; this file works out where on screen each one is). And the hidden
// detail: a carving in an aspen, unlabelled. What goes where lives in src/data/shop/trail.ts.

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { CARVING_TREE, FIND_SPOTS, type Shared } from './layout';
import { getBlend } from '@/data/shop/blends';
import { getCrystal } from '@/data/shop/crystals';
import { MIN, StoneBatch, addCluster, addGeode, mineralMaterial, stoneColor, stoneKit } from './stones';
import { hiddenDetail } from '@/data/shop/trail';

export interface FindAnchor {
  x: number;
  y: number;
  o: number;
}

/** How high above the ground each card points to. */
const ANCHOR_Y = { tea: 0.62, crystal: 1.15 } as const;

/* ------------------------------------------------------------------------ */
/* Shared pieces                                                             */
/* ------------------------------------------------------------------------ */

export function stoneGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      1 +
      0.16 * Math.sin(v.x * 3.1 + v.y * 1.7 + seed) * Math.cos(v.z * 2.3 + seed * 2.0) +
      0.07 * Math.sin(v.x * 7.3 + v.z * 5.1 + seed * 3.0) +
      0.04 * Math.cos(v.y * 9.0 + v.x * 4.0);
    v.multiplyScalar(n);
    if (v.y > 0.55) v.y = 0.55 + (v.y - 0.55) * 0.08; // a flat top to set things on
    if (v.y < -0.2) v.y = -0.2 + (v.y + 0.2) * 0.3;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function stoneMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        float n = sn01(vWorld.xz * 3.2 + vWorld.y * 4.0);
        float f = sn01(vWorld.xz * 13.0 + vWorld.y * 9.0);
        vec3 stone = vec3(0.5, 0.5, 0.46) * (0.7 + 0.35 * n) * (0.88 + 0.22 * f);
        stone = mix(stone, vec3(0.64, 0.66, 0.52), smoothstep(0.72, 0.86, f) * 0.45); // lichen
        // moss creeping over the shoulders and up from the ground
        float mossy = smoothstep(0.35, 0.8, vN.y * 0.6 + n * 0.5) * (1.0 - smoothstep(0.92, 1.0, vN.y));
        mossy = max(mossy, smoothstep(0.12, 0.0, vWorld.y + (f - 0.5) * 0.08));
        vec3 moss = mix(vec3(0.2, 0.32, 0.12), vec3(0.36, 0.5, 0.18), f) * (0.8 + 0.3 * n);
        vec3 base = mix(stone, moss, mossy * 0.85);
        base = mix(base, vec3(0.88, 0.91, 0.95) * (0.9 + 0.1 * f), uWinter * smoothstep(0.55, 0.85, vN.y + (n - 0.5) * 0.4) * 0.85);
        float lam = max(dot(vN, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.3 + 0.18) + base * uSunColor * lam * 0.45;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** The display font the page uses, for painting labels onto textures. */
function displayFont() {
  const ff = getComputedStyle(document.documentElement).getPropertyValue('--ff-display').trim();
  return `${ff ? ff + ', ' : ''}'Cormorant Garamond', Georgia, serif`;
}

/* ------------------------------------------------------------------------ */
/* A tea tin and a steaming cup, on a mossy stone                            */
/* ------------------------------------------------------------------------ */

export function paintTinLabel(canvas: HTMLCanvasElement, name: string, label: string, liquor: string) {
  const g = canvas.getContext('2d')!;
  const W = canvas.width,
    H = canvas.height;
  g.fillStyle = label;
  g.fillRect(0, 0, W, H);
  // paper band with the name, twice round the tin
  for (const cx of [W * 0.25, W * 0.75]) {
    const bw = W * 0.4,
      bh = H * 0.62;
    g.fillStyle = '#f3ead6';
    g.beginPath();
    g.roundRect(cx - bw / 2, (H - bh) / 2, bw, bh, 18);
    g.fill();
    g.strokeStyle = liquor;
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(cx - bw / 2 + 12, (H - bh) / 2 + 12, bw - 24, bh - 24, 12);
    g.stroke();
    g.fillStyle = '#5b6b5f';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 26px ${displayFont()}`;
    g.fillText('E L   W O O D S', cx, H * 0.34);
    g.fillStyle = '#2b2a24';
    let size = 62;
    g.font = `italic 500 ${size}px ${displayFont()}`;
    while (g.measureText(name).width > bw - 60 && size > 30) {
      size -= 2;
      g.font = `italic 500 ${size}px ${displayFont()}`;
    }
    g.fillText(name, cx, H * 0.54);
    g.fillStyle = liquor;
    g.beginPath();
    g.arc(cx, H * 0.7, 5, 0, Math.PI * 2);
    g.fill();
  }
}

export function tinMaterial(shared: Shared, tex: THREE.Texture, label: string) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uTex: { value: tex }, uLabel: { value: new THREE.Color(label) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D uTex; uniform vec3 uLabel;
      varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 base = texture2D(uTex, vUv).rgb;
        // the tin shows as a thin metal rim above and below the label
        float metal = 1.0 - step(0.08, vUv.y) * step(vUv.y, 0.92);
        base = mix(base, vec3(0.62, 0.6, 0.55), metal);
        float lam = max(dot(N, uSunDir), 0.0) * 0.8 + 0.2;
        vec3 col = base * (uAmbient * 1.3 + 0.22) + base * uSunColor * lam * 0.4;
        // brushed tin catches a soft vertical highlight
        float hl = pow(max(dot(reflect(-V, N), normalize(uSunDir + vec3(0.0, 0.4, 0.0))), 0.0), 12.0);
        col += uSunColor * hl * (0.12 + metal * 0.5);
        col += vec3(0.9) * pow(1.0 - abs(dot(N, V)), 4.0) * 0.08 * (uAmbient.g + 0.2);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

export function cupGeometry() {
  const pts = [
    [0.0, 0.0],
    [0.032, 0.0],
    [0.036, 0.004],
    [0.044, 0.03],
    [0.05, 0.058],
    [0.047, 0.058],
    [0.041, 0.032],
    [0.0, 0.032],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 28);
  g.computeVertexNormals();
  return g;
}

export function cupMaterial(shared: Shared, liquor: string) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uLiquor: { value: new THREE.Color(liquor) } },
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
      uniform vec3 uLiquor;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        float r = length(vLocal.xz);
        // white enamel with a blue rim, tea inside
        vec3 base = vec3(0.92, 0.9, 0.84);
        base = mix(base, vec3(0.3, 0.45, 0.62), smoothstep(0.052, 0.056, vLocal.y));
        float inside = step(vLocal.y, 0.033) * step(0.02, vLocal.y) * step(r, 0.0415);
        base = mix(base, uLiquor * 0.75, inside);
        float lam = max(dot(N, uSunDir), 0.0) * 0.8 + 0.2;
        vec3 col = base * (uAmbient * 1.3 + 0.22) + base * uSunColor * lam * 0.35;
        col += uSunColor * pow(max(dot(reflect(-V, N), uSunDir), 0.0), 30.0) * 0.4;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

export function steamMaterial(shared: Shared, seed: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, uSeed: { value: seed } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform float uSeed;
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        float t = uTime * 0.35 + uSeed * 10.0;
        float y = vUv.y;
        // a wisp that curls as it rises and thins away
        float x = vUv.x - 0.5 + sin(y * 6.0 - t * 2.2 + uSeed * 5.0) * 0.14 * y + sin(y * 13.0 - t * 3.1) * 0.04 * y;
        float w = 0.05 + 0.12 * y;
        float wisp = smoothstep(w, 0.0, abs(x));
        float breakup = sn01(vec2(vUv.x * 3.0, y * 4.0 - t * 1.4));
        float a = wisp * smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.35, y) * (0.45 + 0.55 * breakup);
        vec3 col = vec3(0.95) * (uAmbient * 0.8 + 0.45) + uSunColor * 0.15;
        gl_FragColor = vec4(applyFog(col, vWorld), a * 0.32);
      }`,
  });
}

function TeaFind({ shared, slug, x, z, face }: { shared: Shared; slug: string; x: number; z: number; face: number }) {
  const blend = getBlend(slug);
  const label = blend?.label ?? '#9cc7ea';
  const liquor = blend?.liquor ?? '#c99b54';
  const name = blend?.name ?? '';
  const parts = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 320;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    const paint = () => {
      paintTinLabel(canvas, name, label, liquor);
      tex.needsUpdate = true;
    };
    paint();
    document.fonts?.ready.then(paint);
    const steam = [0, 1].map((i) => steamMaterial(shared, i * 0.37 + z * 0.01));
    return {
      stoneGeo: stoneGeometry(z),
      stoneMat: stoneMaterial(shared),
      tinGeo: new THREE.CylinderGeometry(0.088, 0.088, 0.21, 40, 1, true),
      lidGeo: new THREE.CylinderGeometry(0.091, 0.091, 0.03, 40),
      tinMat: tinMaterial(shared, tex, label),
      lidMat: tinMaterial(shared, tex, label),
      cupGeo: cupGeometry(),
      cupMat: cupMaterial(shared, liquor),
      steamGeo: new THREE.PlaneGeometry(0.16, 0.36),
      steam,
      tex,
    };
  }, [shared, name, label, liquor, z]);
  useEffect(() => () => parts.tex.dispose(), [parts]);
  const top = 0.55 * 0.42;
  const steamRefs = useMemo<(THREE.Mesh | null)[]>(() => [null, null], []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    // the steam always turns to face you
    for (const m of steamRefs) {
      if (!m) continue;
      const p = m.getWorldPosition(tmp);
      const a = Math.atan2(camera.position.x - p.x, camera.position.z - p.z) - face;
      m.rotation.set(0, a, 0);
    }
  });
  return (
    <group position={[x, 0, z]} rotation={[0, face, 0]} scale={1.4}>
      <mesh geometry={parts.stoneGeo} material={parts.stoneMat} scale={[0.46, 0.42, 0.4]} position={[0, 0.0, 0]} />
      {/* the tin, label toward the trail */}
      <group position={[-0.06, top, -0.04]} rotation={[0, 0, 0]}>
        <mesh geometry={parts.tinGeo} material={parts.tinMat} position={[0, 0.105, 0]} />
        <mesh geometry={parts.lidGeo} material={parts.lidMat} position={[0, 0.225, 0]} />
      </group>
      <group position={[0.13, top, 0.12]}>
        <mesh geometry={parts.cupGeo} material={parts.cupMat} />
        {parts.steam.map((m, i) => (
          <mesh
            key={i}
            ref={(r) => {
              steamRefs[i] = r;
            }}
            geometry={parts.steamGeo}
            material={m}
            position={[(i - 0.5) * 0.02, 0.23 + i * 0.03, 0]}
          />
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------ */
/* Glow under the finds as night falls                                         */
/* ------------------------------------------------------------------------ */

export function glowMaterial(shared: Shared, color: string) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uB: { value: new THREE.Color(color) }, uBoost: { value: 0 }, uFall: { value: 3.5 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform vec3 uB; uniform float uBoost; uniform float uFall;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = exp(-d * d * uFall) * (0.04 + uMagic * 0.8 + uBoost * 0.6) * (0.85 + 0.15 * sin(uTime * 0.9));
        gl_FragColor = vec4(uB * a, 1.0);
      }`,
  });
}

/** Which stone a find shows, by its slug (the colour comes from the stone, not the catalogue). */
function mineralFor(slug: string) {
  if (slug.includes('labradorite')) return MIN.labradorite;
  if (slug.includes('rose')) return MIN.roseQuartz;
  if (slug.includes('citrine')) return MIN.citrine;
  if (slug.includes('quartz') || slug.includes('clear')) return MIN.clearQuartz;
  if (slug.includes('smoky')) return MIN.smoky;
  return MIN.amethyst;
}

function CrystalFind({ shared, slug, x, z, face }: { shared: Shared; slug: string; x: number; z: number; face: number }) {
  const crystal = getCrystal(slug);
  const parts = useMemo(() => {
    let s0 = Math.abs(Math.round(z * 13)) * 9301 + 49297;
    const r = () => ((s0 = (s0 * 9301 + 49297) % 233280) / 233280);
    const K = stoneKit();
    const mat = mineralMaterial(shared, null, 1);
    const B = new StoneBatch();
    const add = (geo: THREE.BufferGeometry, m: THREE.Matrix4, c: THREE.Color) => B.add(geo, mat, m, c);
    const M4 = (px: number, py: number, pz: number, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
    const mineral = mineralFor(slug);
    if (mineral === MIN.amethyst || mineral === MIN.clearQuartz || mineral === MIN.smoky || mineral === MIN.citrine) {
      // a big cluster of points on the stone, a geode split open beside it, a loose point or two
      addCluster(K, add, M4(0, 0.27, 0), 1.15, mineral, r);
      addCluster(K, add, M4(0.36, 0.04, 0.26, 1.7), 0.5, mineral, r);
      addGeode(K, add, M4(-0.3, 0.16, 0.36, -0.3), 0.42, r);
      add(K.point, new THREE.Matrix4().compose(new THREE.Vector3(0.12, 0.02, 0.36), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.35, 0.4, 0)), new THREE.Vector3(0.07, 0.2, 0.07)), stoneColor(mineral, 0.85, r()));
    } else {
      // a raw chunk with its flash, a polished palm stone and a sphere leaning on it
      add(K.rocks[2], M4(0, 0.18, 0, 0.6).multiply(new THREE.Matrix4().makeScale(0.62, 0.52, 0.5)), stoneColor(mineral, 0.35, r()));
      add(K.rocks[4], M4(0.3, 0.05, 0.2, 2).multiply(new THREE.Matrix4().makeScale(0.26, 0.2, 0.22)), stoneColor(mineral, 0.3, r()));
      add(K.ball, M4(-0.3, 0.18, 0.2, 0, 0.24), stoneColor(mineral, 1, r()));
      add(K.pebbles[0], M4(0.1, 0.06, 0.38, 0.8).multiply(new THREE.Matrix4().makeScale(0.2, 0.08, 0.14)), stoneColor(mineral, 1, r()));
    }
    return {
      stoneGeo: stoneGeometry(z * 1.7),
      stoneMat: stoneMaterial(shared),
      meshes: B.meshes(),
      glowGeo: new THREE.PlaneGeometry(2.6, 2.6),
      glowMat: glowMaterial(shared, crystal?.colors[1] ?? '#f0a6ff'),
    };
  }, [shared, crystal, z, slug]);
  return (
    <group position={[x, 0, z]} rotation={[0, face, 0]} scale={1.3}>
      <mesh geometry={parts.glowGeo} material={parts.glowMat} rotation-x={-Math.PI / 2} position={[0, 0.03, 0]} />
      <mesh geometry={parts.stoneGeo} material={parts.stoneMat} scale={[0.5, 0.32, 0.44]} />
      {parts.meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------------ */
/* The hidden detail: a heart carved into an aspen                           */
/* ------------------------------------------------------------------------ */

function paintCarving(canvas: HTMLCanvasElement, text: string) {
  const g = canvas.getContext('2d')!;
  const W = canvas.width,
    H = canvas.height;
  g.clearRect(0, 0, W, H);
  const heart = () => {
    const cx = W / 2,
      cy = text ? H * 0.36 : H * 0.48,
      s = W * 0.0021;
    g.beginPath();
    g.moveTo(cx, cy + 60 * s * 1.6);
    g.bezierCurveTo(cx - 120 * s, cy - 10 * s, cx - 90 * s, cy - 95 * s, cx - 38 * s, cy - 78 * s);
    g.bezierCurveTo(cx - 14 * s, cy - 70 * s, cx - 4 * s, cy - 52 * s, cx, cy - 40 * s);
    g.bezierCurveTo(cx + 6 * s, cy - 55 * s, cx + 18 * s, cy - 72 * s, cx + 42 * s, cy - 78 * s);
    g.bezierCurveTo(cx + 92 * s, cy - 92 * s, cx + 118 * s, cy - 8 * s, cx, cy + 60 * s * 1.6);
    g.stroke();
  };
  const words = () => {
    if (!text) return;
    let size = 120;
    g.font = `600 ${size}px Georgia, serif`;
    while (g.measureText(text).width > W * 0.8 && size > 40) {
      size -= 4;
      g.font = `600 ${size}px Georgia, serif`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeText(text, W / 2, H * 0.74);
  };
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // the bark swells into a dark scar around an old cut, so: a wide soft halo, then the groove
  g.filter = 'blur(6px)';
  g.strokeStyle = 'rgba(70, 62, 52, 0.55)';
  g.lineWidth = 34;
  heart();
  words();
  g.filter = 'none';
  g.strokeStyle = 'rgba(32, 27, 22, 1)';
  g.lineWidth = 13;
  heart();
  g.lineWidth = 11;
  words();
}

function Carving({ shared }: { shared: Shared }) {
  const tree = CARVING_TREE;
  const text = hiddenDetail.carving.text;
  const parts = useMemo(() => {
    if (!tree) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    paintCarving(canvas, text);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    // the face of the trunk that looks back down the trail, toward you as you come
    const dx = PATH_JS(tree.z + 5) - tree.x,
      dz = 5;
    const theta = Math.atan2(dx, dz);
    const arc = 1.5;
    // the trunk at this height: an aspen barely flares, and tapers a little
    const y = 1.42;
    const hm = y + 0.4;
    const radius = tree.radius * (1 + 0.35 * Math.exp(-hm / 0.6)) * (1 - (0.5 * hm) / tree.height) * 1.012;
    const geo = new THREE.CylinderGeometry(radius, radius, radius * arc, 24, 1, true, theta - arc / 2, arc);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: { ...shared, uTex: { value: tex } },
      vertexShader: /* glsl */ `
        varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          vN = normalize(vec3(position.x, 0.0, position.z));
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        ${common}
        uniform sampler2D uTex;
        varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
        void main() {
          vec4 t = texture2D(uTex, vUv);
          if (t.a < 0.01) discard;
          vec3 sunFlat = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
          float ndl = max(dot(vN, sunFlat), 0.0);
          vec3 col = t.rgb * (uAmbient * 1.35 + 0.1 + uSunColor * ndl * 0.35);
          gl_FragColor = vec4(applyFog(col, vWorld), t.a);
        }`,
    });
    return { geo, mat, tex, y };
  }, [shared, tree, text]);
  useEffect(() => () => parts?.tex.dispose(), [parts]);
  if (!tree || !parts) return null;
  return <mesh geometry={parts.geo} material={parts.mat} position={[tree.x, parts.y, tree.z]} />;
}

/* ------------------------------------------------------------------------ */

/** Everything placed along the trail, plus where on screen each find's card should point. */
export function Finds({ shared, anchors }: { shared: Shared; anchors?: React.MutableRefObject<FindAnchor[]> }) {
  const { size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  // each find turns its best side toward you as you come up the trail
  const faces = useMemo(
    () =>
      FIND_SPOTS.map((f) => {
        const dx = PATH_JS(f.z + 6) - f.x,
          dz = 6;
        return Math.atan2(-dz, dx); // local +x faces the walker
      }),
    []
  );
  useFrame(({ camera }) => {
    const out = anchors?.current;
    if (!out) return;
    const narrow = size.width / size.height < 0.9;
    FIND_SPOTS.forEach((f, i) => {
      const a = out[i] ?? (out[i] = { x: 0, y: 0, o: 0 });
      const d = camera.position.z - f.z; // how far ahead it is
      v.set(f.x, ANCHOR_Y[f.kind], f.z).project(camera);
      const on = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      const s = (e0: number, e1: number, t: number) => {
        const k = Math.min(1, Math.max(0, (t - e0) / (e1 - e0)));
        return k * k * (3 - 2 * k);
      };
      // on a tall phone screen the view is narrow, so a find drifts off the side sooner:
      // point it out from further away
      const near = narrow ? s(15, 12.5, d) * s(6.5, 8.5, d) : s(9.5, 7.5, d) * s(2.4, 3.6, d);
      a.o = on ? near * (1 - s(0.8, 0.97, Math.abs(v.x))) : 0;
      a.x = ((v.x + 1) / 2) * size.width;
      a.y = ((1 - v.y) / 2) * size.height;
    });
  });
  return (
    <>
      {FIND_SPOTS.map((f, i) =>
        f.kind === 'tea' ? (
          <TeaFind key={i} shared={shared} slug={f.slug} x={f.x} z={f.z} face={faces[i]} />
        ) : (
          <CrystalFind key={i} shared={shared} slug={f.slug} x={f.x} z={f.z} face={faces[i]} />
        )
      )}
      <Carving shared={shared} />
    </>
  );
}
