'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer, MeshTransmissionMaterial, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { Crystal } from '@/data/shop/crystals';
import { makeCrystalGeometry } from './crystalGeometry';
import { labradoriteTexture, mossAgateTexture } from './stoneTextures';

export function crystalMaterial(c: Crystal) {
  const [body, edge] = c.colors;
  const bodyC = new THREE.Color(body);
  if (c.slug.includes('obsidian')) {
    return new THREE.MeshPhysicalMaterial({
      color: '#0a0a0c',
      roughness: 0.03,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.2,
      iridescence: 0.25,
      iridescenceIOR: 1.5,
    });
  }
  if (c.slug === 'moss-agate') {
    return new THREE.MeshPhysicalMaterial({
      map: mossAgateTexture(),
      roughness: 0.18,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      transmission: 0.35,
      thickness: 1,
      ior: 1.54,
      envMapIntensity: 1.6,
      sheen: 0.4,
      sheenColor: new THREE.Color('#dfe9da'),
    });
  }
  if (c.sheen === 'iridescent') {
    const tex = labradoriteTexture();
    return new THREE.MeshPhysicalMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.16,
      color: '#8c969c',
      roughness: 0.3,
      metalness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      iridescence: 1,
      iridescenceIOR: 2.1,
      iridescenceThicknessRange: [180, 820],
      envMapIntensity: 2.2,
      sheen: 1,
      sheenColor: new THREE.Color(edge),
      sheenRoughness: 0.4,
    });
  }
  const clear = c.opacity === 'clear';
  const silky = c.sheen === 'silky';
  const tint = bodyC.clone().lerp(new THREE.Color('#ffffff'), clear ? 0.9 : silky ? 0.55 : 0.62);
  const attenuation = c.slug === 'moss-agate' ? new THREE.Color(edge) : bodyC.clone().lerp(new THREE.Color('#ffffff'), 0.15);
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    transmission: 1,
    thickness: silky ? 1.2 : 0.8,
    ior: 1.55,
    roughness: clear ? 0.02 : silky ? 0.22 : 0.06,
    attenuationColor: attenuation,
    attenuationDistance: clear ? 8 : silky ? 1.2 : 1.6,
    specularIntensity: 1,
    specularColor: new THREE.Color('#ffffff'),
    clearcoat: silky ? 0.6 : 0.3,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.8,
    dispersion: clear ? 0.35 : 0.15,
  });
}

export function transmissionProps(c: Crystal) {
  if (c.opacity === 'opaque' || c.slug === 'moss-agate') return null;
  const [body, edge] = c.colors;
  const clear = c.opacity === 'clear';
  const silky = c.sheen === 'silky';
  const tint = new THREE.Color(body).lerp(new THREE.Color('#ffffff'), clear ? 0.82 : silky ? 0.45 : 0.4);
  return {
    color: tint,
    thickness: silky ? 1.4 : 0.9,
    roughness: clear ? 0.0 : silky ? 0.28 : 0.05,
    ior: 1.55,
    chromaticAberration: clear ? 0.08 : 0.04,
    anisotropicBlur: silky ? 0.5 : 0.1,
    distortion: silky ? 0.4 : 0.15,
    distortionScale: 0.4,
    temporalDistortion: 0.06,
    attenuationColor: new THREE.Color(c.slug === 'moss-agate' ? edge : edge),
    attenuationDistance: clear ? 8 : silky ? 1.5 : 1.4,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 2.2,
    backside: true,
    backsideThickness: 0.3,
  };
}

/** How big each form should be drawn so they all read at a similar size. */
export const formScale: Record<Crystal['form'], number> = {
  point: 0.62,
  cluster: 0.78,
  tumbled: 0.82,
  raw: 0.92,
  sphere: 0.95,
  slab: 0.72,
};

/** Lighting rig for every crystal scene: a studio of soft light cards, generated locally. */
export function CrystalLights({ tint = '#9cc7ea', warm = '#e2ad62' }: { tint?: string; warm?: string }) {
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 5, 2]} intensity={1.6} color="#fff4e0" />
      <directionalLight position={[-4, 2, -3]} intensity={0.8} color={tint} />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#0b1210']} />
        <Lightformer form="rect" intensity={3.2} color="#fff3dc" position={[0, 5, -2]} rotation-x={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={2} color={tint} position={[-5, 1, 0]} rotation-y={Math.PI / 2} scale={[3, 6, 1]} />
        <Lightformer form="rect" intensity={2.2} color={warm} position={[5, 0.5, 1]} rotation-y={-Math.PI / 2} scale={[3, 5, 1]} />
        <Lightformer form="ring" intensity={2.5} color="#ffffff" position={[0, 1, 5]} scale={1.6} />
        <Lightformer form="rect" intensity={1} color="#5c8a6a" position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[8, 8, 1]} />
        {[...Array(10)].map((_, i) => (
          <Lightformer
            key={i}
            form="circle"
            intensity={4}
            color={i % 3 === 0 ? warm : '#ffffff'}
            position={[Math.cos(i * 2.4) * 4, 1 + Math.sin(i * 1.7) * 2.5, Math.sin(i * 2.4) * 4]}
            scale={0.35}
          />
        ))}
      </Environment>
    </>
  );
}

/** Soft coloured light behind the stone, so refraction has something to bend. */
export function Backdrop({ colors }: { colors: [string, string] }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthWrite: false,
        uniforms: { uA: { value: new THREE.Color(colors[0]) }, uB: { value: new THREE.Color(colors[1]) }, uTime: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uA; uniform vec3 uB; uniform float uTime; varying vec2 vUv;
          float blob(vec2 p, vec2 c, float r){ return smoothstep(r, 0.0, length(p - c)); }
          void main(){
            vec2 p = vUv;
            vec3 col = mix(vec3(0.028,0.05,0.04), vec3(0.06,0.09,0.075), p.y);
            float t = uTime * 0.15;
            col += uA * 0.55 * blob(p, vec2(0.34 + sin(t)*0.05, 0.62), 0.32);
            col += uB * 0.35 * blob(p, vec2(0.7, 0.48 + cos(t*1.3)*0.05), 0.26);
            col += vec3(0.95,0.82,0.6) * 0.18 * blob(p, vec2(0.55, 0.85), 0.22);
            col += vec3(0.6,0.78,0.92) * 0.10 * blob(p, vec2(0.15, 0.25), 0.25);
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [colors]
  );
  useFrame((s) => (mat.uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <mesh position={[0, 0, -3.5]} material={mat} renderOrder={-1}>
      <planeGeometry args={[14, 10]} />
    </mesh>
  );
}

/** A pool of caustic light on the surface beneath the stone. */
export function CausticPool({ color, y = -1.0, size = 3.6, strength = 1 }: { color: string; y?: number; size?: number; strength?: number }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uStrength: { value: strength } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uColor; uniform float uTime; uniform float uStrength; varying vec2 vUv;
          float caustic(vec2 uv, float t){
            vec2 p = mod(uv * 6.2831, 6.2831) - 250.0;
            vec2 i = p; float c = 1.0; float inten = 0.005;
            for (int n = 0; n < 4; n++) {
              float tt = t * (1.0 - (3.5 / float(n + 1)));
              i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
              c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
            }
            c /= 4.0; c = 1.17 - pow(c, 1.4);
            return pow(abs(c), 8.0);
          }
          void main(){
            vec2 d = vUv - 0.5;
            float r = length(d);
            float fall = smoothstep(0.5, 0.05, r);
            float c = caustic(vUv * 1.3, uTime * 0.35);
            vec3 col = mix(uColor, vec3(1.0), 0.35) * c * 0.9 + uColor * 0.25;
            gl_FragColor = vec4(col * fall * uStrength * 0.85, 1.0);
          }`,
      }),
    [color, strength]
  );
  useFrame((s) => (mat.uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, y, 0]} material={mat}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
}

export function CrystalMesh({
  crystal,
  spin = 0.25,
  hover = false,
  scale = 1,
  sparkles = true,
  quality = 'high',
}: {
  crystal: Crystal;
  spin?: number;
  hover?: boolean;
  scale?: number;
  sparkles?: boolean;
  quality?: 'high' | 'low';
}) {
  const ref = useRef<THREE.Group>(null);
  const geo = useMemo(() => makeCrystalGeometry(crystal), [crystal]);
  const edges = useMemo(
    () => (['point', 'cluster', 'raw'].includes(crystal.form) ? new THREE.EdgesGeometry(geo, 20) : null),
    [geo, crystal.form]
  );
  const physical = useMemo(() => crystalMaterial(crystal), [crystal]);
  const tprops = useMemo(() => transmissionProps(crystal), [crystal]);
  const base = formScale[crystal.form];
  const speed = useRef(spin);
  useFrame((s, dt) => {
    const m = ref.current;
    if (!m) return;
    speed.current += ((hover ? spin * 4 : spin) - speed.current) * Math.min(1, dt * 3);
    m.rotation.y += dt * speed.current;
    m.position.y = Math.sin(s.clock.elapsedTime * 0.8) * 0.06;
    m.rotation.z = Math.sin(s.clock.elapsedTime * 0.5) * 0.05 + (crystal.form === 'slab' ? 0.35 : 0);
    if (crystal.form === 'slab') m.rotation.x = -0.9 + Math.sin(s.clock.elapsedTime * 0.4) * 0.25;
  });
  return (
    <>
      <group ref={ref} scale={scale * base}>
        {tprops ? (
          <mesh geometry={geo}>
            <MeshTransmissionMaterial {...tprops} samples={quality === 'high' ? 6 : 3} resolution={quality === 'high' ? 512 : 256} />
          </mesh>
        ) : (
          <mesh geometry={geo} material={physical} />
        )}
        {edges && (
          <lineSegments geometry={edges}>
            <lineBasicMaterial color={crystal.colors[1]} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
          </lineSegments>
        )}
      </group>
      {sparkles && (
        <Sparkles count={hover ? 40 : 18} scale={[2.2 * scale, 2.4 * scale, 2.2 * scale]} size={hover ? 3.2 : 2.2} speed={0.35} color={crystal.colors[1]} opacity={0.9} noise={0.6} />
      )}
    </>
  );
}
