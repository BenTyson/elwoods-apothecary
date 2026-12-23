// The herbarium's botanical plates, drawn for the site in the manner of the old engraved and
// hand-coloured herbals: sepia ink, a watercolour wash, a root or a seed drawn small beside
// the plant, the Latin name in italic beneath and the plate's number above. Sixteen plates on
// one canvas, four by four, used as a texture (see plateMaterial in cottage-room.ts).
import * as THREE from 'three';

type LeafKind = 'lance' | 'oval' | 'heart' | 'feather' | 'toothed' | 'needle' | 'compound';
type FlowerKind = 'daisy' | 'five' | 'umbel' | 'spike' | 'star' | 'cone' | 'clock' | 'catkin' | 'tiny';

interface Spec {
  latin: string;
  common: string;
  leaf: LeafKind;
  leafCol: string;
  opposite?: boolean;
  rosette?: boolean;
  flower: FlowerKind;
  flowerCol: string;
  root?: boolean;
  branches?: number;
  fruit?: string;
  leafSize?: number;
}

export const PLATES: Spec[] = [
  { latin: 'Achillea millefolium', common: 'Yarrow', leaf: 'feather', leafCol: '#6f8a4a', flower: 'umbel', flowerCol: '#f1ead8', branches: 2, root: true },
  { latin: 'Matricaria chamomilla', common: 'Chamomile', leaf: 'feather', leafCol: '#7d9a52', flower: 'daisy', flowerCol: '#fbf6e8', branches: 3, leafSize: 0.7 },
  { latin: 'Lavandula angustifolia', common: 'Lavender', leaf: 'needle', leafCol: '#7f927a', opposite: true, flower: 'spike', flowerCol: '#8a72b8', branches: 2 },
  { latin: 'Calendula officinalis', common: 'Pot Marigold', leaf: 'lance', leafCol: '#6e8f45', flower: 'daisy', flowerCol: '#e8952e', branches: 1, root: true },
  { latin: 'Mentha piperita', common: 'Peppermint', leaf: 'oval', leafCol: '#4f7d3f', opposite: true, flower: 'spike', flowerCol: '#c79ab8', branches: 1, root: true },
  { latin: 'Salvia officinalis', common: 'Garden Sage', leaf: 'oval', leafCol: '#8a9a7c', opposite: true, flower: 'spike', flowerCol: '#7d6ab0', leafSize: 1.15 },
  { latin: 'Rosa canina', common: 'Dog Rose', leaf: 'compound', leafCol: '#5d7e40', flower: 'five', flowerCol: '#eab0bd', fruit: '#c0392b', branches: 2 },
  { latin: 'Sambucus nigra', common: 'Elder', leaf: 'compound', leafCol: '#567a3a', opposite: true, flower: 'umbel', flowerCol: '#f3ecd2', fruit: '#2a1e2a', branches: 1 },
  { latin: 'Hypericum perforatum', common: "St John's Wort", leaf: 'oval', leafCol: '#6d8c48', opposite: true, flower: 'five', flowerCol: '#f0c23a', branches: 3, leafSize: 0.6, root: true },
  { latin: 'Taraxacum officinale', common: 'Dandelion', leaf: 'toothed', leafCol: '#5f8a3e', rosette: true, flower: 'daisy', flowerCol: '#f2c230', fruit: 'clock', root: true },
  { latin: 'Urtica dioica', common: 'Stinging Nettle', leaf: 'heart', leafCol: '#4c7438', opposite: true, flower: 'catkin', flowerCol: '#9aa86a', root: true },
  { latin: 'Echinacea purpurea', common: 'Purple Coneflower', leaf: 'lance', leafCol: '#5b7a3c', flower: 'cone', flowerCol: '#c86a9a', root: true },
  { latin: 'Melissa officinalis', common: 'Lemon Balm', leaf: 'heart', leafCol: '#6d9a48', opposite: true, flower: 'tiny', flowerCol: '#f4f0e0', leafSize: 0.9 },
  { latin: 'Borago officinalis', common: 'Borage', leaf: 'oval', leafCol: '#6a8a58', flower: 'star', flowerCol: '#4f78c8', branches: 2, leafSize: 1.2 },
  { latin: 'Thymus vulgaris', common: 'Garden Thyme', leaf: 'needle', leafCol: '#738a5c', opposite: true, flower: 'tiny', flowerCol: '#d7a6c8', branches: 4, leafSize: 0.5, root: true },
  { latin: 'Valeriana officinalis', common: 'Valerian', leaf: 'feather', leafCol: '#5f8445', opposite: true, flower: 'umbel', flowerCol: '#f0cfd8', root: true },
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const INK = '#3a2614';

function rngFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Draw one plate into a w x h cell at (0, 0) of the context. */
function drawPlate(g: CanvasRenderingContext2D, S: Spec, num: number, w: number, h: number, fam: string) {
  const r = rngFrom(num * 7919 + 17);
  // aged paper: a warm sheet, darker toward the edges, foxed with little brown spots
  const pg = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75);
  pg.addColorStop(0, '#efe4c8');
  pg.addColorStop(1, '#d9c69c');
  g.fillStyle = pg;
  g.fillRect(0, 0, w, h);
  for (let k = 0; k < 70; k++) {
    g.fillStyle = `rgba(${120 + r() * 40},${80 + r() * 30},${40},${0.04 + r() * 0.1})`;
    g.beginPath();
    g.arc(r() * w, r() * h, 1 + r() * (r() < 0.1 ? 9 : 3), 0, Math.PI * 2);
    g.fill();
  }
  // a printed border, double ruled
  g.strokeStyle = rgba(INK, 0.75);
  g.lineWidth = 2;
  g.strokeRect(22, 22, w - 44, h - 44);
  g.lineWidth = 0.8;
  g.strokeRect(29, 29, w - 58, h - 58);

  g.lineCap = 'round';
  g.lineJoin = 'round';
  const ls = S.leafSize ?? 1;

  // a leaf drawn along +y from the origin, len long and wid wide
  const leafPath = (len: number, wid: number, kind: LeafKind) => {
    const p = new Path2D();
    const n = 18;
    const edge = (t: number) => {
      let base: number;
      if (kind === 'heart') base = Math.sin(Math.PI * Math.pow(t, 0.75)) * (1.1 - t * 0.4);
      else if (kind === 'oval') base = Math.sin(Math.PI * t);
      else if (kind === 'needle') base = Math.sin(Math.PI * t) * 0.35;
      else base = Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 - t * 0.3);
      let tooth = 0;
      if (kind === 'heart' || kind === 'oval') tooth = (Math.floor(t * 22) % 2 ? 0.06 : 0) * (kind === 'oval' ? 0.5 : 1);
      if (kind === 'toothed') tooth = Math.max(0, Math.sin(t * Math.PI * 7)) * 0.55 - 0.2;
      return Math.max(0, base + tooth) * wid * 0.5;
    };
    p.moveTo(0, 0);
    for (let i = 1; i <= n; i++) p.lineTo(edge(i / n), (i / n) * len);
    for (let i = n; i >= 0; i--) p.lineTo(-edge(i / n) * (kind === 'toothed' ? 0.9 : 1), (i / n) * len);
    p.closePath();
    return p;
  };
  const leaf = (x: number, y: number, ang: number, len: number, wid: number, kind: LeafKind = S.leaf, col = S.leafCol) => {
    if (kind === 'feather' || kind === 'compound') {
      // pinnate: a midrib with small leaflets (feathery and fine, or a few broad, toothed ones)
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.strokeStyle = rgba(INK, 0.85);
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.08, len * 0.5, 0, len);
      g.stroke();
      const pairs = kind === 'feather' ? 9 : 3;
      for (let i = 0; i < pairs; i++) {
        const t = (i + 0.6) / (pairs + 0.4);
        for (const s of [-1, 1]) {
          const ll = kind === 'feather' ? len * 0.22 * (1 - t * 0.5) : len * 0.34;
          const ww = kind === 'feather' ? ll * 0.28 : ll * 0.55;
          g.save();
          g.translate(len * 0.04 * Math.sin(t * 3), t * len);
          g.rotate(s * (kind === 'feather' ? 1.0 : 0.9));
          drawSimple(ll, ww, kind === 'feather' ? 'needle' : 'oval', col);
          g.restore();
        }
      }
      if (kind === 'compound') {
        g.save();
        g.translate(0, len);
        drawSimple(len * 0.36, len * 0.22, 'oval', col);
        g.restore();
      }
      g.restore();
      return;
    }
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    drawSimple(len, wid, kind, col);
    g.restore();
  };
  // a simple leaf at the current transform: a wash of colour, a darker wash to one side, the
  // ink outline, the midrib and the veins, and fine hatching on the shaded half
  const drawSimple = (len: number, wid: number, kind: LeafKind, col: string) => {
    const p = leafPath(len, wid, kind);
    g.fillStyle = rgba(col, 0.62);
    g.fill(p);
    g.save();
    g.clip(p);
    g.fillStyle = rgba('#2c3a1c', 0.22);
    g.fillRect(-wid, 0, wid, len);
    if (kind !== 'needle') {
      g.strokeStyle = rgba(INK, 0.28);
      g.lineWidth = 0.6;
      for (let k = 0; k < len; k += 3.2) {
        g.beginPath();
        g.moveTo(-wid, k);
        g.lineTo(0, k + wid * 0.4);
        g.stroke();
      }
    }
    g.restore();
    g.strokeStyle = rgba(INK, 0.9);
    g.lineWidth = 1.1;
    g.stroke(p);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, len * 0.94);
    g.stroke();
    if (kind !== 'needle') {
      g.lineWidth = 0.55;
      for (let i = 1; i < 6; i++) {
        const t = i / 6.5;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(0, t * len);
          g.quadraticCurveTo(s * wid * 0.2, t * len + len * 0.06, s * wid * 0.36, t * len + len * 0.12);
          g.stroke();
        }
      }
    }
  };
  const stem = (pts: [number, number][], width = 2.2) => {
    g.strokeStyle = rgba(INK, 0.9);
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    g.stroke();
    // a paler line along it, for roundness
    g.strokeStyle = rgba(S.leafCol, 0.55);
    g.lineWidth = width * 0.45;
    g.stroke();
  };
  const petal = (len: number, wid: number, col: string) => {
    g.beginPath();
    g.ellipse(0, -len / 2, wid / 2, len / 2, 0, 0, Math.PI * 2);
    g.fillStyle = rgba(col, 0.85);
    g.fill();
    g.strokeStyle = rgba(INK, 0.8);
    g.lineWidth = 0.8;
    g.stroke();
    g.lineWidth = 0.4;
    g.beginPath();
    g.moveTo(0, -len * 0.1);
    g.lineTo(0, -len * 0.8);
    g.stroke();
  };
  const dots = (cx: number, cy: number, rad: number, n: number, col: string, size = 1.6) => {
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r()) * rad;
      g.beginPath();
      g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, size, 0, Math.PI * 2);
      g.fillStyle = rgba(col, 0.9);
      g.fill();
      g.strokeStyle = rgba(INK, 0.6);
      g.lineWidth = 0.5;
      g.stroke();
    }
  };
  const flower = (x: number, y: number, size: number, ang = 0) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const c = S.flowerCol;
    switch (S.flower) {
      case 'daisy': {
        const n = 16;
        for (let k = 0; k < n; k++) {
          g.save();
          g.scale(1, 0.75);
          g.rotate((k / n) * Math.PI * 2);
          petal(size * 0.9, size * 0.22, c);
          g.restore();
        }
        g.beginPath();
        g.ellipse(0, 0, size * 0.32, size * 0.25, 0, 0, Math.PI * 2);
        g.fillStyle = rgba(S.common === 'Dandelion' ? '#e6a820' : '#d9a52a', 0.95);
        g.fill();
        g.strokeStyle = rgba(INK, 0.85);
        g.stroke();
        dots(0, 0, size * 0.25, 18, '#8a5a1a', 0.8);
        break;
      }
      case 'five': {
        for (let k = 0; k < 5; k++) {
          g.save();
          g.rotate((k / 5) * Math.PI * 2);
          g.beginPath();
          g.ellipse(0, -size * 0.42, size * 0.34, size * 0.42, 0, 0, Math.PI * 2);
          g.fillStyle = rgba(c, 0.8);
          g.fill();
          g.strokeStyle = rgba(INK, 0.8);
          g.lineWidth = 0.9;
          g.stroke();
          g.restore();
        }
        dots(0, 0, size * 0.16, 14, '#e0b030', 1);
        break;
      }
      case 'star': {
        for (let k = 0; k < 5; k++) {
          g.save();
          g.rotate((k / 5) * Math.PI * 2);
          g.beginPath();
          g.moveTo(-size * 0.16, -size * 0.1);
          g.lineTo(0, -size * 0.95);
          g.lineTo(size * 0.16, -size * 0.1);
          g.closePath();
          g.fillStyle = rgba(c, 0.85);
          g.fill();
          g.strokeStyle = rgba(INK, 0.85);
          g.lineWidth = 0.9;
          g.stroke();
          g.restore();
        }
        g.beginPath();
        g.arc(0, 0, size * 0.14, 0, Math.PI * 2);
        g.fillStyle = rgba('#2a2030', 0.9);
        g.fill();
        break;
      }
      case 'umbel': {
        // a flat-topped head of tiny flowers on rays
        g.strokeStyle = rgba(INK, 0.7);
        g.lineWidth = 0.7;
        const n = 14;
        for (let k = 0; k < n; k++) {
          const t = (k / (n - 1)) * 2 - 1;
          const ex = t * size * 1.4,
            ey = -size * (0.9 + 0.25 * (1 - t * t));
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(ex * 0.3, ey * 0.7, ex, ey);
          g.stroke();
          dots(ex, ey, size * 0.22, 7, c, 1.7);
          if (S.fruit && S.fruit.startsWith('#') && k % 3 === 0) dots(ex, ey + 4, size * 0.15, 4, S.fruit, 1.9);
        }
        break;
      }
      case 'spike': {
        for (let k = 0; k < 14; k++) {
          const t = k / 14;
          const yy = -t * size * 2.6;
          for (const s of [-1, 1]) {
            g.save();
            g.translate(s * size * 0.14 * (1 - t * 0.6), yy);
            g.rotate(s * 0.7);
            petal(size * 0.32 * (1 - t * 0.5), size * 0.2, c);
            g.restore();
          }
        }
        g.strokeStyle = rgba(INK, 0.8);
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -size * 2.7);
        g.stroke();
        break;
      }
      case 'cone': {
        for (let k = 0; k < 12; k++) {
          g.save();
          g.rotate(Math.PI / 2 + ((k / 11) * 2 - 1) * 1.3);
          g.scale(1, 1);
          petal(size * 1.1, size * 0.26, c);
          g.restore();
        }
        g.beginPath();
        g.ellipse(0, -size * 0.15, size * 0.38, size * 0.42, 0, 0, Math.PI * 2);
        g.fillStyle = rgba('#a0521e', 0.95);
        g.fill();
        g.strokeStyle = rgba(INK, 0.9);
        g.stroke();
        dots(0, -size * 0.15, size * 0.33, 30, '#5a2a10', 1);
        break;
      }
      case 'catkin': {
        for (let k = 0; k < 5; k++) {
          const a = -0.9 + k * 0.45;
          for (let j = 0; j < 9; j++) {
            g.beginPath();
            g.arc(Math.sin(a) * j * 5, Math.cos(a) * j * 5, 1.8, 0, Math.PI * 2);
            g.fillStyle = rgba(c, 0.9);
            g.fill();
            g.strokeStyle = rgba(INK, 0.6);
            g.lineWidth = 0.5;
            g.stroke();
          }
        }
        break;
      }
      case 'tiny': {
        for (let k = 0; k < 6; k++) {
          const a = r() * Math.PI * 2;
          dots(Math.cos(a) * size * 0.4, Math.sin(a) * size * 0.4 - size * 0.2, size * 0.25, 5, c, 2);
        }
        break;
      }
      default:
        break;
    }
    g.restore();
  };

  // the plant itself, rising from the foot of the plate
  const cx = w * 0.5 + (r() - 0.5) * 30,
    foot = h * 0.78,
    top = h * 0.17;
  if (S.rosette) {
    // a rosette of leaves at the foot, the flower and the seed clock on bare stalks
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI / 2 + ((k / 8) * 2 - 1) * 1.35;
      leaf(cx, foot, a + Math.PI / 2 + Math.PI, 150 + r() * 60, 44, S.leaf);
    }
    stem([
      [cx, foot],
      [cx - 20, foot - 140],
      [cx - 40, top + 80],
    ]);
    flower(cx - 40, top + 80, 40);
    stem([
      [cx, foot],
      [cx + 30, foot - 160],
      [cx + 60, top + 30],
    ]);
    if (S.fruit === 'clock') {
      // the seed clock: a sphere of fine rays, each ending in a tuft
      g.strokeStyle = rgba(INK, 0.55);
      g.lineWidth = 0.5;
      for (let k = 0; k < 70; k++) {
        const a = r() * Math.PI * 2;
        const d = 34 + r() * 6;
        g.beginPath();
        g.moveTo(cx + 60, top + 30);
        g.lineTo(cx + 60 + Math.cos(a) * d, top + 30 + Math.sin(a) * d);
        g.stroke();
        g.beginPath();
        g.arc(cx + 60 + Math.cos(a) * d, top + 30 + Math.sin(a) * d, 1.4, 0, Math.PI * 2);
        g.stroke();
      }
    }
  } else {
    const sway = (r() - 0.5) * 50;
    const main: [number, number][] = [
      [cx, foot],
      [cx + sway * 0.3, foot - (foot - top) * 0.35],
      [cx - sway * 0.4, foot - (foot - top) * 0.7],
      [cx + sway * 0.2, top + 40],
    ];
    // side branches, each to a flower of its own
    const branchTips: [number, number][] = [];
    for (let b = 0; b < (S.branches ?? 0); b++) {
      const t = 0.45 + b * (0.4 / Math.max(1, S.branches ?? 1));
      const sy = foot - (foot - top) * t;
      const s = b % 2 ? 1 : -1;
      const tip: [number, number] = [cx + s * (70 + r() * 50), sy - 90 - r() * 50];
      stem(
        [
          [cx + sway * 0.1, sy],
          [cx + s * 30, sy - 50],
          tip,
        ],
        1.5
      );
      branchTips.push(tip);
    }
    stem(main);
    // leaves up the stem: in pairs (opposite) or alternately
    const nLeaves = S.leaf === 'needle' ? 9 : S.leaf === 'compound' || S.leaf === 'feather' ? 4 : 6;
    for (let k = 0; k < nLeaves; k++) {
      const t = 0.08 + (k / nLeaves) * 0.72;
      const y = foot - (foot - top) * t;
      const x = cx + sway * 0.3 * Math.sin(t * 3);
      const size = (1.15 - t * 0.6) * ls;
      const len = (S.leaf === 'needle' ? 70 : S.leaf === 'feather' ? 110 : S.leaf === 'compound' ? 120 : 90) * size;
      const wid = (S.leaf === 'heart' ? 60 : S.leaf === 'lance' ? 26 : S.leaf === 'needle' ? 10 : 42) * size;
      if (S.opposite) for (const s of [-1, 1]) leaf(x, y, s * (1.05 + r() * 0.2) + Math.PI, len, wid);
      else leaf(x, y, (k % 2 ? 1 : -1) * (1.0 + r() * 0.3) + Math.PI, len, wid);
    }
    flower(main[3][0], main[3][1], 34);
    for (const tp of branchTips) flower(tp[0], tp[1], 22 + r() * 6, (r() - 0.5) * 0.5);
    if (S.fruit && S.fruit.startsWith('#') && S.flower === 'five') {
      // hips: smooth red ovals on short stalks
      for (let k = 0; k < 3; k++) {
        const hx = cx - 70 + k * 26,
          hy = top + 140 + k * 12;
        g.beginPath();
        g.ellipse(hx, hy, 8, 12, 0.3, 0, Math.PI * 2);
        g.fillStyle = rgba(S.fruit, 0.85);
        g.fill();
        g.strokeStyle = rgba(INK, 0.85);
        g.lineWidth = 0.9;
        g.stroke();
      }
    }
  }
  // the root, drawn out below the ground line
  if (S.root) {
    g.strokeStyle = rgba(INK, 0.85);
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(cx - 30, foot + 2);
    g.lineTo(cx + 30, foot + 2);
    g.stroke();
    const roots = 5 + Math.floor(r() * 4);
    for (let k = 0; k < roots; k++) {
      let x = cx,
        y = foot;
      g.lineWidth = k === 0 ? 3 : 1.1;
      g.beginPath();
      g.moveTo(x, y);
      const ang = k === 0 ? 0 : (r() - 0.5) * 2.2;
      const len = k === 0 ? 70 : 30 + r() * 40;
      for (let j = 0; j < 6; j++) {
        x += Math.sin(ang + (r() - 0.5) * 0.6) * (len / 6);
        y += Math.cos(ang) * (len / 6) * 0.8 + 2;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  // a small figure to one side: the flower seen from above, numbered
  {
    const fx = w - 92,
      fy = h - 150;
    flower(fx, fy, 16);
    g.fillStyle = rgba(INK, 0.85);
    g.font = `italic 15px ${fam}, Georgia, serif`;
    g.textAlign = 'center';
    g.fillText('1.', fx, fy + 34);
    g.save();
    g.translate(78, h - 132);
    g.rotate(-0.4);
    g.beginPath();
    g.ellipse(0, 0, 5, 10, 0, 0, Math.PI * 2);
    g.fillStyle = rgba('#8a6a3a', 0.85);
    g.fill();
    g.strokeStyle = rgba(INK, 0.85);
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
    g.fillText('2.', 78, h - 104);
  }
  // the plate's number, and its names
  g.fillStyle = rgba(INK, 0.9);
  g.textAlign = 'right';
  g.font = `14px ${fam}, Georgia, serif`;
  g.fillText(`Tab. ${ROMAN[num]}.`, w - 40, 50);
  g.textAlign = 'center';
  g.font = `italic 600 27px ${fam}, Georgia, serif`;
  g.fillText(S.latin, w / 2, h - 66, w - 80);
  g.font = `15px ${fam}, Georgia, serif`;
  g.fillText(S.common.toUpperCase().split('').join(String.fromCharCode(8202)), w / 2, h - 44, w - 90);
}

/** The atlas of all sixteen plates, 4 x 4. Redrawn once the display font has loaded. */
export function plateAtlas() {
  const W = 512,
    Hh = 640;
  const c = document.createElement('canvas');
  c.width = W * 4;
  c.height = Hh * 4;
  const draw = () => {
    const g = c.getContext('2d')!;
    const fam = getComputedStyle(document.body).getPropertyValue('--ff-display').trim() || 'Cormorant Garamond';
    PLATES.forEach((S, i) => {
      g.save();
      // the texture's rows run bottom-up in the shader, so plate i sits in row 3 - floor(i / 4)
      g.translate((i % 4) * W, (3 - Math.floor(i / 4)) * Hh);
      g.beginPath();
      g.rect(0, 0, W, Hh);
      g.clip();
      drawPlate(g, S, i, W, Hh, fam);
      g.restore();
    });
  };
  draw();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  document.fonts?.ready.then(() => {
    draw();
    tex.needsUpdate = true;
  });
  return tex;
}
