// Painted sprite sheets for the fox and the bluebird (V2 designs).
//
// Each sheet has two rows: the painted animal on top, and below it a "rim" mask that
// marks the fur and feather edges facing up and back, so the shader can backlight them
// with the low sun the way fur catches the light at golden hour.
//
// The painting works like a painter would: a silhouette, then broad light and shade,
// then hundreds of short fur or feather strokes following the way the coat lies, then
// soft tufts breaking the outline, then the small sharp details (eyes, nose, claws).
// Everything is seeded, so the sheets look the same on every visit.

type Ctx = CanvasRenderingContext2D;
type P = [number, number];

/* --------------------------------------------------------------------------------- */
/* small helpers                                                                     */
/* --------------------------------------------------------------------------------- */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** isPointInPath takes device pixels; this takes points in the current drawing space. */
function inside(g: Ctx, path: Path2D, x: number, y: number) {
  const q = g.getTransform().transformPoint({ x, y });
  return g.isPointInPath(path, q.x, q.y);
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number) {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return `rgb(${(A[0] + (B[0] - A[0]) * t) | 0},${(A[1] + (B[1] - A[1]) * t) | 0},${(A[2] + (B[2] - A[2]) * t) | 0})`;
}
function rgba(hex: string, a: number) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
function shade(hex: string, k: number) {
  const [r, g, b] = hexRgb(hex);
  return `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`;
}

/** A smooth closed path through points (Catmull-Rom as cubic Béziers). */
function smoothClosed(pts: P[], tension = 1): Path2D {
  const p = new Path2D();
  const n = pts.length;
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const k = tension / 6;
    p.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k, p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]);
  }
  p.closePath();
  return p;
}

/** A limb: a smooth tapered shape along a polyline with a width at each joint. */
function limb(pts: P[], widths: number[]): Path2D {
  const L: P[] = [];
  const R: P[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const w = widths[i] / 2;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return smoothClosed([...L, ...R.reverse()], 0.9);
}

/** Two-bone IK: the joint between root and target, bending to one side. */
function ik(root: P, target: P, a: number, b: number, bend: number): P {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const ang = base + bend * Math.acos(Math.max(-1, Math.min(1, cosA)));
  return [root[0] + Math.cos(ang) * a, root[1] + Math.sin(ang) * a];
}

/**
 * Fur: short strokes inside a clip, each lying along the coat's flow at that spot and
 * coloured by a function of position (so light and markings carry through the strokes).
 */
function fur(
  g: Ctx,
  clip: Path2D,
  box: [number, number, number, number],
  n: number,
  flow: (x: number, y: number) => number,
  color: (x: number, y: number, r: number) => string,
  len: [number, number],
  width: [number, number],
  seed: number,
  alpha = 0.55,
) {
  const r = rng(seed);
  g.save();
  g.clip(clip);
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = box[0] + r() * (box[2] - box[0]);
    const y = box[1] + r() * (box[3] - box[1]);
    if (!inside(g, clip, x, y)) continue;
    const a = flow(x, y) + (r() - 0.5) * 0.35;
    const l = len[0] + r() * (len[1] - len[0]);
    g.strokeStyle = color(x, y, r());
    g.globalAlpha = alpha * (0.6 + r() * 0.4);
    g.lineWidth = width[0] + r() * (width[1] - width[0]);
    g.beginPath();
    g.moveTo(x, y);
    // a slight curl, like real hair
    const c = (r() - 0.5) * 0.5;
    g.quadraticCurveTo(x + Math.cos(a + c) * l * 0.5, y + Math.sin(a + c) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  g.restore();
  g.globalAlpha = 1;
}

/** Soft tufts that break a silhouette edge: short tapered strokes along a path, outward. */
function tufts(g: Ctx, pts: P[], color: (t: number) => string, n: number, len: number, seed: number, out = 1) {
  const r = rng(seed);
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const t = r();
    const f = t * (pts.length - 1);
    const k = Math.min(pts.length - 2, Math.floor(f));
    const u = f - k;
    const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u;
    const y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u;
    const tx = pts[k + 1][0] - pts[k][0];
    const ty = pts[k + 1][1] - pts[k][1];
    const tl = Math.hypot(tx, ty) || 1;
    // outward normal, leaning back along the edge (fur lies backward)
    const nx = (ty / tl) * out;
    const ny = (-tx / tl) * out;
    const l = len * (0.5 + r() * 0.7);
    g.strokeStyle = color(t);
    g.globalAlpha = 0.5 + r() * 0.35;
    g.lineWidth = 0.6 + r() * 0.9;
    g.beginPath();
    g.moveTo(x - nx * 2.5, y - ny * 2.5);
    g.quadraticCurveTo(x + nx * l * 0.4, y + ny * l * 0.4, x + nx * l * 0.75 - (tx / tl) * l * 0.45, y + ny * l * 0.75 - (ty / tl) * l * 0.45);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** Fill a clip region with a gradient. */
function wash(g: Ctx, clip: Path2D, grad: CanvasGradient | string, op: GlobalCompositeOperation = 'source-over', alpha = 1) {
  g.save();
  g.clip(clip);
  g.globalCompositeOperation = op;
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(-1000, -1000, 4000, 4000);
  g.restore();
}

function radial(g: Ctx, x: number, y: number, r: number, stops: [number, string][]) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  return gr;
}

/**
 * The rim mask: pixels of the painted row whose neighbours above and behind are empty,
 * softened. Written into the second row of the sheet.
 */
function rimRow(c: HTMLCanvasElement, w: number, h: number, frames: number, pad: number, reach: number) {
  const g = c.getContext('2d')!;
  const src = g.getImageData(0, 0, w * frames, h);
  const a = new Float32Array(w * frames * h);
  for (let i = 0; i < a.length; i++) a[i] = src.data[i * 4 + 3] / 255;
  const W = w * frames;
  const out = g.createImageData(W, h);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= h ? 0 : a[y * W + x]);
  const offs: P[] = [];
  for (let k = 1; k <= 3; k++) {
    const d = (reach * k) / 3;
    offs.push([0, -d], [-d * 0.7, -d * 0.7], [d * 0.7, -d * 0.7], [-d, 0], [d, 0]);
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < W; x++) {
      const self = a[y * W + x];
      if (self < 0.05) continue;
      let open = 0;
      let wsum = 0;
      for (let i = 0; i < offs.length; i++) {
        const [ox, oy] = offs[i];
        // looking up counts most; sideways a little
        const wgt = oy < 0 ? 1 : 0.35;
        open += (1 - at(Math.round(x + ox), Math.round(y + oy))) * wgt;
        wsum += wgt;
      }
      const v = Math.min(1, (open / wsum) * 1.6) * self;
      const o = (y * W + x) * 4;
      out.data[o] = out.data[o + 1] = out.data[o + 2] = (v * 255) | 0;
      out.data[o + 3] = 255;
    }
  }
  // soften a touch
  const tmp = document.createElement('canvas');
  tmp.width = W;
  tmp.height = h;
  tmp.getContext('2d')!.putImageData(out, 0, 0);
  g.save();
  g.fillStyle = '#000';
  g.fillRect(0, h, W, h + pad);
  g.filter = 'blur(1.2px)';
  g.drawImage(tmp, 0, h + pad);
  g.restore();
}

/* --------------------------------------------------------------------------------- */
/* Fox                                                                               */
/* --------------------------------------------------------------------------------- */

export const FOX_FRAMES = 8; // 6 trot, 1 alert with a forepaw raised, 1 looking at you
export const FOX_W = 512;
export const FOX_H = 320;
export const FOX_PAD = 24;
const FS = FOX_W / 320; // painted in a 320 x 200 design space

const RUST = '#c4581f';
const RUST_DK = '#8e3a14';
const RUST_LT = '#e48a49';
const GINGER = '#f0a463';
const CREAM = '#f4eadb';
const CREAM_SH = '#c9b9a4';
const SOOT = '#1f1612';
const SOOT_LT = '#4a3a33';

/** Where a foot is in a trot cycle: stance moves it back along the ground, swing lifts it forward. */
function footAt(phase: number, hipX: number, stride: number, lift: number, ground: number): P {
  const p = ((phase % 1) + 1) % 1;
  if (p < 0.56) {
    const u = p / 0.56;
    return [hipX + stride * (0.5 - u), ground];
  }
  const u = (p - 0.56) / 0.44;
  const s = u * u * (3 - 2 * u);
  return [hipX + stride * (-0.5 + s), ground - lift * Math.sin(Math.PI * u) * (0.7 + 0.3 * (1 - u))];
}

function foxFrame(g: Ctx, f: number) {
  const stand = f >= 6;
  const look = f === 7;
  const ph = f / 6; // 0..1 through the trot
  const GROUND = 188;
  const bob = stand ? 0 : -Math.abs(Math.cos(ph * Math.PI * 2)) * 2.4 + 1.2;
  const seed = 101 + f * 7;

  g.lineJoin = 'round';
  g.lineCap = 'round';

  // ------------------------------------------------------------------ legs
  const shoulder: P = [212, 102 + bob];
  const hip: P = [116, 98 + bob];

  const frontLeg = (phase: number, near: boolean, raised = false) => {
    let foot = stand ? ([shoulder[0] + 4, GROUND] as P) : footAt(phase, shoulder[0] + 6, 46, 20, GROUND);
    if (raised) foot = [shoulder[0] + 16, GROUND - 34];
    const wrist: P = raised ? [foot[0] - 2, foot[1] - 2] : [foot[0] - 3, foot[1] - 13];
    const elbow = raised ? ([shoulder[0] + 2, shoulder[1] + 34] as P) : ik(shoulder, wrist, 42, 40, -1);
    const pts: P[] = raised
      ? [shoulder, elbow, [elbow[0] + 12, elbow[1] + 8], [elbow[0] + 22, elbow[1] + 6]]
      : [shoulder, elbow, wrist, [foot[0] + 4, foot[1] - 2]];
    return { path: limb(pts, [26, 14, 9.5, 9]), pts, foot: raised ? pts[3] : ([foot[0] + 4, foot[1]] as P), near, raised };
  };
  const hindLeg = (phase: number, near: boolean) => {
    const foot = stand ? ([hip[0] - 2, GROUND] as P) : footAt(phase, hip[0] - 2, 48, 18, GROUND);
    const hock: P = [foot[0] - 11, foot[1] - 28];
    const knee = ik(hip, hock, 38, 40, 1);
    const pts: P[] = [hip, knee, hock, [foot[0] + 4, foot[1] - 2]];
    return { path: limb(pts, [34, 16, 10, 9]), pts, foot: [foot[0] + 4, foot[1]] as P, near, raised: false };
  };

  const paintLeg = (L: ReturnType<typeof frontLeg>, front: boolean) => {
    const k = L.near ? 1 : 0.62;
    const [top, , low] = L.pts;
    const gr = g.createLinearGradient(top[0], top[1], L.foot[0], L.foot[1]);
    gr.addColorStop(0, shade(RUST, k));
    gr.addColorStop(front ? 0.38 : 0.5, shade(RUST_DK, k));
    gr.addColorStop(front ? 0.55 : 0.66, shade(SOOT_LT, k));
    gr.addColorStop(1, shade(SOOT, k));
    g.fillStyle = gr;
    g.fill(L.path);
    // a soft light down the front edge of the leg, and fur strokes
    wash(g, L.path, radial(g, top[0] + 6, top[1] + 8, 40, [[0, rgba(GINGER, 0.35 * k)], [1, rgba(GINGER, 0)]]));
    fur(
      g,
      L.path,
      [Math.min(top[0], low[0], L.foot[0]) - 20, top[1] - 5, Math.max(top[0], low[0], L.foot[0]) + 20, L.foot[1] + 4],
      260,
      () => Math.PI / 2 + 0.15,
      (x, y, r) => (y > low[1] - 18 ? shade(r > 0.5 ? SOOT_LT : SOOT, k) : shade(r > 0.5 ? RUST_LT : RUST_DK, k)),
      [3, 6],
      [0.7, 1.3],
      seed + (front ? 3 : 5) + (L.near ? 11 : 0),
      0.5,
    );
    // paw, with a little gleam of claws
    g.fillStyle = shade(SOOT, k);
    g.beginPath();
    if (L.raised) {
      g.ellipse(L.foot[0], L.foot[1] + 2, 6.5, 4.5, 0.9, 0, Math.PI * 2);
    } else {
      g.ellipse(L.foot[0] + 1, L.foot[1] - 3, 7.5, 4.2, 0, 0, Math.PI * 2);
    }
    g.fill();
    if (!L.raised && L.near) {
      g.strokeStyle = 'rgba(210,200,190,.45)';
      g.lineWidth = 0.8;
      for (const d of [3, 6]) {
        g.beginPath();
        g.moveTo(L.foot[0] + d + 1, L.foot[1] - 1.5);
        g.lineTo(L.foot[0] + d + 3, L.foot[1] - 0.2);
        g.stroke();
      }
    }
  };

  // diagonal pairs: near-front with far-hind, far-front with near-hind
  const nf = frontLeg(ph, true, stand);
  const ff = frontLeg(ph + 0.5, false);
  const nh = hindLeg(ph + 0.5, true);
  const fh = hindLeg(ph, false);

  paintLeg(ff, true);
  paintLeg(fh, false);
  paintLeg(nh, false);
  paintLeg(nf, true);

  // ------------------------------------------------------------------ tail (the brush)
  const sw = stand ? -4 : Math.sin(ph * Math.PI * 2) * 4;
  const spine: P[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    // from the rump, out and gently down, the tip lifting a little
    spine.push([106 - t * 86, 94 + bob * (1 - t) + 50 * t - 14 * t * t + sw * t * t - (stand ? t * t * 10 : 0)]);
  }
  const radiusAt = (t: number) => 4 + 13 * Math.sin(Math.min(1, t * 0.95 + 0.06) * Math.PI) ** 0.7 + (t > 0.92 ? -(t - 0.92) * 20 : 0);
  const tailTop: P[] = [];
  const tailBot: P[] = [];
  for (let i = 0; i < spine.length; i++) {
    const a = spine[Math.max(0, i - 1)];
    const b = spine[Math.min(spine.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const r = radiusAt(i / 16);
    tailTop.push([spine[i][0] + (dy / l) * r, spine[i][1] - (dx / l) * r]);
    tailBot.push([spine[i][0] - (dy / l) * r, spine[i][1] + (dx / l) * r]);
  }
  const tip = spine[16];
  const tailPath = smoothClosed([...tailTop, [tip[0] - 6, tip[1] + 1], ...tailBot.reverse()], 0.8);
  const tg = g.createLinearGradient(106, 0, 20, 0);
  tg.addColorStop(0, RUST);
  tg.addColorStop(0.55, '#b5501f');
  tg.addColorStop(0.8, '#6b3a24');
  tg.addColorStop(0.9, '#e9dccb');
  tg.addColorStop(1, '#fbf5ec');
  g.fillStyle = tg;
  g.fill(tailPath);
  // shade the underside, light the top
  const tsh = g.createLinearGradient(spine[8][0] + 8, spine[8][1] - 14, spine[8][0] - 8, spine[8][1] + 14);
  tsh.addColorStop(0, rgba(GINGER, 0.35));
  tsh.addColorStop(0.5, 'rgba(0,0,0,0)');
  tsh.addColorStop(1, 'rgba(40,16,6,.45)');
  wash(g, tailPath, tsh);
  const tailT = (x: number) => Math.max(0, Math.min(1, (106 - x) / 86));
  fur(
    g,
    tailPath,
    [0, 80, 116, 160],
    900,
    (x) => Math.PI + Math.atan2(spine[Math.min(15, Math.floor(tailT(x) * 16)) + 1][1] - spine[Math.floor(tailT(x) * 16)][1], -6) * 0.4 + 0.2,
    (x, y, r) => {
      const t = tailT(x);
      if (t > 0.9) return r > 0.3 ? '#fffaf2' : '#ddd0bf';
      if (t > 0.78) return r > 0.5 ? '#3b2a22' : '#7a4a30';
      return r > 0.82 ? '#3a2a24' : r > 0.4 ? mix(RUST_LT, RUST, t) : RUST_DK;
    },
    [6, 13],
    [0.9, 1.8],
    seed + 21,
    0.6,
  );
  tufts(g, tailTop, (t) => (t > 0.9 ? '#fbf3e8' : t > 0.78 ? '#4a3328' : '#c46a32'), 90, 6, seed + 22, 1);
  tufts(g, [...tailBot].reverse(), (t) => (t > 0.9 ? '#efe4d4' : t > 0.78 ? '#3a281f' : '#a24d1d'), 70, 5, seed + 23, -1);

  // ------------------------------------------------------------------ body and neck
  const hx = stand ? 262 : 258;
  const hy = (stand ? 50 : 64) + bob * 0.6;
  const bodyPts: P[] = [
    [96, 101 + bob],
    [99, 86 + bob],
    [110, 76 + bob],
    [130, 72 + bob],
    [162, 73 + bob],
    [196, 70 + bob],
    [216, 66 + bob],
    [hx - 20, hy + 2],
    [hx - 6, hy - 8],
    [hx + 10, hy + 6],
    [hx + 6, hy + 22],
    [244, 96 + bob],
    [236, 114 + bob],
    [214, 122 + bob],
    [186, 116 + bob],
    [160, 115 + bob],
    [134, 118 + bob],
    [108, 114 + bob],
  ];
  const body = smoothClosed(bodyPts, 1);
  const bg = g.createLinearGradient(0, 64 + bob, 0, 124 + bob);
  bg.addColorStop(0, '#9b4118');
  bg.addColorStop(0.3, RUST);
  bg.addColorStop(0.75, RUST_LT);
  bg.addColorStop(1, '#e9a978');
  g.fillStyle = bg;
  g.fill(body);
  // the darker saddle along the back, a grizzle of grey-tipped guard hairs
  wash(g, body, (() => {
    const s = g.createLinearGradient(0, 64 + bob, 0, 92 + bob);
    s.addColorStop(0, 'rgba(60,30,20,.45)');
    s.addColorStop(1, 'rgba(60,30,20,0)');
    return s;
  })());
  // shoulder and haunch catch the light; the flank between them dips into shade
  wash(g, body, radial(g, 212, 90 + bob, 30, [[0, rgba(GINGER, 0.45)], [1, rgba(GINGER, 0)]]));
  wash(g, body, radial(g, 124, 90 + bob, 26, [[0, rgba(GINGER, 0.38)], [1, rgba(GINGER, 0)]]));
  // the haunch's lower edge and the elbow sit in soft shade
  wash(g, body, radial(g, 128, 118 + bob, 18, [[0, 'rgba(70,24,8,.35)'], [1, 'rgba(70,24,8,0)']]));
  wash(g, body, radial(g, 206, 118 + bob, 14, [[0, 'rgba(70,24,8,.3)'], [1, 'rgba(70,24,8,0)']]));
  wash(g, body, radial(g, 168, 108 + bob, 36, [[0, 'rgba(70,24,8,.28)'], [1, 'rgba(70,24,8,0)']]));
  // white throat and chest bib, and the pale belly
  const bib = new Path2D();
  bib.moveTo(hx + 8, hy + 10);
  bib.bezierCurveTo(hx + 4, hy + 30, 248, 96 + bob, 240, 112 + bob);
  bib.bezierCurveTo(232, 122 + bob, 216, 124 + bob, 210, 118 + bob);
  bib.bezierCurveTo(222, 110 + bob, 230, 96 + bob, hx - 10, hy + 16);
  bib.closePath();
  g.save();
  g.clip(body);
  const bibg = g.createLinearGradient(hx - 10, hy, 220, 122 + bob);
  bibg.addColorStop(0, CREAM);
  bibg.addColorStop(1, CREAM_SH);
  g.fillStyle = bibg;
  g.filter = 'blur(1.5px)';
  g.fill(bib);
  g.filter = 'none';
  g.fillStyle = rgba(CREAM_SH, 0.55);
  g.filter = 'blur(2px)';
  g.beginPath();
  g.ellipse(166, 120 + bob, 44, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.filter = 'none';
  g.restore();
  // the coat: strokes flowing back along the body, curving down the shoulder and haunch
  fur(
    g,
    body,
    [94, 40, 280, 126 + bob],
    2600,
    (x, y) => {
      if (x > 220) return Math.PI * 0.55 + (y - hy) * 0.012; // neck: downward and back
      const down = (y - (72 + bob)) / 50;
      return Math.PI - 0.12 + down * 0.5;
    },
    (x, y, r) => {
      const inBib = inside(g, bib, x, y);
      if (inBib) return r > 0.5 ? '#fffaf1' : '#d6c6b0';
      const t = (y - (66 + bob)) / 56;
      if (t < 0.25 && r > 0.75) return '#5b4038'; // dark-tipped guard hairs on the back
      if (r > 0.92) return '#f7c08a';
      return r > 0.45 ? mix(RUST, RUST_LT, Math.max(0, t)) : mix(RUST_DK, RUST, Math.max(0, t));
    },
    [4, 8],
    [0.7, 1.3],
    seed + 31,
    0.55,
  );
  // tufts along the back, chest ruff and belly fringe
  tufts(g, [[106, 80 + bob], [128, 72 + bob], [162, 73 + bob], [196, 70 + bob], [216, 66 + bob]], () => '#a9481a', 70, 3.5, seed + 41, 1);
  tufts(g, [[244, 98 + bob], [238, 112 + bob], [222, 121 + bob]], () => '#efe3d2', 30, 4.5, seed + 42, -1);
  tufts(g, [[208, 120 + bob], [186, 116 + bob], [160, 115 + bob], [134, 118 + bob]], () => '#9a5a38', 18, 2.5, seed + 43, -1);
  // blend the root of the brush into the rump: strokes flowing back across the join
  fur(g, tailPath, [80, 80, 112, 125], 260, () => Math.PI + 0.5, (x, y, r) => (r > 0.5 ? RUST : '#a9481a'), [6, 10], [0.9, 1.5], seed + 44, 0.7);
  g.save();
  g.clip(body);
  fur(g, tailPath, [92, 80, 116, 125], 160, () => Math.PI + 0.45, (x, y, r) => (r > 0.5 ? RUST : RUST_LT), [5, 9], [0.8, 1.4], seed + 45, 0.5);
  g.restore();

  // ------------------------------------------------------------------ head
  g.save();
  g.translate(hx, hy);
  g.scale(1.1, 1.1);
  if (look) foxFaceFront(g, seed);
  else foxFaceProfile(g, seed, stand);
  g.restore();
}

function foxFaceProfile(g: Ctx, seed: number, alert: boolean) {
  // far ear, a sliver behind
  const farEar = smoothClosed([[-2, -6], [2, -30], [10, -5]], 0.6);
  g.fillStyle = '#2a1d18';
  g.fill(farEar);
  // skull and muzzle
  const head = smoothClosed(
    [
      [-18, 4],
      [-14, -10],
      [-2, -14],
      [12, -9],
      [24, -1],
      [38, 6],
      [40, 10],
      [34, 13],
      [20, 15],
      [6, 18],
      [-10, 17],
    ],
    1,
  );
  const hg = g.createLinearGradient(0, -14, 0, 18);
  hg.addColorStop(0, '#a84a1a');
  hg.addColorStop(0.5, RUST);
  hg.addColorStop(1, RUST_LT);
  g.fillStyle = hg;
  g.fill(head);
  // white upper lip and cheek, sweeping back to the jaw ruff
  const cheek = new Path2D();
  cheek.moveTo(38, 10);
  cheek.bezierCurveTo(28, 9, 14, 8, 2, 8);
  cheek.bezierCurveTo(-8, 8, -16, 12, -20, 20);
  cheek.bezierCurveTo(-8, 22, 10, 19, 22, 16);
  cheek.bezierCurveTo(30, 14, 36, 13, 38, 10);
  g.save();
  g.clip(head);
  g.fillStyle = CREAM;
  g.filter = 'blur(0.8px)';
  g.fill(cheek);
  g.filter = 'none';
  g.restore();
  g.fillStyle = CREAM;
  g.fill(cheek);
  fur(
    g,
    head,
    [-20, -16, 42, 20],
    700,
    (x) => (x > 14 ? Math.PI * 0.98 : Math.PI * 0.9),
    (x, y, r) => (inside(g, cheek, x, y) ? (r > 0.5 ? '#fffaf2' : '#ddcfbd') : r > 0.85 ? '#f0a768' : r > 0.4 ? RUST : '#9c4419'),
    [2.5, 5],
    [0.6, 1.1],
    seed + 61,
    0.5,
  );
  // cheek ruff tufts
  tufts(g, [[2, 14], [-8, 18], [-20, 20]], () => '#f3ebdf', 22, 6, seed + 62, -1);
  // dark lip line and nose
  g.strokeStyle = SOOT;
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(39, 10.5);
  g.quadraticCurveTo(30, 12.5, 20, 12);
  g.stroke();
  g.fillStyle = '#120c0a';
  g.beginPath();
  g.ellipse(39, 8.4, 3.4, 2.8, 0.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.beginPath();
  g.ellipse(38.4, 7.2, 1.1, 0.6, 0.2, 0, Math.PI * 2);
  g.fill();
  // the dark tear line from eye toward the muzzle
  g.strokeStyle = 'rgba(40,20,12,.55)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(10, 1);
  g.quadraticCurveTo(18, 4, 26, 6);
  g.stroke();
  // eye: almond, amber, with a slit pupil and a catchlight
  g.save();
  g.translate(8, -1);
  g.rotate(0.22);
  g.fillStyle = '#1a0f0a';
  g.beginPath();
  g.ellipse(0, 0, 4.4, 2.6, 0, 0, Math.PI * 2);
  g.fill();
  const iris = g.createRadialGradient(0.4, 0, 0.3, 0, 0, 3);
  iris.addColorStop(0, '#f6c450');
  iris.addColorStop(1, '#b46a14');
  g.fillStyle = iris;
  g.beginPath();
  g.ellipse(0.4, 0, 3.2, 2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#0b0605';
  g.beginPath();
  g.ellipse(0.6, 0, 0.8, 1.8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.beginPath();
  g.arc(1.6, -0.8, 0.7, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // whiskers
  g.strokeStyle = 'rgba(240,232,220,.45)';
  g.lineWidth = 0.4;
  for (const [dx, dy] of [[16, -3], [18, 1], [14, 4]]) {
    g.beginPath();
    g.moveTo(30, 10);
    g.quadraticCurveTo(30 + dx * 0.5, 10 + dy * 0.6, 30 + dx, 10 + dy);
    g.stroke();
  }
  // near ear: tall, black-backed, cream fur inside the front edge
  const tilt = alert ? -0.08 : 0.08;
  g.save();
  g.translate(-6, -8);
  g.rotate(tilt);
  const ear = smoothClosed([[-8, 2], [-6, -14], [-2, -27], [2, -14], [8, 1]], 0.7);
  const eg = g.createLinearGradient(0, -27, 0, 2);
  eg.addColorStop(0, '#120c0a');
  eg.addColorStop(0.55, '#2d1e18');
  eg.addColorStop(1, '#8a3a16');
  g.fillStyle = eg;
  g.fill(ear);
  g.strokeStyle = 'rgba(236,224,206,.75)';
  g.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const y = -2 - i * 2.6;
    g.beginPath();
    g.moveTo(5 - i * 0.55, y);
    g.lineTo(1 - i * 0.4, y - 4);
    g.stroke();
  }
  g.restore();
  tufts(g, [[-14, -10], [-2, -14], [12, -9]], () => '#b24f1c', 18, 3, seed + 63, 1);
}

function foxFaceFront(g: Ctx, seed: number) {
  // turned toward the walker: a broad triangular mask, cheeks flaring white
  g.save();
  g.translate(2, 2);
  // ears first, behind the head
  for (const sx of [-1, 1]) {
    g.save();
    g.translate(sx * 10, -6);
    g.rotate(sx * 0.32);
    const ear = smoothClosed([[-7, 2], [-4, -14], [0, -26], [4, -14], [7, 2]], 0.7);
    const eg = g.createLinearGradient(0, -26, 0, 2);
    eg.addColorStop(0, '#120c0a');
    eg.addColorStop(1, '#3a261c');
    g.fillStyle = eg;
    g.fill(ear);
    const inner = smoothClosed([[-4, 0], [0, -18], [4, 0]], 0.7);
    g.fillStyle = '#e8dccb';
    g.fill(inner);
    g.strokeStyle = 'rgba(255,250,240,.8)';
    g.lineWidth = 0.7;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo((i - 2.5) * 1.3, 0);
      g.lineTo((i - 2.5) * 0.6, -10 - (i % 2) * 3);
      g.stroke();
    }
    g.restore();
  }
  const face = smoothClosed(
    [
      [-20, 0],
      [-14, -11],
      [0, -14],
      [14, -11],
      [20, 0],
      [22, 12],
      [10, 18],
      [0, 26],
      [-10, 18],
      [-22, 12],
    ],
    1,
  );
  const fg = g.createLinearGradient(0, -14, 0, 26);
  fg.addColorStop(0, '#a64a1a');
  fg.addColorStop(0.5, RUST);
  fg.addColorStop(1, RUST_LT);
  g.fillStyle = fg;
  g.fill(face);
  // white cheeks and muzzle sides
  const cheeks = new Path2D();
  for (const sx of [-1, 1]) {
    cheeks.moveTo(sx * 2, 12);
    cheeks.bezierCurveTo(sx * 8, 6, sx * 18, 6, sx * 25, 13);
    cheeks.bezierCurveTo(sx * 18, 20, sx * 8, 22, sx * 2, 24);
    cheeks.closePath();
  }
  g.fillStyle = CREAM;
  g.fill(cheeks);
  fur(
    g,
    face,
    [-24, -16, 26, 28],
    500,
    (x, y) => Math.atan2(y + 20, x) + Math.PI * 0.0,
    (x, y, r) => (inside(g, cheeks, x, y) ? (r > 0.5 ? '#fffaf2' : '#ddcfbd') : r > 0.8 ? '#f2aa6c' : r > 0.4 ? RUST : '#9c4419'),
    [2.5, 4.5],
    [0.6, 1.1],
    seed + 71,
    0.5,
  );
  tufts(g, [[-22, 12], [-14, 20], [-6, 24]], () => '#f3ebdf', 14, 5, seed + 72, -1);
  tufts(g, [[6, 24], [14, 20], [22, 12]], () => '#f3ebdf', 14, 5, seed + 73, -1);
  // muzzle bridge, darker down the middle
  g.fillStyle = 'rgba(120,48,16,.35)';
  g.beginPath();
  g.moveTo(-4, 4);
  g.lineTo(4, 4);
  g.lineTo(1.6, 21);
  g.lineTo(-1.6, 21);
  g.closePath();
  g.fill();
  // eyes: amber, tilted, each with a dark tear line
  for (const sx of [-1, 1]) {
    g.save();
    g.translate(sx * 7.5, 1.5);
    g.rotate(sx * 0.3);
    g.fillStyle = '#1a0f0a';
    g.beginPath();
    g.ellipse(0, 0, 4, 2.6, 0, 0, Math.PI * 2);
    g.fill();
    const iris = g.createRadialGradient(0, 0, 0.3, 0, 0, 2.8);
    iris.addColorStop(0, '#f8cc5a');
    iris.addColorStop(1, '#b06414');
    g.fillStyle = iris;
    g.beginPath();
    g.ellipse(0, 0, 2.9, 2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#0b0605';
    g.beginPath();
    g.ellipse(0, 0, 0.75, 1.7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath();
    g.arc(-sx * 0.9 + 0.6, -0.8, 0.65, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(40,18,10,.5)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(sx * 5, 4);
    g.quadraticCurveTo(sx * 4, 9, sx * 2.6, 14);
    g.stroke();
  }
  // nose and mouth
  g.fillStyle = '#120c0a';
  g.beginPath();
  g.ellipse(0, 22.5, 3.6, 2.8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.5)';
  g.beginPath();
  g.ellipse(-0.8, 21.4, 1.2, 0.6, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = SOOT;
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(0, 25);
  g.lineTo(0, 27);
  g.moveTo(-3, 28);
  g.quadraticCurveTo(0, 27, 3, 28);
  g.stroke();
  g.restore();
}

export function paintFoxSheet(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FOX_W * FOX_FRAMES;
  c.height = FOX_H * 2 + FOX_PAD;
  const g = c.getContext('2d')!;
  for (let f = 0; f < FOX_FRAMES; f++) {
    g.save();
    g.beginPath();
    g.rect(f * FOX_W, 0, FOX_W, FOX_H);
    g.clip();
    g.translate(f * FOX_W, 0);
    g.scale(FS, FS);
    foxFrame(g, f);
    g.restore();
  }
  rimRow(c, FOX_W, FOX_H, FOX_FRAMES, FOX_PAD, 7);
  return c;
}

/* --------------------------------------------------------------------------------- */
/* Blue jay                                                                          */
/* --------------------------------------------------------------------------------- */

// 8 frames through the wingbeat, 1 gliding, then on the ground: standing alert, pecking
// at an acorn, and standing with the acorn in its bill. Laid out 6 across, 2 down.
export const BIRD_FRAMES = 12;
export const BIRD_COLS = 6;
export const BIRD_ROWS = 2;
export const BIRD_W = 384;
export const BIRD_H = 288;
export const BIRD_PAD = 24;
/** Where the feet touch the ground in the perched frames, as a fraction of the frame height from the bottom. */
export const BIRD_FEET_V = 1 - 184 / 192;
const BS = BIRD_W / 256; // painted in a 256 x 192 design space

const JAY = '#4f86d8'; // the soft lavender blue of the back
const JAY_DK = '#2c5aa6';
const JAY_LT = '#a6c8f0';
const WING = '#3b82dc'; // the vivid blue of wings and tail
const INK = '#0e1420';
const SNOW = '#f6f7f8';
const UNDER = '#e6e4e0';
const UNDER_SH = '#aaa7a6';

type FeatherOpts = { bars?: number; tip?: number; edge?: number; sheen?: boolean };

/** A single feather: a long blade from base to end, rounded at the tip, barred in black, white-tipped. */
function feather(g: Ctx, base: P, end: P, w: number, cols: [string, string, string], k: number, o: FeatherOpts = {}) {
  const { bars = 0, tip = 0, edge = 0.55, sheen = true } = o;
  const dx = end[0] - base[0];
  const dy = end[1] - base[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  const p = new Path2D();
  p.moveTo(base[0] + nx * w * 0.35, base[1] + ny * w * 0.35);
  p.bezierCurveTo(base[0] + dx * 0.5 + nx * w, base[1] + dy * 0.5 + ny * w, end[0] + nx * w * 0.8 - (dx / l) * w * 0.4, end[1] + ny * w * 0.8 - (dy / l) * w * 0.4, end[0], end[1]);
  p.bezierCurveTo(end[0] - nx * w * 0.6 - (dx / l) * w * 0.4, end[1] - ny * w * 0.6 - (dy / l) * w * 0.4, base[0] + dx * 0.5 - nx * w * 0.7, base[1] + dy * 0.5 - ny * w * 0.7, base[0] - nx * w * 0.35, base[1] - ny * w * 0.35);
  p.closePath();
  const fg = g.createLinearGradient(base[0], base[1], end[0], end[1]);
  fg.addColorStop(0, shade(cols[0], k));
  fg.addColorStop(0.55, shade(cols[1], k));
  fg.addColorStop(1, shade(cols[2], k));
  g.fillStyle = fg;
  g.fill(p);
  if (bars || tip) {
    g.save();
    g.clip(p);
    g.lineCap = 'butt';
    // narrow black bars across the outer half of the feather
    for (let i = 0; i < bars; i++) {
      const t = 0.35 + ((i + 0.5) / bars) * (0.6 - tip * 0.6);
      const cx = base[0] + dx * t;
      const cy = base[1] + dy * t;
      g.strokeStyle = `rgba(10,14,24,${0.75 * k})`;
      g.lineWidth = Math.max(0.9, l * 0.022);
      g.beginPath();
      g.moveTo(cx - nx * w * 1.2 + (dx / l) * w * 0.3, cy - ny * w * 1.2 + (dy / l) * w * 0.3);
      g.lineTo(cx + nx * w * 1.2 - (dx / l) * w * 0.3, cy + ny * w * 1.2 - (dy / l) * w * 0.3);
      g.stroke();
    }
    if (tip) {
      // a black band, then a clean white tip
      const t0 = 1 - tip;
      const bx = base[0] + dx * (t0 - 0.06);
      const by = base[1] + dy * (t0 - 0.06);
      g.strokeStyle = `rgba(10,14,24,${0.85 * k})`;
      g.lineWidth = l * 0.06;
      g.beginPath();
      g.moveTo(bx - nx * w * 1.3, by - ny * w * 1.3);
      g.lineTo(bx + nx * w * 1.3, by + ny * w * 1.3);
      g.stroke();
      g.fillStyle = shade(SNOW, Math.min(1, k * 1.05));
      g.beginPath();
      const tx = base[0] + dx * t0;
      const ty = base[1] + dy * t0;
      g.moveTo(tx - nx * w * 2, ty - ny * w * 2);
      g.lineTo(tx + nx * w * 2, ty + ny * w * 2);
      g.lineTo(end[0] + nx * w * 2 + dx * 0.2, end[1] + ny * w * 2 + dy * 0.2);
      g.lineTo(end[0] - nx * w * 2 + dx * 0.2, end[1] - ny * w * 2 + dy * 0.2);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  g.strokeStyle = `rgba(6,12,28,${edge * k})`;
  g.lineWidth = 0.6;
  g.stroke(p);
  if (sheen) {
    g.strokeStyle = `rgba(210,232,255,${0.3 * k})`;
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(base[0], base[1]);
    g.lineTo(base[0] + dx * 0.9, base[1] + dy * 0.9);
    g.stroke();
  }
}

/**
 * One open wing seen from the side. The leading edge runs from the shoulder to the wrist
 * and out to the tip; the flight feathers hang behind it, broad near the body
 * (secondaries, barred and white-tipped) and long toward the tip (primaries, darkening to
 * black), with rows of coverts over their bases.
 */
function jayWing(g: Ctx, sx: number, sy: number, ang: number, len: number, spread: number, k: number) {
  const ux = -Math.cos(ang);
  const uy = -Math.sin(ang);
  let bx = -uy;
  let by = ux;
  if (bx > 0.15 || (Math.abs(bx) <= 0.15 && by < 0)) {
    bx = -bx;
    by = -by;
  }
  const wrist: P = [sx + ux * len * 0.36, sy + uy * len * 0.36];
  const tip: P = [sx + ux * len, sy + uy * len];
  const lead = (t: number): P =>
    t < 0.36
      ? [sx + (wrist[0] - sx) * (t / 0.36), sy + (wrist[1] - sy) * (t / 0.36) - Math.sin((t / 0.36) * Math.PI) * 2]
      : [wrist[0] + (tip[0] - wrist[0]) * ((t - 0.36) / 0.64), wrist[1] + (tip[1] - wrist[1]) * ((t - 0.36) / 0.64)];
  const chord = (t: number) => (t < 0.36 ? 38 - 22 * t : 30 * Math.pow(1 - (t - 0.36) / 0.64, 0.75) + 4);
  for (let i = 0; i < 8; i++) {
    const t = 0.04 + (i / 8) * 0.34;
    const base = lead(t);
    const c = chord(t);
    const end: P = [base[0] + bx * c + ux * 3, base[1] + by * c + uy * 3];
    feather(g, base, end, 6.6, [WING, '#2f6cc4', '#2a5fb0'], k, { bars: 4, tip: 0.2 });
  }
  for (let i = 0; i < 9; i++) {
    const t = 0.38 + (i / 8) * 0.62;
    const base: P = [wrist[0] + (lead(t)[0] - wrist[0]) * 0.35, wrist[1] + (lead(t)[1] - wrist[1]) * 0.35];
    const c = chord(t);
    const reach = lead(Math.min(1, t + 0.08));
    const fan = 0.55 + spread * 0.25;
    const end: P = [reach[0] + bx * c * fan + ux * (3 + i * 0.8), reach[1] + by * c * fan + uy * (3 + i * 0.8)];
    feather(g, base, end, 6.2 - i * 0.35, [WING, JAY_DK, INK], k, { bars: i < 4 ? 2 : 0 });
  }
  for (let row = 2; row >= 0; row--) {
    const n = 9 - row * 2;
    for (let i = 0; i < n; i++) {
      const t = 0.03 + ((i + 0.5) / n) * (0.62 - row * 0.12);
      const base = lead(t);
      const c = chord(t) * (0.3 + row * 0.16);
      const end: P = [base[0] + bx * c + ux * 2, base[1] + by * c + uy * 2];
      feather(g, base, end, 4.8 - row * 0.6, row === 0 ? [JAY_LT, JAY, '#4f86d2'] : [WING, '#3474cc', JAY_DK], k, {
        bars: row === 2 ? 2 : 0,
        edge: 0.4,
        sheen: row === 0,
      });
    }
  }
  g.strokeStyle = shade(JAY_LT, k);
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  const p0 = lead(0.02);
  g.moveTo(p0[0], p0[1]);
  for (let t = 0.06; t <= 0.5; t += 0.04) {
    const q = lead(t);
    g.lineTo(q[0], q[1]);
  }
  g.stroke();
}

/** The wing folded along the side: barred secondaries with white tips over the dark primaries. */
function jayWingFolded(g: Ctx, shoulder: P, tipEnd: P, k: number) {
  const dx = tipEnd[0] - shoulder[0];
  const dy = tipEnd[1] - shoulder[1];
  const l = Math.hypot(dx, dy);
  const nx = -dy / l;
  const ny = dx / l;
  // primaries, longest, underneath
  for (let i = 0; i < 5; i++) {
    const base: P = [shoulder[0] + dx * 0.2 + nx * (2 + i), shoulder[1] + dy * 0.2 + ny * (2 + i)];
    const end: P = [tipEnd[0] - dx * i * 0.03 + nx * i * 0.8, tipEnd[1] - dy * i * 0.03 + ny * i * 0.8];
    feather(g, base, end, 5, [WING, JAY_DK, INK], k, { edge: 0.6 });
  }
  // secondaries, barred, white tips making the bold white wing patch
  for (let i = 0; i < 6; i++) {
    const base: P = [shoulder[0] + dx * (0.02 + i * 0.03) + nx * (-2 + i * 1.6), shoulder[1] + dy * (0.02 + i * 0.03) + ny * (-2 + i * 1.6)];
    const end: P = [shoulder[0] + dx * (0.66 - i * 0.02) + nx * (3 + i * 1.8), shoulder[1] + dy * (0.66 - i * 0.02) + ny * (3 + i * 1.8)];
    feather(g, base, end, 6.5, [WING, '#2f6cc4', '#2a5fb0'], k, { bars: 4, tip: 0.18 });
  }
  // coverts at the shoulder
  for (let i = 0; i < 6; i++) {
    const base: P = [shoulder[0] + nx * (i * 1.6 - 3), shoulder[1] + ny * (i * 1.6 - 3)];
    const end: P = [base[0] + dx * 0.24, base[1] + dy * 0.24];
    feather(g, base, end, 4.2, [JAY_LT, JAY, WING], k, { bars: 1, edge: 0.35 });
  }
}

/** The head, facing right, centred at the origin: crest, white face, black bridle and necklace, strong black bill. */
function jayHead(g: Ctx, crest: number, acorn: boolean, k = 1) {
  // crest: 0 laid flat (in flight) .. 1 fully raised
  const ct: P = [-12 - 14 * (1 - crest), -14 - 18 * crest];
  const crestPath = smoothClosed(
    [
      [-4, -12],
      [ct[0] + 4, ct[1] + 4],
      ct,
      [ct[0] - 1, ct[1] + 6],
      [-14, -6],
    ],
    0.7,
  );
  const cg = g.createLinearGradient(0, ct[1], 0, -6);
  cg.addColorStop(0, shade(JAY_DK, k));
  cg.addColorStop(1, shade(JAY, k));
  g.fillStyle = cg;
  g.fill(crestPath);
  g.strokeStyle = `rgba(190,220,255,${0.4 * k})`;
  g.lineWidth = 0.7;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(-6 - i * 1.6, -9 - i * 0.4);
    g.lineTo(ct[0] + 3 - i * 0.6, ct[1] + 3 + i * 1.1);
    g.stroke();
  }
  // skull
  const head = new Path2D();
  head.ellipse(0, 0, 14.5, 13, 0, 0, Math.PI * 2);
  const hg = g.createLinearGradient(0, -13, 0, 13);
  hg.addColorStop(0, shade(JAY, k));
  hg.addColorStop(0.5, shade('#7fa6dc', k));
  hg.addColorStop(1, shade(UNDER, k));
  g.fillStyle = hg;
  g.fill(head);
  // pale face and throat
  g.save();
  g.clip(head);
  g.fillStyle = shade(SNOW, k);
  g.beginPath();
  g.ellipse(5, 5, 11, 9.5, -0.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // the necklace: from the nape, behind the cheek, down across the throat
  g.strokeStyle = shade(INK, k);
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-8, -6);
  g.bezierCurveTo(-10, 4, -4, 13, 6, 14);
  g.stroke();
  // the bridle through the eye to the bill
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(14, -1.5);
  g.quadraticCurveTo(8, -2.6, 2, -4);
  g.stroke();
  // eye
  g.fillStyle = '#06070a';
  g.beginPath();
  g.arc(6, -2.4, 2.8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.beginPath();
  g.arc(7, -3.3, 0.9, 0, Math.PI * 2);
  g.fill();
  // bill
  g.fillStyle = shade('#16171b', k);
  g.beginPath();
  g.moveTo(12.5, -3.6);
  g.quadraticCurveTo(22, -3, 28, 0.6);
  g.quadraticCurveTo(21, 4.2, 12.5, 3.6);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.3)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(14, -2.4);
  g.lineTo(23, -1.2);
  g.stroke();
  if (acorn) {
    g.save();
    g.translate(30, 3);
    g.scale(1.4, 1.4);
    drawAcorn(g, 0, 0, 0.4, k);
    g.restore();
  }
}

function drawAcorn(g: Ctx, x: number, y: number, rot: number, k = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  const nut = g.createLinearGradient(0, -3, 0, 6);
  nut.addColorStop(0, shade('#b98a4a', k));
  nut.addColorStop(1, shade('#7a5226', k));
  g.fillStyle = nut;
  g.beginPath();
  g.ellipse(0, 2.2, 3.4, 4.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = shade('#5b4128', k);
  g.beginPath();
  g.ellipse(0, -1.2, 4, 2.4, 0, Math.PI, Math.PI * 2);
  g.fill();
  g.fillRect(-0.5, -5, 1, 2.6);
  g.fillStyle = 'rgba(255,240,210,.45)';
  g.beginPath();
  g.ellipse(-1.2, 2, 0.8, 1.8, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Body texture: soft scalloped feather edges, blue above and pale below. */
function scallops(g: Ctx, clip: Path2D, box: [number, number, number, number], split: (x: number, y: number) => number, seed: number) {
  const r = rng(seed);
  g.save();
  g.clip(clip);
  for (let i = 0; i < 650; i++) {
    const x = box[0] + r() * (box[2] - box[0]);
    const y = box[1] + r() * (box[3] - box[1]);
    if (!inside(g, clip, x, y)) continue;
    const t = split(x, y);
    g.strokeStyle = t < 0.45 ? (r() > 0.5 ? 'rgba(190,215,250,.24)' : 'rgba(20,50,110,.22)') : r() > 0.5 ? 'rgba(255,255,255,.3)' : 'rgba(110,108,112,.2)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.arc(x, y, 1.6 + r() * 1.2, Math.PI * 0.2, Math.PI * 0.8);
    g.stroke();
  }
  g.restore();
}

function jayTail(g: Ctx, base: P, ang: number, len: number, spreadK: number, k: number) {
  // a fan of long feathers, barred, the outer ones tipped white
  for (let i = 5; i >= 0; i--) {
    const t = i / 5;
    const a = ang + (t - 0.5) * 0.3 * spreadK;
    const L = len - Math.abs(t - 0.5) * 6;
    const b: P = [base[0], base[1] + (t - 0.5) * 4];
    const end: P = [b[0] - Math.cos(a) * L, b[1] + Math.sin(a) * L];
    const outer = i === 0 || i === 5 || i === 1 || i === 4;
    feather(g, b, end, 6.4, [WING, '#2f6cc4', '#244f99'], k * (0.94 + t * 0.06), { bars: 6, tip: outer ? 0.16 : 0 });
  }
}

function jayFlight(g: Ctx, f: number) {
  const glide = f === 8;
  const e = glide ? 0 : Math.cos((f / 8) * Math.PI * 2);
  const up = !glide && f >= 5;
  let ang = e > 0 ? 0.05 + e * 1.12 : 0.05 + e * 1.0;
  let len = 78 + Math.max(e, 0) * 14 - (up ? 14 : 0);
  let spread = up ? 1 : 0.4 + Math.max(0, -e) * 0.3;
  if (glide) {
    ang = -0.08;
    len = 64;
    spread = 0;
  }
  const sx = 140;
  const sy = 90;
  g.save();
  g.translate(140, 96);
  g.rotate(glide ? -0.04 : e * 0.04);
  g.translate(-140, -96);
  if (!glide) jayWing(g, sx + 6, sy - 3, ang + 0.12, len * 0.92, spread, 0.58);
  jayTail(g, [112, 99], -0.02 + (glide ? 0 : e * 0.04), 64, glide ? 0.6 : 1, 1);
  const body = smoothClosed(
    [
      [104, 98],
      [116, 86],
      [138, 79],
      [164, 77],
      [182, 76],
      [196, 74],
      [204, 84],
      [200, 98],
      [186, 107],
      [164, 113],
      [140, 112],
      [118, 107],
    ],
    1,
  );
  const bg = g.createLinearGradient(0, 74, 0, 114);
  bg.addColorStop(0, JAY_DK);
  bg.addColorStop(0.3, JAY);
  bg.addColorStop(0.5, '#a9b8cf');
  bg.addColorStop(0.7, UNDER);
  bg.addColorStop(1, UNDER_SH);
  g.fillStyle = bg;
  g.fill(body);
  wash(g, body, radial(g, 156, 82, 30, [[0, rgba(JAY_LT, 0.45)], [1, rgba(JAY_LT, 0)]]));
  wash(g, body, radial(g, 190, 102, 16, [[0, rgba(SNOW, 0.8)], [1, rgba(SNOW, 0)]]));
  scallops(g, body, [100, 70, 210, 116], (x, y) => (y - 74) / 40, 600 + f);
  g.save();
  g.translate(204, 82);
  jayHead(g, 0.15, false);
  g.restore();
  if (glide) jayWingFolded(g, [170, 88], [104, 98], 1);
  else jayWing(g, sx, sy, ang, len, spread, 1);
  g.strokeStyle = '#2e3036';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(152, 111);
  g.lineTo(141, 114);
  g.moveTo(156, 111);
  g.lineTo(145, 115.5);
  g.stroke();
  g.restore();
}

/** On the ground. pose 0: standing alert; 1: pecking at the acorn; 2: standing with the acorn in its bill. */
function jayGround(g: Ctx, pose: number) {
  const GROUND = 184;
  const peck = pose === 1;
  const bodyC: P = peck ? [150, 156] : [146, 148];
  const bodyAng = peck ? 0.32 : -0.5;
  const toWorld = (lx: number, ly: number): P => [bodyC[0] + lx * Math.cos(bodyAng) - ly * Math.sin(bodyAng), bodyC[1] + lx * Math.sin(bodyAng) + ly * Math.cos(bodyAng)];
  // the acorn waiting on the trail
  if (pose !== 2) {
    g.save();
    g.translate(212, GROUND - 5);
    g.scale(1.5, 1.5);
    drawAcorn(g, 0, 0, 1.3);
    g.restore();
  }
  // legs and feet: the far leg in shade
  const hipN = toWorld(2, 18);
  const hipF = toWorld(-6, 16);
  for (const [hip, fx, k] of [
    [hipF, hipF[0] - 6, 0.6],
    [hipN, hipN[0] + 2, 1],
  ] as [P, number, number][]) {
    g.strokeStyle = shade('#3a3c44', k);
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(hip[0], hip[1]);
    g.lineTo((hip[0] + fx) / 2 + 2, (hip[1] + GROUND) / 2);
    g.lineTo(fx, GROUND - 1);
    g.stroke();
    g.lineWidth = 1.3;
    g.beginPath();
    for (const [tx, ty] of [[8, 0], [6, 1.2], [-6, 0.4]]) {
      g.moveTo(fx, GROUND - 1);
      g.lineTo(fx + tx, GROUND - 1 + ty);
    }
    g.stroke();
  }
  // tail, from the rump down and back (raised behind when pecking)
  const rump = toWorld(-30, 4);
  jayTail(g, rump, peck ? -0.32 : 0.32, 54, 0.5, 1);
  // body
  g.save();
  g.translate(bodyC[0], bodyC[1]);
  g.rotate(bodyAng);
  const body = smoothClosed(
    [
      [-34, 2],
      [-22, -14],
      [0, -20],
      [22, -18],
      [36, -8],
      [38, 6],
      [26, 18],
      [2, 22],
      [-22, 16],
    ],
    1,
  );
  const bg = g.createLinearGradient(0, -20, 0, 22);
  bg.addColorStop(0, JAY_DK);
  bg.addColorStop(0.5, JAY);
  bg.addColorStop(0.66, '#a3b4d0');
  bg.addColorStop(0.82, UNDER);
  bg.addColorStop(1, UNDER_SH);
  g.fillStyle = bg;
  g.fill(body);
  wash(g, body, radial(g, 6, -14, 26, [[0, rgba(JAY_LT, 0.45)], [1, rgba(JAY_LT, 0)]]));
  wash(g, body, radial(g, 30, 8, 16, [[0, rgba(SNOW, 0.85)], [1, rgba(SNOW, 0)]]));
  scallops(g, body, [-36, -22, 40, 24], (x, y) => (y + 20) / 42, 640 + pose);
  tufts(g, [[26, 18], [2, 22], [-22, 16]], () => '#d6d3cf', 18, 2.4, 650 + pose, -1);
  // the folded wing along the side
  jayWingFolded(g, [22, -10], [-50, 8], 1);
  g.restore();
  // head
  g.save();
  if (peck) {
    // a short neck bridging body and lowered head
    const nk = toWorld(34, -2);
    g.fillStyle = '#8fb0e0';
    g.beginPath();
    g.ellipse(nk[0] + 5, nk[1] + 3, 12, 10, 0.7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rgba(SNOW, 0.9);
    g.beginPath();
    g.ellipse(nk[0] + 4, nk[1] + 8, 8, 5, 0.7, 0, Math.PI * 2);
    g.fill();
    const hc: P = [194, 170];
    g.translate(hc[0], hc[1]);
    g.rotate(0.85);
    jayHead(g, 0.45, false);
  } else {
    const hc = toWorld(42, -22);
    g.translate(hc[0] + 2, hc[1]);
    g.rotate(pose === 2 ? -0.12 : 0.05);
    jayHead(g, pose === 2 ? 1 : 0.85, pose === 2);
  }
  g.restore();
}

export function paintBirdSheet(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = BIRD_W * BIRD_COLS;
  c.height = BIRD_H * BIRD_ROWS * 2 + BIRD_PAD;
  const g = c.getContext('2d')!;
  for (let f = 0; f < BIRD_FRAMES; f++) {
    const cx = (f % BIRD_COLS) * BIRD_W;
    const cy = Math.floor(f / BIRD_COLS) * BIRD_H;
    g.save();
    g.beginPath();
    g.rect(cx, cy, BIRD_W, BIRD_H);
    g.clip();
    g.translate(cx, cy);
    g.scale(BS, BS);
    if (f < 9) jayFlight(g, f);
    else jayGround(g, f - 9);
    g.restore();
  }
  rimRow(c, BIRD_W * BIRD_COLS, BIRD_H * BIRD_ROWS, 1, BIRD_PAD, 5);
  return c;
}

/**
 * A blue jay's open wing seen from above, for the 3D bird: the shoulder at the bottom
 * right, the wing reaching up the canvas, the trailing feathers to the left.
 * Returns the canvas and where the shoulder and wrist sit, in pixels.
 */
export const JAY_WING_TEX = { w: 512, h: 512, shoulder: [440, 495] as [number, number], wristY: 333, scale: 5 };
export function paintJayWingTexture(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = JAY_WING_TEX.w;
  c.height = JAY_WING_TEX.h;
  const g = c.getContext('2d')!;
  g.scale(JAY_WING_TEX.scale, JAY_WING_TEX.scale);
  jayWing(g, JAY_WING_TEX.shoulder[0] / JAY_WING_TEX.scale, JAY_WING_TEX.shoulder[1] / JAY_WING_TEX.scale, Math.PI / 2, 90, 0.6, 1);
  return c;
}
