// The old wooden sign by the path up to the cottage: a weathered plank with the El Woods
// wordmark carved into it, the groove once painted cream and now worn, hung on two chains
// from an oak post with a small lantern of its own so it can be read at night.
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { COTTAGE, END_Z, type Shared } from './layout';
import { WORDMARK_PATH } from '../Wordmark';
import { lightGLSL } from './cottage-materials';
import { rng } from './textures';
import type { Lamps } from './cottage-kit';

const PLANK = { w: 1.6, h: 0.62, d: 0.08 };

/** Where the sign stands: by the stepping stones, on the left as you look up at the door. */
export const SIGN = (() => {
  const door = new THREE.Vector3(COTTAGE.door.x, 0, COTTAGE.door.z);
  const end = new THREE.Vector3(PATH_JS(END_Z), 0, END_Z);
  const back = end.clone().sub(door).normalize();
  const f = back.clone().negate(); // looking up the path at the door
  const left = new THREE.Vector3(f.z, 0, -f.x);
  const pos = door.clone().addScaledVector(back, 6.4).addScaledVector(left, 2.75);
  const to = end.clone().sub(pos);
  return { pos, yaw: Math.atan2(to.x, to.z) + 0.25 };
})();

function drawSign(c: HTMLCanvasElement) {
  const W = c.width,
    Hh = c.height;
  const g = c.getContext('2d')!;
  const r = rng(77);
  // the plank: old oak, grain running along it, darker toward its edges
  const grad = g.createLinearGradient(0, 0, 0, Hh);
  grad.addColorStop(0, '#5c3e25');
  grad.addColorStop(0.5, '#73502f');
  grad.addColorStop(1, '#4e3420');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 260; i++) {
    const y0 = r() * Hh;
    g.strokeStyle = r() < 0.5 ? `rgba(40,24,12,${0.12 + r() * 0.2})` : `rgba(150,110,70,${0.06 + r() * 0.1})`;
    g.lineWidth = 0.6 + r() * 2.2;
    g.beginPath();
    const ph = r() * 6,
      amp = 1 + r() * 5,
      fr = 0.004 + r() * 0.01;
    for (let x = -10; x <= W + 10; x += 12) g.lineTo(x, y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 3.1 + ph) * amp * 0.3);
    g.stroke();
  }
  // a knot or two, the grain swirling round them
  for (const [kx, ky] of [
    [W * 0.12, Hh * 0.7],
    [W * 0.86, Hh * 0.3],
  ]) {
    for (let k = 9; k > 0; k--) {
      g.strokeStyle = `rgba(35,20,10,${0.08 + (9 - k) * 0.03})`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(kx, ky, k * 5.5, k * 2.6, 0.1, 0, Math.PI * 2);
      g.stroke();
    }
  }
  // weathering: silvered patches and dark edges
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '180,170,150' : '30,18,8'},${0.03 + r() * 0.05})`;
    g.beginPath();
    g.ellipse(r() * W, r() * Hh, 10 + r() * 60, 3 + r() * 10, 0, 0, Math.PI * 2);
    g.fill();
  }
  const edge = g.createRadialGradient(W / 2, Hh / 2, Hh * 0.3, W / 2, Hh / 2, W * 0.6);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(20,10,4,0.55)');
  g.fillStyle = edge;
  g.fillRect(0, 0, W, Hh);

  // the wordmark, carved in: a dark groove, its upper-left wall in shadow, worn cream paint in it
  const mark = new Path2D(WORDMARK_PATH);
  const s = (W * 0.76) / 2400;
  const ox = (W - 2400 * s) / 2,
    oy = Hh * 0.43 - (577 * s) / 2;
  const at = (dx: number, dy: number, fill: string) => {
    g.save();
    g.translate(ox + dx, oy + dy);
    g.scale(s, s);
    g.fillStyle = fill;
    g.fill(mark, 'evenodd');
    g.restore();
  };
  at(2, 2.5, 'rgba(205,170,120,0.35)'); // the cut catching light on its lower lip
  at(0, 0, '#1e1209');
  g.save();
  g.translate(ox, oy);
  g.scale(s, s);
  g.clip(mark, 'evenodd');
  g.setTransform(1, 0, 0, 1, 0, 0);
  at(3.5, 4, '#f3e6c8');
  // the paint worn away in places
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 140; i++) {
    g.fillStyle = `rgba(60,38,20,${0.25 + r() * 0.5})`;
    g.beginPath();
    g.ellipse(r() * W, r() * Hh, 2 + r() * 9, 1 + r() * 4, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.globalCompositeOperation = 'source-over';

  // a carved rule and the trade beneath
  g.strokeStyle = 'rgba(25,14,6,0.8)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(W * 0.3, Hh * 0.76);
  g.lineTo(W * 0.7, Hh * 0.76);
  g.stroke();
  const fam = getComputedStyle(document.documentElement).getPropertyValue('--ff-display').trim() || 'Georgia, serif';
  g.font = `600 ${Math.round(Hh * 0.085)}px ${fam}, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const line = 'TEA  \u00b7  CRYSTALS  \u00b7  APOTHECARY';
  const y = Hh * 0.87;
  const spaced = line.split('').join('\u200a');
  g.fillStyle = 'rgba(205,170,120,0.35)';
  g.fillText(spaced, W / 2 + 1.5, y + 2);
  g.fillStyle = '#d9c7a2';
  g.fillText(spaced, W / 2, y);
}

export function makeSign(shared: Shared, lamps: Lamps, oak: THREE.Material, iron: THREE.Material) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * PLANK.h) / PLANK.w);
  drawSign(canvas);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  // redraw once the display font has loaded, for the little line under the wordmark
  document.fonts?.ready.then(() => {
    drawSign(canvas);
    tex.needsUpdate = true;
  });

  const group = new THREE.Group();
  group.position.copy(SIGN.pos);
  group.rotation.y = SIGN.yaw;

  // the post, its arm and brace
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), oak);
  post.position.set(0, 1.35, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.11, 0.11), oak);
  arm.position.set(0.95, 2.55, 0);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.07), oak);
  brace.position.set(0.24, 2.28, 0);
  brace.rotation.z = Math.PI / 4;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.14, 4), oak);
  cap.position.set(0, 2.77, 0);
  cap.rotation.y = Math.PI / 4;
  group.add(post, arm, brace, cap);

  // the plank on two chains, swinging a little
  const swing = new THREE.Group();
  swing.position.set(0.95, 2.5, 0);
  const chainGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5);
  for (const x of [-PLANK.w * 0.38, PLANK.w * 0.38]) {
    const ch = new THREE.Mesh(chainGeo, iron);
    ch.position.set(x, -0.1, 0);
    swing.add(ch);
  }
  const shape = new THREE.Shape();
  const w = PLANK.w / 2,
    h = PLANK.h / 2;
  // a hand-cut board: the corners notched off, the edges not quite straight
  shape.moveTo(-w + 0.06, -h);
  shape.lineTo(w - 0.05, -h + 0.01);
  shape.lineTo(w, -h + 0.06);
  shape.lineTo(w - 0.01, h - 0.05);
  shape.lineTo(w - 0.06, h);
  shape.lineTo(-w + 0.05, h - 0.01);
  shape.lineTo(-w, h - 0.06);
  shape.lineTo(-w + 0.01, -h + 0.05);
  shape.lineTo(-w + 0.06, -h);
  const plankGeo = new THREE.ExtrudeGeometry(shape, { depth: PLANK.d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 });
  plankGeo.translate(0, 0, -PLANK.d / 2);
  {
    const uv = plankGeo.attributes.uv as THREE.BufferAttribute;
    const p = plankGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / PLANK.w + 0.5, p.getY(i) / PLANK.h + 0.5);
  }
  const lampPos = new THREE.Vector3();
  const plankMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, ...lamps, uMap: { value: tex }, uSignLamp: { value: lampPos } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; varying vec3 vLN;
      void main() {
        vUv = uv; vLN = normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${common}
      ${lightGLSL}
      uniform sampler2D uMap; uniform vec3 uSignLamp;
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; varying vec3 vLN;
      void main() {
        vec3 N = normalize(vN);
        vec3 face = texture2D(uMap, clamp(vUv, 0.0, 1.0)).rgb;
        vec3 edge = vec3(0.3, 0.2, 0.12) * (0.8 + 0.3 * sn01(vWorld.xy * 40.0));
        vec3 base = vLN.z > 0.5 ? face : edge;
        base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.7, 0.95, N.y));
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.4 + 0.16) + base * uSunColor * lam * 0.45;
        col += base * lampLight(vWorld, N) * 0.6;
        // its own little lantern
        vec3 L = uSignLamp - vWorld;
        col += base * vec3(1.0, 0.7, 0.4) * (0.4 + 0.6 * max(dot(N, normalize(L)), 0.0)) * 2.6 / (1.0 + dot(L, L) * 1.0);
        // the cream paint in the letters catches the moon
        col += face * smoothstep(0.7, 0.85, dot(face, vec3(0.33))) * step(0.5, vLN.z) * vec3(0.3, 0.32, 0.4) * (0.2 + uMagic * 0.4);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
  const plank = new THREE.Mesh(plankGeo, plankMat);
  plank.position.set(0, -0.2 - PLANK.h / 2, 0);
  swing.add(plank);
  group.add(swing);

  return { group, swing, lampPos, lampAt: new THREE.Vector3(1.9, 2.2, 0) };
}
