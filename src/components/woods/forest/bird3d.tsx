'use client';

// The blue jay, in 3D. Built from simple shapes that are painted in the shader (the
// lavender-blue back, white face and breast, the black necklace and bridle, barred wings
// and tail with white tips), with real painted feathers on the open wings.
//
// Late in the morning it swoops in over the trail and lands on an old mossy stump at
// the trail's edge, right at eye level. It raises its crest, turns its head to look at
// you, pecks up an acorn from the top of the stump, gives a little hop, and flies off
// into the trees with it. The walk pauses so you can watch.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { JAY_PERCH, type Shared } from './layout';
import { HOLD, SHADOW_GEO, crossingTime, makeShadowMaterial, useCrossing } from './fauna';
import { JAY_WING_TEX, paintJayWingTexture } from './fauna-paint';

/** Where the jay lands: an old stump at the right edge of the trail. */
export { JAY_PERCH };
const JAY_SCALE = 0.5; // model units to metres
const FEET = 0.27; // from the body's centre down to its toes, in model units

// kinds of surface, each painted differently in the shader
const K = { body: 0, head: 1, crest: 2, dark: 3, eye: 4, folded: 5, tail: 6, wing: 7, acorn: 8, stump: 9 } as const;

function birdMaterial(shared: Shared, kind: number, map?: THREE.Texture) {
  return new THREE.ShaderMaterial({
    side: kind === K.wing ? THREE.DoubleSide : THREE.FrontSide,
    defines: { KIND: kind },
    uniforms: { ...shared, map: { value: map ?? null } },
    vertexShader: /* glsl */ `
      varying vec3 vObj; varying vec3 vObjN; varying vec3 vN; varying vec3 vWorld; varying vec2 vUv;
      void main() {
        vObj = position; vObjN = normal; vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D map;
      varying vec3 vObj; varying vec3 vObjN; varying vec3 vN; varying vec3 vWorld; varying vec2 vUv;
      const vec3 BLUE = vec3(0.30, 0.54, 0.86);
      const vec3 BACK = vec3(0.45, 0.58, 0.80);
      const vec3 WINGB = vec3(0.22, 0.50, 0.88);
      const vec3 WHITE = vec3(0.93, 0.93, 0.92);
      const vec3 GREY = vec3(0.74, 0.74, 0.76);
      const vec3 INK = vec3(0.05, 0.06, 0.08);
      void main() {
        vec3 n = normalize(vObjN);
        vec3 p = vObj;
        vec3 base = vec3(0.5);
        float spec = 0.0;
        float rimK = 1.0;
        #if KIND == 0
          // body: blue above, white and soft grey below, a black necklace across the upper breast
          float dorsal = smoothstep(-0.3, 0.3, n.y + 0.12);
          base = mix(mix(WHITE, GREY, smoothstep(0.1, -0.25, p.x) * 0.6), mix(BLUE, BACK, smoothstep(0.0, -0.2, p.x)), dorsal);
          float d = abs(p.x - 0.135 - 0.06 * n.y);
          base = mix(base, INK, (1.0 - smoothstep(0.012, 0.024, d)) * step(n.y, 0.5) * smoothstep(0.8, 0.35, abs(n.z)));
          base *= 0.95 + 0.06 * sin(p.x * 95.0 + sin(atan(n.z, n.y) * 9.0) * 2.0);
        #elif KIND == 1
          // head: blue crown and nape, white face, black bridle through the eye and a black collar
          float crown = smoothstep(0.05, 0.35, n.y - 0.55 * n.x);
          base = mix(WHITE, BLUE, crown);
          float bridle = (1.0 - smoothstep(0.05, 0.1, abs(n.y - 0.12 - n.x * 0.1))) * smoothstep(0.1, 0.4, n.x);
          float collar = (1.0 - smoothstep(0.07, 0.13, abs(n.x + 0.05 + 0.45 * n.y))) * step(n.y, 0.25);
          base = mix(base, INK, max(bridle, collar));
        #elif KIND == 2
          base = mix(BLUE, vec3(0.2, 0.38, 0.7), smoothstep(0.03, 0.13, p.y));
        #elif KIND == 3
          base = vec3(0.07, 0.07, 0.08);
          spec = 0.35;
        #elif KIND == 4
          base = vec3(0.01);
          spec = 1.2;
          rimK = 0.0;
        #elif KIND == 5
          // the folded wing: barred blue, bold white tips on the secondaries, dark primaries
          float u = p.x; // -1 (tail end) .. 1 (shoulder)
          base = mix(vec3(0.10, 0.22, 0.45), WINGB, smoothstep(-0.9, -0.3, u));
          float bars = step(0.8, fract(u * 6.5)) * step(-0.45, u) * step(u, 0.55);
          base = mix(base, INK, bars * 0.85);
          float tips = step(p.y, -0.35) * step(-0.45, u) * step(u, 0.35) * step(0.45, fract(u * 6.5 + 0.2));
          base = mix(base, WHITE, tips);
          base = mix(base, vec3(0.55, 0.72, 0.95), smoothstep(0.55, 0.95, u) * step(0.0, p.y));
        #elif KIND == 6
          // tail: long, blue with narrow black bars, the outer feathers tipped white
          float u = p.x + 0.5; // 0 tail tip .. 1 base
          base = WINGB;
          base = mix(base, INK, step(0.78, fract(u * 9.0)) * step(0.12, u) * 0.85);
          base = mix(base, INK, (1.0 - step(0.11, u)) * step(0.07, u));
          base = mix(base, WHITE, (1.0 - step(0.07, u)) * step(0.18, abs(p.z)));
        #elif KIND == 7
          vec4 t = texture2D(map, vUv);
          if (t.a < 0.5) discard;
          base = t.rgb;
          rimK = 1.3;
        #elif KIND == 8
          base = mix(vec3(0.55, 0.38, 0.18), vec3(0.32, 0.22, 0.13), step(0.25, p.y / 0.05));
          spec = 0.3;
        #elif KIND == 9
          // the stump: grooved bark, a pale cut top with rings, moss creeping over the rim
          float ang = atan(p.z, p.x);
          float groove = sn01(vec2(ang * 7.0, p.y * 2.5)) * 0.6 + sn01(vec2(ang * 23.0, p.y * 9.0)) * 0.4;
          base = mix(vec3(0.20, 0.14, 0.10), vec3(0.42, 0.32, 0.23), groove);
          if (n.y > 0.7) {
            float r = length(p.xz);
            base = mix(vec3(0.58, 0.46, 0.32), vec3(0.42, 0.31, 0.2), 0.5 + 0.5 * sin(r * 160.0 + sn01(p.xz * 30.0) * 3.0));
          }
          float moss = smoothstep(0.55, 0.85, sn01(vec2(ang * 3.0, p.y * 4.0)) + smoothstep(0.25, 0.48, p.y) * 0.5 - step(0.7, n.y) * 0.25);
          base = mix(base, vec3(0.22, 0.36, 0.12) * (0.8 + 0.4 * sn01(p.xz * 40.0 + p.y * 30.0)), moss);
          rimK = 0.3;
        #endif
        vec3 N = normalize(vN);
        vec3 V = normalize(vWorld - cameraPosition);
        if (dot(N, V) > 0.0) N = -N;
        float lam = max(dot(N, uSunDir), 0.0);
        float back = pow(max(dot(V, uSunDir), 0.0), 2.0);
        float fres = pow(1.0 - abs(dot(N, V)), 2.5);
        float sky = 0.65 + 0.35 * N.y;
        vec3 col = base * (uAmbient * 1.25 * sky + 0.26) + base * uSunColor * lam * 0.5;
        col += uSunColor * (base * 0.6 + 0.2) * fres * (0.18 + 1.2 * back) * rimK;
        col += uSunColor * pow(max(dot(reflect(V, N), uSunDir), 0.0), 30.0) * spec + vec3(0.9) * pow(max(dot(reflect(V, N), normalize(vec3(0.3, 0.9, 0.3))), 0.0), 60.0) * spec * 0.6;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

/** One wing segment: a quad cut from the painted wing texture between two heights. */
function wingSegment(y0px: number, y1px: number, side: 1 | -1) {
  const { w, h, shoulder } = JAY_WING_TEX;
  const S = 0.5 / 450; // pixels to model units (the wing is about half a unit long)
  const x0 = 150;
  const x1 = 510;
  // local frame: span along +z (or -z for the left wing), chord along x (forward = canvas right)
  const pos: number[] = [];
  const uv: number[] = [];
  const corner = (px: number, py: number) => {
    pos.push((px - shoulder[0]) * S, 0, side * (shoulder[1] - py) * S - side * (shoulder[1] - y0px) * S);
    uv.push(px / w, 1 - py / h);
  };
  corner(x0, y0px);
  corner(x1, y0px);
  corner(x1, y1px);
  corner(x0, y0px);
  corner(x1, y1px);
  corner(x0, y1px);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return { geo: g, len: (y0px - y1px) * S };
}

type Parts = {
  root: THREE.Group;
  body: THREE.Group; // pitches
  head: THREE.Group;
  crest: THREE.Group;
  tail: THREE.Group;
  wings: { arm: THREE.Group; hand: THREE.Group; side: 1 | -1 }[];
  folded: THREE.Mesh[];
  legs: THREE.Group;
  acornHeld: THREE.Mesh;
};

function buildJay(shared: Shared, wingTex: THREE.Texture): Parts {
  const mat = (k: number, map?: THREE.Texture) => birdMaterial(shared, k, map);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // body: a lathed teardrop lying along +x
  const prof: THREE.Vector2[] = [
    [0.0, -0.34],
    [0.05, -0.3],
    [0.1, -0.2],
    [0.15, -0.06],
    [0.16, 0.04],
    [0.14, 0.15],
    [0.1, 0.23],
    [0.0, 0.27],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const bodyGeo = new THREE.LatheGeometry(prof, 28).rotateZ(-Math.PI / 2);
  bodyGeo.scale(1.1, 1.0, 0.84);
  const bodyMesh = new THREE.Mesh(bodyGeo, mat(K.body));
  bodyMesh.position.y = 0;
  body.add(bodyMesh);

  // head on a short neck
  const head = new THREE.Group();
  head.position.set(0.25, 0.1, 0);
  body.add(head);
  const headGeo = new THREE.SphereGeometry(0.105, 24, 18);
  headGeo.scale(1.12, 1, 0.95);
  head.add(new THREE.Mesh(headGeo, mat(K.head)));
  const beakGeo = new THREE.ConeGeometry(0.03, 0.11, 12).rotateZ(-Math.PI / 2);
  const beak = new THREE.Mesh(beakGeo, mat(K.dark));
  beak.position.set(0.15, -0.01, 0);
  head.add(beak);
  for (const s of [1, -1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), mat(K.eye));
    eye.position.set(0.055, 0.025, s * 0.082);
    head.add(eye);
  }
  // crest: a fan of tapering plumes that can lie flat or stand up
  const crest = new THREE.Group();
  crest.position.set(-0.01, 0.08, 0);
  head.add(crest);
  // a smooth swept tuft: two overlapping teardrops leaning back
  for (let i = 0; i < 2; i++) {
    const cg = new THREE.SphereGeometry(1, 16, 12).translate(0, 1, 0);
    cg.scale(0.042 - i * 0.008, 0.065 - i * 0.012, 0.03);
    const c = new THREE.Mesh(cg, mat(K.crest));
    c.position.set(-0.01 - i * 0.035, -i * 0.01, 0);
    c.rotation.z = 0.45 + i * 0.25;
    crest.add(c);
  }
  const acornHeld = makeAcorn(mat(K.acorn), mat(K.dark));
  acornHeld.position.set(0.22, -0.015, 0);
  head.add(acornHeld);

  // tail: long and flat, hinged at the rump
  const tail = new THREE.Group();
  tail.position.set(-0.28, 0.02, 0);
  body.add(tail);
  const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(K.tail));
  tailMesh.scale.set(0.42, 0.04, 0.13);
  tailMesh.position.set(-0.2, 0, 0);
  tail.add(tailMesh);

  // folded wings along the sides
  const folded: THREE.Mesh[] = [];
  for (const s of [1, -1]) {
    const fg = new THREE.SphereGeometry(1, 20, 12);
    const f = new THREE.Mesh(fg, mat(K.folded));
    f.scale.set(0.24, 0.085, 0.04);
    f.position.set(-0.08, 0.04, s * 0.115);
    f.rotation.z = 0.12;
    body.add(f);
    folded.push(f);
  }

  // open wings: an arm and a hand, hinged at shoulder and wrist
  const wings: Parts['wings'] = [];
  const { shoulder, wristY } = JAY_WING_TEX;
  for (const side of [1, -1] as const) {
    const arm = new THREE.Group();
    arm.position.set(0.06, 0.1, side * 0.1);
    body.add(arm);
    const a = wingSegment(shoulder[1], wristY, side);
    arm.add(new THREE.Mesh(a.geo, mat(K.wing, wingTex)));
    const hand = new THREE.Group();
    hand.position.set(0, 0, side * a.len);
    arm.add(hand);
    const hseg = wingSegment(wristY, 20, side);
    hand.add(new THREE.Mesh(hseg.geo, mat(K.wing, wingTex)));
    wings.push({ arm, hand, side });
  }

  // legs and feet, for perching
  const legs = new THREE.Group();
  body.add(legs);
  for (const s of [1, -1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 6), mat(K.dark));
    leg.position.set(0.02, -0.19, s * 0.045);
    legs.add(leg);
    for (const [dx, dz, len] of [
      [0.04, 0, 0.08],
      [0.03, 0.025, 0.06],
      [0.03, -0.025, 0.06],
      [-0.03, 0, 0.05],
    ]) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, len, 5).rotateZ(Math.PI / 2), mat(K.dark));
      toe.position.set(0.02 + dx, -0.265, s * 0.045 + dz);
      toe.rotation.y = Math.atan2(-dz, dx);
      legs.add(toe);
    }
  }

  root.scale.setScalar(JAY_SCALE);
  return { root, body, head, crest, tail, wings, folded, legs, acornHeld };
}

function makeAcorn(nut: THREE.Material, dark: THREE.Material) {
  const g = new THREE.SphereGeometry(0.03, 14, 10);
  g.scale(0.85, 1.15, 0.85);
  const m = new THREE.Mesh(g, nut);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.031, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), nut);
  cap.position.y = 0.012;
  m.add(cap);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.018, 4), dark);
  stem.position.y = 0.045;
  m.add(stem);
  m.rotation.z = -Math.PI / 2;
  return m;
}

const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

export function Jay3D({ shared }: { shared: Shared }) {
  const wingTex = useMemo(() => {
    const t = new THREE.CanvasTexture(document.createElement('canvas'));
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  const parts = useMemo(() => buildJay(shared, wingTex), [shared, wingTex]);
  const stumpMat = useMemo(() => birdMaterial(shared, K.stump), [shared]);
  const acornMat = useMemo(() => birdMaterial(shared, K.acorn), [shared]);
  const darkMat = useMemo(() => birdMaterial(shared, K.dark), [shared]);
  const acornOnStump = useMemo(() => makeAcorn(acornMat, darkMat), [acornMat, darkMat]);
  const shadowMat = useMemo(() => makeShadowMaterial(), []);
  const shadow = useRef<THREE.Mesh>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      wingTex.image = paintJayWingTexture();
      wingTex.needsUpdate = true;
    }, 1800);
    return () => window.clearTimeout(id);
  }, [wingTex]);

  const stumpX = PATH_JS(JAY_PERCH.z) + JAY_PERCH.side;
  const top = JAY_PERCH.height;
  const TRIGGER = -24;
  const st = useCrossing(TRIGGER);
  // it swoops down onto the stump, looks at you, snatches the acorn, then flies off up the
  // trail just ahead of you before veering away into the trees; the walk never has to stop
  const FLY = 2.4,
    LOOK = 1.2,
    PECK = 0.6,
    UP = FLY + LOOK + PECK; // takes off
  // however fast you come, it is off the stump before you are close to it
  const keys: [number, number][] = [
    [0, 0],
    [TRIGGER - (JAY_PERCH.z + 9), UP],
  ];
  // then it takes off across the trail ahead of you, right to left, side-on; and a little
  // further on it comes back down the trail straight at you and skims past overhead
  const CROSS = 2.8;
  const PASS_Z = JAY_PERCH.z - 9; // where you are when it comes at you
  const PASS = 3.0;
  const st2 = useCrossing(PASS_Z);
  const phase = useRef(0);

  useFrame(({ camera }, dt) => {
    const P = parts;
    HOLD.bird = null;
    let t = crossingTime(st.current, camera.position.z, dt, keys);
    let t2 = crossingTime(st2.current, camera.position.z, dt, [[0, 0]]);
    if (process.env.NODE_ENV !== 'production') {
      // for checking the flights frame by frame while developing
      const o = (window as unknown as { __jayT?: [number, number] }).__jayT;
      if (o) [t, t2] = o;
    }
    acornOnStump.visible = t < FLY + LOOK + PECK * 0.6;
    const crossing = t >= 0 && t < UP + CROSS;
    const passing = !crossing && t2 >= 0 && t2 < PASS;
    if (!crossing && !passing) {
      P.root.visible = false;
      shadowMat.uniforms.uOpacity.value = 0;
      return;
    }
    P.root.visible = true;
    const perch = new THREE.Vector3(stumpX - 0.02, top + FEET * JAY_SCALE, JAY_PERCH.z);
    let pos = perch.clone();
    let yaw = Math.PI; // facing -x, the way it is flying
    let pitch = 0;
    let flap = 0; // 0 folded .. 1 flapping
    let wingUp = 0; // fixed wing angle when not flapping (glide, flare)
    let crest = 0.15;
    let headYaw = 0;
    let headPitch = 0;
    let perched = false;
    let tailPitch = 0;
    let rate = 8;
    P.acornHeld.visible = false;

    if (t < FLY) {
      // a long swoop in from the right, a glide, and a flare of the wings to land
      const u = t / FLY;
      const s = 1 - Math.pow(1 - u, 2);
      const a = new THREE.Vector3(stumpX + 7.5, 3.4, JAY_PERCH.z - 1.8);
      const c = new THREE.Vector3(stumpX + 2.2, top + 0.9, JAY_PERCH.z - 0.4);
      pos = a.clone().multiplyScalar((1 - s) * (1 - s)).add(c.clone().multiplyScalar(2 * s * (1 - s))).add(perch.clone().multiplyScalar(s * s));
      const ahead = Math.min(1, s + 0.02);
      const nxt = a.clone().multiplyScalar((1 - ahead) * (1 - ahead)).add(c.clone().multiplyScalar(2 * ahead * (1 - ahead))).add(perch.clone().multiplyScalar(ahead * ahead));
      yaw = Math.atan2(-(nxt.z - pos.z), nxt.x - pos.x);
      if (u < 0.55) {
        flap = 1;
      } else if (u < 0.82) {
        wingUp = 0.12;
      } else {
        // the flare: wings up and forward, body tipped back, tail spread down
        const f = ease((u - 0.82) / 0.18);
        flap = 0.6;
        rate = 11;
        wingUp = 0.5;
        pitch = 0.55 * f;
        tailPitch = 0.4 * f;
      }
    } else if (t < UP) {
      perched = true;
      const k = t - FLY;
      const toCam = new THREE.Vector3().subVectors(camera.position, perch);
      const camYaw = Math.atan2(-toCam.z, toCam.x);
      const rel = Math.atan2(Math.sin(camYaw - yaw), Math.cos(camYaw - yaw));
      if (k < LOOK) {
        // settle, crest up, and turn the head toward you
        const a = ease(clamp01(k / 0.4));
        crest = 0.15 + 0.85 * a;
        headYaw = Math.max(-1.3, Math.min(1.3, rel)) * ease(clamp01((k - 0.3) / 0.4)) * (1 - ease(clamp01((k - LOOK + 0.3) / 0.3)));
        headPitch = -0.1;
        tailPitch = Math.sin(k * 6) * 0.05 * (1 - a);
      } else {
        // one quick stab at the acorn
        const u = (k - LOOK) / PECK;
        const pk = Math.max(0, Math.sin(u * Math.PI)) ** 0.6;
        pitch = -0.55 * pk;
        headPitch = -0.5 * pk;
        tailPitch = -0.3 * pk;
        crest = 0.8;
        if (u > 0.6) P.acornHeld.visible = true;
      }
    } else if (crossing) {
      // up off the stump and across the trail ahead of you, rising to the left into the trees,
      // so you see it side-on, wings and tail spread
      const u = clamp01((t - UP) / CROSS);
      const sAt = (v: number) => v * (0.55 + 0.45 * v);
      const a = perch;
      // it crosses a few metres in front of you, wherever you are by then, and away left
      const cam = camera.position;
      const e = new THREE.Vector3(cam.x - 6.5, cam.y + 1.3, Math.min(cam.z - 3.2, JAY_PERCH.z + 2));
      const c = a.clone().add(e).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.2, 0.6));
      const bez = (v: number) => {
        const q = sAt(v);
        return a.clone().multiplyScalar((1 - q) * (1 - q)).add(c.clone().multiplyScalar(2 * q * (1 - q))).add(e.clone().multiplyScalar(q * q));
      };
      pos = bez(u);
      const nxt = bez(Math.min(1, u + 0.02));
      if (u > 0.98) nxt.add(pos.clone().sub(bez(0.96)));
      yaw = Math.atan2(-(nxt.z - pos.z), nxt.x - pos.x);
      pitch = 0.4 * (1 - clamp01(u / 0.3)) + 0.12;
      // hard beats to get off the stump, then a jay's rhythm: a few beats and a glide
      flap = u < 0.35 ? 1 : Math.sin(u * 14.0) > 0.2 ? 1 : 0;
      wingUp = 0.2;
      rate = 10;
      crest = 0.6;
      P.acornHeld.visible = true;
    } else {
      // back it comes, down the trail toward you at head height, and skims past just over
      // your right shoulder
      const u = clamp01(t2 / PASS);
      const cam = camera.position;
      const off = (v: number) =>
        new THREE.Vector3(
          0.35 + 0.9 * (1 - v) * (1 - v) + Math.sin(v * 3.0) * 0.2,
          0.75 - 0.45 * ease(clamp01(v / 0.85)) + 0.35 * Math.max(0, v - 0.85) / 0.15,
          -15 + 18 * v * (0.7 + 0.3 * v)
        );
      pos = cam.clone().add(off(u));
      pos.x += PATH_JS(pos.z) - cam.x;
      const nxt = cam.clone().add(off(Math.min(1, u + 0.02)));
      nxt.x += PATH_JS(nxt.z) - cam.x;
      yaw = Math.atan2(-(nxt.z - pos.z), nxt.x - pos.x);
      pitch = -0.08;
      flap = u < 0.55 || u > 0.8 ? 1 : 0;
      wingUp = 0.18;
      rate = 11;
      crest = 0.45;
      P.acornHeld.visible = false;
    }

    phase.current += Math.min(dt, 0.05) * rate * Math.PI * 2;
    P.root.position.copy(pos);
    P.root.rotation.set(0, yaw, 0);
    P.body.rotation.set(0, 0, pitch);
    P.head.rotation.set(0, headYaw, headPitch);
    P.crest.rotation.z = (1 - crest) * 0.9;
    P.crest.scale.setScalar(0.85 + crest * 0.3);
    P.tail.rotation.z = tailPitch;
    P.legs.visible = perched || (t > FLY * 0.85 && t < FLY + 0.01);
    for (const f of P.folded) f.visible = perched;
    for (const w of P.wings) {
      w.arm.visible = !perched;
      const beat = Math.sin(phase.current);
      const armA = flap > 0 ? flap * (0.25 + 0.85 * beat) + (1 - flap) * wingUp : wingUp;
      const handA = flap > 0 ? flap * 0.6 * Math.sin(phase.current - 0.7) : wingUp * 0.4;
      // raise the wings (roll about the body's long axis), sweep a touch back on the upstroke
      w.arm.rotation.set(-w.side * armA, flap > 0 ? -0.25 * Math.max(0, beat) * w.side : 0, 0, 'XYZ');
      w.hand.rotation.set(-w.side * handA, 0, 0);
    }
    const fade = crossing ? Math.min(1, t / 0.3) : 1;
    const height = pos.y - top;
    const onStumpShadow = perched ? 1 : clamp01(1 - Math.abs(height) / 1.2);
    shadowMat.uniforms.uOpacity.value = 0.4 * fade * onStumpShadow;
    shadow.current?.position.set(pos.x, top + 0.005, pos.z);
  });

  return (
    <>
      {/* the stump */}
      <mesh position={[stumpX, top / 2, JAY_PERCH.z]} material={stumpMat}>
        <cylinderGeometry args={[JAY_PERCH.radius, JAY_PERCH.radius * 1.25, top, 24, 4]} />
      </mesh>
      <primitive object={acornOnStump} position={[stumpX - 0.14, top + 0.03, JAY_PERCH.z + 0.02]} rotation={[0, 0, 0.3]} />
      <mesh ref={shadow} geometry={SHADOW_GEO!} material={shadowMat} scale={[0.32, 1, 0.16]} frustumCulled={false} renderOrder={1} />
      <primitive object={parts.root} />
    </>
  );
}
