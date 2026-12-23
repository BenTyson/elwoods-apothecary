'use client';

import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { useState } from 'react';
import type { Crystal } from '@/data/shop/crystals';
import { Backdrop, CausticPool, CrystalLights, CrystalMesh } from './Crystal3D';

export function CrystalViewer({ crystal }: { crystal: Crystal }) {
  const [hover, setHover] = useState(false);
  return (
    <div
      className="relative aspect-square w-full cursor-grab overflow-hidden rounded-[2.5rem] ring-1 ring-cream/10 active:cursor-grabbing"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <Canvas dpr={[1, 2]} gl={{ antialias: true }}>
        <PerspectiveCamera makeDefault position={[0, 0.3, 4.2]} fov={34} />
        <CrystalLights tint={crystal.colors[1]} />
        <Backdrop colors={crystal.colors} />
        <CrystalMesh crystal={crystal} scale={crystal.form === 'slab' || crystal.form === 'tumbled' ? 1.05 : 1.35} spin={0.15} hover={hover} />
        <CausticPool color={crystal.colors[0]} y={-1.25} size={5} strength={1.3} />
        <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={Math.PI * 0.25} maxPolarAngle={Math.PI * 0.62} rotateSpeed={0.6} />
      </Canvas>
      <p className="pointer-events-none absolute inset-x-0 bottom-5 text-center label-caps text-cream/50">Drag to turn it in the light</p>
    </div>
  );
}
