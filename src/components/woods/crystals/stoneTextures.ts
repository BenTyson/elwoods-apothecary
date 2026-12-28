import * as THREE from 'three';
import { rng } from '../forest/textures';

function canvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!] as const;
}

/** Grey feldspar with flashes of electric blue, teal and gold (labradorescence). */
export function labradoriteTexture() {
  const [c, g] = canvas();
  const r = rng(808);
  g.fillStyle = '#2f363b';
  g.fillRect(0, 0, 512, 512);
  // fine grain
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.06})`;
    g.fillRect(r() * 512, r() * 512, 2, 2);
  }
  g.globalCompositeOperation = 'lighter';
  g.filter = 'blur(14px)';
  const cols = ['47,140,255', '40,210,200', '90,110,255', '230,190,90', '60,230,160'];
  for (let i = 0; i < 26; i++) {
    const x = r() * 512,
      y = r() * 512;
    const w = 40 + r() * 160,
      h = 10 + r() * 40;
    g.save();
    g.translate(x, y);
    g.rotate(-0.5 + r() * 0.3);
    const col = cols[Math.floor(r() * cols.length)];
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, w);
    grd.addColorStop(0, `rgba(${col},${0.55 + r() * 0.35})`);
    grd.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grd;
    g.scale(1, h / w);
    g.beginPath();
    g.arc(0, 0, w, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.filter = 'none';
  g.globalCompositeOperation = 'source-over';
  // dark twin lines
  g.strokeStyle = 'rgba(10,14,16,.5)';
  for (let i = 0; i < 9; i++) {
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    const y = r() * 512;
    g.moveTo(0, y);
    g.bezierCurveTo(170, y - 60 + r() * 120, 340, y - 60 + r() * 120, 512, y + (r() - 0.5) * 80);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  t.repeat.set(0.45, 0.45);
  t.offset.set(0.5, 0.5);
  return t;
}

/** Milky chalcedony with green, branching "moss" inside. */
export function mossAgateTexture() {
  const [c, g] = canvas();
  const r = rng(77);
  const base = g.createLinearGradient(0, 0, 512, 512);
  base.addColorStop(0, '#e6ebe0');
  base.addColorStop(1, '#c9d3c4');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    if (depth <= 0 || len < 3) return;
    const nx = x + Math.cos(a) * len,
      ny = y + Math.sin(a) * len;
    g.strokeStyle = `rgba(${40 + r() * 30},${90 + r() * 40},${40 + r() * 20},${0.35 + r() * 0.4})`;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(nx, ny);
    g.stroke();
    branch(nx, ny, a + (r() - 0.5) * 0.9, len * 0.82, w * 0.8, depth - 1);
    if (r() < 0.55) branch(nx, ny, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), len * 0.7, w * 0.7, depth - 1);
  };
  g.filter = 'blur(1.2px)';
  for (let i = 0; i < 26; i++) branch(r() * 512, 512 - r() * 140, -Math.PI / 2 + (r() - 0.5) * 1.2, 18 + r() * 18, 3, 9);
  for (let i = 0; i < 14; i++) branch(r() * 512, r() * 512, r() * Math.PI * 2, 10 + r() * 10, 2, 7);
  g.filter = 'blur(8px)';
  g.fillStyle = 'rgba(70,120,60,.25)';
  for (let i = 0; i < 18; i++) {
    g.beginPath();
    g.arc(r() * 512, r() * 512, 10 + r() * 30, 0, Math.PI * 2);
    g.fill();
  }
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
