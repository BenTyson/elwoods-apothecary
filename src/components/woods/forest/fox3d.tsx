'use client';

// The fox, in 3D. A rigged fox (model by PixelMannen, CC0; rig and animation by tomkranis,
// CC BY 4.0) given smooth shading and a coat of fur: the body is drawn a dozen times,
// each shell pushed a little further out along the skin and thinned into strands, so the
// silhouette is soft and the low sun glows through the edge of the coat.
//
// At golden hour it trots out of the undergrowth, stops in the middle of the trail,
// turns to look you over, and goes on its way.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { common, PATH_JS } from './glsl';
import { FOX_RUN, type Shared } from './layout';
import { HOLD, SHADOW_GEO, crossingTime, makeShadowMaterial, useCrossing } from './fauna';

const SHELLS = 11;
const SCALE = 0.0092; // model units to metres: about 1.45 m nose to tail tip

/** Average the normals of every vertex that shares a position, so the faceted model shades smoothly. */
function smoothNormals(geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  const n = pos.count;
  const acc = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${Math.round(pos.getX(i) * 100)},${Math.round(pos.getY(i) * 100)},${Math.round(pos.getZ(i) * 100)}`;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const fn = new THREE.Vector3();
  const tri = idx ? idx.count / 3 : n / 3;
  for (let t = 0; t < tri; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    fn.subVectors(c, b).cross(a.clone().sub(b)); // area-weighted
    for (const i of [i0, i1, i2]) {
      const k = key(i);
      const v = acc.get(k);
      if (v) v.add(fn);
      else acc.set(k, fn.clone());
    }
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = acc.get(key(i))!.clone().normalize();
    out[i * 3] = v.x;
    out[i * 3 + 1] = v.y;
    out[i * 3 + 2] = v.z;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

function furMaterial(shared: Shared, map: THREE.Texture, shell: number) {
  const level = shell / SHELLS;
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, map: { value: map }, uLevel: { value: level } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      uniform float uLevel;
      varying vec2 vUv; varying vec3 vObj; varying vec3 vN; varying vec3 vWorld;
      void main() {
        vUv = uv;
        vObj = position;
        #include <skinbase_vertex>
        vec3 objectNormal = normal;
        #include <skinnormal_vertex>
        vec3 transformed = position;
        #include <skinning_vertex>
        // the brush is fluffier than the body; legs and face are close-furred
        float tail = smoothstep(-25.0, -50.0, position.z);
        float legs = smoothstep(28.0, 14.0, position.y);
        float len = 2.4 * (1.0 + tail * 1.7) * (1.0 - legs * 0.8);
        vec3 nrm = normalize(objectNormal);
        transformed += nrm * uLevel * len;
        transformed.y -= uLevel * uLevel * len * 0.35; // the coat lies down a little
        vN = normalize(mat3(modelMatrix) * nrm);
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D map; uniform float uLevel;
      varying vec2 vUv; varying vec3 vObj; varying vec3 vN; varying vec3 vWorld;
      float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        // strands: each little cell of the coat has a strand of some height; thinner toward the tip
        vec3 q = vObj * 2.1;
        vec3 cell = floor(q);
        float hgt = 0.35 + 0.65 * h3(cell);
        vec3 f = fract(q) - 0.5;
        float r = length(f.xy + f.yz * 0.5);
        if (uLevel > 0.0 && (uLevel > hgt || r > 0.7 * (1.0 - uLevel / hgt) + 0.1)) discard;
        vec3 base = texture2D(map, vUv).rgb;
        // a little variation strand to strand, darker at the roots
        base *= 0.88 + 0.24 * h3(cell + 7.0);
        float ao = mix(0.5, 1.05, uLevel);
        vec3 V = normalize(vWorld - cameraPosition);
        vec3 N = normalize(vN);
        if (dot(N, V) > 0.0) N = -N;
        float lam = max(dot(N, uSunDir), 0.0);
        float back = pow(max(dot(V, uSunDir), 0.0), 2.0);
        float fres = pow(1.0 - abs(dot(N, V)), 2.5);
        vec3 col = base * (uAmbient * 1.25 + 0.28) * ao;
        col += base * uSunColor * lam * 0.4 * ao;
        // the edge of the coat glows when the sun is low behind it
        col += uSunColor * (base * 0.7 + 0.2) * fres * (0.25 + 1.5 * back) * uLevel;
        col += vec3(0.35, 0.9, 0.7) * fres * uMagic * 0.2;
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
}

type Rig = {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  walk: THREE.AnimationAction;
  survey: THREE.AnimationAction;
};

export function Fox3D({ shared }: { shared: Shared }) {
  const [rig, setRig] = useState<Rig | null>(null);
  const { gl, camera } = useThree();
  // once the model is in, build its shaders straight away (it is hidden until it crosses),
  // so the walk doesn't hitch the moment it first steps out
  useEffect(() => {
    const g = group.current;
    if (!rig || !g) return;
    const id = window.setTimeout(() => {
      const was = g.visible;
      g.visible = true;
      if (gl.extensions.has('KHR_parallel_shader_compile')) void gl.compileAsync(g, camera).catch(() => {});
      else gl.compile(g, camera);
      g.visible = was;
    }, 50);
    return () => window.clearTimeout(id);
  }, [rig, gl, camera]);
  const group = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const shadowMat = useMemo(() => makeShadowMaterial(), []);

  useEffect(() => {
    let dead = false;
    // load after the forest is up, so it never holds up the first view
    const id = window.setTimeout(() => {
      new GLTFLoader().load('/models/fox.glb', (g) => {
        if (dead) return;
        let skinned: THREE.SkinnedMesh | null = null;
        g.scene.traverse((o) => {
          if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned = o as THREE.SkinnedMesh;
        });
        if (!skinned) return;
        const sk = skinned as THREE.SkinnedMesh;
        const map = (sk.material as THREE.MeshStandardMaterial).map!;
        map.colorSpace = THREE.NoColorSpace;
        map.needsUpdate = true;
        smoothNormals(sk.geometry);
        sk.material = furMaterial(shared, map, 0);
        sk.frustumCulled = false;
        // the fur shells share the skeleton with the body
        for (let s = 1; s <= SHELLS; s++) {
          const m = new THREE.SkinnedMesh(sk.geometry, furMaterial(shared, map, s));
          m.bind(sk.skeleton, sk.bindMatrix);
          m.frustumCulled = false;
          m.renderOrder = s;
          sk.parent!.add(m);
        }
        const root = g.scene;
        root.scale.setScalar(SCALE);
        const mixer = new THREE.AnimationMixer(root);
        const clip = (n: string) => g.animations.find((a) => a.name === n)!;
        const walk = mixer.clipAction(clip('Walk'));
        const survey = mixer.clipAction(clip('Survey'));
        walk.play();
        survey.play();
        survey.setEffectiveWeight(0);
        setRig({ root, mixer, walk, survey });
      });
    }, 2500);
    return () => {
      dead = true;
      window.clearTimeout(id);
    };
  }, [shared]);

  // the fox steps out of the ferns on the right, a little way ahead, trots up the trail in
  // front of you, keeping its distance if you hurry, then turns off left into the woods
  const AHEAD = 18;
  const st = useCrossing(FOX_RUN.z + AHEAD);
  const run = useRef({ s: 0, z0: 0, last: -1 });
  const TROT = 2.5; // metres a second
  const GAP = 5; // never closer to you than this
  const ENTER = 3.2; // metres of trail it takes to come out onto the path
  const VEER = 15; // where it turns off
  const GONE = 23;
  const ease = (u: number) => u * u * (3 - 2 * u);
  const lateral = (s: number) =>
    s < ENTER ? 3.6 * (1 - ease(s / ENTER)) : s < VEER ? Math.sin((s - ENTER) * 0.35) * 0.18 : -5.2 * ease(Math.min(1, (s - VEER) / (GONE - VEER)));

  useFrame(({ camera }, dt) => {
    const g = group.current;
    if (!g) return;
    HOLD.fox = null;
    const t = crossingTime(st.current, camera.position.z, dt, [[0, 0]]);
    const R = run.current;
    if (t < 0) {
      R.last = -1;
      g.visible = false;
      shadowMat.uniforms.uOpacity.value = 0;
      return;
    }
    if (R.last < 0) {
      // it starts a few strides ahead of where you are
      R.z0 = camera.position.z - 9.5;
      R.s = 0;
    }
    R.last = t;
    const d = Math.min(dt, 0.05);
    const before = R.s;
    // it leads you up the trail, keeping a little ahead and slowly drawing away; it never
    // lets you catch up, and once far enough along it turns off at its own pace
    const lead = R.z0 - (camera.position.z - (GAP + 0.6 + t * 0.55));
    const want = R.s < VEER ? Math.max(lead, R.s + 1.3 * d * Math.min(1, t)) : R.s + TROT * d;
    R.s = Math.max(R.s, Math.min(want, R.s + 4.5 * d));
    R.s = Math.max(R.s, R.z0 - (camera.position.z - GAP));
    if (!rig || R.s > GONE) {
      g.visible = false;
      shadowMat.uniforms.uOpacity.value = 0;
      return;
    }
    g.visible = true;
    const z = R.z0 - R.s;
    const x = PATH_JS(z) + lateral(R.s);
    // heading from where it is going next
    const z2 = R.z0 - (R.s + 0.4);
    const x2 = PATH_JS(z2) + lateral(R.s + 0.4);
    const yaw = Math.atan2(x2 - x, z2 - z);
    const v = (R.s - before) / Math.max(d, 1e-3);
    rig.walk.setEffectiveWeight(1);
    rig.survey.setEffectiveWeight(0);
    rig.walk.timeScale = 0.6 + (v / 2.2) * 1.9;
    rig.mixer.update(d);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const fade = Math.min(1, t / 0.4, (GONE - R.s) / 2.5);
    g.scale.setScalar(fade < 1 ? 0.999 : 1);
    shadowMat.uniforms.uOpacity.value = 0.45 * Math.max(0, fade);
    shadow.current?.position.set(x, 0.03, z);
    shadow.current?.rotation.set(0, yaw - Math.PI / 2, 0);
  });

  return (
    <>
      <mesh ref={shadow} geometry={SHADOW_GEO!} material={shadowMat} scale={[1.3, 1, 0.5]} frustumCulled={false} renderOrder={1} />
      <group ref={group} visible={false}>
        {rig && <primitive object={rig.root} />}
      </group>
    </>
  );
}
