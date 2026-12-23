'use client';

// The cottage at the end of the trail. Old-world and six-sided, one wall for each room
// inside: a rubble-stone footing under walls of weathered cedar shakes, tall many-paned
// windows lit from within (shelves of jars against the glass), a broad hipped roof of old
// mossy shingles (snowed on in winter), and on top a little windowed cupola that the great
// tree, standing in the middle of the cottage, rises up through. A steep gabled porch on oak
// posts shelters the door, fairy lights strung along it. Vines climb everything.
// When the visitor steps inside, the door swings open on warm light (see Driver in
// ForestScene for the walk up to it).

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { COTTAGE, END_Z, type Shared } from './layout';
import { rng } from './textures';
import { glowMaterial, stoneGeometry, stoneMaterial } from './finds';
import { AP, CUP, DOOR, FLOOR, IN_AP, PORCH, H, R, WALL_T, WARM, WIN, archPath, casingGeometry, merge, trunkGnarl, panelGeometry, porchRoofGeometry, roofGeometry, toWorld, tube, wallFrame, wallGeometry, type Hole } from './cottage-kit';
import { barkMaterial, canopyMaterial, doorMaterial, emissive, glowSprite, thatchMaterial, wallMaterial, windowMaterial } from './cottage-materials';
import { greeneryMaterial, growGreenery } from './cottage-vines';
import { buildProps, lantern, logMaterial, smokeMaterial } from './cottage-props';
import { SIGN, makeSign } from './cottage-sign';
import { buildInterior } from './cottage-interior';

export interface EntryState {
  /** 1 to go in, 0 to stay (or come back) outside. */
  target: number;
  /** How far along the way in: 0 at the end of the walk, 1 through the door. */
  k: number;
  /** Inside: -1 standing by the door looking at the tree, or the wall (0..5) you have turned to. */
  view: number;
  /** Which wall (0..5) is under a point on the screen, or -1. */
  pick?: (x: number, y: number) => number;
}
/* ------------------------------------------------------------------------ */

export function Cottage({ shared, entry }: { shared: Shared; entry?: React.MutableRefObject<EntryState> }) {
  const door = useRef<THREE.Group>(null);
  const built = useMemo(() => {
    const r = rng(1902);
    const lamps = {
      uLampA: { value: new THREE.Vector3() },
      uLampB: { value: new THREE.Vector3() },
      uDoor: { value: 0 },
      uWash: { value: toWorld(0, 2.6, COTTAGE.apothem + 5.5) },
      uIL: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -50, 0, 0)) },
      uILc: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
      uHex: { value: new THREE.Vector4() },
      uHex2: { value: new THREE.Vector4() },
    };
    // the cottage's footprint, for telling inside from out: three wall normals and its centre
    {
      const nw = (i: number) => {
        const { n } = wallFrame(i);
        return toWorld(n.x, 0, n.z).sub(toWorld(0, 0, 0));
      };
      const [a, b, c] = [nw(0), nw(1), nw(2)];
      lamps.uHex.value.set(a.x, a.z, b.x, b.z);
      lamps.uHex2.value.set(c.x, c.z, COTTAGE.x, COTTAGE.z);
    }
    // the room inside, and its lights
    const room = buildInterior(shared, lamps, rng(77));
    room.lights.forEach((L, i) => {
      const w = toWorld(L.p.x, L.p.y, L.p.z);
      lamps.uIL.value[i].set(w.x, w.y, w.z, L.w);
      lamps.uILc.value[i].set(L.c.r, L.c.g, L.c.b);
    });
    const wallMat = wallMaterial(shared, lamps);
    const winMat = windowMaterial(shared);
    // walls: 1 is the front (door); the back (4) is blank; 2 carries the chimney
    const walls = [0, 1, 2, 3, 4, 5].map((i) => {
      const { g, holes } = wallGeometry(i);
      const { n, mid } = wallFrame(i);
      // place: wall's local z out along n, local x along the wall
      const yaw = Math.atan2(n.x, n.z);
      return { g, holes, pos: new THREE.Vector3(n.x * AP, 0, n.z * AP), yaw, kind: i === 1 ? 'door' : 'wall', mid };
    });
    /** A pane for an opening; ShapeGeometry's uv is the shape's own coordinates, so map them to 0..1 over it. */
    const pane = (w: number, h: number, rise: number) => {
      const s = new THREE.Shape();
      archPath(s, 0, w, h, 0, rise);
      const g = new THREE.ShapeGeometry(s, 10);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
      return g;
    };
    const paneGeo = pane(WIN.w, WIN.h, WIN.rise);
    // oak casings round the windows, with a sill board under each
    const winCasing = casingGeometry({ x: 0, y: WIN.sill, w: WIN.w, h: WIN.h, rise: WIN.rise }, 0.11, 0.06);
    winCasing.translate(0, -WIN.sill, 0);

    // the cupola: six short walls of shakes round the great tree, a little window in each
    const cupHole: Hole = { x: 0, y: CUP.win.sill, w: CUP.win.w, h: CUP.win.h, rise: CUP.win.rise };
    const cupSide = 2 * CUP.ap * Math.tan(Math.PI / 6);
    const cupWallGeo = panelGeometry(cupSide + 0.02, CUP.y0, CUP.y1, [cupHole], 0.18);
    const cupPane = pane(CUP.win.w, CUP.win.h, CUP.win.rise);
    const cupCasing = casingGeometry(cupHole, 0.08, 0.05);
    const cupWinMat = windowMaterial(shared, new THREE.Vector2(2, 3), 0);
    const cupWallMat = wallMaterial(shared, lamps, false, CUP.y1, -9);
    const cupWalls = [0, 1, 2, 3, 4, 5].map((i) => {
      const { n } = wallFrame(i);
      return { pos: new THREE.Vector3(n.x * CUP.ap, 0, n.z * CUP.ap), yaw: Math.atan2(n.x, n.z) };
    });
    const cupPostGeo = new THREE.BoxGeometry(0.15, CUP.y1 - CUP.y0, 0.15);
    cupPostGeo.translate(0, (CUP.y0 + CUP.y1) / 2, 0);
    const cupPosts = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i * Math.PI) / 3;
      const rr = CUP.ap / Math.cos(Math.PI / 6) - 0.05;
      return { pos: new THREE.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr), yaw: -a };
    });
    // the light inside, seen through the open door
    const doorGlowGeo = new THREE.ShapeGeometry(
      (() => {
        const s = new THREE.Shape();
        archPath(s, 0, DOOR.w + 0.02, DOOR.h + 0.01, 0, DOOR.rise);
        return s;
      })(),
      10
    );
    {
      const uv = doorGlowGeo.attributes.uv as THREE.BufferAttribute;
      const p = doorGlowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / DOOR.w + 0.5, p.getY(i) / DOOR.h);
    }
    const doorGlowMat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uOpen: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        ${common}
        uniform float uOpen;
        varying vec2 vUv;
        void main() {
          float flick = 0.92 + 0.08 * sin(uTime * 6.0) * sin(uTime * 2.1);
          vec3 col = vec3(1.0, 0.74, 0.42) * (0.75 + 0.45 * smoothstep(1.0, 0.2, vUv.y)) * flick;
          col = mix(vec3(0.05, 0.035, 0.025), col, 0.25 + 0.75 * uOpen);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    // the door: arched planks, hinged on its left edge
    const doorShape = new THREE.Shape();
    archPath(doorShape, DOOR.w / 2, DOOR.w - 0.03, DOOR.h - 0.02, 0, DOOR.rise);
    const doorGeo = new THREE.ExtrudeGeometry(doorShape, { depth: 0.09, bevelEnabled: false, curveSegments: 12 });
    const doorMat = doorMaterial(shared, lamps);
    const ringGeo = new THREE.TorusGeometry(0.08, 0.012, 8, 20);
    const iron = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.055, 0.05) });
    // a broad oak casing round the door
    const archGeo = casingGeometry({ x: 0, y: DOOR.y0, w: DOOR.w, h: DOOR.h, rise: DOOR.rise }, 0.16, 0.08, 0.2);
    // window sills
    const sillGeo = new THREE.BoxGeometry(WIN.w + 0.36, 0.07, 0.2);

    const roofGeo = roofGeometry();
    const porchRoof = porchRoofGeometry();
    const thatchMat = thatchMaterial(shared, lamps);

    // the great tree, rising up through the middle of the roof
    const trunkPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 7; i++) {
      const y = -0.3 + i * 1.75;
      trunkPts.push(new THREE.Vector3(Math.sin(i * 0.9) * 0.25, y, Math.cos(i * 1.3) * 0.2));
    }
    const trunk = (() => {
      // a plain tube, then gnarled: fluted, burred and flared (see trunkGnarl)
      const seg = 96,
        radial = 54;
      const { g, curve } = tube(trunkPts, 1.05, 0.6, seg, radial);
      const p = g.attributes.position as THREE.BufferAttribute;
      const c = new THREE.Vector3();
      for (let v = 0; v < p.count; v++) {
        const ring = Math.floor(v / (radial + 1));
        curve.getPoint(ring / seg, c);
        const dx = p.getX(v) - c.x,
          dz = p.getZ(v) - c.z;
        const f = trunkGnarl(Math.atan2(dz, dx), p.getY(v));
        p.setXYZ(v, c.x + dx * f, p.getY(v), c.z + dz * f);
      }
      g.computeVertexNormals();
      return g;
    })();
    const branches: THREE.BufferGeometry[] = [trunk];
    const tips: THREE.Vector3[] = [];
    // great limbs leave the trunk just above the thatch and reach out over the eaves,
    // gnarled, dipping and rising again, the way an old oak's do
    const limbs: THREE.Vector3[][] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.35;
      const y0 = 9.4 + r() * 2.6;
      const len = 5 + r() * 3.2;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5;
        const d = 0.3 + t * len;
        const aa = a + Math.sin(t * 3 + i) * 0.25;
        pts.push(new THREE.Vector3(Math.cos(aa) * d, y0 + t * (1.2 + r() * 1.6) - Math.sin(t * Math.PI) * 0.8 + Math.sin(t * 6 + i) * 0.25, Math.sin(aa) * d));
      }
      branches.push(tube(pts, 0.42, 0.08, 14, 8).g);
      limbs.push(pts);
      tips.push(pts[5], pts[3]);
    }
    const treeGeo = merge(branches);
    const barkMat = barkMaterial(shared, lamps);
    {
      // the hollow in the trunk looks toward the door, a little to one side
      const la = Math.PI / 2 + 0.5,
        y = 2.0;
      const fi = (y + 0.3) / 1.75,
        rad = (1.05 - 0.45 * ((y + 0.3) / 12.25)) * trunkGnarl(la, y);
      barkMat.uniforms.uHollow.value.copy(toWorld(Math.sin(fi * 0.9) * 0.25 + Math.cos(la) * rad, y, Math.cos(fi * 1.3) * 0.2 + Math.sin(la) * rad));
    }
    const blob = new THREE.IcosahedronGeometry(1, 2);
    {
      const p = blob.attributes.position as THREE.BufferAttribute;
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        v.multiplyScalar(1 + 0.2 * Math.sin(v.x * 5 + v.y * 3) * Math.cos(v.z * 4) + 0.1 * Math.sin(v.x * 11 + v.z * 9) * Math.cos(v.y * 10));
        p.setXYZ(i, v.x, v.y * 0.62, v.z);
      }
      blob.computeVertexNormals();
    }
    // the crown: clumps of leaves along each limb, thickest toward its end
    const clumps: THREE.Matrix4[] = [];
    const rot = new THREE.Quaternion();
    for (const L of limbs) {
      for (const [k, s0] of [[5, 2.0], [4, 1.7], [3, 1.4]] as [number, number][]) {
        const s = s0 + r() * 0.8;
        rot.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28);
        const c = L[k].clone().add(new THREE.Vector3((r() - 0.5) * 0.8, 0.6 + r() * 0.5, (r() - 0.5) * 0.8));
        clumps.push(new THREE.Matrix4().compose(c, rot.clone(), new THREE.Vector3(s, s * 0.85, s)));
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const s = 2.4 + r();
      clumps.push(new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 2.6, 13.6 + r() * 1.2, Math.sin(a) * 2.6), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.85, s)));
    }
    const canopy = new THREE.InstancedMesh(blob, canopyMaterial(shared), clumps.length);
    clumps.forEach((m4, i) => canopy.setMatrixAt(i, m4));
    void tips;
    // fairy lights strung from limb to limb, sagging between them
    const bulbs: number[] = [];
    const seeds: number[] = [];
    for (let i = 0; i < limbs.length; i++) {
      const a = limbs[i][3 + (i % 2)],
        b = limbs[(i + 1) % limbs.length][3 + ((i + 1) % 2)];
      const n = 11;
      for (let k = 1; k < n; k++) {
        const t = k / n;
        bulbs.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 1.1, a.z + (b.z - a.z) * t);
        seeds.push(r());
      }
      // and a few trailing down from each limb's end
      const e = limbs[i][5];
      for (let k = 0; k < 4; k++) {
        bulbs.push(e.x + (r() - 0.5) * 0.4, e.y - 0.3 - k * 0.45, e.z + (r() - 0.5) * 0.4);
        seeds.push(r());
      }
    }
    // and strung along the porch: in swags under the bargeboards, and round the arch
    {
      const P = PORCH;
      const zf = AP + P.front + 0.06;
      for (const side of [-1, 1]) {
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 4; k++) {
          const x = side * (P.pw - 0.1) * (1 - k / 4);
          pts.push(new THREE.Vector3(x, P.pe + (P.pw - Math.abs(x)) * P.pitch - 0.14, zf));
        }
        for (let k = 0; k < 4; k++)
          for (let j = 0; j < 6; j++) {
            const t = j / 6;
            const p = pts[k].clone().lerp(pts[k + 1], t);
            p.y -= Math.sin(t * Math.PI) * 0.13;
            bulbs.push(p.x, p.y, p.z);
            seeds.push(r());
          }
      }
      const ax = P.post - 0.1,
        top = P.pe - 0.26,
        spring = top - 0.72,
        crown = top - 0.2;
      const rad = (ax * ax + (crown - spring) ** 2) / (2 * (crown - spring));
      const cy = crown - rad;
      const a0 = Math.atan2(spring - cy, ax);
      for (let k = 0; k <= 16; k++) {
        const a = a0 + (Math.PI - 2 * a0) * (k / 16);
        bulbs.push(Math.cos(a) * (rad - 0.03), cy + Math.sin(a) * (rad - 0.03) - 0.04, AP + P.out + 0.1);
        seeds.push(r());
      }
    }
    // and inside, wound round the trunk
    {
      const trunkCurve = new THREE.CatmullRomCurve3(trunkPts);
      for (let k = 0; k < 70; k++) {
        const t = k / 70;
        const y = 1.0 + t * 2.1;
        const c = trunkCurve.getPoint((y + 0.3) / (trunkPts[trunkPts.length - 1].y + 0.3));
        const a = t * Math.PI * 2 * 3.2;
        const rad = 1.12 - t * 0.08;
        bulbs.push(c.x + Math.cos(a) * rad, y + Math.sin(t * 40) * 0.03, c.z + Math.sin(a) * rad);
        seeds.push(r());
      }
    }
    const bulbGeo = new THREE.BufferGeometry();
    bulbGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3));
    bulbGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    const bulbMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...shared, uPx: { value: 900 } },
      vertexShader: /* glsl */ `
        ${common}
        uniform float uPx;
        attribute float aSeed;
        varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.65 + 0.35 * sin(uTime * (1.2 + aSeed * 2.0) + aSeed * 40.0);
          vA = tw * (0.6 + uMagic * 0.9) * exp(-length(mv.xyz) * uFogDensity * 0.4);
          gl_PointSize = uPx * 0.3 / -mv.z;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = exp(-d * d * 5.0) + 0.6 * exp(-d * d * 40.0);
          gl_FragColor = vec4(vec3(1.0, 0.78, 0.46) * a * vA, 1.0);
        }`,
    });
    const bulbPts = new THREE.Points(bulbGeo, bulbMat);
    bulbPts.frustumCulled = false;

    // everything green growing on it
    const green = growGreenery(r);
    const vineMat = barkMaterial(shared, lamps, 1);
    const oakMat = barkMaterial(shared, lamps, 2);
    const leaves = new THREE.InstancedMesh(green.leafGeo, greeneryMaterial(shared, lamps), green.mats.length);
    green.mats.forEach((m4, i) => {
      leaves.setMatrixAt(i, m4);
      leaves.setColorAt(i, green.cols[i]);
    });

    // lanterns, chimney, shutters, window boxes, step, pots, firewood, icicles
    const lampMat = emissive(shared, WARM);
    const props = buildProps(
      shared,
      {
        oak: oakMat,
        planks: barkMaterial(shared, lamps, 3),
        iron,
        glass: lampMat,
        stone: stoneMaterial(shared),
        chimney: wallMaterial(shared, lamps, true),
        gable: wallMaterial(shared, lamps, false, 99, -9),
        terracotta: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.22, 0.14) }),
        logs: logMaterial(shared),
      },
      r
    );
    lamps.uLampA.value.copy(toWorld(props.lampLocal[0].x, props.lampLocal[0].y, props.lampLocal[0].z));
    lamps.uLampB.value.copy(toWorld(props.lampLocal[1].x, props.lampLocal[1].y, props.lampLocal[1].z));
    const lampSprites = props.lampLocal.map((p) => {
      const s = glowSprite('#ffb867', 2.2);
      s.position.copy(p);
      return s;
    });
    const smokeGeo = new THREE.PlaneGeometry(2.6, 7);
    smokeGeo.translate(0, 3.5, 0);
    const smokes = [0, 1, 2].map((i) => {
      const sm = new THREE.Mesh(smokeGeo, smokeMaterial(shared, i * 0.37 + 0.2));
      sm.position.copy(props.potTops[i % 2]).add(new THREE.Vector3(0, i * 0.5, 0));
      props.chimney.add(sm);
      return sm;
    });

    // the sign by the path, with its own little lantern
    const sign = makeSign(shared, lamps, barkMat);
    const signLamp = lantern(lampMat, iron, 0.8);
    signLamp.position.copy(sign.lampAt);
    const signGlow = glowSprite('#ffb867', 1.5);
    signGlow.position.copy(sign.lampAt);
    sign.group.add(signLamp, signGlow);
    sign.group.updateMatrixWorld(true);
    sign.lampPos.copy(sign.lampAt).applyMatrix4(sign.group.matrixWorld);

    // the stepping stones up to the door
    const ap = COTTAGE.apothem;
    const stepGeo = stoneGeometry(5);
    const stepMat = stoneMaterial(shared);
    const steps: THREE.Matrix4[] = [];
    // from the door straight back toward the end of the walk
    const back = new THREE.Vector3(PATH_JS(END_Z) - COTTAGE.door.x, 0, END_Z - COTTAGE.door.z);
    const dist = back.length();
    back.normalize();
    for (let d = 2.25; d < dist - 1; d += 0.85 + r() * 0.2) {
      const w = toWorld(0, 0, ap).add(back.clone().multiplyScalar(d)).add(new THREE.Vector3((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.2));
      const s = 0.36 + r() * 0.1;
      steps.push(new THREE.Matrix4().compose(new THREE.Vector3(w.x, 0.0, w.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(s, 0.2, s * 0.85)));
    }
    // one mesh of all the stones (their material draws plain meshes, not instances)
    const stepMesh = new THREE.Mesh(merge(steps.map((m4) => stepGeo.clone().applyMatrix4(m4))), stepMat);
    const spill = glowMaterial(shared, '#6a3e1c');
    spill.uniforms.uFall.value = 4.5;

    // little lanterns on crooked stakes either side of the stones, lighting the way up
    const pathLights = new THREE.Group();
    const pool = glowMaterial(shared, '#5a3417');
    pool.uniforms.uFall.value = 3.2;
    const poolGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const stakeGeo = new THREE.CylinderGeometry(0.02, 0.03, 1.0, 5);
    stakeGeo.translate(0, 0.5, 0);
    const across = new THREE.Vector3(-back.z, 0, back.x);
    [2.6, 5.2, 8.2, 11.0].forEach((d, i) => {
      const side = i % 2 ? 1 : -1;
      const w = toWorld(0, 0, ap).addScaledVector(back, d).addScaledVector(across, side * (0.82 + r() * 0.15));
      const g = new THREE.Group();
      g.position.set(w.x, 0, w.z);
      const stake = new THREE.Mesh(stakeGeo, oakMat);
      stake.rotation.z = (r() - 0.5) * 0.12;
      const l = lantern(lampMat, iron, 0.55);
      l.position.set(0, 1.08, 0);
      const glow = glowSprite('#ffb867', 1.3);
      glow.position.set(0, 1.08, 0);
      const p2 = new THREE.Mesh(poolGeo, pool);
      p2.rotation.x = -Math.PI / 2;
      p2.position.y = 0.05;
      g.add(stake, l, glow, p2);
      pathLights.add(g);
    });

    // oak corner posts, covering where the walls meet
    const quoinGeo = new THREE.BoxGeometry(0.34, H + 0.1, 0.34);
    quoinGeo.translate(0, (H + 0.1) / 2, 0);
    const quoins = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i * Math.PI) / 3;
      return new THREE.Vector3(Math.cos(a) * (R - 0.16), 0, Math.sin(a) * (R - 0.16));
    });
    return {
      oakMat,
      bulbPts,
      quoinGeo,
      quoins,
      lamps,
      wallMat,
      winMat,
      walls,
      paneGeo,
      doorGlowGeo,
      doorGlowMat,
      doorGeo,
      doorMat,
      ringGeo,
      iron,
      archGeo,
      archMat: stoneMaterial(shared),
      sillGeo,
      roofGeo,
      thatchMat,
      treeGeo,
      barkMat,
      canopy,
      vineGeo: green.vineGeo,
      vineMat,
      leaves,
      props,
      smokes,
      lampSprites,
      sign,
      winCasing,
      room,
      cupWallGeo,
      cupPane,
      cupCasing,
      cupWinMat,
      cupWallMat,
      cupWalls,
      cupPostGeo,
      cupPosts,
      porchRoof,
      cupGlow: [0, 1, 2].map((i) => {
        const { n } = wallFrame(i);
        const sp = glowSprite('#ffb867', 1.05);
        sp.position.set(n.x * (CUP.ap + 0.3), CUP.win.sill + CUP.win.h * 0.5, n.z * (CUP.ap + 0.3));
        return sp;
      }),
      stepMesh,
      spill,
      pathLights,
      winSpill: (() => {
        const m = glowMaterial(shared, '#4e2d14');
        m.uniforms.uFall.value = 3.5;
        return m;
      })(),
      spillGeo: new THREE.PlaneGeometry(7, 7),
    };
  }, [shared]);

  const tmp = useMemo(() => new THREE.Vector3(), []);
  // inside: the sums for telling which wall is under the pointer
  const seeing = useMemo(() => {
    const c = Math.cos(COTTAGE.yaw),
      s = Math.sin(COTTAGE.yaw);
    const toLocal = (v: THREE.Vector3, dir = false) => {
      const dx = v.x - (dir ? 0 : COTTAGE.x),
        dz = v.z - (dir ? 0 : COTTAGE.z);
      return new THREE.Vector3(dx * c - dz * s, v.y, dx * s + dz * c);
    };
    return { toLocal, ray: new THREE.Raycaster(), half: IN_AP * Math.tan(Math.PI / 6) };
  }, []);
  const placed = useRef<boolean | null>(null);
  // inside: which wall is under a point on the screen
  const cam = useThree((st) => st.camera);
  useEffect(() => {
    if (!entry) return;
    entry.current.pick = (x: number, y: number) => {
      seeing.ray.setFromCamera(new THREE.Vector2(x, y), cam);
      const o = seeing.toLocal(seeing.ray.ray.origin);
      const d = seeing.toLocal(seeing.ray.ray.direction, true);
      // the trunk stands in the way of anything behind it
      const a = d.x * d.x + d.z * d.z,
        bq = 2 * (o.x * d.x + o.z * d.z),
        cq = o.x * o.x + o.z * o.z - 1.0;
      const disc = bq * bq - 4 * a * cq;
      const tTrunk = disc > 0 ? (-bq - Math.sqrt(disc)) / (2 * a) : Infinity;
      let best = -1,
        bestT = Infinity;
      for (let i = 0; i < 6; i++) {
        const { n } = wallFrame(i);
        const dn = d.x * n.x + d.z * n.z;
        if (dn <= 0) continue;
        const t = (IN_AP - (o.x * n.x + o.z * n.z)) / dn;
        if (t <= 0 || t > bestT) continue;
        const px = o.x + d.x * t,
          pz = o.z + d.z * t,
          py = o.y + d.y * t;
        const along = px * -n.z + pz * n.x;
        if (Math.abs(along) > seeing.half || py < FLOOR || py > H + 0.6) continue;
        best = i;
        bestT = t;
      }
      return bestT < tTrunk ? best : -1;
    };
  }, [entry, cam, seeing]);

  useFrame(({ camera, size, gl, clock }) => {
    const k = entry?.current.k ?? 0;
    // the door swings in as you reach it
    const open = THREE.MathUtils.smoothstep(k, 0.32, 0.62);
    if (door.current) door.current.rotation.y = open * 1.75;
    built.spill.uniforms.uBoost.value = 0.25 + open * 1.4;
    const px = size.height * gl.getPixelRatio() / Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360) * 0.5;
    (built.bulbPts.material as THREE.ShaderMaterial).uniforms.uPx.value = px;
    built.room.bulbMat.uniforms.uPx.value = px;
    // smoke plumes turn to face you
    for (const sm of built.smokes) {
      sm.getWorldPosition(tmp);
      sm.rotation.y = Math.atan2(camera.position.x - tmp.x, camera.position.z - tmp.z) - COTTAGE.yaw - built.props.chimney.rotation.y;
    }
    // on a tall, narrow screen the sign moves to where it can be seen
    const portrait = size.width / size.height < 0.8;
    if (portrait !== placed.current) {
      placed.current = portrait;
      const g = built.sign.group;
      const P = portrait ? SIGN.phone : { ...SIGN, scale: 1 };
      g.position.copy(P.pos);
      g.rotation.y = P.yaw;
      g.scale.setScalar(P.scale);
      g.updateMatrixWorld(true);
      built.sign.lampPos.copy(built.sign.lampAt).applyMatrix4(g.matrixWorld);
      // and the nearest path lantern, which would stand in front of it, is left unlit
      built.pathLights.children[3].visible = !portrait;
    }
    // the sign stirs in the air
    built.sign.swing.rotation.x = Math.sin(clock.elapsedTime * 0.7) * 0.03 + Math.sin(clock.elapsedTime * 1.9) * 0.01;
  });

  const ap = COTTAGE.apothem;
  return (
    <>
    <group position={[COTTAGE.x, 0, COTTAGE.z]} rotation={[0, COTTAGE.yaw, 0]}>
      {built.walls.map((w, i) => (
        <group key={i} position={w.pos} rotation={[0, w.yaw, 0]}>
          <mesh geometry={w.g} material={built.wallMat} />
          {w.holes.map((h, j) => (
            <group key={j}>
              <mesh geometry={built.paneGeo} material={built.winMat} position={[h.x, h.y, -WALL_T * 0.45]} />
              <mesh geometry={built.winCasing} material={built.oakMat} position={[h.x, h.y, 0]} />
              <mesh geometry={built.sillGeo} material={built.oakMat} position={[h.x, h.y - 0.07, 0.08]} />
            </group>
          ))}
          {w.kind === 'door' && (
            <>
              <mesh geometry={built.archGeo} material={built.oakMat} position={[0, 0, -0.01]} />
              <group ref={door} position={[-DOOR.w / 2, DOOR.y0 + 0.01, -0.28]}>
                <mesh geometry={built.doorGeo} material={built.doorMat} position={[0, 0, -0.045]} />
                <mesh geometry={built.ringGeo} material={built.iron} position={[DOOR.w - 0.22, 1.05, 0.06]} />
              </group>
            </>
          )}
        </group>
      ))}
      <primitive object={built.room.group} />
      <mesh geometry={built.roofGeo} material={built.thatchMat} />
      <mesh geometry={built.porchRoof.g} material={built.thatchMat} />
      {built.cupWalls.map((w, i) => (
        <group key={`c${i}`} position={w.pos} rotation={[0, w.yaw, 0]}>
          <mesh geometry={built.cupWallGeo} material={built.cupWallMat} />
          <mesh geometry={built.cupPane} material={built.cupWinMat} position={[0, CUP.win.sill, -0.1]} />
          <mesh geometry={built.cupCasing} material={built.oakMat} />
        </group>
      ))}
      {built.cupPosts.map((c, i) => (
        <mesh key={`cp${i}`} geometry={built.cupPostGeo} material={built.oakMat} position={c.pos} rotation={[0, c.yaw, 0]} />
      ))}
      {built.cupGlow.map((sp, i) => (
        <primitive key={`cg${i}`} object={sp} />
      ))}
      <mesh geometry={built.treeGeo} material={built.barkMat} />
      <primitive object={built.canopy} />
      <primitive object={built.bulbPts} />
      <mesh geometry={built.vineGeo} material={built.vineMat} />
      <primitive object={built.leaves} />
      <primitive object={built.props.group} />
      {built.lampSprites.map((sp, i) => (
        <primitive key={i} object={sp} />
      ))}
      <mesh geometry={built.spillGeo} material={built.spill} rotation-x={-Math.PI / 2} position={[0, 0.04, ap + 1.6]} />
      {[-1.95, 1.95].map((u) => (
        <mesh key={u} geometry={built.spillGeo} material={built.winSpill} rotation-x={-Math.PI / 2} position={[-u, 0.045, ap + 1.4]} scale={0.55} />
      ))}
      {built.quoins.map((q, i) => (
        <mesh key={`q${i}`} geometry={built.quoinGeo} material={built.oakMat} position={q} />
      ))}
    </group>
    <primitive object={built.stepMesh} />
    <primitive object={built.pathLights} />
    <primitive object={built.sign.group} />
    </>
  );
}
