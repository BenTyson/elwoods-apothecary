import * as THREE from 'three';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A clump of arching fern fronds, white on transparent. Brightness encodes depth. */
export function makeFernTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = rng(7);
  const fronds = 9;
  for (let f = 0; f < fronds; f++) {
    const spread = (f / (fronds - 1) - 0.5) * 2; // -1..1
    const len = size * (0.62 + r() * 0.3) * (1 - Math.abs(spread) * 0.25);
    const baseX = size / 2 + spread * size * 0.04;
    const baseY = size * 0.98;
    const lean = spread * 1.05 + (r() - 0.5) * 0.3;
    const shade = 0.55 + (1 - Math.abs(spread)) * 0.45;
    const steps = 26;
    let px = baseX,
      py = baseY;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const ang = -Math.PI / 2 + lean * (0.25 + t * 0.95);
      const seg = len / steps;
      const nx = px + Math.cos(ang) * seg;
      const ny = py + Math.sin(ang) * seg;
      // stem
      g.strokeStyle = `rgba(255,255,255,${shade})`;
      g.lineWidth = Math.max(1, size * 0.006 * (1 - t));
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(nx, ny);
      g.stroke();
      // leaflets (pinnae) on both sides, shrinking to the tip
      if (i > 2) {
        const pl = size * 0.11 * Math.sin(Math.PI * Math.min(1, (t - 0.05) * 1.1)) * (0.75 + r() * 0.3);
        for (const side of [-1, 1]) {
          const pa = ang + side * (Math.PI / 2.4);
          g.fillStyle = `rgba(255,255,255,${shade * (0.8 + r() * 0.2)})`;
          g.beginPath();
          const ex = nx + Math.cos(pa) * pl;
          const ey = ny + Math.sin(pa) * pl + pl * 0.18;
          const w = pl * 0.22;
          g.moveTo(nx, ny);
          g.quadraticCurveTo(
            (nx + ex) / 2 + Math.cos(pa + Math.PI / 2) * w,
            (ny + ey) / 2 + Math.sin(pa + Math.PI / 2) * w,
            ex,
            ey
          );
          g.quadraticCurveTo(
            (nx + ex) / 2 - Math.cos(pa + Math.PI / 2) * w,
            (ny + ey) / 2 - Math.sin(pa + Math.PI / 2) * w,
            nx,
            ny
          );
          g.fill();
        }
      }
      px = nx;
      py = ny;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/** A dense cluster of small leaves for the canopy billboards. */
export function makeLeafTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = rng(21);
  const cx = size / 2,
    cy = size / 2;
  for (let i = 0; i < 900; i++) {
    // gaussian-ish blob distribution
    const a = r() * Math.PI * 2;
    const d = Math.pow(r(), 0.65) * size * 0.46;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.8;
    const L = size * (0.018 + r() * 0.03);
    const rot = r() * Math.PI * 2;
    const edge = d / (size * 0.46);
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    const b = 0.45 + r() * 0.55 * (1 - edge * 0.4);
    g.fillStyle = `rgba(255,255,255,${b})`;
    g.beginPath();
    g.ellipse(0, 0, L, L * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/**
 * Foliage atlas, two cells side by side: [0] a loose broadleaf spray, [1] a dense
 * round shrub. RGB holds shading (0 = deep inside the clump, 1 = sunlit outer
 * leaves), alpha holds coverage.
 */
export function makeFoliageTexture(size = 1024) {
  const c = document.createElement('canvas');
  c.width = size * 3;
  c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);
  const rg = rng(777);

  // red = how lit the leaf is, green = a per-leaf random value (hue and the aspen shimmer),
  // blue = how lit the leaf is again (kept for older shaders)
  const leaf = (x: number, y: number, L: number, rot: number, v: number, round = false) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    const lv = Math.round(Math.max(0, Math.min(1, v)) * 255);
    g.fillStyle = `rgb(${lv},${Math.round(rg() * 255)},${lv})`;
    g.beginPath();
    if (round) {
      g.moveTo(L, 0);
      g.bezierCurveTo(L * 0.4, -L * 0.95, -L * 0.9, -L * 0.75, -L * 0.75, 0);
      g.bezierCurveTo(-L * 0.9, L * 0.75, L * 0.4, L * 0.95, L, 0);
    } else {
      g.moveTo(-L, 0);
      g.bezierCurveTo(-L * 0.35, -L * 0.62, L * 0.45, -L * 0.42, L, 0);
      g.bezierCurveTo(L * 0.45, L * 0.42, -L * 0.35, L * 0.62, -L, 0);
    }
    g.fill();
    // one half of each leaf a touch darker, as if folded along the midrib
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.beginPath();
    g.moveTo(-L, 0);
    g.bezierCurveTo(-L * 0.35, L * 0.62, L * 0.45, L * 0.42, L, 0);
    g.closePath();
    g.fill();
    g.restore();
  };
  const twig = (x0: number, y0: number, x1: number, y1: number, w: number) => {
    g.strokeStyle = 'rgb(40,90,40)';
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo((x0 + x1) / 2 + (rg() - 0.5) * w * 6, (y0 + y1) / 2 + (rg() - 0.5) * w * 6, x1, y1);
    g.stroke();
  };

  for (let cell = 0; cell < 3; cell++) {
    const r = rng(31 + cell * 17);
    const ox = cell * size;
    const cx = ox + size / 2;
    const cy = size / 2;
    const pts: { x: number; y: number; L: number; rot: number; v: number; round?: boolean }[] = [];
    const twigs: [number, number, number, number, number][] = [];
    if (cell === 0) {
      // a leafy bough: twigs fanning out and forking, small leaves crowding the tips
      const n = 9;
      for (let t = 0; t < n; t++) {
        const ang = -Math.PI / 2 + (t / (n - 1) - 0.5) * 2.7 + (r() - 0.5) * 0.35;
        const len = size * (0.26 + r() * 0.14);
        const bx0 = cx + (r() - 0.5) * size * 0.04;
        const by0 = cy + size * 0.2;
        twigs.push([bx0, by0, bx0 + Math.cos(ang) * len, by0 + Math.sin(ang) * len * 0.9, size * 0.004]);
        const steps = 26;
        for (let i = 3; i < steps; i++) {
          const k = i / steps;
          const bx = bx0 + Math.cos(ang) * len * k;
          const by = by0 + Math.sin(ang) * len * k * 0.9;
          const per = 2 + Math.floor(r() * 3);
          for (let j = 0; j < per; j++) {
            const L = size * (0.014 + r() * 0.012) * (1 - k * 0.3);
            const a = ang + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.9);
            const d = L * (0.9 + r() * 0.8);
            const lx = bx + Math.cos(a) * d + (r() - 0.5) * L;
            const ly = by + Math.sin(a) * d + (r() - 0.5) * L;
            const lit = 0.3 + 0.45 * (1 - (ly - cy + size * 0.4) / (size * 0.8)) + k * 0.25;
            pts.push({ x: lx, y: ly, L, rot: a + (r() - 0.5) * 0.6, v: lit * (0.7 + r() * 0.45) });
          }
        }
      }
    } else if (cell === 2) {
      // aspen: loose bunches of round leaves on slender stalks, sky between the bunches
      const bunches = 13;
      for (let b = 0; b < bunches; b++) {
        const a = r() * Math.PI * 2;
        const d = Math.pow(r(), 0.6) * size * 0.32;
        const bx = cx + Math.cos(a) * d;
        const by = cy + Math.sin(a) * d * 0.95;
        const br = size * (0.07 + r() * 0.06);
        twigs.push([cx + (bx - cx) * 0.3, cy + (by - cy) * 0.3 + size * 0.08, bx, by, size * 0.003]);
        const m = 60 + Math.floor(r() * 40);
        for (let i = 0; i < m; i++) {
          const aa = r() * Math.PI * 2;
          const dd = Math.pow(r(), 0.7) * br;
          const x = bx + Math.cos(aa) * dd;
          const y = by + Math.sin(aa) * dd;
          const L = size * (0.014 + r() * 0.01);
          const top = 1 - (y - by + br) / (2 * br);
          const v = 0.2 + 0.4 * top + 0.25 * (dd / br) + 0.2 * (1 - (y - cy + size * 0.4) / (size * 0.8));
          pts.push({ x, y, L, rot: r() * Math.PI * 2, v: v * (0.8 + r() * 0.35), round: true });
        }
      }
    } else {
      // a bush or crown: a dark leafy heart, then dozens of twigs reaching out and up
      // from it with leaves crowding their tips, so the outline is ragged and full of gaps
      for (let i = 0; i < 1300; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r());
        const x = cx + Math.cos(a) * d * size * 0.27;
        const y = cy + size * 0.08 + Math.sin(a) * d * size * 0.2;
        pts.push({ x, y, L: size * (0.012 + r() * 0.01), rot: r() * 6.283, v: 0.08 + 0.22 * r() + 0.12 * (1 - Math.sin(a) * d) });
      }
      for (let i = 0; i < 70; i++) {
        const a = -Math.PI * 0.5 + (r() - 0.5) * Math.PI * 1.55;
        const x0 = cx + (r() - 0.5) * size * 0.2;
        const y0 = cy + size * 0.14 + (r() - 0.5) * size * 0.08;
        const len = size * (0.2 + r() * 0.2) * (1 - Math.max(0, Math.sin(a)) * 0.5);
        const x1 = x0 + Math.cos(a) * len;
        const y1 = y0 + Math.sin(a) * len * 0.85;
        if (r() < 0.5) twigs.push([x0 + (x1 - x0) * 0.4, y0 + (y1 - y0) * 0.4, x1, y1, size * 0.0025]);
        const up = 0.5 - Math.sin(a) * 0.5; // 1 pointing up, 0 pointing down
        for (let k = 0.3; k <= 1.0; k += 0.035 + r() * 0.03) {
          const per = k > 0.7 ? 3 : 2;
          for (let j = 0; j < per; j++) {
            const L = size * (0.011 + r() * 0.011) * (1.1 - k * 0.3);
            const s2 = r() < 0.5 ? -1 : 1;
            const aa = a + s2 * (0.5 + r() * 0.9);
            pts.push({
              x: x0 + (x1 - x0) * k + Math.cos(aa) * L * 1.1,
              y: y0 + (y1 - y0) * k + Math.sin(aa) * L * 1.1,
              L,
              rot: aa + (r() - 0.5) * 0.7,
              v: (0.2 + 0.35 * k + 0.35 * up * k) * (0.75 + r() * 0.45),
            });
          }
        }
      }
    }
    // keep every leaf well inside its cell so clusters never show a straight edge
    const inside = pts.filter((p) => Math.hypot(p.x - cx, p.y - cy) + p.L < size * 0.47);
    inside.sort((p, q) => p.v - q.v);
    g.save();
    g.beginPath();
    g.rect(ox + 2, 2, size - 4, size - 4);
    g.clip();
    for (const t of twigs) twig(...t);
    for (const p of inside) leaf(p.x, p.y, p.L, p.rot, p.v, p.round);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

/** Tufts of grass and clover, white on transparent, brightness rising to the tips. */
export function makeGrassTexture(size = 256) {
  // red = brightness (dark at the root, lit at the tip), green = how dry the blade is,
  // blue = a per-blade random value for its shade of green
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = rng(55);
  const blades = 150;
  for (let i = 0; i < blades; i++) {
    const x0 = size * (0.22 + r() * 0.56);
    const h = size * (0.3 + Math.pow(r(), 0.6) * 0.66);
    const lean = (r() - 0.5) * size * 0.6 * (x0 / size - 0.5 + (r() - 0.5) * 0.6) * 2.2;
    const w = size * (0.007 + r() * 0.009);
    const dry = r() < 0.22 ? 255 : 0;
    const hue = Math.round(r() * 255);
    const v = 0.55 + r() * 0.45;
    const grd = g.createLinearGradient(0, size, 0, size - h);
    grd.addColorStop(0, `rgb(${Math.round(v * 70)},${dry},${hue})`);
    grd.addColorStop(0.5, `rgb(${Math.round(v * 170)},${dry},${hue})`);
    grd.addColorStop(1, `rgb(${Math.round(v * 255)},${dry},${hue})`);
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x0 - w, size);
    g.quadraticCurveTo(x0 + lean * 0.3, size - h * 0.6, x0 + lean, size - h);
    g.quadraticCurveTo(x0 + lean * 0.3 + w, size - h * 0.55, x0 + w, size);
    g.fill();
    // now and then a seed head on a tall stalk
    if (h > size * 0.8 && r() < 0.25) {
      g.save();
      g.translate(x0 + lean, size - h);
      g.rotate(Math.atan2(lean, h) * 0.6);
      g.fillStyle = `rgb(${Math.round(v * 230)},255,${hue})`;
      for (let k = 0; k < 7; k++) {
        g.beginPath();
        g.ellipse((r() - 0.5) * w * 2, k * size * 0.012, w * 0.9, size * 0.011, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/** Four drifts of wildflowers side by side: ox-eye daisies, lupines, wild roses, bluebells. */
/** Number of wildflower kinds painted into the flower atlas (4 columns x 3 rows). */
export const FLOWER_KINDS = 12;

export function makeFlowerTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = size * 4;
  c.height = size * 3;
  const g = c.getContext('2d')!;
  const r = rng(303);
  const S = size;
  const ell = (x: number, y: number, rx: number, ry: number, rot: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  };
  const stem = (x0: number, x1: number, y1: number, w = 2, leaves = 2, leafCol = '#5a7a3a') => {
    g.strokeStyle = '#4c6b33';
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, S);
    g.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 10, (S + y1) / 2, x1, y1);
    g.stroke();
    for (let k = 0; k < leaves; k++) {
      const t = 0.25 + r() * 0.4;
      const lx = x0 + (x1 - x0) * t,
        ly = S + (y1 - S) * t;
      const dir = r() < 0.5 ? -1 : 1;
      ell(lx + dir * 7, ly, 9, 3, dir * -0.6, leafCol);
    }
  };
  // a spike of florets: lupine, foxglove, fireweed, lavender
  const spike = (x: number, top: number, len: number, w0: number, cols: string[], bell = false) => {
    for (let k = 0; k < 18; k++) {
      const t = k / 17;
      const yy = top + len - t * len;
      const wv = w0 * (1 - t * 0.65);
      const col = cols[Math.min(cols.length - 1, Math.floor(t * cols.length))];
      for (const sd of [-1, 1]) {
        if (bell) {
          // foxglove: a drooping tube, open mouth down and out, speckled throat
          const bx = x + sd * wv * 0.5;
          g.fillStyle = col;
          g.beginPath();
          g.ellipse(bx, yy, wv * 0.55, 5, sd * 0.5, 0, Math.PI * 2);
          g.fill();
          if (k < 12) ell(bx + sd * wv * 0.25, yy + 2, 1.4, 1.2, 0, '#7a2f55');
        } else {
          ell(x + sd * wv * 0.55, yy, wv * 0.55, 3.4, sd * 0.4, col);
        }
      }
    }
  };
  const draw: ((x0: number) => void)[] = [
    // 0 ox-eye daisy
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.3, y1 = S * (0.14 + r() * 0.4);
      stem(x0, x1, y1);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ell(x1 + Math.cos(a) * 9, y1 + Math.sin(a) * 6, 8, 2.6, a, i % 2 ? '#f6f3ea' : '#e9e5da');
      }
      ell(x1, y1, 4.5, 4.2, 0, '#e8b630');
    },
    // 1 lupine
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.2, y1 = S * (0.38 + r() * 0.3);
      stem(x0, x1, y1, 3);
      spike(x1, y1 - S * 0.32, S * 0.32, 18, ['#6a4cb5', '#7b5bc4', '#9b7ed6', '#c3b0ea']);
    },
    // 2 wild rose
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.3, y1 = S * (0.2 + r() * 0.4);
      stem(x0, x1, y1, 2, 3, '#4f6f35');
      const rot = r();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + rot;
        ell(x1 + Math.cos(a) * 7, y1 + Math.sin(a) * 6, 7.5, 6, a, i % 2 ? '#e58aa2' : '#d76f8c');
        ell(x1 + Math.cos(a) * 4, y1 + Math.sin(a) * 3.5, 3.5, 3, a, '#f4c9d4');
      }
      ell(x1, y1, 3.2, 3.2, 0, '#f0c75a');
    },
    // 3 bluebells
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.3, y1 = S * (0.2 + r() * 0.4);
      stem(x0, x1, y1, 2, 1);
      for (let k = 0; k < 5; k++) {
        const bx = x1 + k * 5 * (x1 > x0 ? 1 : -1);
        const by = y1 + k * 7;
        g.fillStyle = k % 2 ? '#5f86e0' : '#7aa0f0';
        g.beginPath();
        g.moveTo(bx - 5, by);
        g.quadraticCurveTo(bx, by - 9, bx + 5, by);
        g.lineTo(bx + 6, by + 8);
        g.quadraticCurveTo(bx, by + 5, bx - 6, by + 8);
        g.closePath();
        g.fill();
      }
    },
    // 4 foxglove: tall, one-sided spikes of speckled bells
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.12, y1 = S * (0.5 + r() * 0.2);
      stem(x0, x1, y1, 3.5, 3, '#56743a');
      // separate hanging bells, biggest at the bottom, green buds at the tip
      const top = y1 - S * 0.48;
      g.strokeStyle = '#4c6b33';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x1 + 2, top);
      g.stroke();
      for (let k = 0; k < 11; k++) {
        const t = k / 10; // 0 bottom .. 1 tip
        const yy = y1 - t * (y1 - top);
        const sd = k % 2 ? 1 : -1;
        const sc = 1 - t * 0.6;
        if (t > 0.75) {
          ell(x1 + sd * 3, yy, 3 * sc + 1, 4 * sc + 1, 0, '#6d8a45');
          continue;
        }
        const bx = x1 + sd * 7 * sc;
        g.save();
        g.translate(bx, yy);
        g.rotate(sd * 0.55);
        const grd = g.createLinearGradient(0, -8 * sc, 0, 10 * sc);
        grd.addColorStop(0, '#c4508a');
        grd.addColorStop(1, '#e48ab6');
        g.fillStyle = grd;
        g.beginPath();
        g.moveTo(-3.5 * sc, -8 * sc);
        g.quadraticCurveTo(0, -10 * sc, 3.5 * sc, -8 * sc);
        g.lineTo(6 * sc, 9 * sc);
        g.quadraticCurveTo(0, 12 * sc, -6 * sc, 9 * sc);
        g.closePath();
        g.fill();
        // the speckled throat
        g.fillStyle = '#f4d4e4';
        g.beginPath();
        g.ellipse(0, 8.5 * sc, 4.2 * sc, 2 * sc, 0, 0, Math.PI * 2);
        g.fill();
        for (let d = 0; d < 3; d++) ell((d - 1) * 1.6 * sc, 7.5 * sc, 0.8, 0.8, 0, '#7a2f55');
        g.restore();
      }
    },
    // 5 yarrow: flat white umbels
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.3, y1 = S * (0.2 + r() * 0.35);
      stem(x0, x1, y1, 2, 3, '#647e44');
      for (let k = 0; k < 26; k++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 15;
        ell(x1 + Math.cos(a) * d, y1 + Math.sin(a) * d * 0.45, 3, 2.4, 0, k % 3 ? '#f3efe4' : '#e6dfd0');
      }
      for (let k = 0; k < 8; k++) ell(x1 + (r() - 0.5) * 22, y1 + (r() - 0.5) * 6, 1, 1, 0, '#d8c48a');
    },
    // 6 fireweed: magenta spikes, buds at the tip
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.14, y1 = S * (0.45 + r() * 0.25);
      stem(x0, x1, y1, 3, 4, '#4d6c35');
      spike(x1, y1 - S * 0.38, S * 0.38, 20, ['#c0307c', '#d03f8a', '#dc5ea0', '#8e3a5c']);
    },
    // 7 calendula: glowing orange suns
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.3, y1 = S * (0.2 + r() * 0.4);
      stem(x0, x1, y1, 2.5, 2);
      for (let ring = 0; ring < 2; ring++)
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + ring * 0.22;
          const d = ring ? 6 : 9;
          ell(x1 + Math.cos(a) * d, y1 + Math.sin(a) * d * 0.7, ring ? 5 : 7.5, 2.6, a, ring ? '#f7b234' : '#ee8a1e');
        }
      ell(x1, y1, 4, 3.5, 0, '#8f4a17');
    },
    // 8 echinacea: drooping pink rays under a copper cone
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.3, y1 = S * (0.15 + r() * 0.35);
      stem(x0, x1, y1, 2.5, 2);
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * 0.05 + (i / 11) * Math.PI * 0.9;
        const dx = Math.cos(a) * 12, dy = 4 + Math.sin(a) * 7;
        g.strokeStyle = i % 2 ? '#d6719f' : '#c45488';
        g.lineWidth = 4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x1, y1 + 2);
        g.quadraticCurveTo(x1 + dx * 0.8, y1 + 1, x1 + dx, y1 + dy + 4);
        g.stroke();
      }
      ell(x1, y1 - 1, 6, 6.5, 0, '#8b4a1c');
      ell(x1 - 1.5, y1 - 3, 2.5, 2.5, 0, '#c07a2c');
    },
    // 9 lavender: slim grey-green stems, violet whorls
    (x0) => {
      for (let k = 0; k < 3; k++) {
        const x1 = x0 + (k - 1) * 8 + (r() - 0.5) * 10, y1 = S * (0.3 + r() * 0.3);
        g.strokeStyle = '#7d8f68';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(x0 + (k - 1) * 3, S);
        g.lineTo(x1, y1);
        g.stroke();
        for (let w = 0; w < 7; w++) {
          const yy = y1 + w * 5;
          ell(x1 - 2, yy, 2.6, 2.2, 0, w % 2 ? '#8d6cc9' : '#7656b8');
          ell(x1 + 2, yy + 1.5, 2.6, 2.2, 0, '#9e80d6');
        }
      }
    },
    // 10 red clover: pink pom-poms on low leafy stems
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.3, y1 = S * (0.5 + r() * 0.3);
      stem(x0, x1, y1, 2, 0);
      for (const [dx, dy] of [[-8, 10], [7, 14]] as const)
        for (let l = 0; l < 3; l++) ell(x1 + dx + Math.cos(l * 2.1) * 4, y1 + dy + Math.sin(l * 2.1) * 4, 4.5, 3.5, l * 2.1, '#5d7d3c');
      for (let k = 0; k < 22; k++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 8;
        ell(x1 + Math.cos(a) * d, y1 - 6 + Math.sin(a) * d, 2.6, 3.6, a, k % 3 ? '#c95a86' : '#e091b2');
      }
    },
    // 11 forget-me-not: drifts of tiny sky-blue stars
    (x0) => {
      const x1 = x0 + (r() - 0.5) * S * 0.3, y1 = S * (0.55 + r() * 0.25);
      stem(x0, x1, y1, 1.6, 2);
      for (let k = 0; k < 9; k++) {
        const fx = x1 + (r() - 0.5) * 24, fy = y1 + (r() - 0.5) * 14;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ell(fx + Math.cos(a) * 2.6, fy + Math.sin(a) * 2.6, 2.4, 2.4, 0, '#7fb2ec');
        }
        ell(fx, fy, 1.3, 1.3, 0, '#f5d34c');
      }
    },
  ];
  for (let kind = 0; kind < FLOWER_KINDS; kind++) {
    const ox = (kind % 4) * S;
    const oy = Math.floor(kind / 4) * S;
    g.save();
    g.translate(ox, oy);
    g.beginPath();
    g.rect(2, 2, S - 4, S - 4);
    g.clip();
    const n = [7, 5, 7, 7, 3, 6, 5, 6, 6, 3, 6, 6][kind];
    for (let i = 0; i < n; i++) draw[kind](S * (0.22 + r() * 0.56));
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/**
 * A doe in profile, two frames side by side: grazing, then head raised.
 * R = shading (lit back to shaded belly), G = pale patches, A = coverage.
 */
export function makeDeerTexture(size = 512) {
  // R = coat lightness, G = pale fur (belly, throat, rump), B = near-black (eye, nose, hooves)
  const c = document.createElement('canvas');
  c.width = size * 2;
  c.height = size;
  const g = c.getContext('2d')!;
  const k = size / 512;
  const leg = (pts: number[], widths: number[], col: string) => {
    g.strokeStyle = col;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      g.lineWidth = widths[i / 2];
      g.beginPath();
      g.moveTo(pts[i], pts[i + 1]);
      g.lineTo(pts[i + 2], pts[i + 3]);
      g.stroke();
    }
    g.fillStyle = 'rgb(40,20,255)';
    g.beginPath();
    g.ellipse(pts[pts.length - 2] + 2, pts[pts.length - 1] - 4, 6, 6, 0, 0, Math.PI * 2);
    g.fill();
  };
  const blob = (x: number, y: number, rx: number, ry: number, rot: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  };
  for (let frame = 0; frame < 2; frame++) {
    const up = frame === 1;
    g.save();
    g.translate(frame * size, 0);
    g.scale(k, k);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // far legs, in shadow
    leg([205, 290, 214, 335, 190, 398, 196, 478, 198, 496], [26, 16, 9, 8], 'rgb(70,0,0)');
    leg([340, 292, 346, 335, 350, 410, 352, 482, 354, 496], [20, 11, 8, 7], 'rgb(70,0,0)');
    // body: deep chest, tucked belly, round haunch
    const body = g.createLinearGradient(0, 195, 0, 305);
    body.addColorStop(0, 'rgb(120,0,0)');
    body.addColorStop(0.35, 'rgb(205,0,0)');
    body.addColorStop(1, 'rgb(150,0,0)');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(168, 236);
    g.bezierCurveTo(180, 200, 250, 197, 300, 200);
    g.bezierCurveTo(330, 202, 350, 212, 358, 234);
    g.bezierCurveTo(364, 262, 352, 294, 330, 302);
    g.bezierCurveTo(300, 308, 250, 300, 218, 303);
    g.bezierCurveTo(182, 306, 156, 288, 155, 262);
    g.bezierCurveTo(154, 250, 160, 240, 168, 236);
    g.fill();
    // near legs
    leg([188, 282, 200, 332, 176, 396, 182, 478, 184, 496], [32, 18, 10, 8], 'rgb(165,0,0)');
    leg([322, 288, 326, 334, 322, 410, 324, 482, 326, 496], [24, 12, 9, 7], 'rgb(175,0,0)');
    // neck and head
    g.fillStyle = 'rgb(190,0,0)';
    g.beginPath();
    let hx: number, hy: number, hr: number;
    if (up) {
      g.moveTo(318, 214);
      g.bezierCurveTo(338, 170, 362, 130, 376, 104);
      g.lineTo(404, 106);
      g.bezierCurveTo(396, 150, 372, 220, 360, 262);
      g.closePath();
      g.fill();
      [hx, hy, hr] = [394, 100, 0.42];
    } else {
      g.moveTo(330, 210);
      g.bezierCurveTo(372, 250, 392, 330, 394, 412);
      g.lineTo(420, 416);
      g.bezierCurveTo(414, 330, 392, 252, 360, 222);
      g.closePath();
      g.fill();
      [hx, hy, hr] = [410, 432, 1.35];
    }
    g.save();
    g.translate(hx, hy);
    g.rotate(hr);
    // head: a wedge from skull to muzzle
    g.fillStyle = 'rgb(185,0,0)';
    g.beginPath();
    g.moveTo(-14, -18);
    g.bezierCurveTo(10, -22, 34, -6, 46, 8);
    g.bezierCurveTo(48, 16, 38, 20, 28, 18);
    g.bezierCurveTo(8, 18, -16, 16, -22, 4);
    g.bezierCurveTo(-26, -6, -22, -14, -14, -18);
    g.fill();
    // big ears
    blob(-16, -30, 8, 22, -0.35, 'rgb(150,0,0)');
    blob(-6, -32, 8, 21, 0.15, 'rgb(175,0,0)');
    blob(-6, -32, 4, 14, 0.15, 'rgb(150,200,0)');
    // eye and nose
    blob(8, -6, 4, 3.5, 0, 'rgb(20,0,255)');
    blob(44, 9, 5, 5, 0, 'rgb(20,0,255)');
    // pale muzzle band
    blob(34, 16, 9, 4, 0.2, 'rgb(170,220,0)');
    g.restore();
    // pale belly, throat patch and rump
    g.globalCompositeOperation = 'source-atop';
    blob(262, 306, 70, 12, 0.02, 'rgba(170,255,0,0.8)');
    blob(166, 246, 14, 26, 0.2, 'rgba(180,255,0,0.95)');
    if (up) blob(374, 150, 9, 13, 0.5, 'rgba(180,255,0,0.9)');
    // muscle highlights on shoulder and haunch
    for (const [x, y, r] of [[318, 244, 34], [196, 248, 38]] as const) {
      const hl = g.createRadialGradient(x - 6, y - 10, 2, x, y, r);
      hl.addColorStop(0, 'rgba(250,0,0,0.55)');
      hl.addColorStop(1, 'rgba(250,0,0,0)');
      g.fillStyle = hl;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'source-over';
    // short tail, flicked up
    blob(158, 228, 7, 15, 0.6, 'rgb(150,40,0)');
    blob(156, 236, 5, 10, 0.6, 'rgb(190,255,0)');
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

/** Soft round sprite for particles. */
export function makeDotTexture(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export { rng };

/**
 * A fir bough seen from above, base at the left and tip at the right: a stem, side shoots
 * fanning forward, and needles crowding every shoot. Red = how lit, green = random,
 * blue = fresh growth at the tips.
 */
export function makeBoughTexture(w = 512, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, w, h);
  g.lineCap = 'round';
  const r = rng(4242);
  const cy = h / 2;
  const half = (u: number) => h * 0.46 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.1) / 0.92))), 0.75) * (u < 0.1 ? 0 : 1);
  const stemY = (u: number) => cy + Math.sin(u * 4.0) * h * 0.02;
  const needle = (x: number, y: number, a: number, L: number, lit: number, fresh: number) => {
    g.strokeStyle = `rgb(${Math.round(Math.min(1, lit) * 255)},${Math.round(r() * 255)},${Math.round(fresh * 255)})`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
    g.stroke();
  };
  // a few dead twigs on the shaded inner part of the bough
  g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) {
    const u = 0.04 + r() * 0.3;
    const x = u * w;
    const s = r() < 0.5 ? -1 : 1;
    const L = h * (0.08 + r() * 0.12);
    g.strokeStyle = `rgb(${40 + Math.round(r() * 30)},${Math.round(r() * 255)},0)`;
    g.beginPath();
    g.moveTo(x, stemY(u));
    g.lineTo(x + L * 0.7, stemY(u) + s * L);
    g.stroke();
  }
  // the stem
  g.lineWidth = 5;
  g.strokeStyle = 'rgb(55,128,0)';
  g.beginPath();
  for (let u = 0; u <= 0.97; u += 0.02) g.lineTo(u * w, stemY(u));
  g.stroke();
  // side shoots, each a little fan of needles; drawn back to front so the tips sit on top
  const shoots: { u: number; s: number }[] = [];
  for (let u = 0.14; u < 0.95; u += 0.022 + r() * 0.01) {
    shoots.push({ u, s: -1 }, { u: u + 0.012, s: 1 });
  }
  for (const sh of shoots) {
    const x0 = sh.u * w;
    const y0 = stemY(sh.u);
    const reach = half(sh.u + 0.05) * (0.8 + r() * 0.3);
    const a = sh.s * (0.95 + r() * 0.25); // angled forward, toward the tip
    const L = reach / Math.sin(Math.abs(a));
    const steps = Math.max(4, Math.round(L / 3.2));
    g.lineWidth = 2;
    g.strokeStyle = 'rgb(60,128,0)';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L);
    g.stroke();
    g.lineWidth = 2.6;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      const px = x0 + Math.cos(a) * L * k;
      const py = y0 + Math.sin(a) * L * k;
      const fresh = Math.max(0, (k - 0.72) / 0.28) * Math.max(0, (sh.u - 0.5) / 0.5) * (0.6 + r() * 0.4);
      const lit = 0.3 + 0.35 * k + 0.25 * sh.u + (r() - 0.5) * 0.25;
      const nl = h * (0.035 + r() * 0.02) * (1 - k * 0.25);
      for (const side of [-1, 1]) needle(px, py, a + side * (0.75 + r() * 0.35) * 1 - 0.2 * sh.s, nl, lit, fresh);
    }
  }
  // needles along the stem itself near the tip
  g.lineWidth = 1.9;
  for (let u = 0.6; u < 0.99; u += 0.006) {
    const x = u * w;
    const y = stemY(u);
    for (const side of [-1, 1]) needle(x, y, side * (0.7 + r() * 0.4), h * (0.03 + r() * 0.015), 0.6 + 0.35 * r(), Math.max(0, (u - 0.85) / 0.15));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}
