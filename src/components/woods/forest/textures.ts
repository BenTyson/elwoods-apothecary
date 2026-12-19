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
