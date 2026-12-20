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
export function makeFoliageTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = size * 3;
  c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(0,0,0,0)';
  g.fillRect(0, 0, c.width, c.height);

  const leaf = (x: number, y: number, L: number, rot: number, v: number, round = false) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    const lv = Math.round(v * 255);
    // green channel carries a per-leaf random value, used for the aspen shimmer
    g.fillStyle = `rgb(${lv},${Math.round(Math.random() * 255)},${lv})`;
    g.beginPath();
    if (round) {
      // aspen: a rounded heart-shaped leaf with a fine point
      g.moveTo(L, 0);
      g.bezierCurveTo(L * 0.4, -L * 0.95, -L * 0.9, -L * 0.75, -L * 0.75, 0);
      g.bezierCurveTo(-L * 0.9, L * 0.75, L * 0.4, L * 0.95, L, 0);
    } else {
      g.moveTo(-L, 0);
      g.quadraticCurveTo(-L * 0.1, -L * 0.52, L, 0);
      g.quadraticCurveTo(-L * 0.1, L * 0.52, -L, 0);
    }
    g.fill();
    // midrib, slightly darker
    g.strokeStyle = `rgba(0,0,0,0.25)`;
    g.lineWidth = Math.max(0.6, L * 0.06);
    g.beginPath();
    g.moveTo(-L * 0.9, 0);
    g.lineTo(L * 0.85, 0);
    g.stroke();
    g.restore();
  };

  for (let cell = 0; cell < 3; cell++) {
    const r = rng(31 + cell * 17);
    const ox = cell * size;
    const cx = ox + size / 2;
    const cy = size / 2;
    const pts: { x: number; y: number; L: number; rot: number; v: number; round?: boolean }[] = [];
    if (cell === 0) {
      // a spray: several twigs fanning out, leaves along them
      const twigs = 7;
      for (let t = 0; t < twigs; t++) {
        const ang = -Math.PI / 2 + (t / (twigs - 1) - 0.5) * 2.6 + (r() - 0.5) * 0.3;
        const len = size * (0.24 + r() * 0.14);
        const steps = 16;
        for (let i = 2; i < steps; i++) {
          const k = i / steps;
          const bx = cx + Math.cos(ang) * len * k + (r() - 0.5) * 8;
          const by = cy + size * 0.16 + Math.sin(ang) * len * k * 0.9 + (r() - 0.5) * 8;
          for (let j = 0; j < 3; j++) {
            const side = j === 0 ? -1 : j === 1 ? 1 : 0;
            const L = size * (0.028 + r() * 0.022) * (1 - k * 0.35);
            const a = ang + side * (0.9 + r() * 0.4);
            const d = L * 1.2;
            const lx = bx + Math.cos(a) * d;
            const ly = by + Math.sin(a) * d;
            const lit = 0.35 + 0.65 * (1 - (ly - ox * 0) / size) * 0.7 + k * 0.25;
            pts.push({ x: lx, y: ly, L, rot: a + (r() - 0.5) * 0.5, v: Math.min(1, lit * (0.75 + r() * 0.35)) });
          }
        }
      }
    } else if (cell === 2) {
      // aspen: loose clusters of round leaves on slender stalks
      for (let i = 0; i < 520; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.pow(r(), 0.7);
        const x = cx + Math.cos(a) * d * size * 0.42;
        const y = cy + Math.sin(a) * d * size * 0.4;
        const L = size * (0.026 + r() * 0.016);
        const top = 1 - (y - cy + size * 0.4) / (size * 0.8);
        const v = 0.25 + 0.5 * top + 0.3 * d;
        pts.push({ x, y, L, rot: r() * Math.PI * 2, v: Math.min(1, v * (0.8 + r() * 0.3)), round: true });
      }
    } else {
      // a dense dome: leaves fill an ellipse, lit from above
      for (let i = 0; i < 1500; i++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r());
        const x = cx + Math.cos(a) * d * size * 0.44;
        const y = cy + size * 0.06 + Math.sin(a) * d * size * 0.36;
        if (y > size * 0.86) continue;
        const L = size * (0.02 + r() * 0.02);
        const top = 1 - (y - cy + size * 0.36) / (size * 0.72);
        const rim = d;
        const v = 0.18 + 0.5 * top + 0.35 * rim * rim;
        pts.push({ x, y, L, rot: r() * Math.PI * 2, v: Math.min(1, v * (0.8 + r() * 0.3)) });
      }
    }
    // keep every leaf well inside its cell so clusters never show a straight edge
    const inside = pts.filter((p) => Math.hypot(p.x - cx, p.y - cy) + p.L < size * 0.47);
    pts.length = 0;
    pts.push(...inside);
    // draw deep leaves first so the lit ones sit on top
    pts.sort((p, q) => p.v - q.v);
    g.save();
    g.beginPath();
    g.rect(ox + 2, 2, size - 4, size - 4);
    g.clip();
    for (const p of pts) leaf(p.x, p.y, p.L, p.rot, p.v, p.round);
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
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = rng(55);
  for (let i = 0; i < 70; i++) {
    const x0 = size * (0.2 + r() * 0.6);
    const h = size * (0.45 + r() * 0.5);
    const lean = (r() - 0.5) * size * 0.5;
    const w = size * (0.012 + r() * 0.012);
    const grd = g.createLinearGradient(0, size, 0, size - h);
    const v = 0.55 + r() * 0.45;
    grd.addColorStop(0, `rgba(${Math.round(v * 120)},${Math.round(v * 120)},${Math.round(v * 120)},1)`);
    grd.addColorStop(1, `rgba(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)},1)`);
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x0 - w, size);
    g.quadraticCurveTo(x0 + lean * 0.3, size - h * 0.6, x0 + lean, size - h);
    g.quadraticCurveTo(x0 + lean * 0.3 + w, size - h * 0.55, x0 + w, size);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/** Four drifts of wildflowers side by side: ox-eye daisies, lupines, wild roses, bluebells. */
export function makeFlowerTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = size * 4;
  c.height = size;
  const g = c.getContext('2d')!;
  const r = rng(303);
  const stem = (x0: number, x1: number, y1: number, w = 2) => {
    g.strokeStyle = '#4c6b33';
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, size);
    g.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 10, (size + y1) / 2, x1, y1);
    g.stroke();
    // a leaf or two on the way up
    for (let k = 0; k < 2; k++) {
      const t = 0.3 + r() * 0.35;
      const lx = x0 + (x1 - x0) * t,
        ly = size + (y1 - size) * t;
      const dir = r() < 0.5 ? -1 : 1;
      g.fillStyle = '#5a7a3a';
      g.beginPath();
      g.ellipse(lx + dir * 7, ly, 9, 3, dir * -0.6, 0, Math.PI * 2);
      g.fill();
    }
  };
  for (let cell = 0; cell < 4; cell++) {
    const ox = cell * size;
    g.save();
    g.beginPath();
    g.rect(ox + 2, 0, size - 4, size);
    g.clip();
    const n = cell === 1 ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const x0 = ox + size * (0.22 + r() * 0.56);
      const x1 = x0 + (r() - 0.5) * size * 0.3;
      const y1 = size * (0.12 + r() * 0.4);
      stem(x0, x1, y1 + (cell === 1 ? size * 0.25 : 0), cell === 1 ? 3 : 2);
      if (cell === 0) {
        // ox-eye daisy
        for (let pI = 0; pI < 14; pI++) {
          const a = (pI / 14) * Math.PI * 2;
          g.fillStyle = pI % 2 ? '#f6f3ea' : '#ebe7dc';
          g.beginPath();
          g.ellipse(x1 + Math.cos(a) * 9, y1 + Math.sin(a) * 6, 8, 2.6, a, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#e8b630';
        g.beginPath();
        g.arc(x1, y1, 4.5, 0, Math.PI * 2);
        g.fill();
      } else if (cell === 1) {
        // lupine spike: stacked florets, paler toward the tip
        const top = y1;
        for (let k = 0; k < 16; k++) {
          const t = k / 15;
          const yy = top + size * 0.25 - t * size * 0.3 + size * 0.05;
          const wv = 9 * (1 - t * 0.7);
          const col = t < 0.5 ? '#7b5bc4' : t < 0.8 ? '#9b7ed6' : '#c3b0ea';
          g.fillStyle = col;
          for (const sd of [-1, 1]) {
            g.beginPath();
            g.ellipse(x1 + sd * wv * 0.55, yy, wv * 0.55, 3.6, sd * 0.4, 0, Math.PI * 2);
            g.fill();
          }
        }
      } else if (cell === 2) {
        // wild rose: five soft pink petals around a gold heart
        for (let pI = 0; pI < 5; pI++) {
          const a = (pI / 5) * Math.PI * 2 + r();
          g.fillStyle = pI % 2 ? '#e58aa2' : '#d76f8c';
          g.beginPath();
          g.ellipse(x1 + Math.cos(a) * 7, y1 + Math.sin(a) * 6, 7.5, 6, a, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#f0c75a';
        g.beginPath();
        g.arc(x1, y1, 3.2, 0, Math.PI * 2);
        g.fill();
      } else {
        // bluebells nodding along an arched stem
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
      }
    }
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
