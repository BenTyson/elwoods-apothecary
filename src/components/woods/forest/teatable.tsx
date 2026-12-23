'use client';

// A little table set for tea beside the trail, in the daylight stretch of the walk: an old
// weathered table with a linen runner, a floral porcelain teapot, two cups of tea on their
// saucers with gilt rims, a sugar bowl, and steam rising from the cups.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { common } from './glsl';
import { TEA_TABLE, type Shared } from './layout';
import { rng } from './textures';

// 0 wood, 1 porcelain, 2 tea, 3 gilt, 4 linen, 5 iron
function tableMaterial(shared: Shared, kind: number, side: THREE.Side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: { ...shared, uKind: { value: kind } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vN; varying vec2 vUv; varying vec3 vLocal;
      void main() {
        vUv = uv;
        vLocal = position;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform float uKind;
      varying vec3 vWorld; varying vec3 vN; varying vec2 vUv; varying vec3 vLocal;
      void main() {
        vec3 N = normalize(vN);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 base;
        float spec = 0.0;
        float gloss = 30.0;
        if (uKind < 0.5) {
          // old table wood, silvered by the weather, darker in the grain, moss in the cracks
          float along = vLocal.x * 3.0 + vLocal.z * 1.3;
          float grain = 0.5 + 0.5 * sin(vLocal.z * 160.0 + sn01(vec2(along * 4.0, vLocal.z * 9.0)) * 6.0);
          float n = sn01(vWorld.xz * 6.0 + vWorld.y * 3.0);
          base = mix(vec3(0.3, 0.24, 0.18), vec3(0.55, 0.51, 0.45), n * 0.6 + grain * 0.3);
          base *= 0.8 + 0.3 * sn01(vWorld.xz * 23.0 + vWorld.y * 17.0);
          float moss = smoothstep(0.7, 0.85, n) * smoothstep(0.2, 0.8, N.y) * 0.5;
          base = mix(base, vec3(0.3, 0.38, 0.16), moss);
          spec = 0.03;
        } else if (uKind < 1.5) {
          // porcelain: a warm white glaze, a band of little painted roses and leaves, a gilt line
          base = vec3(0.93, 0.91, 0.86);
          float a = atan(vLocal.z, vLocal.x);
          float v = vUv.y;
          float band = smoothstep(0.03, 0.0, abs(v - 0.62) - 0.09);
          vec2 cell = vec2(a * 4.5, v * 22.0);
          vec2 id = floor(cell);
          vec2 f = fract(cell) - 0.5;
          float h = hash21(id);
          float rose = smoothstep(0.26, 0.18, length(f + (vec2(hash21(id + 3.0), hash21(id + 7.0)) - 0.5) * 0.3)) * step(0.45, h);
          float leaf = smoothstep(0.2, 0.12, length((f - vec2(0.25, 0.12)) * vec2(1.0, 2.2))) * step(0.3, h) * (1.0 - rose);
          vec3 roseCol = mix(vec3(0.78, 0.36, 0.42), vec3(0.42, 0.5, 0.74), step(0.8, h));
          base = mix(base, roseCol, rose * band * 0.9);
          base = mix(base, vec3(0.35, 0.5, 0.3), leaf * band * 0.8);
          // a fine gilt line at the rim and around the foot
          float gilt = smoothstep(0.012, 0.0, abs(v - 0.985)) + smoothstep(0.012, 0.0, abs(v - 0.04));
          base = mix(base, vec3(0.83, 0.64, 0.3), clamp(gilt, 0.0, 1.0));
          spec = 0.55;
          gloss = 60.0;
        } else if (uKind < 2.5) {
          // tea in the cup: deep amber, darker at the middle
          float r = length(vLocal.xz) / 0.04;
          base = mix(vec3(0.34, 0.15, 0.04), vec3(0.55, 0.28, 0.08), smoothstep(0.0, 1.0, r));
          spec = 0.8;
          gloss = 90.0;
        } else if (uKind < 3.5) {
          base = vec3(0.8, 0.6, 0.28);
          spec = 0.9;
          gloss = 40.0;
        } else if (uKind < 4.5) {
          // linen runner with a lace edge: open-work holes near its ends
          float weave = 0.92 + 0.08 * sin(vUv.x * 900.0) * sin(vUv.y * 300.0);
          base = vec3(0.86, 0.83, 0.75) * weave;
          float edge = min(vUv.x, 1.0 - vUv.x);
          vec2 lc = vec2(vUv.x * 60.0, vUv.y * 14.0);
          float hole = smoothstep(0.3, 0.22, length(fract(lc) - 0.5));
          if (edge < 0.07 && hole > 0.5) discard;
          if (edge < 0.012 && fract(vUv.y * 14.0) > 0.5) discard;
          spec = 0.02;
        } else {
          base = vec3(0.1, 0.09, 0.08);
          spec = 0.3;
        }
        // light: sky from above, the sun, and a little bounce from the ground
        float sky = 0.6 + 0.4 * N.y;
        float ndl = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.4 * sky + 0.12 + uSunColor * ndl * 0.65);
        vec3 R = reflect(-V, N);
        col += uSunColor * spec * pow(max(dot(R, uSunDir), 0.0), gloss);
        // the glaze picks up the sky at grazing angles
        float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        col += uFogColor * spec * fres * 0.5;
        // snow settles on the bare wood in winter
        if (uKind < 0.5 && vWorld.y < 0.6) col = mix(col, vec3(0.9, 0.93, 0.97) * (uAmbient * 1.7 + 0.4), uWinter * smoothstep(0.75, 0.95, N.y) * smoothstep(0.35, 0.6, sn01(vWorld.xz * 9.0)) * 0.85);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

const TABLE_YAW = 0.4;
const TABLE_SCALE = 1.12;

function lathe(profile: [number, number][], seg = 40) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    seg
  );
}

export function TeaTable({ shared }: { shared: Shared }) {
  const { parts, steamSpots } = useMemo(() => {
    const r = rng(9090);
    const M = {
      wood: tableMaterial(shared, 0),
      china: tableMaterial(shared, 1, THREE.DoubleSide),
      tea: tableMaterial(shared, 2),
      gilt: tableMaterial(shared, 3),
      linen: tableMaterial(shared, 4, THREE.DoubleSide),
      iron: tableMaterial(shared, 5),
    };
    const parts: { geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4[] }[] = [];
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], scl: [number, number, number] = [1, 1, 1]) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scl));
      let p = parts.find((q) => q.geo === geo && q.mat === mat);
      if (!p) parts.push((p = { geo, mat, m: [] }));
      p.m.push(m);
    };
    const T = TEA_TABLE.top;
    // the table: a round top of boards, an apron, four turned legs splayed a touch
    const top = new THREE.CylinderGeometry(0.46, 0.46, 0.045, 40);
    add(top, M.wood, [0, T - 0.022, 0]);
    const apron = new THREE.CylinderGeometry(0.39, 0.39, 0.08, 32, 1, true);
    add(apron, M.wood, [0, T - 0.085, 0]);
    const leg = lathe([[0.0, 0], [0.024, 0], [0.026, 0.06], [0.019, 0.12], [0.022, 0.3], [0.03, 0.36], [0.022, 0.42], [0.026, 0.62], [0.03, 0.66], [0.0, 0.66]], 10);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      add(leg, M.wood, [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.sin(a) * 0.05, 0, -Math.cos(a) * 0.05]);
    }
    // a linen runner across it, hanging over the edges
    const runner = new THREE.PlaneGeometry(1.0, 0.3, 24, 1);
    {
      const pos = runner.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const over = Math.max(0, Math.abs(x) - 0.43);
        pos.setXYZ(i, Math.sign(x) * Math.min(Math.abs(x), 0.43 + over * 0.15), -over * 0.95, pos.getY(i));
      }
      runner.computeVertexNormals();
    }
    add(runner, M.linen, [0, T + 0.002, 0.02], [0, 0.35, 0]);

    // china
    const cup = lathe([
      [0.0, 0.0], [0.022, 0.0], [0.024, 0.006], [0.02, 0.01], [0.026, 0.016], [0.036, 0.03], [0.042, 0.048], [0.046, 0.062], [0.048, 0.066],
      [0.045, 0.064], [0.041, 0.05], [0.034, 0.032], [0.022, 0.018], [0.0, 0.016],
    ]);
    const saucer = lathe([[0.0, 0.0], [0.03, 0.0], [0.032, 0.004], [0.05, 0.008], [0.072, 0.016], [0.076, 0.02], [0.072, 0.017], [0.05, 0.011], [0.03, 0.008], [0.0, 0.008]]);
    const handle = new THREE.TorusGeometry(0.016, 0.0045, 6, 16, Math.PI * 1.25);
    const teaDisc = new THREE.CircleGeometry(0.04, 24).rotateX(-Math.PI / 2);
    const steamSpots: THREE.Vector3[] = [];
    const cupAt = (x: number, z: number, yaw: number, full: boolean) => {
      add(saucer, M.china, [x, T, z]);
      add(cup, M.china, [x, T + 0.008, z], [0, yaw, 0]);
      add(handle, M.china, [x + Math.cos(yaw) * 0.05, T + 0.044, z - Math.sin(yaw) * 0.05], [0, yaw, -Math.PI * 0.62]);
      if (full) {
        add(teaDisc, M.tea, [x, T + 0.06, z]);
        steamSpots.push(new THREE.Vector3(x, T + 0.065, z));
      }
      // a teaspoon on the saucer
      add(spoon, M.gilt, [x + Math.cos(yaw + 2.2) * 0.058, T + 0.014, z - Math.sin(yaw + 2.2) * 0.058], [0, yaw + 2.2 + Math.PI / 2, 0.08]);
    };
    const spoon = new THREE.CapsuleGeometry(0.0035, 0.07, 3, 6).rotateZ(Math.PI / 2);

    // the teapot: round belly, lid and knob, a curving spout and a looped handle
    const pot = lathe([
      [0.0, 0.0], [0.05, 0.0], [0.056, 0.006], [0.05, 0.012], [0.07, 0.03], [0.085, 0.06], [0.088, 0.085], [0.082, 0.11], [0.066, 0.132], [0.05, 0.142], [0.048, 0.148], [0.0, 0.148],
    ]);
    const lid = lathe([[0.0, 0.0], [0.052, 0.0], [0.05, 0.006], [0.036, 0.018], [0.014, 0.024], [0.0, 0.025]]);
    const knob = new THREE.SphereGeometry(0.012, 12, 8);
    const spout = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([new THREE.Vector3(0.07, 0.045, 0), new THREE.Vector3(0.11, 0.07, 0), new THREE.Vector3(0.13, 0.11, 0), new THREE.Vector3(0.155, 0.135, 0)]),
      12,
      0.011,
      8,
      false
    );
    const potHandle = new THREE.TorusGeometry(0.045, 0.008, 8, 20, Math.PI * 1.15);
    const px = 0.05,
      pz = -0.12,
      pyaw = 2.4;
    add(pot, M.china, [px, T, pz], [0, pyaw, 0]);
    add(lid, M.china, [px, T + 0.147, pz], [0, pyaw, 0]);
    add(knob, M.gilt, [px, T + 0.178, pz]);
    add(spout, M.china, [px, T, pz], [0, pyaw, 0]);
    add(potHandle, M.china, [px - Math.cos(pyaw) * 0.085, T + 0.08, pz + Math.sin(pyaw) * 0.085], [0, pyaw, -Math.PI * 0.58]);

    cupAt(0.2, 0.12, 0.6 + r() * 0.2, true);
    cupAt(-0.22, 0.1, 2.6, true);
    // the sugar bowl with its lid, and a little jug of milk
    const bowl = lathe([[0.0, 0.0], [0.026, 0.0], [0.03, 0.006], [0.042, 0.03], [0.044, 0.05], [0.0, 0.05]]);
    add(bowl, M.china, [-0.16, T, -0.17]);
    add(lid, M.china, [-0.16, T + 0.05, -0.17], [0, 0, 0], [0.85, 0.9, 0.85]);
    add(knob, M.gilt, [-0.16, T + 0.074, -0.17], [0, 0, 0], [0.7, 0.7, 0.7]);
    const jug = lathe([[0.0, 0.0], [0.024, 0.0], [0.03, 0.02], [0.028, 0.05], [0.022, 0.07], [0.027, 0.085], [0.0, 0.084]]);
    add(jug, M.china, [0.27, T, -0.14]);

    // a little stool of a sawn log beside it, for whoever sits down
    const stool = new THREE.CylinderGeometry(0.17, 0.19, 0.42, 18);
    add(stool, M.wood, [0.62, 0.21, 0.18]);
    return { parts, steamSpots };
  }, [shared]);

  // steam curling up from the cups
  const steamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { ...shared },
        vertexShader: /* glsl */ `
          attribute vec4 aSpot;
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
          uniform float uTime;
          void main() {
            vUv = uv;
            vSeed = aSpot.w;
            vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
            float y = uv.y;
            vec3 w = aSpot.xyz + right * (position.x * (0.05 + y * 0.06) + sin(y * 5.0 + uTime * 1.3 + vSeed * 6.0) * 0.02 * y) + vec3(0.0, y * 0.32, 0.0);
            vWorld = w;
            gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${common}
          varying vec2 vUv; varying vec3 vWorld; varying float vSeed;
          void main() {
            float n = sn01(vec2(vUv.x * 3.0 + vSeed * 5.0, vUv.y * 4.0 - uTime * 0.7));
            float wisp = smoothstep(0.5, 0.0, abs(vUv.x - 0.5 + (n - 0.5) * 0.5)) * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
            float a = wisp * smoothstep(0.35, 0.75, n) * 0.28 * (1.0 - uMagic);
            vec3 col = vec3(0.9, 0.9, 0.88) * (uAmbient * 1.2 + 0.4);
            gl_FragColor = vec4(applyFog(col, vWorld), a);
          }`,
      }),
    [shared]
  );
  const steamGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 1, 8);
    g.translate(0, 0.5, 0);
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = g.index;
    ig.attributes.position = g.attributes.position;
    ig.attributes.uv = g.attributes.uv;
    const d = new Float32Array(steamSpots.length * 2 * 4);
    steamSpots.forEach((s, i) => {
      // the table is turned a little; turn the cups' spots with it
      const c = Math.cos(TABLE_YAW),
        sn = Math.sin(TABLE_YAW);
      const x = s.x * c + s.z * sn,
        z = -s.x * sn + s.z * c;
      for (let k = 0; k < 2; k++) d.set([x * TABLE_SCALE + TEA_TABLE.x, s.y * TABLE_SCALE, z * TABLE_SCALE + TEA_TABLE.z, i * 2.3 + k * 0.9], (i * 2 + k) * 4);
    });
    ig.setAttribute('aSpot', new THREE.InstancedBufferAttribute(d, 4));
    ig.instanceCount = steamSpots.length * 2;
    return ig;
  }, [steamSpots]);

  const group = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    // only while it can be seen
    if (group.current) group.current.visible = Math.abs(camera.position.z - TEA_TABLE.z) < 60;
  });

  return (
    <group ref={group}>
      <group position={[TEA_TABLE.x, 0, TEA_TABLE.z]} rotation={[0, TABLE_YAW, 0]} scale={TABLE_SCALE}>
        {parts.map((p, i) => (
          <instancedMesh
            key={i}
            args={[p.geo, p.mat, p.m.length]}
            frustumCulled={false}
            ref={(mesh) => {
              if (!mesh) return;
              p.m.forEach((m, j) => mesh.setMatrixAt(j, m));
              mesh.instanceMatrix.needsUpdate = true;
            }}
          />
        ))}
      </group>
      <mesh geometry={steamGeo} material={steamMat} frustumCulled={false} renderOrder={3} />
    </group>
  );
}
