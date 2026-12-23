// The lived-in things round the cottage: hanging iron lanterns, a stone chimney with its
// pots and smoke, window boxes, the porch, firewood stacked under the eaves, pots of herbs
// by the door, and icicles along the eaves in winter. All in the
// cottage's own coordinates (+z out through the front door).
import * as THREE from 'three';
import { common } from './glsl';
import { COTTAGE, type Shared } from './layout';
import { AP, PORCH, WIN, WINDOWS, eaveLip, merge, onWall, wallFrame } from './cottage-kit';
import { stoneGeometry } from './finds';

/** Where the lived-in things stand, shared with the greenery that grows in and round them. */
export const PROPS = {
  /** Wall lanterns either side of the door: [u along the front wall, lantern height]. */
  lanterns: [-0.98, 0.98].map((u) => ({ u, y: 2.02, out: 0.4 })),
  /** Pots of herbs by the door, on the front wall: [u, out from the wall, radius]. */
  pots: [
    [-0.95, 0.34, 0.17],
    [-0.98, 0.86, 0.13],
    [0.96, 0.38, 0.15],
  ] as [number, number, number][],
  /** Windows with a box of flowers under them: [wall, u]. */
  boxes: WINDOWS.filter(([w]) => w !== 3),
};

/** A hanging lantern: a six-sided glass body, iron cap, ring and base. Its glass at the origin. */
export function lantern(glass: THREE.Material, iron: THREE.Material, scale = 1) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.3, 6), glass);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.14, 6), iron);
  cap.position.y = 0.22;
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), iron);
  crown.position.y = 0.33;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.05, 6), iron);
  base.position.y = -0.17;
  const bars = new THREE.Mesh(merge([0, 1, 2, 3, 4, 5].map((k) => new THREE.BoxGeometry(0.014, 0.3, 0.014).translate(Math.cos((k * Math.PI) / 3) * 0.125, 0, Math.sin((k * Math.PI) / 3) * 0.125))), iron);
  g.add(body, cap, crown, base, bars);
  g.scale.setScalar(scale);
  return g;
}

export function buildProps(
  shared: Shared,
  m: { oak: THREE.Material; planks: THREE.Material; iron: THREE.Material; glass: THREE.Material; stone: THREE.Material; chimney: THREE.Material; gable: THREE.Material; terracotta: THREE.Material; logs: THREE.Material },
  r: () => number
) {
  const group = new THREE.Group();
  const front = wallFrame(1);
  const yawOf = (n: THREE.Vector3) => Math.atan2(n.x, n.z);

  // the lanterns, each hung from a scrolled iron bracket fixed to the wall
  const lampLocal: THREE.Vector3[] = [];
  for (const L of PROPS.lanterns) {
    const anchor = onWall(1, L.u, L.y + 0.42, 0);
    const b = new THREE.Group();
    b.position.copy(anchor);
    b.rotation.y = yawOf(front.n);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, L.out + 0.05), m.iron);
    arm.position.set(0, 0, (L.out + 0.05) / 2);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.03), m.iron);
    const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 16, Math.PI * 1.3), m.iron);
    scroll.position.set(0, -0.1, 0.13);
    scroll.rotation.y = Math.PI / 2;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 4), m.iron);
    chain.position.set(0, -0.05, L.out);
    b.add(arm, plate, scroll, chain);
    const l = lantern(m.glass, m.iron);
    l.position.set(0, -0.42, L.out);
    b.add(l);
    group.add(b);
    lampLocal.push(onWall(1, L.u, L.y, L.out));
  }

  // the chimney: rubble stone up the wall to the front's left, a corbelled cap, two old pots
  const chim = wallFrame(2);
  const chimPos = chim.n.clone().multiplyScalar(COTTAGE.apothem + 0.18).addScaledVector(chim.t, -1.0);
  const CH = 7.0;
  const chimGeo = new THREE.BoxGeometry(1.05, CH, 0.95, 1, 6, 1);
  {
    // a little taper and lean, as old chimneys have
    const p = chimGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + CH / 2;
      const k = 1 - Math.max(0, y - 3.4) * 0.035;
      p.setXYZ(i, p.getX(i) * k + y * 0.006, y, p.getZ(i) * k);
    }
    chimGeo.computeVertexNormals();
  }
  const chimney = new THREE.Group();
  chimney.position.copy(chimPos);
  chimney.rotation.y = yawOf(chim.n);
  chimney.add(new THREE.Mesh(chimGeo, m.chimney));
  const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.9), m.chimney);
  corbel.position.set(0.04, CH - 0.25, 0);
  chimney.add(corbel);
  const potGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.48, 10);
  const potTops: THREE.Vector3[] = [];
  for (const x of [-0.18, 0.2]) {
    const pot = new THREE.Mesh(potGeo, m.terracotta);
    pot.position.set(x + 0.04, CH + 0.07, (x > 0 ? 0.05 : -0.04));
    chimney.add(pot);
    potTops.push(new THREE.Vector3(x + 0.04, CH + 0.35, 0));
  }
  group.add(chimney);

  // window boxes
  const boxGeo = new THREE.BoxGeometry(WIN.w + 0.18, 0.2, 0.24);
  for (const [wall, u] of PROPS.boxes) {
    const bx = new THREE.Mesh(boxGeo, m.oak);
    bx.position.copy(onWall(wall, u, WIN.sill - 0.14, 0.13));
    bx.rotation.y = yawOf(wallFrame(wall).n);
    group.add(bx);
  }

  // the porch: a plank floor, two oak posts with a curved arch between them under a beam,
  // a steep little gable above, shingled, with carved bargeboards; and a stone step up to it
  {
    const P = PORCH;
    const z0 = AP,
      zp = AP + P.out;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(P.pw * 2 - 0.1, P.deck, P.out + 0.3), m.planks);
    deck.position.set(0, P.deck / 2, z0 + (P.out + 0.3) / 2);
    group.add(deck);
    const step = new THREE.Mesh(stoneGeometry(3.3), m.stone);
    step.position.set(0, 0.02, zp + 0.55);
    step.scale.set(0.9, 0.17, 0.42);
    group.add(step);
    const postH = P.pe - 0.26 - P.deck;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, postH, 0.2), m.oak);
      post.position.set(sx * P.post, P.deck + postH / 2, zp);
      post.rotation.z = sx * 0.012;
      group.add(post);
      // a chamfered block at its foot
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), m.oak);
      foot.position.set(sx * P.post, P.deck + 0.08, zp);
      group.add(foot);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(P.pw * 2 - 0.12, 0.26, 0.22), m.oak);
    beam.position.set(0, P.pe - 0.13, zp);
    group.add(beam);
    // the arch: the spandrel under the beam, cut away in a shallow curve from post to post
    const ax = P.post - 0.1,
      top = P.pe - 0.26,
      spring = top - 0.72,
      crown = top - 0.2;
    const rad = (ax * ax + (crown - spring) ** 2) / (2 * (crown - spring));
    const cy = crown - rad;
    const a0 = Math.atan2(spring - cy, ax);
    const sp = new THREE.Shape();
    sp.moveTo(-ax, top);
    sp.lineTo(-ax, spring);
    sp.absarc(0, cy, rad, Math.PI - a0, a0, true);
    sp.lineTo(ax, top);
    sp.lineTo(-ax, top);
    const arch = new THREE.Mesh(new THREE.ExtrudeGeometry(sp, { depth: 0.14, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 20 }), m.oak);
    arch.position.set(0, 0, zp - 0.07);
    group.add(arch);
    // the gable, filled with shakes
    const ridge = P.pe + P.pw * P.pitch;
    const gs = new THREE.Shape();
    gs.moveTo(-P.pw + 0.12, P.pe - 0.02);
    gs.lineTo(P.pw - 0.12, P.pe - 0.02);
    gs.lineTo(0, ridge - 0.16);
    gs.lineTo(-P.pw + 0.12, P.pe - 0.02);
    const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: 0.08, bevelEnabled: false }), m.gable);
    gable.position.set(0, 0, zp + 0.02);
    group.add(gable);
    // bargeboards along the front edge of the roof, crossing at the top
    const L = Math.hypot(P.pw, P.pw * P.pitch) + 0.32;
    const ang = Math.atan(P.pitch);
    for (const sx of [-1, 1]) {
      const bb = new THREE.Mesh(new THREE.BoxGeometry(L, 0.2, 0.07), m.oak);
      bb.position.set(sx * (P.pw / 2 - 0.08), P.pe + (P.pw * P.pitch) / 2 - 0.02, AP + P.front + 0.02);
      bb.rotation.z = -sx * ang;
      group.add(bb);
    }
    // a carved pendant hanging from where they cross
    const pend = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.015, 0.42, 6), m.oak);
    pend.position.set(0, ridge - 0.12, AP + P.front + 0.04);
    group.add(pend);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), m.oak);
    knob.position.set(0, ridge - 0.36, AP + P.front + 0.04);
    group.add(knob);
  }

  // pots of herbs by the door
  for (const [u, out, rad] of PROPS.pots) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.75, rad * 1.5, 12), m.terracotta);
    pot.position.copy(onWall(1, u, PORCH.deck + rad * 0.75, out));
    group.add(pot);
  }

  // firewood stacked under the eaves of the wall to the front's right
  const logGeo = new THREE.CylinderGeometry(1, 1, 1, 9);
  logGeo.rotateX(Math.PI / 2);
  const logs: THREE.Matrix4[] = [];
  const side = wallFrame(0);
  for (let row = 0; row < 6; row++) {
    const n = 9 - (row > 3 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const rad = 0.075 + r() * 0.035;
      const u = -1.05 - k * 0.19 + (row % 2) * 0.09;
      const p = onWall(0, u, 0.08 + row * 0.165 + rad * 0.2, 0.3 + (r() - 0.5) * 0.06);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.08, yawOf(side.n) + (r() - 0.5) * 0.12, r() * 6));
      logs.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(rad, rad, 0.46 + r() * 0.1)));
    }
  }
  const logMesh = new THREE.InstancedMesh(logGeo, m.logs, logs.length);
  logs.forEach((l, i) => logMesh.setMatrixAt(i, l));
  group.add(logMesh);
  // a little roof of boards over the stack
  const lean = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.62), m.oak);
  lean.position.copy(onWall(0, -1.8, 1.12, 0.32));
  lean.rotation.set(0, yawOf(side.n), 0);
  lean.rotateX(0.35);
  group.add(lean);

  // icicles along the eaves, there only in winter
  const iceGeo = new THREE.ConeGeometry(1, 1, 5);
  iceGeo.rotateX(Math.PI);
  iceGeo.translate(0, -0.5, 0);
  const ice: THREE.Matrix4[] = [];
  // they gather in clusters where the meltwater runs off, with bare stretches between
  for (let k = 0; k < 150; k++) {
    const cluster = Math.floor(r() * 26);
    const th = (cluster / 26) * Math.PI * 2 + Math.sin(cluster * 7.3) * 0.08 + (r() - 0.5) * 0.11;
    const lip = eaveLip(th);
    if (Math.abs(Math.cos(th) * lip.r) < PORCH.pw + 0.1 && Math.sin(th) > 0.9) continue; // the porch is there
    const len = 0.03 + Math.pow(r(), 3) * 0.5;
    ice.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(th) * lip.r, lip.y + 0.02, Math.sin(th) * lip.r),
        new THREE.Quaternion(),
        new THREE.Vector3(0.008 + len * 0.045, len, 0.008 + len * 0.045)
      )
    );
  }
  const iceMat = new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec3 p = position * uWinter;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - abs(dot(N, V)), 2.0);
        vec3 col = vec3(0.5, 0.58, 0.7) * (uAmbient * 1.2 + 0.12) + vec3(0.7, 0.8, 1.0) * rim * (0.2 + uMagic * 0.35);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
  const icicles = new THREE.InstancedMesh(iceGeo, iceMat, ice.length);
  ice.forEach((x, i) => icicles.setMatrixAt(i, x));
  group.add(icicles);

  return { group, lampLocal, chimney, potTops };
}

/** Old oak logs: bark round the sides, pale rings on the cut ends. */
export function logMaterial(shared: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying vec3 vP; varying vec3 vLN; varying float vSeed;
      void main() {
        vP = position; vLN = normal; vSeed = instanceMatrix[3].x * 7.0 + instanceMatrix[3].y * 13.0;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      varying vec3 vWorld; varying vec3 vN; varying vec3 vP; varying vec3 vLN; varying float vSeed;
      void main() {
        vec3 N = normalize(vN);
        vec3 base;
        if (abs(vLN.z) > 0.5) {
          float rr = length(vP.xy);
          float rings = sin(rr * 40.0 + sn01(vP.xy * 3.0 + vSeed) * 4.0) * 0.5 + 0.5;
          base = mix(vec3(0.62, 0.48, 0.32), vec3(0.75, 0.6, 0.42), rings) * (0.7 + 0.3 * smoothstep(1.0, 0.6, rr));
          base = mix(base, vec3(0.25, 0.17, 0.1), smoothstep(0.85, 0.95, rr));
          base *= 0.85 + 0.15 * hash21(vec2(vSeed, 1.0));
        } else {
          float f = sn01(vec2(atan(vP.y, vP.x) * 3.0, vP.z * 8.0 + vSeed));
          base = vec3(0.24, 0.18, 0.13) * (0.6 + 0.6 * f);
        }
        base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.75, 0.95, N.y) * 0.85);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.3 + 0.15) + base * uSunColor * lam * 0.4;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** Chimney smoke: a broad, slow plume, pale in the moonlight. */
export function smokeMaterial(shared: Shared, seed: number) {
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
        float t = uTime * 0.22 + uSeed * 10.0;
        float y = vUv.y;
        // drifts off sideways as it rises, and spreads
        float x = vUv.x - 0.5 - y * y * 0.22 + sin(y * 5.0 - t * 2.0 + uSeed * 4.0) * 0.08 * y;
        float w = 0.05 + 0.2 * y;
        float body = smoothstep(w, w * 0.2, abs(x));
        float puff = sn01(vec2(vUv.x * 4.0 - t * 0.3, y * 3.0 - t * 1.6)) * 0.6 + sn01(vec2(vUv.x * 9.0, y * 7.0 - t * 2.4)) * 0.4;
        float a = body * smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.3, y) * smoothstep(0.25, 0.7, puff + 0.25 * (1.0 - y));
        vec3 col = vec3(0.82, 0.83, 0.88) * (uAmbient * 0.9 + 0.3) + vec3(0.25, 0.28, 0.4) * uMagic * 0.4;
        gl_FragColor = vec4(applyFog(col, vWorld), a * 0.5);
      }`,
  });
}
