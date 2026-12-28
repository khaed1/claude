import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PEG } from './layout.mjs';
import { soilTexture, stoneTexture } from './textures';

// The explainer bench: one slice of the arena on a block of ground. Five posts, a beam, and a load.
export type RigState = {
  kind: 'ground' | 'joints' | 'law' | 'coins' | 'empty';
  sink?: number[]; load?: number[]; sway?: number; jump?: number; loose?: number; slab?: number; frame?: number; coins?: number; nailDrop?: number;
};
export const POSTS = [-1.16, -0.58, 0, 0.58, 1.16], TOP = 0.92, H = 1.35;

export const makeRig = (pine: THREE.Texture, _oak: THREE.Texture, brass: THREE.Material, pegGeo: THREE.BufferGeometry, headGeo: THREE.BufferGeometry) => {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.65, ...o });
  const group = new THREE.Group();
  const box = (x: number, y: number, z: number, m: THREE.Material) => {
    const g = new RoundedBoxGeometry(x, y, z, 1, Math.min(0.014, y * 0.3, z * 0.3)), u = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position, n = g.attributes.normal;
    const long = y > x; // grain along the timber
    for (let i = 0; i < u.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i); const side = Math.abs(n.getY(i)) > 0.7; const across = Math.abs(n.getZ(i)) > 0.7 || side ? (long ? a : side ? c : b) : c; u.setXY(i, (long ? b : a) * 0.42 + x, across); }
    return new THREE.Mesh(g, m);
  };
  const wood = std({ map: pine, color: '#d9bd9d' }), dark = std({ map: pine, color: '#a97b58' }), plankM = std({ map: pine });
  const soilT = soilTexture(), stoneT = stoneTexture();
  const ground = new THREE.Group(), sm = std({ map: soilT, roughness: 1 });
  ground.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(3.1, TOP, 1.5), [std({ color: '#6b4a2c', roughness: 1 }), std({ color: '#6b4a2c', roughness: 1 }), std({ color: '#67683a', roughness: 1 }), sm, sm, sm]), {}));
  ground.children[0].position.set(0, TOP / 2, -0.72);
  const turf = new THREE.InstancedMesh(new THREE.ConeGeometry(0.014, 0.09, 4), std({ color: '#7c7d42', roughness: 1 }), 700);
  const M = new THREE.Matrix4(); let sd = 3; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let i = 0; i < 700; i++) turf.setMatrixAt(i, M.makeRotationZ((r() - 0.5) * 0.7).setPosition(-1.53 + r() * 3.06, TOP + 0.03, -1.45 + r() * 1.42));
  ground.add(turf);
  const stM = std({ map: stoneT, roughness: 0.85 }), stTop = std({ color: '#c9bea6', roughness: 0.85 });
  const stone = new THREE.Mesh(new THREE.BoxGeometry(3.1, TOP, 1.5), [stTop, stTop, stTop, stM, stM, stM]); stone.position.set(0, TOP / 2, -0.72);
  group.add(ground, stone);

  const PZ = 0.09; // posts stand just proud of the cut face, so we can watch them go down
  const posts = POSTS.map(() => { const g = new THREE.Group(); const m = box(0.13, H + 0.1, 0.13, dark); m.position.y = H / 2 - 0.05; g.add(m); group.add(g); return g; });
  const beams = POSTS.slice(1).map(() => { const m = box(0.62, 0.12, 0.15, wood); group.add(m); return m; });
  const planks = POSTS.slice(1).map(() => { const m = box(0.59, 0.05, 0.62, plankM); group.add(m); return m; });
  const nails = POSTS.map(() => { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 16), brass); h.rotation.x = Math.PI / 2; const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.2, 8), brass); s.rotation.x = Math.PI / 2; s.position.z = -0.1; g.add(h, s); group.add(g); return g; });
  const weights = POSTS.map(() => { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.26, 28), brass); a.position.y = 0.13; const k = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.07, 16), brass); k.position.y = 0.29; const t = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), brass); t.position.y = 0.36; g.add(a, k, t); group.add(g); return g; });
  const cols = ['#b5483a', '#d9a441', '#e9dcc0', '#5f7f86', '#7d8a55', '#c98a62'];
  const pegs = Array.from({ length: 20 }, (_, i) => { const g = new THREE.Group(); g.add(new THREE.Mesh(pegGeo, std({ color: cols[(i * 5) % 6], roughness: 0.5 })), new THREE.Mesh(headGeo, std({ color: '#dcb07c', roughness: 0.6 }))); g.scale.setScalar(1.75); group.add(g); return g; });

  // coins and the man who wants them
  const coinSet = new THREE.Group(); group.add(coinSet);
  const coinG = new THREE.CylinderGeometry(0.27, 0.27, 0.05, 40), rim = new THREE.TorusGeometry(0.25, 0.014, 8, 40);
  const coins = Array.from({ length: 34 }, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(coinG, brass)); const t = new THREE.Mesh(rim, brass); t.rotation.x = Math.PI / 2; t.position.y = 0.026; const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10), brass); e.scale.set(0.8, 0.16, 1.1); e.position.y = 0.025; g.add(t, e); coinSet.add(g); return g; });
  const man = new THREE.Group(); man.add(new THREE.Mesh(pegGeo, std({ color: '#efe6d2', roughness: 0.55 })), new THREE.Mesh(headGeo, std({ color: '#dcb07c' })));
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.0065, 8, 28), std({ color: '#9c2f22' })); sash.rotation.set(Math.PI / 2, 0.45, 0); sash.position.y = 0.0; man.add(sash);
  man.scale.setScalar(7.4); man.position.set(-0.62, 0.63, 0); coinSet.add(man);

  const update = (s: RigState, f: number) => {
    const isCoins = s.kind === 'coins'; coinSet.visible = isCoins;
    ground.visible = s.kind === 'ground'; stone.visible = s.kind === 'law' || s.kind === 'joints';
    const show = !isCoins && s.kind !== 'empty'; for (const a of [posts, beams, planks, nails]) a.forEach((o) => { o.visible = show; });
    weights.forEach((w) => { w.visible = show && s.kind !== 'joints'; }); pegs.forEach((p) => { p.visible = s.kind === 'joints'; });
    if (s.kind === 'empty') { [...weights, ...pegs].forEach((o) => { o.visible = false; }); return; }
    if (isCoins) {
      coins.forEach((c, i) => {
        const stack = [0, 1, 0, 2, 1, 0, 2][i % 7], level = Array.from({ length: i }, (_, j) => j).filter((j) => [0, 1, 0, 2, 1, 0, 2][j % 7] === stack).length;
        const t = (s.coins ?? 0) - i * 1.55, x = [0.42, 1.02, 0.78][stack], z = [0.1, -0.12, 0.62][stack];
        const y = 0.026 + level * 0.053, d = Math.max(0, 1 - t / 7);
        c.visible = t > 0; c.position.set(x + Math.sin(i * 9.1) * 0.022, y + d * d * 2.6, z + Math.cos(i * 5.3) * 0.022); c.rotation.set(d * 2.2, i * 1.3, d * 1.4);
      });
      man.position.y = 0.63 + Math.max(0, Math.sin(f * 0.42)) * 0.05; man.rotation.y = 0.5 + Math.sin(f * 0.1) * 0.12;
      return;
    }
    const slab = s.slab ?? 0, fr = s.frame ?? 0; stone.position.y = TOP / 2 + slab;
    const sink = s.sink ?? [0, 0, 0, 0, 0], sway = s.sway ?? 0;
    const tops = POSTS.map((x, i) => {
      const lift = fr * (1 + i * 0.35);
      posts[i].position.set(x, TOP - sink[i] + lift, PZ); posts[i].rotation.z = -sway * (1 + (s.loose ?? 0) * 0.35 * Math.sin(i * 2.3));
      return new THREE.Vector3(x + Math.sin(sway) * H, TOP - sink[i] + lift + H * Math.cos(sway) + 0.05, PZ);
    });
    beams.forEach((b, i) => {
      const a = tops[i], c = tops[i + 1], ang = Math.atan2(c.y - a.y, c.x - a.x), slip = (s.loose ?? 0) * 0.05 * Math.sin(i * 3.1 + 1);
      b.position.set((a.x + c.x) / 2 + slip, (a.y + c.y) / 2 + fr * 0.8, PZ); b.rotation.z = ang + (s.loose ?? 0) * 0.05 * Math.sin(i * 2.1 + sway * 9);
      planks[i].position.set((a.x + c.x) / 2 + slip, (a.y + c.y) / 2 + 0.088 + fr * 1.7, -0.14); planks[i].rotation.z = b.rotation.z;
    });
    nails.forEach((n, i) => { const out = (s.loose ?? 0) * (0.05 + 0.1 * (i === 2 ? 1 : ((i * 7) % 3) / 3)); n.position.copy(tops[i]); n.position.z = PZ + 0.085 + out; n.rotation.set((s.loose ?? 0) * 0.5 * (i === 2 ? 1 : 0.3), 0, 0); if (i === 2 && s.nailDrop) { n.position.z += 0.12 + s.nailDrop * 0.3; n.position.y -= 4.2 * s.nailDrop * s.nailDrop; n.rotation.x = s.nailDrop * 7; } n.visible = show && fr < 0.02; });
    weights.forEach((w, i) => { const l = s.load?.[i] ?? 0; w.position.set(tops[i].x, tops[i].y + 0.115 + l * 3.4, -0.12); w.visible = w.visible && l < 0.99; });
    pegs.forEach((p, i) => { const row = i % 2, u = (Math.floor(i / 2) + 0.5) / 10, x = -1.13 + u * 2.24 + row * 0.05, k = Math.min(3, Math.floor((x + 1.16) / 0.58)); const pl = planks[k]; p.position.set(x + Math.sin(sway) * H, pl.position.y + 0.025 + (PEG.h * 1.75) / 2 + Math.sin(pl.rotation.z) * (x - POSTS[k] - 0.29) + (s.jump ?? 0) * 0.16 * (0.8 + 0.2 * Math.sin(i * 4)), -0.32 + row * 0.26); p.rotation.z = -sway * 0.8 + Math.sin(i * 3 + f * 0.2) * 0.04; });
  };
  return { group, update };
};
