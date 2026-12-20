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
  c.width = size * 2;
  c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(0,0,0,0)';
  g.fillRect(0, 0, c.width, c.height);

  const leaf = (x: number, y: number, L: number, rot: number, v: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    const lv = Math.round(v * 255);
    g.fillStyle = `rgb(${lv},${lv},${lv})`;
    g.beginPath();
    g.moveTo(-L, 0);
    g.quadraticCurveTo(-L * 0.1, -L * 0.52, L, 0);
    g.quadraticCurveTo(-L * 0.1, L * 0.52, -L, 0);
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

  for (let cell = 0; cell < 2; cell++) {
    const r = rng(31 + cell * 17);
    const ox = cell * size;
    const cx = ox + size / 2;
    const cy = size / 2;
    const pts: { x: number; y: number; L: number; rot: number; v: number }[] = [];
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
    for (const p of pts) leaf(p.x, p.y, p.L, p.rot, p.v);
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
