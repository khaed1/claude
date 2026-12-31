import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPieces, bayAngle, FRONT, angDist, buildStart, T, PANEL, PEG, rng } from './layout.mjs';
import { makeClara } from './clara';
import { makeRig } from './rig';
import { shots } from './shots';
import { woodTexture, paperMap, wallTexture } from './textures';
import { cl, lenP, mix, ownLight, sm, word } from './promokit';

type Piece = { kind: string; bay: number; tier?: number; level?: number; order?: number; size: number[]; pos: number[]; quat: number[]; rand: number; tint?: number };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const outCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const span = (f: number, a: number, b: number) => clamp((f - a) / (b - a));

// Box whose size comes from an instance attribute: bevels stay constant and grain never stretches.
const BEVEL_VERT = /* glsl */ `
  vec3 hs = iSize * 0.5;
  float br = min(0.011, min(hs.x, min(hs.y, hs.z)) * 0.45);
  vec3 bent = sign(position) * (hs - br) + normal * br;
`;
const sizedMaterial = (map: THREE.Texture, params: THREE.MeshStandardMaterialParameters) => {
  const m = new THREE.MeshStandardMaterial({ map, ...params });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 iSize; attribute vec2 iOff;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        ${BEVEL_VERT}
        vec3 an = abs(normal);
        vec2 wuv = an.y > an.z && an.y > an.x ? bent.xz : (an.z > an.x ? bent.xy : bent.zy);
        vMapUv = wuv * vec2(0.42, 1.0) + iOff;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bent;');
  };
  return m;
};
const sizedDepth = () => {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec3 iSize;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      vec3 hs = iSize * 0.5; vec3 transformed = position * iSize;`);
  };
  return m;
};

const PEG_COLORS = ['#b5483a', '#d9a441', '#e9dcc0', '#5f7f86', '#7d8a55', '#c98a62', '#efe6d2', '#8c4a3f'];

export type SceneApi = { scene: THREE.Scene; camera: THREE.PerspectiveCamera; key: THREE.SpotLight; dome: THREE.DirectionalLight; keyAt?: number[]; lens?: number; update: (f: number) => { focus: number; exposure: number } };

export const createScene = (renderer: THREE.WebGLRenderer, sim: Float32Array, aspect: number, shotName: string): SceneApi => {
  const shot = shots[shotName], arena = shot.set === 'arena';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a120c');
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture;
  scene.environmentIntensity = 0.12;
  const { pieces, boxes } = buildPieces() as unknown as { pieces: Piece[]; boxes: number };
  const N = pieces.length;

  // ---- materials
  const pine = woodTexture({ base: '#d3a873', dark: '#a06f3f', seed: 1, rings: 26 });
  const oak = woodTexture({ base: '#8a5d3a', dark: '#51321d', seed: 2, rings: 34 });
  const bench = woodTexture({ base: '#6b4630', dark: '#35200f', seed: 5, rings: 20 });

  // ---- timbers
  const cubeGeo = new RoundedBoxGeometry(1, 1, 1, 1, 0.1);
  const timberIdx = pieces.map((_, i) => i).filter((i) => i < boxes && pieces[i].kind !== 'panel');
  const panelIdx = pieces.map((_, i) => i).filter((i) => pieces[i].kind === 'panel');
  const pegIdx = pieces.map((_, i) => i).filter((i) => i >= boxes);
  const geo = cubeGeo.clone();
  geo.setAttribute('iSize', new THREE.InstancedBufferAttribute(new Float32Array(timberIdx.flatMap((i) => pieces[i].size)), 3));
  geo.setAttribute('iOff', new THREE.InstancedBufferAttribute(new Float32Array(timberIdx.flatMap((i) => [pieces[i].rand * 7.3, (pieces[i].rand * 91.7) % 1])), 2));
  const timber = new THREE.InstancedMesh(geo, sizedMaterial(pine, { roughness: 0.68 }), timberIdx.length);
  timber.customDepthMaterial = sizedDepth();
  const c = new THREE.Color();
  timberIdx.forEach((i, k) => {
    const p = pieces[i], v = 0.8 + p.rand * 0.3;
    if (p.kind === 'post' || p.kind === 'raker' || p.kind === 'ledger' || p.kind === 'brace') c.setRGB(0.74 * v, 0.6 * v, 0.5 * v);
    else if (p.kind === 'cornice') c.setRGB(0.62 * v, 0.42 * v, 0.32 * v);
    else c.setRGB(v, v * 0.98, v * 0.94);
    timber.setColorAt(k, c);
  });

  // ---- arched facade panels
  const pw = pieces[panelIdx[0]].size[0] * 0.985;
  const shape = new THREE.Shape();
  shape.moveTo(-pw / 2, -PANEL.h / 2); shape.lineTo(pw / 2, -PANEL.h / 2); shape.lineTo(pw / 2, PANEL.h / 2); shape.lineTo(-pw / 2, PANEL.h / 2); shape.closePath();
  const hole = new THREE.Path();
  const aw = pw * 0.27, spring = 0.06;
  hole.moveTo(-aw, -PANEL.h / 2 + 0.03); hole.lineTo(-aw, spring); hole.absarc(0, spring, aw, Math.PI, 0, true); hole.lineTo(aw, -PANEL.h / 2 + 0.03); hole.closePath();
  shape.holes.push(hole);
  const panelGeo = new THREE.ExtrudeGeometry(shape, { depth: PANEL.t, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 14 });
  panelGeo.translate(0, 0, -PANEL.t / 2);
  const uv = panelGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.42, uv.getX(i));
  const panels = new THREE.InstancedMesh(panelGeo, new THREE.MeshStandardMaterial({ map: pine, roughness: 0.6 }), panelIdx.length);
  panelIdx.forEach((i, k) => { const v = 0.86 + pieces[i].rand * 0.22; panels.setColorAt(k, c.setRGB(v, v * 0.95, v * 0.88)); });

  // ---- spectators, turned pegs with painted bodies
  const prof = [[0, -0.5], [0.42, -0.5], [0.5, -0.46], [0.47, -0.2], [0.34, 0.1], [0.2, 0.18], [0, 0.18]].map(([x, y]) => new THREE.Vector2(x * PEG.r * 2, y * PEG.h));
  const pegBody = new THREE.InstancedMesh(new THREE.LatheGeometry(prof, 10), new THREE.MeshStandardMaterial({ roughness: 0.55 }), pegIdx.length);
  const headGeo = new THREE.SphereGeometry(PEG.r * 0.72, 10, 8); headGeo.translate(0, PEG.h * 0.32, 0);
  const pegHead = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ color: '#dcb07c', roughness: 0.6 }), pegIdx.length);
  pegIdx.forEach((i, k) => pegBody.setColorAt(k, c.set(PEG_COLORS[Math.floor((pieces[i].tint ?? 0) * PEG_COLORS.length)])));

  for (const m of [timber, panels, pegBody, pegHead]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = arena; scene.add(m); }

  // ---- bench, sand, base board
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const add = (m: THREE.Object3D, cast = true) => { m.traverse((o) => { o.castShadow = cast; o.receiveShadow = true; }); scene.add(m); return m; };
  bench.repeat.set(1, 1);
  for (let i = -5; i <= 5; i++) {
    const g = new THREE.BoxGeometry(26, 0.4, 1.96);
    const u = g.attributes.uv as THREE.BufferAttribute;
    for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) * 3 + i * 0.37, u.getY(j) * 0.9 + i * 0.31);
    const m = new THREE.Mesh(g, std({ map: bench, roughness: 0.5 }));
    m.position.set(0, -0.2 - 0.006 * Math.abs((i * 7) % 3), i * 2 + 0.4); m.rotation.y = 0; add(m);
  }
  const sand = new THREE.Mesh(new THREE.CircleGeometry(1, 64), std({ color: '#cfae78', roughness: 1 }));
  sand.rotation.x = -Math.PI / 2; sand.scale.set(1.27, 0.9, 1); sand.position.y = 0.012; sand.visible = arena; add(sand, false);
  // two fighters on the sand
  const fighters = [[-0.22, 0.1, '#b5483a'], [0.16, -0.05, '#5f7f86']].map(([x, z, col]) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(pegBody.geometry, std({ color: col as string, roughness: 0.55 })), new THREE.Mesh(headGeo, std({ color: '#c9a24a', roughness: 0.3, metalness: 0.8 })));
    g.scale.setScalar(1.5); g.position.set(x as number, 0.14, z as number); g.visible = arena; add(g); return g;
  });

  // ---- workshop behind, softened by the lens
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(34, 20), std({ map: wallTexture(), roughness: 0.95 }));
  const back = new THREE.Group();
  wall.position.set(0, 6, -7); back.add(wall);
  const map = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.6), std({ map: paperMap(), roughness: 0.9 }));
  map.position.set(-1.9, 5.4, -6.9); map.rotation.z = -0.02; back.add(map);
  const shelfMat = std({ map: oak, roughness: 0.6 });
  const r = rng(31);
  for (const [sx, sy, w] of [[3.6, 3.4, 4.6], [3.6, 5.7, 4.6], [-7, 3.1, 4]] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 1), shelfMat); s.position.set(sx, sy, -6.4); back.add(s);
    let x = sx - w / 2 + 0.3;
    while (x < sx + w / 2 - 0.4) {
      const kind = r();
      if (kind < 0.62) { // books
        const bw = 0.12 + r() * 0.16, bh = 0.8 + r() * 0.6;
        const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.7), std({ color: ['#5b2f26', '#3d4a3c', '#7a5a2c', '#2f3c4c', '#8d6f4c'][Math.floor(r() * 5)], roughness: 0.8 }));
        b.position.set(x, sy + 0.07 + bh / 2, -6.35); back.add(b); x += bw + 0.02;
      } else { // turned jars and rolled plans
        const jr = 0.2 + r() * 0.14;
        const j = new THREE.Mesh(new THREE.CylinderGeometry(jr, jr * 0.8, 0.6 + r() * 0.4, 16), std({ color: r() < 0.5 ? '#b0754a' : '#cbb891', roughness: 0.5 }));
        j.position.set(x + jr, sy + 0.42, -6.3); back.add(j); x += jr * 2 + 0.16;
      }
    }
  }
  back.rotation.y = 0.32; add(back, false);

  // ---- tools on the bench
  const steel = std({ color: '#b9b4a8', metalness: 0.95, roughness: 0.32 }), brass = std({ color: '#e8b04c', metalness: 0.55, roughness: 0.3 });
  const pencil = new THREE.Group();
  const pb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), std({ color: '#5e7443', roughness: 0.45 })); 
  const pt = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), std({ color: '#dcb98a' })); pt.position.y = 0.95;
  pencil.add(pb, pt); pencil.rotation.set(Math.PI / 2, 0, 0.9); pencil.position.set(3.55, 0.06, 2.75); add(pencil);
  const chisel = new THREE.Group();
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.8, 14), std({ map: oak, roughness: 0.4 }));
  const cb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.04), steel); cb.position.y = 0.95;
  const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 14), brass); cf.position.y = 0.42;
  chisel.add(ch, cb, cf); chisel.rotation.set(Math.PI / 2, 0, -0.6); chisel.position.set(-3.7, 0.12, 1.6); chisel.visible = shotName !== 'build'; add(chisel);

  // ---- sawdust and offcuts
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ color: '#d9b585', roughness: 0.9 }), 260);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2, d = 3.1 + r() * r() * 2.6, s = 0.012 + r() * 0.03;
    M.compose(P.set(Math.cos(a) * d, s * 0.2, Math.sin(a) * d * 0.92), Q.setFromEuler(E.set(r() * 0.5, r() * 6, r() * 0.5)), S.set(s * (1 + r() * 2), s * 0.35, s)); chips.setMatrixAt(i, M);
  }
  add(chips);

  // ---- Clara
  const clara = makeClara(woodTexture({ base: '#e2bb8a', dark: '#c4935f', seed: 9, rings: 12 }), oak);
  add(clara.root); clara.root.name = 'clara'; pencil.name = chisel.name = 'tool';

  const rig = arena ? null : makeRig(pine, oak, brass, pegBody.geometry, headGeo);
  if (rig) add(rig.group);

  // ---- dust
  const dustTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d')!;
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv);
  })();
  const dust = Array.from({ length: 90 }, (_, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: '#c9a67c', transparent: true, depthWrite: false, opacity: 0 }));
    scene.add(m);
    const a = (i / 90) * Math.PI * 2, d = 1.4 + r() * 1.8;
    return { m, a, d, start: T.fall + 12 + (angDist(a, FRONT) / Math.PI) * 52 + r() * 8, v: 0.4 + r() * 0.9, h: 0.15 + r() * 0.8, s: 0.7 + r() * 1.1 };
  });

  // ---- light: warm lamp on the left, dim cool sky sampled as a dome
  const key = new THREE.SpotLight('#ffd9ae', 720, 40, 0.42, 0.7, 2);
  key.target.position.set(0, 0.4, 0.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 4; key.shadow.camera.far = 24; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012;
  const dome = new THREE.DirectionalLight('#b4c8e0', 2.3);
  dome.castShadow = true; dome.shadow.mapSize.set(1024, 1024);
  Object.assign(dome.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 }); dome.shadow.bias = -0.0012; dome.shadow.normalBias = 0.025;
  scene.add(key, key.target, dome, dome.target);
  const glow = new THREE.PointLight('#ffb36b', 90, 22, 2); glow.position.set(-6, 9, 1.5); scene.add(glow);

  const camera = new THREE.PerspectiveCamera(39, aspect, 0.5, 60);
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  let wall_ = 0; // shot time, drives the cheering even when the arena clock is held
  const pose = (i: number, f: number, out: THREE.Matrix4) => {
    const p = pieces[i];
    if (f >= T.fall) {
      const sf = Math.min(f - T.fall, T.simFrames - 1.001), a = Math.floor(sf), t = sf - a;
      const o = (a * N + i) * 7, o2 = o + N * 7;
      P.set(sim[o] + (sim[o2] - sim[o]) * t, sim[o + 1] + (sim[o2 + 1] - sim[o + 1]) * t, sim[o + 2] + (sim[o2 + 2] - sim[o + 2]) * t);
      q0.set(sim[o + 3], sim[o + 4], sim[o + 5], sim[o + 6]); q1.set(sim[o2 + 3], sim[o2 + 4], sim[o2 + 5], sim[o2 + 6]);
      return out.compose(P, q0.slerp(q1, t), S.set(1, 1, 1));
    }
    P.set(p.pos[0], p.pos[1], p.pos[2]); q0.set(p.quat[0], p.quat[1], p.quat[2], p.quat[3]);
    const ad = angDist(bayAngle(p.bay), FRONT);
    if (p.kind === 'peg') {
      const s = T.crowdStart + (ad / Math.PI) * 26 + p.rand * 18;
      const t = span(f, s, s + 7);
      if (t <= 0) return out.copy(hidden);
      P.y += (1 - outCubic(t)) * 0.5;
      if (f > 100) P.y += Math.max(0, Math.sin(wall_ * 0.42 + p.rand * 40)) * 0.026; // cheering
    } else {
      // the ring is built back to front so the camera always sees work in progress
      const start = buildStart(p);
      const t = span(f, start, start + 13);
      if (t <= 0) return out.copy(hidden);
      const e = outCubic(t);
      P.y += (1 - e) * 1.7;
      q1.setFromEuler(E.set((p.rand - 0.5) * 1.1 * (1 - e), (p.rand * 7 % 1 - 0.5) * 1.2 * (1 - e), 0)); q0.premultiply(q1);
    }
    return out.compose(P, q0, S.set(1, 1, 1));
  };

  // ---- promo: a sign on the front wall. Each letter is fixed to one piece of the top cornice and goes where that piece goes
  const sign = shotName !== 'pfall' ? null : (() => { const W = word('STADIUM', 0.54, 0.12, std({ color: '#f8ecd2', roughness: 0.5 }), std({ map: oak, color: '#c98a5a' }), 0.10), mid = pieces.map((p, i) => ({ p, i })).filter(({ p }) => p.kind === 'cornice').sort((a, b) => b.p.pos[1] - a.p.pos[1]), topY = mid[0].p.pos[1], row = mid.filter(({ p }) => p.pos[1] > topY - 0.05), O = new THREE.Vector3(), rel = new THREE.Matrix4(), RX = 2.78, RZ = 2.33;
    const F = Math.atan2(Math.sin(FRONT) / RZ * 1, Math.cos(FRONT) / RX * 1); void F; let a = FRONT; const place = (s0: number) => { let t = Math.atan2(Math.sin(FRONT) * RX, Math.cos(FRONT) * RZ), s = 0; const st = s0 > 0 ? -0.002 : 0.002; while (Math.abs(s) < Math.abs(s0)) { t += st; s += Math.hypot(RX * Math.sin(t), RZ * Math.cos(t)) * 0.002; } return t; }; void a;
    return W.letters.map((l) => { const t = place(l.x), x = RX * Math.cos(t), z = RZ * Math.sin(t), ny = Math.atan2(Math.cos(t) / RX, Math.sin(t) / RZ); let best = row[0]; for (const q of row) if (Math.hypot(q.p.pos[0] - x, q.p.pos[2] - z) < Math.hypot(best.p.pos[0] - x, best.p.pos[2] - z)) best = q; const L = new THREE.Matrix4().compose(new THREE.Vector3(x, topY + 0.03, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ny, 0)), new THREE.Vector3(1, 1, 1)); rel.compose(O.set(best.p.pos[0], best.p.pos[1], best.p.pos[2]), new THREE.Quaternion(...(best.p.quat as [number, number, number, number])), new THREE.Vector3(1, 1, 1)); const g = l.g; g.matrixAutoUpdate = false; scene.add(g); return { g, i: best.i, loc: rel.clone().invert().multiply(L) }; }); })();
  // boards that land on the lens and leave it dark
  const lids = shotName !== 'pfall' ? null : (() => { const root = new THREE.Group(); scene.add(root); const m = ownLight({ map: pine, gain: 0.62 }); return { root, b: Array.from({ length: 7 }, (_, i) => { const q = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 0.05), m.clone()); q.frustumCulled = false; const u2 = q.geometry.attributes.uv as THREE.BufferAttribute; for (let j = 0; j < u2.count; j++) u2.setXY(j, u2.getX(j) * 1.2 + i * 0.37, u2.getY(j) * 0.25 + i * 0.31); root.add(q); return q; }) }; })();
  const v3 = (p: number[]) => new THREE.Vector3(p[0], p[1], p[2]);
  let lensR: number | undefined; let lastT = NaN, lastWall = NaN;
  const update = (f: number) => {
    const s = shot.at(f);
    if (arena) {
      const t = s.t ?? 124;
      // skip the 1,453 matrices when nothing in the arena has moved
      if (t !== lastT || (t > 70 && t < T.fall && f !== lastWall)) {
        wall_ = f; timberIdx.forEach((i, k) => timber.setMatrixAt(k, pose(i, t, M)));
        panelIdx.forEach((i, k) => panels.setMatrixAt(k, pose(i, t, M)));
        pegIdx.forEach((i, k) => { pose(i, t, M); pegBody.setMatrixAt(k, M); pegHead.setMatrixAt(k, M); });
        for (const m of [timber, panels, pegBody, pegHead]) m.instanceMatrix.needsUpdate = true;
        lastT = t; lastWall = f;
      }
      fighters.forEach((g, i) => { const on = span(t, 84 + i * 6, 92 + i * 6), fall = span(t, T.fall + 22, T.fall + 32); g.visible = on > 0; g.position.y = 0.14 + (1 - outCubic(on)) * 0.6 - 0.06 * fall; g.rotation.z = Math.sin(f * 0.35 + i * 2) * 0.16 * (1 - fall) + fall * fall * 1.5 * (i ? 1 : -1); });
      dust.forEach((d) => {
        const a = (t - d.start) / 30, mat = d.m.material;
        if (a < 0) { d.m.visible = false; return; }
        d.m.visible = true; const k = 1 - Math.exp(-a * 1.6), rad = d.d + d.v * k;
        d.m.position.set(Math.cos(d.a) * rad, 0.15 + d.h * k, Math.sin(d.a) * rad * 0.88);
        d.m.scale.setScalar(d.s * (0.5 + k * 1.5)); mat.opacity = 0.34 * Math.min(1, a * 5) * Math.exp(-a * 0.85);
      });
    } else { rig!.update(s.rig!, f); dust.forEach((d) => { d.m.visible = false; }); }
    const c = shot.cam(f);
    camera.fov = c.fov ?? 39; camera.position.copy(v3(c.p)); camera.lookAt(v3(c.l)); if (c.roll) camera.rotateZ(c.roll); camera.updateMatrixWorld(); if (c.lens) lensR = c.lens;
    if (sign) { const Tm = new THREE.Matrix4(), t = s.t!; sign.forEach(({ g, i, loc }) => { pose(i, t, Tm); g.matrix.multiplyMatrices(Tm, loc); if (g.matrix.elements[13] < 0.04) g.matrix.elements[13] = 0.04; g.matrixWorldNeedsUpdate = true; }); }
    if (lids) { lids.root.position.copy(camera.position); lids.root.quaternion.copy(camera.quaternion); const N0 = lenP('arena'), ORD = [3, 0, 5, 1, 6, 2, 4]; lids.b.forEach((q, i) => { const a = N0 - 26 + i * 2.6, k = cl((f - a) / 6), e = k * k, sd = i % 2 ? 1 : -1, D = 1.9; q.visible = k > 0; const tilt = [0.06, -0.09, 0.05, -0.04, 0.08, -0.06, 0.03][i]; q.position.set(sd * 0.9 * (1 - e) + 0.02 * sd, mix(1.6, (ORD[i] - 3) * 0.225, e), -D + 0.055 * i - 1.2 * (1 - e)); q.rotation.set((1 - e) * 2.6 * sd, 0, tilt + (1 - e) * 1.3 * sd); (q.material as THREE.ShaderMaterial).uniforms.k.value = 0.5 * (1 - 0.94 * sm(f, a + 5, N0 - 2)); }); }
    clara.root.visible = !!s.clara; if (s.clara) clara.update(s.clara, f, camera.position);
    return { focus: v3(c.focus ?? c.l).distanceTo(camera.position), exposure: s.exposure ?? 1 };
  };
  return { scene, camera, key, dome, update, get lens() { return lensR; } };
};
