import * as THREE from 'three';
import { createSyracuse, len5 } from '../src/syracuse';
// Looks for things that pass through each other in short 5, on the real scene, frame by frame.
const GY = 0.75, WT = 3.55, v = new THREE.Vector3(), im = new THREE.Matrix4(), wm = new THREE.Matrix4();
type Pt = [number, number, number];
const points = (o: THREE.Object3D, step = 1, skip?: (m: THREE.Mesh) => boolean): Pt[] => { const out: Pt[] = []; o.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh || !m.visible || skip?.(m)) return; const p = m.geometry.attributes.position, I = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh) : null;
  for (let k = 0; k < (I ? I.count : 1); k++) { wm.copy(m.matrixWorld); if (I) { I.getMatrixAt(k, im); if (Math.abs(im.determinant()) < 1e-9) continue; wm.multiply(im); } const st = step * (p.count > 400 ? 3 : 1); for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(wm); out.push([v.x, v.y, v.z]); } } }); return out; };
const armPts = (arm: THREE.Object3D): Pt[] => { const out: Pt[] = []; for (let x = -2.15; x <= 4.15; x += 0.04) { const k = x > 0 ? 1 - 0.42 * (x / 4.05) : 1; for (const y of [-0.12 * k, 0.12 * k]) for (const z of [-0.1 * k, 0.1 * k]) { v.set(x, y, z).applyMatrix4(arm.matrixWorld); out.push([v.x, v.y, v.z]); } } return out; };
const inBox = (p: Pt, a: Pt, b: Pt) => Math.min(...[0, 1, 2].map((i) => Math.min(p[i] - a[i], b[i] - p[i])));
const deep = (ps: Pt[], a: Pt, b: Pt) => { let d = 0; for (const p of ps) { const q = inBox(p, a, b); if (q > d) d = q; } return d; };
(window as any).audit = (shot: string) => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 16; const r = new THREE.WebGLRenderer({ canvas }); const api = createSyracuse(r, 9 / 16, shot), sc = api.scene, { mer, segs } = sc.userData as { mer: number[]; segs: number[][] };
  const hit: Record<string, [number, number, number]> = {}; const note = (k: string, f: number, d: number) => { if (d < 0.012) return; const h = hit[k]; if (!h) hit[k] = [f, f, d]; else { h[1] = f; h[2] = Math.max(h[2], d); } };
  const wall: [string, Pt, Pt][] = []; segs.forEach(([a, b]) => { wall.push(['wall', [-0.5, GY, b], [0.5, WT, a]], ['coping', [-0.56, WT - 0.03, b], [0.56, WT + 0.13, a]]); }); mer.forEach((z) => wall.push(['battlement', [0.23, WT + 0.13, z - 0.26], [0.53, WT + 0.55, z + 0.26]]));
  const low: Record<string, number> = {};
  for (let f = 0; f < len5(shot); f += 2) { api.update(f); sc.updateMatrixWorld(true); const by = (n: string) => sc.children.filter((o) => o.name === n && o.visible);
    const ships = by('ship'), men = by('man'), M: [string, Pt[]][] = [];
    by('arm').forEach((o) => M.push(['beam', armPts(o)])); for (const n of ['post', 'weight', 'claw', 'chain', 'hang', 'ladder', 'platform', 'clara']) by(n).forEach((o) => M.push([n, points(o)])); men.forEach((o, i) => M.push(['man' + i, points(o)])); ships.forEach((o, i) => M.push(['ship' + i, points(o, 2)]));
    for (const [n, ps] of M) { for (const [w, a, b] of wall) note(n + ' x ' + w, f, deep(ps, a, b)); if (!n.startsWith('ship')) note(n + ' under the ground', f, Math.max(0, ...ps.map((p) => (p[0] < -0.5 ? GY - 0.03 - p[1] : 0)))); }
    // people as upright cylinders
    men.forEach((m, i) => { const R = 0.1 * m.userData.k, H = 0.42 * m.userData.k, c = m.position; for (const [n, ps] of M) { if (n === 'man' + i || n.startsWith('ship') || (n.startsWith('man') && n < 'man' + i)) continue; let d = 0; for (const p of ps) { const q = Math.min(R - Math.hypot(p[0] - c.x, p[2] - c.z), c.y + H - p[1], p[1] - c.y); if (q > d) d = q; } note(`${n} x man${i}`, f, d); } });
    const wp = M.filter((q) => q[0] === 'weight').flatMap((q) => q[1]); const w = by('weight')[0]; if (w) { const c = w.position; for (const [n, ps] of M) if (n === 'post' || n === 'beam' || n === 'clara') note(`${n} x weight`, f, deep(ps, [c.x - 0.3, c.y - 0.9, c.z - 0.3], [c.x + 0.3, c.y - 0.1, c.z + 0.3])); } void wp;
    // ships: the inside of a hull as a tapered box, in its own space
    const sw = by('swimmers').flatMap((o) => points(o)); const fl = by('fleet') as THREE.InstancedMesh[]; const mats: [string, THREE.Matrix4][] = ships.map((s, i) => ['ship' + i, s.matrixWorld.clone()]); fl.forEach((q) => { for (let k = 0; k < q.count; k++) { q.getMatrixAt(k, im); if (Math.abs(im.determinant()) > 1e-9) mats.push(['fleet' + k, im.clone()]); } });
    const line: Pt[] = []; for (let a = 0; a <= 5.9; a += 0.1) { const hw = a > 5.3 ? 0.05 : 0.4 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs((a / 5.3) * 2 - 1), 3.2)), 0.62); for (const z of [-hw, hw]) for (const y of [-0.1, 0.4]) line.push([a, y, z]); }
    mats.forEach(([n, m], i) => { const inv = m.clone().invert(); mats.forEach(([n2, m2], j) => { if (i === j) return; let d = 0; for (const p of line) { v.set(...p).applyMatrix4(m2).applyMatrix4(inv); if (v.x < 0 || v.x > 5.3 || v.y < -0.3 || v.y > 0.45) continue; const hw = 0.4 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs((v.x / 5.3) * 2 - 1), 3.2)), 0.62); d = Math.max(d, hw - Math.abs(v.z)); } note([n, n2].sort().join(' x '), f, d); });
      let s = 0; for (const p of sw) { v.set(...p).applyMatrix4(inv); if (v.x < 0.2 || v.x > 5.1 || v.y < -0.3 || v.y > 0.4) continue; s = Math.max(s, 0.38 - Math.abs(v.z)); } note(`swimmers x ${n}`, f, s);
      let g = 0; for (const p of line) { v.set(...p).applyMatrix4(m); const sh = 1.05 + 0.16 * Math.sin(v.z * 1.7) + 0.1 * Math.sin(v.z * 4.1 + 1); if (v.y < 0.25) g = Math.max(g, sh + 0.15 - v.x); } note(`${n} x shore rocks`, f, g); });
  }
  void low; r.dispose(); r.forceContextLoss(); return Object.entries(hit).map(([k, [a, b, d]]) => `${k}: frames ${a}-${b}, ${d.toFixed(3)}`);
};
// Fast look without soft shadows: every wanted frame of a shot as one strip
(window as any).snap = (shot: string, frames: number[], w = 324, h = 576) => {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; const api = createSyracuse(r, w / h, shot);
  for (const l of [api.key, api.dome]) l?.shadow?.mapSize.set(1024, 1024); const out = document.createElement('canvas'); out.width = w * frames.length; out.height = h; const x = out.getContext('2d')!;
  frames.forEach((f, i) => { api.update(f); const a = api as any; if (a.keyAt) api.key.position.set(...(a.keyAt as Pt)); a.dome?.position.set(3, 14, 4); r.render(api.scene, api.camera); x.drawImage(canvas, i * w, 0); x.fillStyle = '#fff'; x.font = '20px sans-serif'; x.fillText(`${shot} ${f}`, i * w + 8, h - 10); }); r.dispose(); r.forceContextLoss(); return out.toDataURL('image/jpeg', 0.9);
};
// Things that appear, vanish or leap from one frame to the next while the camera can see them
(window as any).jumps = (shot: string) => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 16; const r = new THREE.WebGLRenderer({ canvas }); const api = createSyracuse(r, 9 / 16, shot), sc = api.scene, out: string[] = []; let old = new Map<string, THREE.Vector3>(); const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  for (let f = 0; f < len5(shot); f++) { api.update(f); sc.updateMatrixWorld(true); api.camera.updateMatrixWorld(true); fr.setFromProjectionMatrix(pm.multiplyMatrices(api.camera.projectionMatrix, api.camera.matrixWorldInverse)); const now = new Map<string, THREE.Vector3>();
    sc.children.forEach((o, i) => { if (!['ship', 'man', 'fleet', 'clara', 'arm', 'post', 'claw', 'weight', 'ladder', 'platform'].includes(o.name) || !o.visible) return; const I = o as THREE.InstancedMesh; if (I.isInstancedMesh) { for (let k = 0; k < I.count; k++) { I.getMatrixAt(k, im); if (Math.abs(im.determinant()) > 1e-9) now.set(`${o.name}${i}#${k}`, new THREE.Vector3(o.name === 'fleet' ? 2.65 : 0, 0.2, 0).applyMatrix4(im)); } } else now.set(`${o.name}${i}`, new THREE.Vector3(o.name === 'ship' ? 2.65 : 0, 0.2, 0).applyMatrix4(o.matrixWorld)); });
    const see = (p: THREE.Vector3) => fr.intersectsSphere(new THREE.Sphere(p, 1.5)); if (f) { now.forEach((p, k) => { const q = old.get(k); if (!q) { if (see(p)) out.push(`${k} appears at ${f}`); } else if (q.distanceTo(p) > 0.5 && see(p)) out.push(`${k} leaps ${q.distanceTo(p).toFixed(2)} at ${f}`); }); old.forEach((p, k) => { if (!now.has(k) && see(p)) out.push(`${k} vanishes at ${f}`); }); } old = now; }
  r.dispose(); r.forceContextLoss(); return out.slice(0, 12);
};
