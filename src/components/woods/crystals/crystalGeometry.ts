import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Crystal } from '@/data/shop/crystals';
import { rng } from '../forest/textures';

function seedOf(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A single quartz point: a six-sided prism with a pyramid tip, slightly irregular. */
function quartzPoint(r: () => number, radius = 0.42, height = 1.5) {
  const pts: THREE.Vector3[] = [];
  const tipH = radius * (1.4 + r() * 0.6);
  const tipOff = new THREE.Vector3((r() - 0.5) * radius * 0.3, 0, (r() - 0.5) * radius * 0.3);
  const radii = Array.from({ length: 6 }, () => radius * (0.8 + r() * 0.35));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (r() - 0.5) * 0.12;
    const x = Math.cos(a) * radii[i];
    const z = Math.sin(a) * radii[i];
    pts.push(new THREE.Vector3(x * 1.05, 0, z * 1.05)); // base, slightly wider
    pts.push(new THREE.Vector3(x, height * (0.92 + r() * 0.08), z));
  }
  pts.push(new THREE.Vector3(tipOff.x, height + tipH, tipOff.z));
  // a second, offset apex makes the uneven faces you see on real points
  pts.push(new THREE.Vector3(tipOff.x + radius * 0.12, height + tipH * 0.92, tipOff.z - radius * 0.1));
  const g = new ConvexGeometry(pts);
  g.translate(0, -(height + tipH) * 0.45, 0);
  return g;
}

function rawChunk(r: () => number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 22; i++) {
    const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
    v.multiply(new THREE.Vector3(1.0, 0.75, 0.85)).multiplyScalar(0.7 + r() * 0.5);
    pts.push(v);
  }
  // a few cubic faces (fluorite cleaves into octahedra and cubes)
  return new ConvexGeometry(pts);
}

function tumbled(r: () => number) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 6));
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const a = r() * 10,
    b = r() * 10;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 2.1 + a) * 0.06 + Math.sin(v.y * 2.7 + b) * 0.05 + Math.sin(v.z * 1.7 + a * b) * 0.05;
    v.multiplyScalar(1 + n);
    v.y *= 0.62;
    v.x *= 1.15;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.scale(0.85, 0.85, 0.85);
  return g;
}

function slab(r: () => number) {
  const shape = new THREE.Shape();
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rad = 1 + (r() - 0.5) * 0.3;
    const x = Math.cos(a) * rad * 1.1;
    const y = Math.sin(a) * rad * 0.8;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.16, bevelSegments: 6, curveSegments: 24 });
  g.center();
  g.computeVertexNormals();
  return g;
}

function toFaceted(g: THREE.BufferGeometry) {
  const ng = g.index ? g.toNonIndexed() : g;
  ng.computeVertexNormals();
  return ng;
}

export function makeCrystalGeometry(c: Crystal): THREE.BufferGeometry {
  const r = rng(seedOf(c.slug));
  switch (c.form) {
    case 'point':
      return toFaceted(quartzPoint(r));
    case 'cluster': {
      const parts: THREE.BufferGeometry[] = [];
      const n = 7;
      for (let i = 0; i < n; i++) {
        const big = i === 0;
        const g = quartzPoint(r, big ? 0.34 : 0.16 + r() * 0.12, big ? 1.3 : 0.5 + r() * 0.6);
        const tilt = big ? 0.05 : 0.35 + r() * 0.55;
        const yaw = (i / n) * Math.PI * 2 + r();
        g.rotateZ(tilt);
        g.rotateY(yaw);
        g.translate(Math.cos(yaw) * (big ? 0 : 0.18), big ? 0.05 : -0.25, Math.sin(yaw) * (big ? 0 : 0.18));
        parts.push(toFaceted(g));
      }
      const base = rawChunk(r);
      base.scale(0.75, 0.32, 0.65);
      base.translate(0, -0.55, 0);
      parts.push(toFaceted(base));
      const m = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }));
      return m ?? parts[0];
    }
    case 'raw':
      return toFaceted(rawChunk(r));
    case 'tumbled':
      return tumbled(r);
    case 'sphere':
      return new THREE.SphereGeometry(0.85, 96, 64);
    case 'slab':
      return slab(r);
  }
}
