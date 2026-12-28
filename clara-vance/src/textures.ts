import * as THREE from 'three';
import { rng } from './layout.mjs';

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };
const tex = (c: HTMLCanvasElement, wrap = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

// Flat-sawn timber: rings distorted around a few knots, plus fine pores. Tiles in both directions.
export const woodTexture = ({ base, dark, seed, rings }: { base: string; dark: string; seed: number; rings: number }) => {
  const W = 1024, H = 512, [c, x] = canvas(W, H), r = rng(seed * 101);
  const a = new THREE.Color(base).convertLinearToSRGB(), b = new THREE.Color(dark).convertLinearToSRGB();
  const knots = Array.from({ length: 3 }, () => [r(), r(), 0.03 + r() * 0.05]);
  const ph = Array.from({ length: 8 }, () => r() * 6.283), im = x.createImageData(W, H), T2 = Math.PI * 2;
  const line = Array.from({ length: H }, () => r());
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i / W, v = j / H;
    let d = v + 0.018 * Math.sin(T2 * u + ph[0]) + 0.01 * Math.sin(T2 * (2 * u + v) + ph[1]) + 0.005 * Math.sin(T2 * (5 * u - 2 * v) + ph[2]);
    let kn = 0;
    for (const k of knots) { let du = Math.abs(u - k[0]); du = Math.min(du, 1 - du) * 1.6; let dv = v - k[1]; if (dv > 0.5) dv -= 1; if (dv < -0.5) dv += 1; const g = Math.exp(-(du * du + dv * dv) / (k[2] * k[2])); d += g * 0.09 * Math.sign(dv || 1); kn += Math.exp(-(du * du + dv * dv * 1.5) / (k[2] * k[2] * 0.05)); }
    const ring = (((d * rings) % 1) + 1) % 1;
    let m = Math.pow(ring, 2.6) * 0.62 + 0.12 * Math.sin(T2 * d * 3 + ph[3]) + 0.1;
    m += (line[j] - 0.5) * 0.16 + (r() - 0.5) * 0.07 + kn * 0.8;
    m = Math.min(1, Math.max(0, m));
    const o = (j * W + i) * 4;
    im.data[o] = 255 * (a.r + (b.r - a.r) * m); im.data[o + 1] = 255 * (a.g + (b.g - a.g) * m); im.data[o + 2] = 255 * (a.b + (b.b - a.b) * m); im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return tex(c);
};

export const wallTexture = () => {
  const [c, x] = canvas(1024, 640), r = rng(77);
  x.fillStyle = '#4a4636'; x.fillRect(0, 0, 1024, 640);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '20,16,10' : '130,118,88'},${r() * 0.05})`; const s = 20 + r() * 120; x.beginPath(); x.ellipse(r() * 1024, r() * 640, s, s * 0.6, r() * 3, 0, 7); x.fill(); }
  return tex(c, false);
};

// The pinned drawing is a real plan of the model: an elliptical arena with radial frames.
export const paperMap = () => {
  const [c, x] = canvas(1040, 720);
  x.fillStyle = '#d8c49a'; x.fillRect(0, 0, 1040, 720);
  const r = rng(12); for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(110,74,30,${r() * 0.04})`; x.beginPath(); x.arc(r() * 1040, r() * 720, r() * 130, 0, 7); x.fill(); }
  x.strokeStyle = '#4b3320'; x.lineWidth = 5; x.translate(520, 360);
  for (const [a, b] of [[430, 300], [380, 258], [330, 215], [280, 172], [215, 120]]) { x.beginPath(); x.ellipse(0, 0, a, b, 0, 0, 7); x.stroke(); }
  x.lineWidth = 3; for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(t) * 215, Math.sin(t) * 120); x.lineTo(Math.cos(t) * 430, Math.sin(t) * 300); x.stroke(); }
  return tex(c, false);
};

// Cut face of the ground: turf, loam, wet clay, gravel.
export const soilTexture = () => {
  const [c, x] = canvas(1400, 360), r = rng(5);
  const bands: [number, string][] = [[0, '#6f6a35'], [26, '#5a3d24'], [120, '#6e4a2b'], [215, '#8a6238'], [300, '#6b5139']];
  bands.forEach(([y, col], i) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 360); for (let u = 0; u <= 1400; u += 14) x.lineTo(u, i ? y + Math.sin(u * 0.012 + i * 2) * 9 + Math.sin(u * 0.05 + i) * 3 : 0); x.lineTo(1400, 360); x.fill(); });
  for (let i = 0; i < 5200; i++) { const y = 20 + r() * 340; x.fillStyle = r() < 0.5 ? `rgba(30,18,8,${r() * 0.35})` : `rgba(210,170,120,${r() * 0.22})`; x.beginPath(); x.arc(r() * 1400, y, 0.8 + r() * (y > 290 ? 8 : 2.6), 0, 7); x.fill(); }
  return tex(c, false);
};
export const stoneTexture = () => {
  const [c, x] = canvas(1400, 360), r = rng(15);
  x.fillStyle = '#c9bea6'; x.fillRect(0, 0, 1400, 360);
  for (let i = 0; i < 3000; i++) { x.fillStyle = r() < 0.6 ? `rgba(90,76,54,${r() * 0.22})` : `rgba(255,250,235,${r() * 0.25})`; x.beginPath(); x.ellipse(r() * 1400, r() * 360, 2 + r() * 14, 0.8 + r() * 2.4, 0, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(70,56,38,.65)'; x.lineWidth = 5;
  for (const y of [120, 240]) { x.beginPath(); x.moveTo(0, y); x.lineTo(1400, y); x.stroke(); }
  for (let k = 0; k < 3; k++) for (let u = k % 2 ? 100 : 220; u < 1400; u += 280) { x.beginPath(); x.moveTo(u, k * 120); x.lineTo(u, k * 120 + 120); x.stroke(); }
  return tex(c, false);
};
