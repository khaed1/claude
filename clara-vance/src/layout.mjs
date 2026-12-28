// Geometry of the Fidenae model. Shared by the physics bake (node) and the renderer (browser).
// Every box is defined with its length along local X so the wood grain follows the timber.
export const FPS = 30;
export const T = {
  buildEnd: 78,      // last timber lands
  crowdStart: 70,
  crowdEnd: 122,
  openStart: 128,    // front bays lift apart
  openEnd: 150,
  closeStart: 226,
  closeEnd: 244,
  fall: 252,         // physics takes over
  simFrames: 130,
  total: 435,
};
export const BAYS = 32;
export const TIERS = 5;
const IN = [1.3, 0.92], OUT = [2.75, 2.3];
const BASE_H = 0.34, RISE = 0.25;

// deterministic random
export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ray angles spaced by equal arc length on the outer ellipse, so all facade bays match
const angles = (() => {
  const N = 4000, acc = [0];
  const p = (i) => { const t = (i / N) * Math.PI * 2; return [Math.cos(t) * OUT[0], Math.sin(t) * OUT[1]]; };
  for (let i = 1; i <= N; i++) { const a = p(i - 1), b = p(i); acc.push(acc[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); }
  const out = [];
  let j = 0;
  for (let k = 0; k < BAYS; k++) {
    const target = (k / BAYS) * acc[N];
    while (acc[j] < target) j++;
    out.push((j / N) * Math.PI * 2);
  }
  return out;
})();

export const at = (i, s) => {
  const t = angles[((i % BAYS) + BAYS) % BAYS];
  const x = IN[0] + (OUT[0] - IN[0]) * s, z = IN[1] + (OUT[1] - IN[1]) * s;
  return [Math.cos(t) * x, Math.sin(t) * z];
};

// quaternion taking X to dir and keeping local Y as upright as possible
const quatFromBasis = (x, y, z) => {
  const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2];
  const tr = m00 + m11 + m22;
  let s;
  if (tr > 0) { s = 0.5 / Math.sqrt(tr + 1); return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]; }
  if (m00 > m11 && m00 > m22) { s = 2 * Math.sqrt(1 + m00 - m11 - m22); return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  if (m11 > m22) { s = 2 * Math.sqrt(1 + m11 - m00 - m22); return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
  s = 2 * Math.sqrt(1 + m22 - m00 - m11); return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const beam = (a, b, h, w, extra) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const x = norm(d);
  const up = Math.abs(x[1]) > 0.95 ? norm([a[0], 0, a[2]]) : [0, 1, 0];
  const z = norm(cross(x, up)), y = cross(z, x);
  return { size: [Math.hypot(...d), h, w], pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], quat: quatFromBasis(x, y, z), ...extra };
};

export const PANEL = { h: 0.86, t: 0.045 };
export const PEG = { r: 0.042, h: 0.17 };

export const buildPieces = () => {
  const r = rng(7);
  const out = [];
  const rakeY = (s) => BASE_H + s * TIERS * RISE;
  for (let i = 0; i < BAYS; i++) {
    const v = (s, y) => { const p = at(i, s); return [p[0], y, p[1]]; };
    const mid = (s, y, j) => { const p = at(j, s); return [p[0], y, p[1]]; };
    for (const s of [0.02, 0.26, 0.5, 0.74, 0.98]) out.push(beam(v(s, 0), v(s, rakeY(s) - 0.07), 0.062, 0.062, { kind: 'post', bay: i, order: 0 }));
    out.push(beam(v(0, rakeY(0) - 0.035), v(1, rakeY(1) - 0.035), 0.07, 0.06, { kind: 'raker', bay: i, order: 2 }));
    out.push(beam(v(0.26, 0.42), v(1, 0.42), 0.045, 0.04, { kind: 'ledger', bay: i, order: 1 }));
    out.push(beam(v(0.5, 0.86), v(1, 0.86), 0.045, 0.04, { kind: 'ledger', bay: i, order: 1 }));
    out.push(beam(v(0.5, 0.1), v(0.74, 0.8), 0.036, 0.034, { kind: 'brace', bay: i, order: 1 }));
    out.push(beam(v(0.74, 0.1), v(0.98, 0.84), 0.036, 0.034, { kind: 'brace', bay: i, order: 1 }));
    for (let k = 0; k < TIERS; k++) for (let q = 0; q < 2; q++) {
      const s = (k + 0.27 + q * 0.5) / TIERS;
      const y = rakeY((k + 1) / TIERS) - 0.0;
      const a = mid(s, y, i), b = mid(s, y, i + 1);
      const w = 0.135 + 0.0 * r();
      const p = beam(a, b, 0.036, w, { kind: 'seat', bay: i, tier: k, q, order: 3 + k * 0.4 });
      p.size[0] *= 0.985;
      out.push(p);
    }
    for (let k = 1; k <= TIERS; k++) { // riser boards
      const s = (k - 1 + 0.02) / TIERS, y = rakeY(k / TIERS) - 0.12;
      const p = beam(mid(s, y, i), mid(s, y, i + 1), 0.17, 0.022, { kind: 'riser', bay: i, tier: k - 1, order: 2.8 + k * 0.4 });
      p.size[0] *= 0.97;
      out.push(p);
    }
    for (let l = 0; l < 2; l++) {
      const y = PANEL.h * (l + 0.5) + l * 0.045 + 0.005;
      const p = beam(mid(1.055, y, i), mid(1.055, y, i + 1), PANEL.h, PANEL.t, { kind: 'panel', bay: i, level: l, order: 5 + l });
      out.push(p);
      const y2 = PANEL.h * (l + 1) + l * 0.045 + 0.028;
      const c = beam(mid(1.07, y2, i), mid(1.07, y2, i + 1), 0.045, 0.12, { kind: 'cornice', bay: i, level: l, order: 5.5 + l });
      out.push(c);
    }
  }
  const boxes = out.length;
  // spectators
  for (let i = 0; i < BAYS; i++) for (let k = 0; k < TIERS; k++) {
    const n = 2 + Math.round(k * 0.55 + r() * 0.9);
    for (let c = 0; c < n; c++) {
      if (r() < 0.08) continue;
      const u = (c + 0.5 + (r() - 0.5) * 0.35) / n;
      const s = (k + 0.42 + (r() - 0.5) * 0.12) / TIERS;
      const a = at(i, s), b = at(i + 1, s);
      const y = rakeY((k + 1) / TIERS) + 0.018 + PEG.h / 2;
      const yaw = r() * 0.6;
      out.push({ kind: 'peg', bay: i, tier: k, size: [PEG.r * 2, PEG.h, PEG.r * 2], pos: [a[0] + (b[0] - a[0]) * u, y, a[1] + (b[1] - a[1]) * u], quat: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], tint: r(), rand: r() });
    }
  }
  out.forEach((p, i) => { p.id = i; if (p.rand === undefined) p.rand = r(); });
  return { pieces: out, boxes };
};

export const bayAngle = (i) => { const a = at(i, 1), b = at(i + 1, 1); return Math.atan2(a[1] + b[1], a[0] + b[0]); };
// The bays facing the camera: these open up, and this is where the failure starts.
export const FRONT = 1.12; // radians, +z slightly toward +x
export const angDist = (a, b) => { const d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; };
export const CLARA = [-0.12, 3.75];
// frame at which a timber starts dropping into place (it lands 13 frames later)
export const buildStart = (p) => -34 + (1 - angDist(bayAngle(p.bay), FRONT) / Math.PI) * 62 + (p.order ?? 0) * 4.6 + p.rand * 5;
