import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPieces, bayAngle, FRONT, angDist, buildStart, T, PANEL, PEG, rng, CLARA } from './layout.mjs';
import { makeClara } from './clara';
import { woodTexture, paperMap, wallTexture, tagTexture } from './textures';

type Piece = { kind: string; bay: number; tier?: number; level?: number; order?: number; size: number[]; pos: number[]; quat: number[]; rand: number; tint?: number };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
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

export type SceneApi = { scene: THREE.Scene; camera: THREE.PerspectiveCamera; key: THREE.SpotLight; dome: THREE.DirectionalLight; update: (f: number) => { focus: number } };

export const createScene = (renderer: THREE.WebGLRenderer, sim: Float32Array, aspect: number): SceneApi => {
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

  for (const m of [timber, panels, pegBody, pegHead]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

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
  sand.rotation.x = -Math.PI / 2; sand.scale.set(1.27, 0.9, 1); sand.position.y = 0.012; add(sand, false);
  // two fighters on the sand
  const fighters = [[-0.22, 0.1, '#b5483a'], [0.16, -0.05, '#5f7f86']].map(([x, z, col]) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(pegBody.geometry, std({ color: col as string, roughness: 0.55 })), new THREE.Mesh(headGeo, std({ color: '#c9a24a', roughness: 0.3, metalness: 0.8 })));
    g.scale.setScalar(1.5); g.position.set(x as number, 0.14, z as number); add(g); return g;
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
  const steel = std({ color: '#b9b4a8', metalness: 0.95, roughness: 0.32 }), brass = std({ color: '#c79a45', metalness: 0.95, roughness: 0.28 });
  const pencil = new THREE.Group();
  const pb = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), std({ color: '#5e7443', roughness: 0.45 })); 
  const pt = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), std({ color: '#dcb98a' })); pt.position.y = 0.95;
  pencil.add(pb, pt); pencil.rotation.set(Math.PI / 2, 0, 0.9); pencil.position.set(3.55, 0.06, 2.75); add(pencil);
  const chisel = new THREE.Group();
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.8, 14), std({ map: oak, roughness: 0.4 }));
  const cb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.04), steel); cb.position.y = 0.95;
  const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 14), brass); cf.position.y = 0.42;
  chisel.add(ch, cb, cf); chisel.rotation.set(Math.PI / 2, 0, -0.6); chisel.position.set(-3.7, 0.12, 1.6); add(chisel);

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
  clara.root.position.set(CLARA[0], 0, CLARA[1]); add(clara.root);

  // ---- paper tags on brass pins
  const tag = (text: string, n: string) => {
    const g = new THREE.Group();
    const card = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.451), std({ map: tagTexture(n, text), roughness: 0.85, side: THREE.DoubleSide }));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 8), brass);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), brass);
    g.add(card, rod, tip); add(g);
    return { g, card, rod, tip };
  };
  const tags = [
    { ...tag('No solid ground', '1'), foot: new THREE.Vector3(1.2, 0.05, 2.09), head: new THREE.Vector3(1.75, 0.2, 3.35), at: 158 },
    { ...tag('Weak joints', '2'), foot: new THREE.Vector3(1.93, 1.36, 1.35), head: new THREE.Vector3(2.0, 1.62, 2.3), at: 190 },
  ];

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
  const front = [Math.cos(FRONT), Math.sin(FRONT)];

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
      if (f > 100) P.y += Math.max(0, Math.sin(f * 0.42 + p.rand * 40)) * 0.022; // cheering
    } else {
      // the ring is built back to front so the camera always sees work in progress
      const start = buildStart(p);
      const t = span(f, start, start + 13);
      if (t <= 0) return out.copy(hidden);
      const e = outCubic(t);
      P.y += (1 - e) * 1.7;
      q1.setFromEuler(E.set((p.rand - 0.5) * 1.1 * (1 - e), (p.rand * 7 % 1 - 0.5) * 1.2 * (1 - e), 0)); q0.premultiply(q1);
    }
    // front bays lift apart to show the frame
    const open = ease(span(f, T.openStart, T.openEnd)) * (1 - ease(span(f, T.closeStart, T.closeEnd)));
    if (open > 0 && ad < 0.5) {
      if (p.kind === 'panel' || p.kind === 'cornice') { P.y += open * 7.5; }
      else if (p.kind === 'seat' || p.kind === 'riser' || p.kind === 'peg') { P.y += open * (0.75 + (p.tier ?? 0) * 0.2); }
    }
    return out.compose(P, q0, S.set(1, 1, 1));
  };

  const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // camera keys: frame, azimuth offset from FRONT, distance, height, look-at
  const keys = [
    { f: 0, az: -0.3, d: 15.6, h: 7.4, l: v3(0, 0.95, 0.9) },
    { f: 118, az: -0.06, d: 14.8, h: 6.6, l: v3(0.05, 1.05, 0.9) },
    { f: 158, az: 0.0, d: 12.0, h: 3.9, l: v3(0.5, 1.25, 1.4) },
    { f: 232, az: 0.07, d: 11.5, h: 3.5, l: v3(0.5, 1.25, 1.4) },
    { f: 264, az: 0.1, d: 15.0, h: 5.6, l: v3(0.05, 0.95, 0.9) },
    { f: 345, az: 0.18, d: 14.2, h: 5.2, l: v3(0.0, 0.85, 1.0) },
    { f: 434, az: 0.24, d: 8.2, h: 2.6, l: v3(-0.05, 1.0, 3.0) },
  ];
  const energyShake = (f: number) => { const t = f - T.fall; return t < 0 ? 0 : Math.min(1, t / 14) * Math.exp(-Math.max(0, t - 40) / 26); };

  const update = (f: number) => {
    timberIdx.forEach((i, k) => timber.setMatrixAt(k, pose(i, f, M)));
    panelIdx.forEach((i, k) => panels.setMatrixAt(k, pose(i, f, M)));
    pegIdx.forEach((i, k) => { pose(i, f, M); pegBody.setMatrixAt(k, M); pegHead.setMatrixAt(k, M); });
    for (const m of [timber, panels, pegBody, pegHead]) m.instanceMatrix.needsUpdate = true;
    fighters.forEach((g, i) => { const on = span(f, 84 + i * 6, 92 + i * 6), fall = span(f, T.fall + 22, T.fall + 32); g.visible = on > 0; g.position.y = 0.14 + (1 - outCubic(on)) * 0.6; g.rotation.z = Math.sin(f * 0.35 + i * 2) * 0.16 * (1 - fall) + fall * fall * 1.5 * (i ? 1 : -1); if (fall > 0) g.position.y = 0.14 - 0.06 * fall; });
    tags.forEach((t) => {
      const a = outCubic(span(f, t.at, t.at + 10)) * (1 - ease(span(f, T.closeStart - 4, T.closeStart + 6)));
      t.g.visible = a > 0.001; t.tip.position.copy(t.foot);
      const h = t.foot.clone().lerp(t.head, Math.max(a, 0.01));
      t.rod.position.copy(t.foot).add(h).multiplyScalar(0.5); t.rod.scale.y = Math.max(0.01, h.distanceTo(t.foot));
      t.rod.quaternion.setFromUnitVectors(v3(0, 1, 0), h.clone().sub(t.foot).normalize());
      t.card.position.copy(h); t.card.position.y += 0.2 * a; t.card.scale.setScalar(Math.max(a, 0.001));
    });
    dust.forEach((d) => {
      const t = (f - d.start) / 30; const mat = d.m.material;
      if (t < 0) { d.m.visible = false; return; }
      d.m.visible = true; const k = 1 - Math.exp(-t * 1.6), rad = d.d + d.v * k;
      d.m.position.set(Math.cos(d.a) * rad, 0.15 + d.h * k, Math.sin(d.a) * rad * 0.88);
      d.m.scale.setScalar(d.s * (0.5 + k * 1.5)); mat.opacity = 0.34 * Math.min(1, t * 5) * Math.exp(-t * 0.85);
    });
    // camera
    let i = 0; while (i < keys.length - 2 && f > keys[i + 1].f) i++;
    const a = keys[i], b = keys[i + 1], t = ease(span(f, a.f, b.f)), mix = (x: number, y: number) => x + (y - x) * t;
    const az = FRONT + mix(a.az, b.az), d = mix(a.d, b.d), h = mix(a.h, b.h), look = a.l.clone().lerp(b.l, t);
    camera.position.set(look.x + Math.cos(az) * d, h, look.z + Math.sin(az) * d);
    const sh = energyShake(f) * 0.035;
    camera.position.x += Math.sin(f * 2.1) * sh; camera.position.y += Math.sin(f * 2.7 + 1) * sh;
    camera.lookAt(look);
    tags.forEach((tg) => tg.card.lookAt(camera.position));
    clara.update(f, camera.position);
    camera.updateMatrixWorld();
    const target = f > 380 ? v3(CLARA[0], 1.1, CLARA[1]).lerp(look, 1 - ease(span(f, 380, 420))) : v3(front[0] * 2, 0.8, front[1] * 2);
    return { focus: target.distanceTo(camera.position) };
  };
  return { scene, camera, key, dome, update };
};
