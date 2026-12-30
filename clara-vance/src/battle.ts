import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeClara } from './clara';
import { rng } from './layout.mjs';
import type { SceneApi } from './scene';
import { woodTexture } from './textures';
import tl from './timeline4.json';

// The battle format: a sand table with painted wooden pegs. One peg is 50 men, in every shot.
// North is -z (the far side). The Romans come from the north and face south, so the river is on their right: -x.
// The whole battle is one function of a battle clock T, so every shot shows the same battle, only at another moment.
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
export const scene4 = (n: string) => tl.scenes.find((q) => q.name === n)!;
export const cue4 = (sc: string, line: string, w: string, n = 0) => tl.voice.find((q) => q.line === line)!.words.filter((x) => x.w.toLowerCase().startsWith(w))[n].s - scene4(sc).start;
export const len4 = (n: string) => scene4(n).dur + scene4(n).tail;
export const MEN = { romanFoot: 1600, romanHorse: 120, foot: 800, horse: 200, camp: 200 }; // pegs. 10,000 Romans stay in the camp

// ---- the battle clock: 0 straight line, 1 crescent, 2 contact, 3 pocket
const HALF = 3.55, Z0 = 2.2, SP = 0.19;
const bulge = (T: number) => T < 2 ? 1.75 * sm(T, 0, 1) : mix(1.75, -3.15, sm(T, 2, 3));
const lineZ = (x: number, T: number) => Z0 - bulge(T) * (1 - cl(Math.abs(x) / HALF) ** 2);
const adv = (T: number) => mix(-2.7, Z0 - 1.95, cl((T - 1)) ** 1.35) + 5.4 * sm(T, 2, 2.95);
type Peg = { kind: 'roman' | 'celt' | 'iber' | 'afri'; x: number; r: number; j: number; fall: number; col: number };
type Pose = { x: number; z: number; yaw: number; go: number };

const roster = () => {
  const P: Peg[] = [];
  // 1,400 Roman foot in the field: 36 files, far deeper than they are wide for their number
  for (let i = 0; i < MEN.romanFoot - MEN.camp; i++) { const f = i % 36, r = Math.floor(i / 36); P.push({ kind: 'roman', x: (f - 17.5) * 0.184, r, j: i, col: f, fall: r < 5 && hash(i, 9) < 0.2 ? 2.05 + hash(i, 3) * 0.95 : 99 }); }
  // Celts and Iberians in alternating companies, 600 pegs; the thin crescent
  for (let i = 0; i < 600; i++) { const f = i % 50, r = Math.floor(i / 50); P.push({ kind: Math.floor(f / 5) % 2 ? 'iber' : 'celt', x: (f - 24.5) * (HALF * 2 / 50), r, j: 3000 + i, col: f, fall: hash(i, 5) < (Math.floor(f / 5) % 2 ? 0.07 : 0.2) * (1 - Math.abs(f - 24.5) / 40) ? 2.02 + hash(i, 6) * 0.95 : 99 }); }
  // Africans: a column at each end, 200 pegs
  for (let i = 0; i < 200; i++) { const s = i % 2 ? 1 : -1, k = i >> 1; P.push({ kind: 'afri', x: s * (HALF + 0.3 + (k % 5) * 0.2), r: Math.floor(k / 5), j: 5000 + i, col: k % 5, fall: 99 }); }
  return P;
};
const place = (p: Peg, T0: number, out: Pose) => {
  const T = Math.min(T0, p.fall), jx = (hash(p.j, 1) - 0.5) * 0.085, jz = (hash(p.j, 2) - 0.5) * 0.1;
  if (p.kind === 'roman') {
    const pack = 1 + 0.2 * (1 - sm(T, 0.9, 1.45)), x = p.x * pack * mix(1, 0.9, sm(T, 2, 3)), front = Math.min(adv(T), lineZ(x * 0.98, T) - 0.24);
    const deep = 38 * SP * mix(1.08, 0.96, sm(T, 0.9, 1.9)), rear = adv(T) - deep + 0.9 * sm(T, 2, 3); out.x = x + jx; out.z = mix(front, rear, p.r / 38) + jz; out.yaw = 0; out.go = sm(T, 1, 1.1) * (1 - 0.35 * sm(T, 2, 2.1));
  } else if (p.kind === 'afri') { out.x = p.x + jx; out.z = Z0 + 0.05 + p.r * 0.2 + jz; out.yaw = Math.PI; out.go = 0; }
  else { const z = lineZ(p.x, T); out.x = p.x + jx; out.z = z + p.r * 0.19 * mix(1, 0.8, sm(T, 2, 3)) + jz; out.yaw = Math.PI; out.go = T > 2 ? 0.7 : sm(T, 0, 0.1) * (1 - sm(T, 0.9, 1)); }
  return out;
};

export const createBattle = (renderer: THREE.WebGLRenderer, aspect: number, shot: string): SceneApi => {
  const r = rng(41), scene = new THREE.Scene(); scene.background = new THREE.Color('#120d0a');
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.05).texture; scene.environmentIntensity = 0.18;
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o });
  const add = (o: THREE.Object3D, to: THREE.Object3D = scene) => { o.traverse((q) => { q.castShadow = q.receiveShadow = true; }); to.add(o); return o; };
  const oak = woodTexture({ base: '#7a4d2e', dark: '#452a18', seed: 2, rings: 30 }), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const q = new THREE.InstancedMesh(g, m, n); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; for (let i = 0; i < n; i++) q.setMatrixAt(i, Z); scene.add(q); return q; };

  // ---- the table: pale August fields, trampled in the middle, and the river Aufidus on the west side
  const W = 15, H = 28, CZ = -3.6, riverX = (z: number) => -6.45 + 0.24 * Math.sin(z * 0.42 + 0.6) + 0.16 * Math.sin(z * 1.1);
  const field = (() => { const c = document.createElement('canvas'); c.width = 1500; c.height = 2800; const x = c.getContext('2d')!, px = (a: number) => (a + W / 2) * 100, pz = (a: number) => (a - CZ + H / 2) * 100;
    x.fillStyle = '#cbb890'; x.fillRect(0, 0, 1500, 2800);
    for (let i = 0; i < 260; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, ['rgba(140,118,80,.2)', 'rgba(232,220,190,.22)', 'rgba(112,122,78,.2)'][i % 3]); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.save(); x.translate(r() * 1500, r() * 2800); x.rotate(r() * 3); x.scale(60 + r() * 190, 25 + r() * 70); x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
    for (let i = 0; i < 26000; i++) { x.fillStyle = ['rgba(110,78,38,.28)', 'rgba(245,222,170,.3)', 'rgba(128,122,62,.24)'][i % 3]; x.fillRect(r() * 1500, r() * 2800, 1 + r() * 2.4, 1 + r() * 2.4); }
    // plough lines away from the fight, a dark bank along the river
    x.strokeStyle = 'rgba(120,88,44,.22)'; x.lineWidth = 3; for (const [a, b, n] of [[4.9, -11, 14], [-5, 7, 9]] as number[][]) for (let k = 0; k < n; k++) { x.beginPath(); x.moveTo(px(a), pz(b + k * 0.22)); x.lineTo(px(a + 2.3), pz(b + 0.7 + k * 0.22)); x.stroke(); }
    x.beginPath(); for (let k = 0; k <= 80; k++) { const z = CZ - H / 2 + (k / 80) * H; x.lineTo(px(riverX(z)), pz(z)); } x.lineCap = 'round'; x.strokeStyle = 'rgba(112,104,52,.55)'; x.lineWidth = 205; x.stroke(); x.strokeStyle = '#6f5a34'; x.lineWidth = 150; x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const top = new THREE.Mesh(new THREE.BoxGeometry(W, 0.3, H), [0, 1, 2, 3, 4, 5].map((i) => std({ map: i === 2 ? field : oak, roughness: 0.95 }))); top.position.set(0, -0.15, CZ); add(top);
  { const s = new THREE.Shape(); const L: [number, number][] = [], R: [number, number][] = []; for (let k = 0; k <= 80; k++) { const z = CZ - H / 2 + (k / 80) * H, w = 0.62 + 0.1 * Math.sin(z * 0.9); L.push([riverX(z) - w, -z]); R.push([riverX(z) + w, -z]); } [...L, ...R.reverse()].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b))); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, std({ color: '#2c6f78', roughness: 0.12, metalness: 0.1 })); m.position.y = 0.012; m.receiveShadow = true; scene.add(m); }
  for (const [w, h, x, z] of [[W + 0.9, 0.45, 0, CZ - H / 2 - 0.22], [W + 0.9, 0.45, 0, CZ + H / 2 + 0.22], [0.45, H, -W / 2 - 0.22, CZ], [0.45, H, W / 2 + 0.22, CZ]] as number[][]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, h === H ? H : 0.45), std({ map: oak, roughness: 0.45 })); m.position.set(x, -0.05, z); add(m); }

  // ---- peg soldiers, 0.34 high. Each kind is built from parts that can be told apart from above and close up.
  const roll = roster(), kinds = ['roman', 'celt', 'iber', 'afri'] as const, NOF = Object.fromEntries(kinds.map((k) => [k, roll.filter((p) => p.kind === k).length])) as Record<Peg['kind'], number>;
  const tint = (g: THREE.BufferGeometry, col: string, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); q.rotateX(rx); q.rotateZ(rz); q.translate(x, y, z); const c = new THREE.Color(col), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
  // pegs are light: 2,720 of them are drawn many times per frame. Close shots use more sides.
  const HI = !['fall', 'cannae', 'close', 'circle'].includes(shot), SEG = HI ? 12 : 7, cyl = (a: number, b: number, h: number, s = 9) => new THREE.CylinderGeometry(a, b, h, s), tube = (a: number, b: number, h: number) => new THREE.CylinderGeometry(a, b, h, SEG), ball = (q: number, w = HI ? 11 : 7, h = HI ? 8 : 5) => new THREE.SphereGeometry(q, w, h);
  const oval = (col: string, rim: string, boss: string, h = 0.105) => { const f = (q: number, z: number, c: string, back = 0) => { const g = new THREE.CircleGeometry(q, HI ? 20 : 10); g.scale(0.62, 1, 1); return tint(g, c, -0.045, 0.135, z, back); }; return [f(h, 0.084, '#8a5a34', Math.PI), f(h, 0.088, rim), f(h * 0.86, 0.094, col), tint(new THREE.BoxGeometry(0.014, h * 1.5, 0.01), boss, -0.045, 0.135, 0.102), ...(HI ? [tint(ball(0.02, 8, 5), boss, -0.045, 0.135, 0.102)] : [])]; };
  const sword = (len: number, w: number) => [tint(new THREE.BoxGeometry(w, len, 0.008), '#d8dad6', 0.092, 0.17 + len / 2, 0.05, 0.35), tint(new THREE.BoxGeometry(0.036, 0.012, 0.014), '#7a4d2e', 0.092, 0.165, 0.045, 0.35)];
  const skin = '#e0ab78', base = (col: string) => tint(cyl(0.082, 0.086, 0.022, HI ? 16 : 8), col, 0, 0.011, 0), head = tint(ball(0.05), skin, 0, 0.268, 0);
  const helmet = (plume: string) => [tint(new THREE.SphereGeometry(0.057, SEG, 3, 0, 6.3, 0, 1.5), '#c08a34', 0, 0.276, -0.003), tint(new THREE.BoxGeometry(0.03, 0.05, 0.125), plume, 0, 0.342, -0.004)];
  const GEO: Record<Peg['kind'], THREE.BufferGeometry> = {
    roman: mergeGeometries([base('#a52a1e'), tint(tube(0.056, 0.074, 0.11), '#b5342a', 0, 0.077, 0), tint(tube(0.05, 0.062, 0.1), '#b5342a', 0, 0.178, 0), head.clone(), ...helmet('#c22a20'), ...oval('#b5342a', '#e0bf7c', '#d6a53c'), ...sword(0.09, 0.016)])!,
    // the same helmet and shield, taken from dead Romans, but a blue tunic and a blue base
    afri: mergeGeometries([base('#1f3f63'), tint(tube(0.056, 0.074, 0.11), '#28507c', 0, 0.077, 0), tint(tube(0.05, 0.062, 0.1), '#28507c', 0, 0.178, 0), tint(ball(0.05), '#8a5a38', 0, 0.268, 0), ...helmet('#c22a20'), ...oval('#b5342a', '#e0bf7c', '#d6a53c'), ...sword(0.09, 0.016)])!,
    // bare above the waist, long swords without points
    celt: mergeGeometries([base('#1f3f63'), tint(tube(0.056, 0.07, 0.1), '#4a6b52', 0, 0.072, 0), tint(tube(0.058, 0.058, 0.014), '#7a4d2e', 0, 0.125, 0), tint(tube(0.056, 0.054, 0.1), skin, 0, 0.18, 0), tint(new THREE.TorusGeometry(0.036, 0.008, HI ? 6 : 3, HI ? 12 : 7), '#d6a53c', 0, 0.23, 0, Math.PI / 2), head.clone(), tint(new THREE.SphereGeometry(0.058, SEG, 3, 0, 6.3, 0, 1.45), '#c9862e', 0, 0.274, -0.008), ...oval('#d9a441', '#5e3a1e', '#5e3a1e'), ...sword(0.2, 0.02)])!,
    // white linen with a purple border, short pointed swords
    iber: mergeGeometries([base('#1f3f63'), tint(tube(0.057, 0.076, 0.11), '#f4efe2', 0, 0.082, 0), tint(tube(0.077, 0.079, 0.018), '#6b2f7a', 0, 0.034, 0), tint(tube(0.052, 0.058, 0.09), '#f4efe2', 0, 0.18, 0), tint(tube(0.05, 0.05, 0.014), '#6b2f7a', 0, 0.224, 0), tint(ball(0.05), '#c98f5e', 0, 0.268, 0), tint(new THREE.SphereGeometry(0.057, SEG, 3, 0, 6.3, 0, 1.4), '#33211a', 0, 0.274, -0.006), ...oval('#efe6cf', '#6b2f7a', '#6b2f7a'), ...sword(0.085, 0.016)])!,
  };
  // riders: a rocking-horse body, the same peg on top
  const horse = (coat: string, mane: string, kind: Peg['kind'], cloth: string) => { const rd = GEO[kind].clone(); rd.scale(0.8, 0.8, 0.8); rd.translate(0, 0.17, -0.02); const b = ball(0.075, 10, 7); b.scale(0.8, 0.85, 2.0); const nk = cyl(0.035, 0.055, 0.17, 7), hd = ball(0.04, 8, 6); hd.scale(0.75, 0.8, 1.7);
    return mergeGeometries([tint(new THREE.BoxGeometry(0.15, 0.02, 0.42), kind === 'roman' ? '#a52a1e' : '#1f3f63', 0, 0.01, 0), tint(b, coat, 0, 0.17, 0), ...[-1, 1].flatMap((s) => [-1, 1].map((e) => tint(cyl(0.018, 0.016, 0.14, 6), coat, s * 0.036, 0.085, e * 0.1))), tint(nk, coat, 0, 0.255, 0.145, 0.55), tint(hd, coat, 0, 0.325, 0.22, 0.45), tint(new THREE.BoxGeometry(0.014, 0.16, 0.05), mane, 0, 0.275, 0.115, 0.55), tint(cyl(0.012, 0.022, 0.15, 5), mane, 0, 0.15, -0.165, 0.45), tint(new THREE.BoxGeometry(0.135, 0.05, 0.13), cloth, 0, 0.205, -0.02), rd])!; };
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });
  const mesh = Object.fromEntries(kinds.map((k) => [k, inst(GEO[k], paint, NOF[k])])) as Record<Peg['kind'], THREE.InstancedMesh>;
  const castM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), castG = mergeGeometries([tint(new THREE.CylinderGeometry(0.052, 0.08, 0.3, 6, 1, true), '#fff', 0, 0.15, 0), tint(new THREE.OctahedronGeometry(0.066), '#fff', 0, 0.3, 0), tint(new THREE.CircleGeometry(0.1, 6), '#fff', -0.045, 0.135, 0.088)])!; castM.side = THREE.DoubleSide;
  const caster = HI ? 0 : Object.fromEntries(kinds.map((k) => { const c = inst(castG, castM, NOF[k]); c.receiveShadow = false; mesh[k].castShadow = false; c.instanceMatrix = mesh[k].instanceMatrix; return [k, c]; })); void caster;
  const HORSE = [ // west wing by the river: Roman citizens against Celts and Iberians. East wing: allies against Numidians.
    { n: 48, m: inst(horse('#8a5a34', '#2b1a12', 'roman', '#d6a53c'), paint, 48), x: -5.0, w: 5, side: -1, rome: true }, { n: 72, m: inst(horse('#6e4322', '#2b1a12', 'roman', '#efe6cf'), paint, 72), x: 5.35, w: 6, side: 1, rome: true },
    { n: 124, m: inst(horse('#3c2a20', '#1a120d', 'celt', '#4a6b52'), paint, 124), x: -5.0, w: 5, side: -1, rome: false }, { n: 76, m: inst(horse('#d9c7a4', '#8a6a48', 'iber', '#28507c'), paint, 76), x: 5.35, w: 6, side: 1, rome: false },
  ];

  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), AX = new THREE.Vector3(), o: Pose = { x: 0, z: 0, yaw: 0, go: 0 };
  const army = (T: number, f: number) => {
    const n = { roman: 0, celt: 0, iber: 0, afri: 0 }, t = f / 30;
    for (const p of roll) {
      place(p, T, o); const ph = t * 11 + hash(p.j, 4) * 6.3, d = cl((T - p.fall) / 0.09), fight = T > 2 && p.r < 3 && p.kind !== 'afri' ? 1 : 0;
      const hop = d > 0 ? 0 : Math.abs(Math.sin(ph)) * 0.035 * o.go, lean = 0.13 * o.go * (T > 2 && (p.kind === 'celt' || p.kind === 'iber') ? -0.8 : 1) + fight * 0.16 * Math.sin(ph * 1.3) * (1 - d);
      Q.setFromEuler(E.set(lean * (1 - d), o.yaw + (hash(p.j, 7) - 0.5) * 0.24 + fight * 0.2 * Math.sin(ph), Math.sin(ph) * 0.05 * o.go * (1 - d), 'YXZ'));
      if (d > 0) { const a = hash(p.j, 8) * 6.283; Q.premultiply(Q2.setFromAxisAngle(AX.set(Math.cos(a), 0, Math.sin(a)), 1.5 * d * d)); }
      mesh[p.kind].setMatrixAt(n[p.kind]++, M.compose(P.set(o.x, hop + 0.07 * Math.sin(Math.min(1, d) * 1.57), o.z), Q, S));
    }
    lead(T, f); kinds.forEach((k) => { mesh[k].instanceMatrix.needsUpdate = true; });
    HORSE.forEach((h, hi) => { for (let i = 0; i < h.n; i++) { const c = i % h.w, k = Math.floor(i / h.w), hit = sm(T, 1.05, 1.75), j = hi * 1000 + i, fallT = h.rome && h.side < 0 ? 1.8 + hash(j, 2) * 0.9 : hash(j, 3) < 0.06 ? 1.9 + hash(j, 4) : 99, d = cl((T - fallT) / 0.09), ph = t * 9 + hash(j) * 6.3, go = T > 1 ? (T < 1.8 ? 1 : 0.5) : 0, mill = sm(T, 1.7, 2) * (1 - d);
      const z = h.rome ? mix(-3.4, 0.1, hit) - k * 0.46 : mix(3.2, 0.62, hit) + k * 0.46, x = h.x + (c - (h.w - 1) / 2) * 0.2;
      Q.setFromEuler(E.set(0.09 * Math.sin(ph) * go * (1 - d), (h.rome ? 0 : Math.PI) + (hash(j, 5) - 0.5) * 0.3 + mill * 0.45 * Math.sin(ph * 0.4), 1.45 * d, 'YXZ')); h.m.setMatrixAt(i, M.compose(P.set(x + (hash(j, 6) - 0.5) * 0.06, Math.abs(Math.sin(ph)) * 0.05 * go * (1 - d) + 0.05 * d, z + (hash(j, 7) - 0.5) * 0.1 + mill * 0.06 * Math.sin(ph * 0.5)), Q, S)); } h.m.instanceMatrix.needsUpdate = true; });
  };

  // ---- the Vulturnus: a wind from the south. It blows dust from behind Hannibal into Roman faces.
  const puffM = std({ color: '#e2c48e', roughness: 1, transparent: true, opacity: 0.2, depthWrite: false }); puffM.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= pow(clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 1.8);\n#include <opaque_fragment>'); };
  const DN = 150, dust = inst(new THREE.IcosahedronGeometry(1, 2), puffM, DN); dust.castShadow = false; dust.receiveShadow = false; dust.renderOrder = 5;
  const wind = (T: number, f: number, k: number) => { for (let i = 0; i < DN; i++) { const c = (f / 30 * (0.42 + hash(i, 1) * 0.25) + hash(i, 2)) % 1, x = (hash(i, 3) - 0.5) * 7.4, z0 = lineZ(x, T) + 0.6, s = (0.22 + 0.75 * c) * Math.sin(Math.PI * Math.sqrt(c)) * k; dust.setMatrixAt(i, s < 0.01 ? Z : M.compose(P.set(x + 0.5 * Math.sin(c * 5 + i), 0.16 + 0.55 * c + 0.1 * hash(i, 4), z0 - 4.2 * c), Q.identity(), AX.set(s * 1.2, s * 0.62, s * 1.5))); } dust.instanceMatrix.needsUpdate = true; };

  // ---- the Roman camp in the north: tents, a palisade and the 10,000 men who stay behind
  { const tent = (() => { const s = new THREE.Shape(); s.moveTo(-0.28, 0); s.lineTo(0.28, 0); s.lineTo(0, 0.36); const g = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false }); return g; })(), tn = inst(tent, std({ color: '#efe2c4', roughness: 0.9 }), 18), CX = 4.2, CZ2 = -14.9; const m = new THREE.Matrix4();
    for (let i = 0; i < 18; i++) tn.setMatrixAt(i, m.makeTranslation(CX - 1.75 + (i % 6) * 0.7, 0, CZ2 - 1.1 + Math.floor(i / 6) * 0.95)); const st = inst(new THREE.ConeGeometry(0.045, 0.42, 5), std({ map: oak }), 150); for (let i = 0; i < 150; i++) { const a = (i / 150) * 4, e = Math.floor(a), u = (a - e) * 2 - 1; st.setMatrixAt(i, m.makeTranslation(CX + [u, 1, -u, -1][e] * 2.45, 0.2, CZ2 + [-1, u, 1, -u][e] * 1.75)); }
    const men = inst(GEO.roman, paint, MEN.camp); men.castShadow = HI; for (let i = 0; i < MEN.camp; i++) men.setMatrixAt(i, m.makeTranslation(CX - 2.2 + (i % 25) * 0.184, 0, CZ2 + 2.0 + Math.floor(i / 25) * 0.19)); }
  // olive trees away from the fight
  { const n = 34, tr = inst(cyl(0.03, 0.05, 0.3, 6), std({ map: oak }), n), lf = inst(new THREE.IcosahedronGeometry(0.2, 1), std({ color: '#6f7d4c', roughness: 0.9 }), n * 3), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const e = i % 2, x = e ? 6.5 + hash(i, 1) * 0.8 : -7.35 + hash(i, 1) * 0.15, z = -16.5 + hash(i, 2) * 26; tr.setMatrixAt(i, m.makeTranslation(x, 0.15, z)); for (let k = 0; k < 3; k++) lf.setMatrixAt(i * 3 + k, m.makeTranslation(x + (hash(i, 3 + k) - 0.5) * 0.2, 0.38 + k * 0.07, z + (hash(i, 6 + k) - 0.5) * 0.2)); } }
  // Hannibal and his brother Mago ride behind the thin centre. A tall standard marks Hannibal in every shot.
  const chiefG = horse('#f1e8d6', '#c9b89a', 'iber', '#6b2f7a'), chiefs = [0, 1].map((i) => { const g = new THREE.Group(); g.add(new THREE.Mesh(chiefG, paint)); g.scale.setScalar(i ? 1.15 : 1.4); if (!i) { const pole = new THREE.Mesh(cyl(0.012, 0.012, 1.0, 6), std({ map: oak })); pole.position.set(0.13, 0.5, -0.05); const disc = new THREE.Mesh(cyl(0.085, 0.085, 0.02, 20), std({ color: '#e0b04a', metalness: 0.7, roughness: 0.3 })); disc.rotation.x = Math.PI / 2; disc.position.set(0.13, 1.06, -0.05); const fl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.012), std({ color: '#6b2f7a' })); fl.position.set(0.29, 0.84, -0.05); g.add(pole, disc, fl); } add(g); return g; });
  const lead = (T: number, f: number) => chiefs.forEach((g, i) => { g.position.set(i ? 0.75 : 0, Math.abs(Math.sin(f * 0.2 + i)) * 0.03, lineZ(0, T) + 2.75 + 0.12 * i); g.rotation.y = Math.PI; });

  const clara = makeClara(woodTexture({ base: '#e2bb8a', dark: '#c4935f', seed: 9, rings: 12 }), oak); add(clara.root);
  const key = new THREE.SpotLight('#ffe0b4', 3.3, 0, 0.62, 0.7, 0); key.target.position.set(0, 0, 0); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.camera.near = 5; key.shadow.camera.far = 60; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.012;
  const dome = new THREE.DirectionalLight('#a9bcdc', 0.95); dome.castShadow = true; dome.shadow.mapSize.set(2048, 2048); Object.assign(dome.shadow.camera, { left: -10, right: 10, top: 16, bottom: -13, near: -25, far: 45 }); dome.shadow.bias = -0.0008; dome.shadow.normalBias = 0.02;
  scene.add(key, key.target, dome, dome.target, new THREE.HemisphereLight('#a9b7d6', '#7a5530', 0.55));
  const camera = new THREE.PerspectiveCamera(36, aspect, 0.5, 120), aim = new THREE.Vector3();
  const cam = (p: number[], q: number[], fov = 36) => { camera.fov = fov; camera.position.set(p[0], p[1], p[2]); camera.lookAt(aim.set(q[0], q[1], q[2])); camera.updateMatrixWorld(); return camera.position.distanceTo(aim); };
  const lerp = (a: number[], b: number[], t: number) => a.map((v, i) => mix(v, b[i], t));

  const shots: Record<string, () => (f: number) => { focus: number; exposure: number }> = {
    // the block closes up, then runs; the dust hits its front rank
    charge: () => { const go = cue4('charge', 'charge', 'charge'), pk = cue4('charge', 'charge', 'pack'), du = cue4('charge', 'charge', 'dust'), N = len4('charge'); return (f) => { const T = f < pk ? 0.9 + 0.0 * f : f < go ? mix(0.9, 1.12, sm(f, pk - 4, go)) : mix(1.12, 1.97, cl((f - go) / (N - go))); army(T, f); wind(T, f, sm(f, du - 10, du + 14)); clara.root.visible = false; const k = sm(f, go - 6, N), d = cam(lerp([-3.2, 9.6, 10.2], [-1.9, 4.6, 7.4], k), lerp([0.1, 0, -2.2], [0.15, 0.2, -0.1], k), 40); return { focus: d, exposure: 1.12 }; }; },
    // the bulge flattens and turns inside out, and the Romans pour into it
    fall: () => { const a = cue4('fall', 'fall', 'falls') - 8, N = len4('fall'); return (f) => { const T = 1.97 + 0.03 * cl(f / a) + mix(0, 1, sm(f, a, N - 8)); army(T, f); wind(T, f, 0.55 * (1 - sm(f, 10, 60))); const k = sm(f, 0, N - 10); clara.update({ x: 3.15, z: 7.5, y: 0, look: [0, 2], turn: 0.75, headTurn: 0.9, point: 0.55 * sm(f, a + 8, a + 24), nod: 0.12 }, f, camera.position); const d = cam(lerp([0.6, 17.5, 18.2], [0, 24.2, 13.4], k), lerp([0, 0, 0.2], [0, 0, 1.35], k), 36); return { focus: d, exposure: 1.12 }; }; },
  };
  return { scene, camera, key, dome, keyAt: [-13, 19, 12], lens: 0.05, update: shots[shot]() };
};
