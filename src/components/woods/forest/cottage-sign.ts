// The old wooden sign by the path up to the cottage: a live-edge slab of oak, bark still on
// its edges, the El Woods wordmark cut into it by hand and once painted cream, now worn.
// It hangs on two ropes from a crooked branch lashed to a gnarled post, off to the left of
// the path, with a small lantern so it can be read at night.
import * as THREE from 'three';
import { common, PATH_JS } from './glsl';
import { COTTAGE, END_Z, SIGN_SPOT, type Shared } from './layout';
import { WORDMARK_PATH } from '../Wordmark';
import { lightGLSL } from './cottage-materials';
import { rng } from './textures';
import { tube, type Lamps } from './cottage-kit';

const PLANK = { w: 1.7, h: 0.66, d: 0.09 };

/** Where the sign stands: off to the left of the stepping stones as you look up at the door. */
export const SIGN = (() => {
  const door = new THREE.Vector3(COTTAGE.door.x, 0, COTTAGE.door.z);
  const end = new THREE.Vector3(PATH_JS(END_Z), 0, END_Z);
  const back = end.clone().sub(door).normalize();
  const f = back.clone().negate(); // looking up the path at the door
  const left = new THREE.Vector3(f.z, 0, -f.x);
  const pos = door.clone().addScaledVector(back, SIGN_SPOT.back).addScaledVector(left, SIGN_SPOT.left);
  const to = end.clone().sub(pos);
  return { pos, yaw: Math.atan2(to.x, to.z) - 0.15 };
})();

/** The slab's live edge, as points round it in plank units (-0.5..0.5 across, -0.5..0.5 up). */
const OUTLINE = (() => {
  const r = rng(311);
  const pts: [number, number][] = [];
  const n = 26;
  // the top and bottom edges wander, the ends are rounded off where the trunk was
  for (let i = 0; i <= n; i++) {
    const x = -0.47 + (i / n) * 0.94;
    pts.push([x, -0.5 + 0.05 * Math.sin(i * 0.9) * Math.sin(i * 0.37) + r() * 0.025 + 0.06 * Math.pow(Math.abs(x) * 2, 6)]);
  }
  for (let i = 1; i < 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * Math.PI;
    pts.push([0.47 + Math.cos(a) * 0.035 + r() * 0.008, Math.sin(a) * 0.42]);
  }
  for (let i = n; i >= 0; i--) {
    const x = -0.47 + (i / n) * 0.94;
    pts.push([x, 0.5 - 0.06 * Math.sin(i * 0.7 + 1) * Math.cos(i * 0.29) - r() * 0.025 - 0.07 * Math.pow(Math.abs(x) * 2, 6)]);
  }
  for (let i = 1; i < 6; i++) {
    const a = Math.PI / 2 + (i / 6) * Math.PI;
    pts.push([-0.47 + Math.cos(a) * 0.03 - r() * 0.008, Math.sin(a) * 0.42]);
  }
  return pts;
})();

function drawSign(c: HTMLCanvasElement) {
  const W = c.width,
    Hh = c.height;
  const g = c.getContext('2d')!;
  const r = rng(77);
  const toPx = ([x, y]: [number, number]): [number, number] => [(x + 0.5) * W, (0.5 - y) * Hh];
  const outline = new Path2D();
  OUTLINE.forEach((p, i) => {
    const [x, y] = toPx(p);
    if (i) outline.lineTo(x, y);
    else outline.moveTo(x, y);
  });
  outline.closePath();

  // bark first (what shows past the slab's edge), then the slab itself
  g.fillStyle = '#2a1c12';
  g.fillRect(0, 0, W, Hh);
  g.save();
  g.clip(outline);
  // the slab: old oak, the grain sweeping along it, darker toward its edges
  const grad = g.createLinearGradient(0, 0, 0, Hh);
  grad.addColorStop(0, '#5a3c24');
  grad.addColorStop(0.5, '#745130');
  grad.addColorStop(1, '#4c3220');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 300; i++) {
    const y0 = r() * Hh;
    g.strokeStyle = r() < 0.55 ? `rgba(40,24,12,${0.12 + r() * 0.22})` : `rgba(160,118,74,${0.06 + r() * 0.1})`;
    g.lineWidth = 0.6 + r() * 2.4;
    g.beginPath();
    const ph = r() * 6,
      amp = 2 + r() * 7,
      fr = 0.003 + r() * 0.01;
    for (let x = -10; x <= W + 10; x += 10) g.lineTo(x, y0 + Math.sin(x * fr + ph) * amp + Math.sin(x * fr * 3.1 + ph) * amp * 0.35 + (x / W - 0.5) * (y0 / Hh - 0.5) * 30);
    g.stroke();
  }
  // knots, the grain swirling round them, and a crack running in from one end
  for (const [kx, ky, kr] of [
    [W * 0.1, Hh * 0.68, 1],
    [W * 0.88, Hh * 0.28, 0.8],
    [W * 0.7, Hh * 0.82, 0.5],
  ]) {
    for (let k = 10; k > 0; k--) {
      g.strokeStyle = `rgba(35,20,10,${0.07 + (10 - k) * 0.035})`;
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(kx, ky, k * 6 * kr, k * 2.8 * kr, 0.12, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(20,10,4,0.85)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(W * 0.995, Hh * 0.55);
  for (let x = W; x > W * 0.86; x -= 8) g.lineTo(x, Hh * 0.55 + Math.sin(x * 0.07) * 3 + (W - x) * 0.02);
  g.stroke();
  // weathering: silvered patches, dark edges
  for (let i = 0; i < 110; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '180,170,150' : '30,18,8'},${0.03 + r() * 0.05})`;
    g.beginPath();
    g.ellipse(r() * W, r() * Hh, 10 + r() * 60, 3 + r() * 10, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // the sapwood and bark round the live edge
  g.lineJoin = 'round';
  g.strokeStyle = '#a07a4e';
  g.lineWidth = 16;
  g.globalAlpha = 0.35;
  g.stroke(outline);
  g.globalAlpha = 1;
  g.strokeStyle = '#2d1e13';
  g.lineWidth = 10;
  g.stroke(outline);
  for (let i = 0; i < 220; i++) {
    const p = OUTLINE[Math.floor(r() * OUTLINE.length)];
    const [x, y] = toPx(p);
    g.fillStyle = `rgba(${r() < 0.5 ? '70,52,36' : '20,12,6'},0.8)`;
    g.fillRect(x + (r() - 0.5) * 10, y + (r() - 0.5) * 10, 2 + r() * 5, 1 + r() * 2);
  }

  // a carved border, cut freehand a little in from the edge
  g.save();
  g.clip(outline);
  const border = new Path2D();
  OUTLINE.forEach((p, i) => {
    const [x, y] = toPx([p[0] * 0.92 + (r() - 0.5) * 0.003, p[1] * 0.82 + (r() - 0.5) * 0.008]);
    if (i) border.lineTo(x, y);
    else border.moveTo(x, y);
  });
  border.closePath();
  g.strokeStyle = 'rgba(205,170,120,0.3)';
  g.lineWidth = 3;
  g.translate(1.5, 2);
  g.stroke(border);
  g.translate(-1.5, -2);
  g.strokeStyle = 'rgba(22,12,5,0.85)';
  g.lineWidth = 3;
  g.stroke(border);

  // the wordmark, cut by hand: a dark groove, its edges not quite true, worn cream paint in it
  const mark = new Path2D(WORDMARK_PATH);
  const s = (W * 0.7) / 2400;
  const ox = (W - 2400 * s) / 2,
    oy = Hh * 0.44 - (577 * s) / 2;
  const at = (dx: number, dy: number, fill: string, rot = 0) => {
    g.save();
    g.translate(ox + dx + W * 0.35, oy + dy);
    g.rotate(rot);
    g.translate(-W * 0.35, 0);
    g.scale(s, s);
    g.fillStyle = fill;
    g.fill(mark, 'evenodd');
    g.restore();
  };
  at(2, 3, 'rgba(205,170,120,0.32)'); // the cut catching light on its lower lip
  // several passes of the knife, each a hair off the last
  for (let k = 0; k < 6; k++) at((r() - 0.5) * 3, (r() - 0.5) * 3, '#1c1108', (r() - 0.5) * 0.004);
  g.save();
  g.translate(ox, oy);
  g.scale(s, s);
  g.clip(mark, 'evenodd');
  g.setTransform(1, 0, 0, 1, 0, 0);
  at(3.5, 4.5, '#f1e2c2');
  // chisel facets, and the paint worn away in places
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 260; i++) {
    const x = r() * W,
      y = r() * Hh;
    g.fillStyle = r() < 0.6 ? `rgba(60,38,20,${0.25 + r() * 0.5})` : `rgba(255,240,210,${0.15 + r() * 0.2})`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 3 + r() * 8, y + (r() - 0.5) * 3);
    g.lineTo(x + 1 + r() * 3, y + 2 + r() * 4);
    g.closePath();
    g.fill();
  }
  g.restore();
  g.globalCompositeOperation = 'source-over';

  // little carved sprigs at each end, and the trade beneath
  const sprig = (cx: number, cy: number, dir: number) => {
    g.save();
    g.translate(cx, cy);
    g.scale(dir, 1);
    for (const [col, dx, dy] of [
      ['rgba(205,170,120,0.3)', 1.5, 2],
      ['rgba(22,12,5,0.9)', 0, 0],
    ] as [string, number, number][]) {
      g.strokeStyle = col;
      g.fillStyle = col;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(dx, dy);
      g.quadraticCurveTo(30 + dx, -14 + dy, 64 + dx, -4 + dy);
      g.stroke();
      for (let k = 0; k < 4; k++) {
        const t = 12 + k * 14;
        g.beginPath();
        g.ellipse(t + dx, -8 - (k % 2 ? -10 : 10) + dy - k, 7, 3, k % 2 ? 0.6 : -0.6, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  };
  sprig(W * 0.13, Hh * 0.8, 1);
  sprig(W * 0.87, Hh * 0.8, -1);
  const fam = getComputedStyle(document.documentElement).getPropertyValue('--ff-display').trim() || 'Georgia, serif';
  g.font = `600 ${Math.round(Hh * 0.075)}px ${fam}, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const spaced = 'TEA  \u00b7  CRYSTALS  \u00b7  APOTHECARY'.split('').join('\u200a');
  const y = Hh * 0.79;
  g.fillStyle = 'rgba(205,170,120,0.3)';
  g.fillText(spaced, W / 2 + 1.5, y + 2);
  g.fillStyle = '#1c1108';
  g.fillText(spaced, W / 2 + 0.5, y + 0.5);
  g.fillStyle = 'rgba(226,206,170,0.85)';
  g.fillText(spaced, W / 2 + 1.2, y + 1.4);
  g.restore();
}

export function makeSign(shared: Shared, lamps: Lamps, bark: THREE.Material) {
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

  // a gnarled post, a crooked branch lashed across its top, stubs of side branches
  const postPts: THREE.Vector3[] = [];
  for (let k = 0; k <= 8; k++) {
    const y = -0.15 + (k / 8) * 2.95;
    postPts.push(new THREE.Vector3(Math.sin(k * 1.7) * 0.05 + (k > 6 ? 0.04 : 0), y, Math.cos(k * 1.3) * 0.04));
  }
  const parts: THREE.BufferGeometry[] = [tube(postPts, 0.12, 0.075, 24, 8).g];
  const armPts: THREE.Vector3[] = [];
  for (let k = 0; k <= 7; k++) {
    const t = k / 7;
    armPts.push(new THREE.Vector3(0.22 - t * 2.55, 2.58 + Math.sin(t * 3.4) * 0.07 - t * 0.12, Math.sin(t * 5) * 0.03));
  }
  parts.push(tube(armPts, 0.075, 0.045, 20, 7).g);
  parts.push(tube([new THREE.Vector3(0.02, 1.7, 0), new THREE.Vector3(0.2, 1.92, 0.03), new THREE.Vector3(0.3, 2.04, 0.08)], 0.05, 0.02, 6, 6).g);
  parts.push(tube([new THREE.Vector3(-1.6, 2.5, 0), new THREE.Vector3(-1.75, 2.72, 0.02), new THREE.Vector3(-1.72, 2.88, 0.06)], 0.035, 0.012, 6, 5).g);
  for (const g0 of parts) group.add(new THREE.Mesh(g0, bark));
  // rope lashing where the branch meets the post
  const rope = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.32, 0.26, 0.18) });
  for (let k = 0; k < 4; k++) {
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 5, 14), rope);
    lash.position.set(0.02, 2.5 + k * 0.045, 0);
    lash.rotation.set(Math.PI / 2 + (k % 2 ? 0.5 : -0.5), 0, 0.3);
    group.add(lash);
  }

  // the slab on two ropes, swinging a little
  const swing = new THREE.Group();
  swing.position.set(-1.2, 2.5, 0);
  const ropeGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.26, 5);
  for (const x of [-PLANK.w * 0.36, PLANK.w * 0.36]) {
    const ch = new THREE.Mesh(ropeGeo, rope);
    ch.position.set(x, -0.1, 0);
    swing.add(ch);
  }
  const shape = new THREE.Shape();
  OUTLINE.forEach(([x, y], i) => {
    if (i) shape.lineTo(x * PLANK.w, y * PLANK.h);
    else shape.moveTo(x * PLANK.w, y * PLANK.h);
  });
  const plankGeo = new THREE.ExtrudeGeometry(shape, { depth: PLANK.d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 4 });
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
        // the bark round the live edge
        vec3 edge = vec3(0.17, 0.12, 0.08) * (0.7 + 0.5 * sn01(vec2(vWorld.x + vWorld.z, vWorld.y) * 60.0));
        vec3 base = vLN.z > 0.5 ? face : edge;
        base = mix(base, vec3(0.9, 0.92, 0.96), uWinter * smoothstep(0.7, 0.95, N.y));
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = base * (uAmbient * 1.4 + 0.16) + base * uSunColor * lam * 0.45;
        col += base * lampLight(vWorld, N) * 0.5;
        // its own little lantern
        vec3 L = uSignLamp - vWorld;
        col += base * vec3(1.0, 0.7, 0.4) * (0.4 + 0.6 * max(dot(N, normalize(L)), 0.0)) * 3.0 / (1.0 + dot(L, L) * 0.9);
        // the cream paint in the letters catches the moon
        col += face * smoothstep(0.7, 0.85, dot(face, vec3(0.33))) * step(0.5, vLN.z) * vec3(0.3, 0.32, 0.4) * (0.2 + uMagic * 0.4);
        gl_FragColor = vec4(applyFog(col, vWorld), 1.0);
      }`,
  });
  const plank = new THREE.Mesh(plankGeo, plankMat);
  plank.position.set(0, -0.23 - PLANK.h / 2, 0);
  swing.add(plank);
  group.add(swing);

  return { group, swing, lampPos, lampAt: new THREE.Vector3(0.0, 2.1, 0.22) };
}
