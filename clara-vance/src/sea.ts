import * as THREE from 'three';
import { rng } from './layout.mjs';
import { makeClara } from './clara';
import { woodTexture } from './textures';
import type { SceneApi } from './scene';
import { makeCut } from './cutaway';
import { CFG, direct, MOODS } from './tyre';

// Look test for the war format: no workbench. A carved-model sea at dusk, the island of Tyre, the causeway
// growing stone by stone, and Clara in a small painted boat. One scale for everything: Clara is as tall as the soldiers,
// the siege towers and the walls are about six times her height.
const cl = (x: number) => Math.min(1, Math.max(0, x));
const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// The same waves drive the water in the shader and everything that floats on it.
const WAVES = [[0.95, 0.3, 0.55, 0.12, 1.0], [-0.4, 0.92, 0.95, 0.075, 1.45], [0.66, -0.75, 1.8, 0.034, 2.1], [0.2, 0.98, 3.3, 0.014, 2.9]];
export const waveAt = (x: number, z: number, t: number) => WAVES.reduce((s, [dx, dz, k, a, w]) => s + a * (2 * Math.pow(Math.sin((x * dx + z * dz) * k + t * w) * 0.5 + 0.5, 1.7) - 0.9), 0) * (1 - 0.65 * sm(-z, 22, 48));
export const GL_WAVE = `float wv(vec2 p, float t){ float s = 0.; ${WAVES.map(([dx, dz, k, a, w]) => `s += ${a.toFixed(4)} * (2. * pow(sin(dot(p, vec2(${dx.toFixed(3)}, ${dz.toFixed(3)})) * ${k.toFixed(3)} + t * ${w.toFixed(3)}) * .5 + .5, 1.7) - .9);`).join(' ')} return s * mix(1., .35, smoothstep(22., 48., -p.y)); }`;
export const GL_NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;

const A = new THREE.Vector2(10.2, -0.8), B = new THREE.Vector2(-15.8, -45.5); // mainland end, island end of the causeway
const ISLE = new THREE.Vector3(-2.5, 0, -58), MAN = 6.4, HALF = 4.2, TOP = 1.0;

export const SEA_FRAMES = 150;
export const createSea = (renderer: THREE.WebGLRenderer, aspect: number, shot = 'sea'): SceneApi => {
  const cut = shot === 'cut', cfg = CFG[shot] ?? { mood: 'dusk', road: true }, mood = MOODS[cfg.mood], [m0, m1, m2, m3] = mood.sky;
  const D0 = cfg.full ? B.distanceTo(A) - 1.5 : 17.2, BOAT = new THREE.Vector3(-0.42, 0, 2.4);
  const scene = new THREE.Scene(), r = rng(77);
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
  const pine = woodTexture({ base: '#d3a873', dark: '#a06f3f', seed: 1, rings: 26 }), oak = woodTexture({ base: '#8a5d3a', dark: '#51321d', seed: 2, rings: 34 });
  const add = (m: THREE.Object3D, to: THREE.Object3D = scene) => { m.traverse((o) => { o.castShadow = o.receiveShadow = true; }); to.add(m); return m; };

  // ---- painted dusk sky, also what the water reflects
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; ${GL_NOISE}
      void main(){ vec3 n = normalize(d); float h = max(n.y, 0.);
        vec3 c = mix(vec3(${m0}), vec3(${m1}), smoothstep(0., .15, h)); c = mix(c, vec3(${m2}), smoothstep(.08, .38, h)); c = mix(c, vec3(${m3}), smoothstep(.3, .8, h));
        float g = max(dot(n, normalize(vec3(${mood.sunDir}))), 0.); c += vec3(${mood.glow}) * pow(g, 90.) * .45 + vec3(${mood.disc}) * smoothstep(.9990, .99915, g);
        vec2 q = vec2(atan(n.x, -n.z) * 5., h * 26.); float cl = smoothstep(.52, .8, ns(q + 3.) * .65 + ns(q * 2.3) * .35) * smoothstep(.04, .12, h) * smoothstep(.6, .25, h); c = mix(c, vec3(${mood.cloud}) * (1. - h * 1.2), cl * .6); ${mood.stars ? 'vec2 sq = vec2(atan(n.x, -n.z), n.y) * 90.; float st = h2(floor(sq)); c += vec3(.8,.85,1.) * step(.985, st) * smoothstep(.28, .05, length(fract(sq) - .5)) * smoothstep(.08, .3, h) * fract(st * 91.);' : ''}
        gl_FragColor = vec4(c, 1.); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), skyMat); scene.add(sky);
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), skyMat));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.02).texture; scene.environmentIntensity = mood.env;
  scene.fog = new THREE.Fog(mood.fog[0], mood.fog[1], mood.fog[2]);

  // ---- the sea
  const u = { t: { value: 0 }, tip: { value: 0.5 }, half: { value: 4.7 }, boat: { value: new THREE.Vector4(BOAT.x, BOAT.z, 1, 0) } };
  const seaGeo = new THREE.PlaneGeometry(360, 360, 460, 460); seaGeo.rotateX(-Math.PI / 2);
  { const p = seaGeo.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v) / 180, 2.3) * 180; p.setX(i, f(p.getX(i))); p.setZ(i, f(p.getZ(i))); } } // fine near the camera
  const seaMat = std({ color: '#ffffff', roughness: 0.24 });
  seaMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: u.t, uTip: u.tip, uBoat: u.boat, uHalf: u.half });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT; varying vec3 wp; ${GL_WAVE}`)
      .replace('#include <beginnormal_vertex>', 'float e = .03; float h0 = wv(position.xz, uT); vec3 objectNormal = normalize(vec3(h0 - wv(position.xz + vec2(e, 0.), uT), e, h0 - wv(position.xz + vec2(0., e), uT)));')
      .replace('#include <begin_vertex>', 'vec3 transformed = position + vec3(0., h0, 0.); wp = transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT, uTip, uHalf; uniform vec4 uBoat; varying vec3 wp; ${GL_NOISE}
      float seg(vec2 p, vec2 a, vec2 b){ vec2 q = b - a; float k = clamp(dot(p - a, q) / dot(q, q), 0., 1.); return length(p - a - q * k); }`)
      .replace('#include <color_fragment>', `
        float n1 = ns(wp.xz * 3.2 + vec2(uT * .5, -uT * .3)), n2 = ns(wp.xz * 9. - vec2(uT * .7, uT * .2));
        ${cut ? 'if (wp.z > 2.85) discard;' : ''} vec3 sea = mix(vec3(.006,.030,.050), vec3(.022,.105,.125), smoothstep(-.16, .2, wp.y));
        vec2 A = vec2(${A.x.toFixed(2)}, ${A.y.toFixed(2)}), B = vec2(${B.x.toFixed(2)}, ${B.y.toFixed(2)});
        float dc = (seg(wp.xz, A, mix(A, B, uTip)) - uHalf) * .4;
        vec2 iq = (wp.xz - vec2(${ISLE.x.toFixed(2)}, ${ISLE.z.toFixed(2)})) / vec2(19.6, 13.6); float di = (length(iq) - 1.) * 6.;
        vec2 bq = wp.xz - uBoat.xy; bq = vec2(uBoat.z * bq.x + uBoat.w * bq.y, -uBoat.w * bq.x + uBoat.z * bq.y); float db = (length(bq / vec2(1.62, .62)) - 1.) * .55 + .07;
        ${cut || !cfg.road ? 'dc = 9.;' : ''} ${cut || cfg.boat === false ? 'db = 9.;' : ''} ${cfg.city === false ? 'di = 99.;' : ''} ${cfg.shore !== undefined ? `dc = min(dc, (${cfg.shore.toFixed(2)} + sin(wp.x * .21) * 1.2 + sin(wp.x * .53 + 1.) * .5 - wp.z) * -.5 * -1.);` : ''} float edge = min(min(dc, di), db), lace = n1 * .6 + n2 * .4;
        float foam = smoothstep(.20 + .1 * sin(uT * 1.6 + wp.x), 0., edge - lace * .22 + .06) + smoothstep(.03, 0., abs(edge - .34 - .1 * sin(uT * .9) - lace * .3)) * .2 * smoothstep(.35, .6, n2);
        foam += smoothstep(.17, .27, wp.y + (lace - .5) * .16) * .55 * smoothstep(.45, .7, n2);
        foam = clamp(foam, 0., 1.);
        diffuseColor.rgb = mix(sea, vec3(.80,.72,.58), foam * .85);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .9, foam);')
      .replace('#include <normal_fragment_maps>', `
        vec2 q = wp.xz * 5.; float e2 = .09; float a0 = ns(q + uT * .6) + .5 * ns(q * 2.3 - uT * .8), ax = ns(q + vec2(e2, 0.) + uT * .6) + .5 * ns((q + vec2(e2, 0.)) * 2.3 - uT * .8), az = ns(q + vec2(0., e2) + uT * .6) + .5 * ns((q + vec2(0., e2)) * 2.3 - uT * .8);
        normal = normalize(normal + (viewMatrix * vec4(a0 - ax, 0., a0 - az, 0.)).xyz * 1.1);`);
  };
  const sea = new THREE.Mesh(seaGeo, seaMat); sea.receiveShadow = true; sea.frustumCulled = false; scene.add(sea);

  // ---- helper: many blocks in one mesh
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
  type B = { p: number[]; s: number[]; ry?: number; c: string; v?: number };
  const blocks = (list: B[], mat: THREE.Material) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length); list.forEach((b, i) => { m.setMatrixAt(i, M.compose(P.set(b.p[0], b.p[1], b.p[2]), Q.setFromEuler(E.set(0, b.ry ?? 0, 0)), S.set(b.s[0], b.s[1], b.s[2]))); m.setColorAt(i, C.set(b.c).multiplyScalar(b.v ?? 1)); }); m.frustumCulled = false; add(m); return m; };

  // ---- the island city: one wall with even towers and a gate, houses in rows on terraces, the temple on top
  const RX = 17.6, RZ = 11.6, WALL = 9, plaster = std({ roughness: 0.9 });
  const ashlar = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#8f7c5e'; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const v = 0.93 + r() * 0.12; x.fillStyle = `rgb(${206 * v},${187 * v},${152 * v})`; x.fillRect(i * 128 + (j % 2) * 64 + 2, j * 64 + 2, 124, 60); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
  const stoneMat = std({ map: ashlar, roughness: 0.9 }), TILE = 5; // metres covered by one tile
  const at = (a: number, k = 1): [number, number, number] => [ISLE.x + Math.cos(a) * RX * k, ISLE.z + Math.sin(a) * RZ * k, Math.atan2(Math.cos(a) / RX, Math.sin(a) / RZ)]; // x, z, yaw that faces the sea
  const ring = (k: number, y0: number, y1: number, k1 = k, mat: THREE.Material = stoneMat, open = false) => { const n = 160, pos: number[] = [], uv: number[] = [], ix: number[] = []; let l = 0; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2, [x, z] = at(t, k), [x1, z1] = at(t, k1); if (i) { const [px, pz] = at(((i - 1) / n) * Math.PI * 2, k); l += Math.hypot(x - px, z - pz); } pos.push(x, y0, z, x1, y1, z1); uv.push(l / TILE, y0 / TILE, l / TILE, y1 / TILE); if (i < n && !(open && inGap(t + Math.PI / n))) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return add(new THREE.Mesh(g, mat)); };
  const deck = (k: number, y: number, c: string) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 96), std({ color: c, roughness: 1 })); m.rotation.x = -Math.PI / 2; m.scale.set(RX * k, RZ * k, 1); m.position.set(ISLE.x, y, ISLE.z); add(m); };
  const stoneBox = (w: number, h: number, d: number, x: number, y: number, z: number, ry: number) => { const g = new THREE.BoxGeometry(w, h, d), q = g.attributes.uv; for (let i = 0; i < q.count; i++) { const f = Math.floor(i / 4); q.setXY(i, (q.getX(i) * (f < 2 ? d : w)) / TILE, (q.getY(i) * (f === 2 || f === 3 ? d : h)) / TILE); } const m = new THREE.Mesh(g, stoneMat); m.position.set(x, y, z); m.rotation.y = ry; add(m); };
  const parts: B[] = [], off = (x: number, z: number, ry: number, lx: number, lz: number) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  const part = (x: number, z: number, ry: number, lx: number, y: number, lz: number, size: number[], c: string, v = 1) => { const [px, pz] = off(x, z, ry, lx, lz); parts.push({ p: [px, y, pz], s: size, ry, c, v }); };
  const GATE = Math.atan2((B.y - ISLE.z) / RZ, (B.x - ISLE.x) / RX), towersAt = Array.from({ length: 11 }, (_, i) => GATE + 0.17 - (i - 2) * 0.34 - 0.34), GAP = towersAt[3] - 0.17, inGap = (a: number) => !!cfg.gap && Math.abs(a - GAP) < 0.1;
  const n0 = scene.children.length;
  ring(1, 0.6, WALL, 1, stoneMat, true); deck(cfg.gap ? 0.94 : 1, WALL - 0.5, '#b8a27a'); if (cfg.gap) ring(0.94, 0, WALL - 0.5, 0.94, std({ color: '#7d6646', roughness: 1 })); ring(1.012, WALL - 0.75, WALL - 0.5, 1.012, std({ color: '#a58f69' }), true);
  for (let i = 0; i < 108; i++) { const [x, z, ry] = at((i / 108) * Math.PI * 2); if (inGap((i / 108) * Math.PI * 2)) continue; part(x, z, ry, 0, WALL + 0.35, -0.2, [0.52, 0.75, 0.45], '#cdb88f'); }
  for (const a of towersAt) { const [x, z, ry] = at(a), H = WALL + 2.4; stoneBox(2.7, H, 2.7, x, H / 2, z, ry); part(x, z, ry, 0, H + 0.12, 0, [3.05, 0.3, 3.05], '#b39c74'); for (const lx of [-1.2, -0.4, 0.4, 1.2]) for (const lz of [-1.2, 1.2]) { part(x, z, ry, lx, H + 0.6, lz, [0.46, 0.7, 0.46], '#cdb88f'); if (Math.abs(lx) < 1) part(x, z, ry, lz, H + 0.6, lx, [0.46, 0.7, 0.46], '#cdb88f'); } for (const y of [5, 8.6]) part(x, z, ry, 0, y, 1.35, [0.24, 0.95, 0.04], '#2a1c12'); }
  if (!cfg.gate) { const [x, z, ry] = at(GATE); part(x, z, ry, 0, 2.6, 0.25, [2.6, 4, 0.5], '#5a3420'); for (const lx of [-0.65, 0, 0.65]) part(x, z, ry, lx, 2.6, 0.52, [0.08, 4, 0.05], '#2f1a10'); for (const y of [1.6, 3.4]) part(x, z, ry, 0, y, 0.53, [2.5, 0.16, 0.06], '#c08a35'); part(x, z, ry, 0, 4.8, 0.3, [3.3, 0.55, 0.7], '#b39c74'); }
  // terraces with one tidy row of houses each
  const tiers = [[0.8, WALL - 0.5, 0.88], [0.6, 11.3, 0.66], [0.4, 14, 0.46]];
  tiers.forEach(([, y, edge], t) => { if (t) { ring(edge, y - 3, y); deck(edge, y, '#b8a27a'); } });
  tiers.forEach(([k, y0], t) => { const n = [34, 26, 18][t]; for (let i = 0; i < n; i++) { const a = ((i + (t % 2) * 0.5) / n) * Math.PI * 2; if (Math.sin(a) < -0.35 || (t === 2 && Math.abs(a - Math.PI / 2) < 0.33)) continue; const [x, z, ry] = at(a, k), w = 1.9 + r() * 0.35, h = 2 + Math.floor(r() * 3) * 0.55, col = ['#eee2c8', '#e6d4b2', '#f3ead6', '#dfc39a', '#d9a98a'][Math.floor(r() * 5)];
    part(x, z, ry, 0, y0 + h / 2, 0, [w, h, 1.9], col); part(x, z, ry, 0, y0 + h + 0.08, 0, [w + 0.14, 0.18, 2.04], '#c9ad80'); part(x, z, ry, -w * 0.24, y0 + 0.55, 0.96, [0.46, 1.1, 0.05], '#5a3420'); const lit = r() < 0.4; for (const [lx, ly] of h > 2.4 ? [[-0.24, h - 0.62], [0.24, h - 0.62], [0.24, 0.95]] : [[0.24, 1.1]]) part(x, z, ry, lx * w, y0 + ly, 0.96, [0.34, 0.46, 0.05], lit ? '#ffb04a' : '#3a2618', lit ? 2.6 : 1); if (r() < 0.3) part(x, z, ry, -w * 0.24, y0 + 1.3, 1.25, [0.95, 0.07, 0.6], r() < 0.5 ? '#a83222' : '#33566e'); } });
  // temple of Melqart: podium, steps, columns, flat Phoenician cornice, and the gold and green pillars Herodotus saw
  { const tx = ISLE.x, tz = ISLE.z + 0.6, y = 14; for (let i = 0; i < 6; i++) { part(tx, tz, 0, 0, y + 0.18 + i * 0.36, 0, [9.6 - i * 0.22, 0.37, 6 - i * 0.22], '#d8c7a2', 1 - (i % 2) * 0.06); part(tx, tz, 0, 0, y + 0.18 + i * 0.36, 3 + (5 - i) * 0.17, [3.4, 0.37, 0.6], '#efe3c6', 1 - (i % 2) * 0.1); }
    const b0 = y + 2.16, H = 3.4; part(tx, tz, 0, 0, b0 + H / 2, -0.5, [6.2, H, 3.2], '#d9b27c'); part(tx, tz, 0, 0, b0 + 1.2, 1.12, [1.3, 2.4, 0.06], '#4a2a1a');
    const col = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.3, H, 18), std({ color: '#f1e6cc' }), 12); let n = 0; for (const x of [-3.7, -2.22, -0.95, 0.95, 2.22, 3.7]) for (const z of [2.1, -2.1]) { col.setMatrixAt(n++, M.makeTranslation(tx + x, b0 + H / 2, tz + z)); part(tx, tz, 0, x, b0 + H - 0.08, z, [0.74, 0.2, 0.74], '#efe3c6'); part(tx, tz, 0, x, b0 + 0.09, z, [0.74, 0.18, 0.74], '#efe3c6'); } add(col);
    part(tx, tz, 0, 0, b0 + H + 0.25, 0, [8.6, 0.5, 5.2], '#efe3c6'); part(tx, tz, 0, 0, b0 + H + 0.62, 0, [8.5, 0.26, 5.1], '#a83222'); part(tx, tz, 0, 0, b0 + H + 0.92, 0, [9.1, 0.36, 5.6], '#f3ead6');
    for (const [x, c, e] of [[-2.7, '#d9a62e', 0.75], [2.7, '#2f8f63', 0.1]] as [number, string, number][]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 5, 20), std({ color: c, roughness: 0.28, metalness: e })); m.position.set(tx + x, y + 2.5, tz + 3.7); add(m); part(tx + x, tz + 3.7, 0, 0, y + 5.1, 0, [0.85, 0.25, 0.85], '#efe3c6'); part(tx + x, tz + 3.7, 0, 0, y + 0.2, 0, [0.95, 0.4, 0.95], '#d8c7a2'); } }
  blocks(parts, plaster);
  // shore rocks and the ground under the wall
  const rock = std({ color: '#8d7a5c', roughness: 1, flatShading: true }); ring(1.09, -2, 0.75, 1.0, rock);
  { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), rock, 170); for (let i = 0; i < 170; i++) { const [x, z] = at((i / 170) * Math.PI * 2, 1.05 + r() * 0.06), q = 0.6 + r() * 0.8; m.setMatrixAt(i, M.compose(P.set(x, 0.1, z), Q.setFromEuler(E.set(r() * 3, r() * 3, r() * 3)), S.set(q * 1.3, q * 0.8, q))); } add(m); }

  const nCity = scene.children.length, cityThings = scene.children.slice(n0);
  // ---- the causeway: workers carry stones to the end and throw them in, and the road gets longer
  const dir = B.clone().sub(A), len = dir.length(); dir.normalize(); const side = new THREE.Vector2(-dir.y, dir.x), yaw = Math.atan2(-dir.y, dir.x);
  const place = (d: number, w: number) => [A.x + dir.x * d + side.x * w, A.y + dir.y * d + side.y * w];
  type St = { d: number; w: number; y: number; sz: number[]; ry: number; k: number };
  const fixed: St[] = []; const pick = (d: number, w: number, y: number, sz: number[]): St => ({ d, w, y, sz, ry: (r() - 0.5) * 0.12, k: r() });
  for (let i = 0; i < Math.max(26, D0 / 0.92); i++) for (let j = 0; j < 8; j++) { const d = D0 - 0.45 - i * 0.92, w = (j - 3.5) * 1.05 + (i % 2) * 0.2 - 0.1; fixed.push(pick(d, w, TOP - 0.24 + r() * 0.05 - (i > 1 ? 0.13 : 0), [0.88, 0.46, 1.0])); if (j === 0 || j === 7 || i < 2) fixed.push(pick(d, w * 1.06, 0.25, [0.95, 0.6, 1.1])); }
  for (let i = 0; i < (cfg.full ? 200 : 90); i++) fixed.push(pick(D0 - r() * (cfg.full ? D0 : 24), (r() < 0.6 ? -1 : 1) * (HALF + 0.45 + r() * 0.5), -0.05 + r() * 0.22, [0.7 + r() * 0.5, 0.5, 0.7 + r() * 0.4]));
  const ROW = [0, 2, 1, 3, 5, 4, 6, 7], STEP = 11, FLY = 16;
  const thrown = Array.from({ length: 26 }, (_, i) => { const q = i >> 1, row = q >> 3, w = (ROW[q % 8] - 3.5) * 1.05, top = i % 2; return { ...pick(D0 + 0.45 + row * 0.92, w, top ? TOP - 0.22 : 0.22, top ? [0.88, 0.46, 1.0] : [0.95, 0.62, 1.05]), land: 12 + i * STEP, lane: [-3.3, -1.0, -2.15][i % 3] }; });
  const tint = (q: St) => ({ c: ['#cdbf9f', '#bfae8a', '#d8cba8', '#b7a480'][Math.floor(q.k * 4)], v: 0.82 + q.k * 0.2 });
  const fixedMesh = blocks(fixed.map((q) => { const [x, z] = place(q.d, q.w); return { p: [x, q.y, z], s: q.sz, ry: yaw + q.ry, ...tint(q) }; }), std({ roughness: 0.95 }));
  const stoneMesh = blocks(thrown.map((q) => ({ p: [0, 0, 0], s: q.sz, ...tint(q) })), std({ roughness: 0.95 }));
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 5), std({ color: '#f3e8cd', roughness: 0.3 }), 420); drops.frustumCulled = false; scene.add(drops);
  const headAt = (f: number) => (D0 + 1.1 * cl(f / 140)) / len;

  // timber on top of the stones, as in the cutaway: two planks side by side, and the heads of the stakes along both edges.
  // Only the newest stones at the end are still bare.
  const fr = (x: number) => x - Math.floor(x), PLK = Array.from({ length: Math.ceil((cfg.full ? D0 : 40) / 0.66) * 2 }, (_, i) => { const row = i >> 1, cut = (fr(row * 0.618) - 0.5) * 3, e = i % 2, a = e ? cut + 0.03 : -4.05 + fr(row * 0.37) * 0.3, b = e ? 4.05 - fr(row * 0.71) * 0.3 : cut - 0.03; return { d: D0 - 1.75 - row * 0.66, w: (a + b) / 2, l: b - a, k: 0.8 + fr(i * 0.445) * 0.26, ry: (fr(i * 0.29) - 0.5) * 0.03 }; });
  const plankMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.14, 0.62), std({ map: pine }), PLK.length); plankMesh.castShadow = plankMesh.receiveShadow = true; plankMesh.frustumCulled = false; scene.add(plankMesh);
  // burn: 0 fresh, 1 charcoal. grey: 0 fresh, 1 old wood. drop: how far it has sunk into the stones
  const plank = (i: number, burn = 0, grey = 0, drop = 0) => { const q = PLK[i], [x, z] = place(q.d, q.w); plankMesh.setMatrixAt(i, M.compose(P.set(x, TOP - 0.02 - drop, z), Q.setFromEuler(new THREE.Euler(0, yaw + Math.PI / 2 + q.ry, 0)), S.set(q.l, 1, 1))); plankMesh.setColorAt(i, C.setRGB(q.k * mix(mix(1.02, 0.62, grey), 0.025, burn), q.k * mix(mix(0.98, 0.6, grey), 0.018, burn), q.k * mix(mix(0.92, 0.62, grey), 0.016, burn))); plankMesh.instanceMatrix.needsUpdate = true; if (plankMesh.instanceColor) plankMesh.instanceColor.needsUpdate = true; };
  PLK.forEach((_, i) => plank(i));
  let stakes: THREE.Object3D; { const n = Math.floor(PLK.length * 0.33 / 2.1) * 2, st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 1.9, 10), std({ map: oak, color: '#e8c9a2' }), n); st.castShadow = st.receiveShadow = true; st.frustumCulled = false; for (let i = 0; i < n; i++) { const [x, z] = place(D0 - 1.6 - (i >> 1) * 2.1, (i % 2 ? 1 : -1) * 4.32); st.setMatrixAt(i, M.compose(P.set(x, TOP - 0.72 + fr(i * 0.618) * 0.16, z), Q.identity(), S.setScalar(1))); } scene.add(st); stakes = st; }

  // workers: one per thrown stone, plus the men on the towers
  const peg = new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.5, 0.04], [0.47, 0.3], [0.34, 0.6], [0.2, 0.68], [0, 0.68]].map(([x, y]) => new THREE.Vector2(x * 0.13, y * 0.27)), 18);
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, to: THREE.Object3D = scene) => { const q = new THREE.InstancedMesh(g, m, n); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; to.add(q); return q; };
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.62, 4, 8); armGeo.translate(0, 0.32, 0); const skin = std({ color: '#c98f5e', roughness: 0.6 });
  const wB = inst(peg, std({ roughness: 0.6 }), 26), wH = inst(new THREE.SphereGeometry(0.27, 18, 14), skin, 26), wC = inst(new THREE.SphereGeometry(0.285, 18, 10, 0, 6.3, 0, 1.35), std({ color: '#3a2216' }), 26), wA = inst(armGeo, skin, 52);
  thrown.forEach((q, i) => wB.setColorAt(i, C.set(['#b5483a', '#e9dcc0', '#c9843f', '#8c4a3f'][Math.floor(q.k * 4)])));

  // siege towers: open timber frames on wheels, hides over the upper floors, archers and a banner on top
  const siege = [[4.2, 2.9], [8.2, 2.9]].map(([back, w]) => { const g = new THREE.Group(), wood = std({ map: pine, color: '#e2c39c' }), dk = std({ map: oak }), hide = std({ color: '#573a28', roughness: 1 }), L = 1.75, W = (y: number) => 2.5 - y * 0.075;
    const beam = (a: number[], b: number[], t: number, m: THREE.Material) => { const p = new THREE.Vector3(...(a as [number, number, number])), q = new THREE.Vector3(...(b as [number, number, number])), o = new THREE.Mesh(new THREE.BoxGeometry(t, p.distanceTo(q), t), m); o.position.copy(p).add(q).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); g.add(o); };
    const box = (x: number, y: number, z: number, p: number[], m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m); o.position.set(p[0], p[1], p[2]); g.add(o); };
    for (let k = 0; k < 5; k++) { const y0 = 0.75 + k * L, y1 = y0 + L, a = W(y0) / 2, b = W(y1) / 2; box(a * 2 + 0.25, 0.14, a * 2 + 0.25, [0, y0, 0], dk); if (k === 4) break;
      for (const [u, v] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { beam([u * a, y0, v * a], [u * b, y1, v * b], 0.17, wood); const [n, m] = [v, -u]; if (k < 2) { beam([u * a, y0, v * a], [n * b, y1, m * b], 0.1, wood); beam([n * a, y0, m * a], [u * b, y1, v * b], 0.1, wood); } }
      if (k >= 2) for (const e of [-1, 1]) { box(a * 1.75, L * 0.72, 0.09, [0, y0 + L * 0.42, e * (a + b) / 2], hide); box(0.09, L * 0.72, a * 1.75, [e * (a + b) / 2, y0 + L * 0.42, 0], hide); } }
    const yT = 0.75 + 4 * L, t = W(yT) / 2; for (const e of [-1, 1]) for (const o of [-0.8, 0, 0.8]) { box(0.42, 0.62, 0.1, [o * t, yT + 0.36, e * t], wood); box(0.1, 0.62, 0.42, [e * t, yT + 0.36, o * t], wood); }
    for (const x of [-0.95, 0.95]) for (const z of [-1.4, 1.4]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 28), dk), h = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 12), std({ color: '#c08a35', metalness: 0.6, roughness: 0.35 })); for (const q of [o, h]) { q.rotation.x = Math.PI / 2; q.position.set(x, 0.5, z); g.add(q); } }
    beam([-0.7, yT, -0.5], [-0.7, yT + 3, -0.5], 0.08, dk); box(1.5, 0.95, 0.04, [0.09, yT + 2.45, -0.5], std({ color: '#a83222' })); const sun = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 8), std({ color: '#d9a62e' })); sun.rotation.x = Math.PI / 2; sun.position.set(0.09, yT + 2.45, -0.5); g.add(sun);
    add(g); const ar = [[0.55, 0.5], [0.6, -0.45], [-0.3, 0.55]]; const ab = inst(peg, std({ color: '#33566e', roughness: 0.6 }), 3, g), ah = inst(new THREE.SphereGeometry(0.27, 18, 14), std({ color: '#d9a62e', roughness: 0.3, metalness: 0.6 }), 3, g); ar.forEach(([x, z], i) => { ab.setMatrixAt(i, M.compose(P.set(x, yT + 0.07, z), Q.identity(), S.setScalar(MAN))); ah.setMatrixAt(i, M.compose(P.set(x, yT + 1.5, z), Q.identity(), S.setScalar(1))); });
    const [x, z] = place(D0 - back, w); g.position.set(x, TOP, z); g.rotation.y = yaw; return g; });

  const roadThings = scene.children.slice(nCity);
  // ---- Clara's boat: lofted hull, painted eye, oar and a lamp
  const boat = new THREE.Group(); scene.add(boat);
  { const U = 40, V = 18, pos: number[] = [], uv: number[] = [], ix: number[] = []; const rim = (a: number) => 0.4 + 0.42 * Math.pow(Math.abs(a), 2.6), hw = (a: number) => 0.5 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), 2.4)), 0.75) + 0.012;
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const a = (i / U) * 2 - 1, th = ((j / V) * 2 - 1) * Math.PI / 2; const D = 0.52 * (1 - Math.pow(Math.abs(a), 5)) + 0.08; pos.push(a * 1.32, rim(a) - D * Math.pow(Math.cos(th), 0.8), hw(a) * Math.sin(th)); uv.push(a * 1.2, (j / V) * 1.6); if (i < U && j < V) { const n = i * (V + 1) + j; ix.push(n, n + 1, n + V + 1, n + 1, n + V + 2, n + V + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); boat.add(new THREE.Mesh(g, std({ map: oak, color: '#ffe6cf', side: THREE.DoubleSide, roughness: 0.55 })));
    for (const s of [-1, 1]) { const pts = Array.from({ length: 30 }, (_, i) => { const a = (i / 29) * 2 - 1; return new THREE.Vector3(a * 1.33, rim(a), s * hw(a)); }); boat.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.028, 8), std({ color: '#a83222', roughness: 0.5 })));
      const eye = new THREE.Group(); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 24), std({ color: '#fbf1dc' })), p = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 20), std({ color: '#27415c' })); eye.add(w, p); eye.rotation.set(Math.PI / 2, 0, 0); const h = new THREE.Group(); h.add(eye); h.position.set(1.0, 0.37, s * 0.262); h.rotation.y = s * 0.62; boat.add(h); }
    for (const x of [-0.62, 0.62]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.72), std({ map: pine })); t.position.set(x, 0.33, 0); boat.add(t); }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.0, 8), std({ map: oak })); post.position.set(-1.08, 0.95, 0); boat.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.2, 1.1) })); lamp.position.set(-1.08, 1.5, 0); boat.add(lamp); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.09, 16), std({ color: '#d1a045', metalness: 0.8, roughness: 0.3 })); cap.position.set(-1.08, 1.6, 0); boat.add(cap);
    boat.traverse((o) => { o.castShadow = o !== lamp; o.receiveShadow = true; }); const pl = new THREE.PointLight('#ffb36b', 5.5, 7, 2); pl.position.set(-1.0, 1.5, 0.25); boat.add(pl); }
  boat.scale.setScalar(1.25);
  const clara = makeClara(woodTexture({ base: '#e2bb8a', dark: '#c4935f', seed: 9, rings: 12 }), oak); const seat = new THREE.Group(); add(clara.root, seat); scene.add(seat);

  // ---- light: low sun behind the city, warm key on Clara, cool sky
  const key = new THREE.SpotLight(mood.key[0], mood.key[1], 0, 0.52, 0.5, 0); key.target.position.set(2, 2, -24); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.camera.near = 20; key.shadow.camera.far = 170; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
  const dome = new THREE.DirectionalLight(mood.dome[0], mood.dome[1]); dome.castShadow = true; dome.shadow.mapSize.set(2048, 2048); Object.assign(dome.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: -80, far: 110 }); dome.shadow.bias = -0.001; dome.shadow.normalBias = 0.09;
  const sun = new THREE.DirectionalLight(mood.sun[0], mood.sun[1]); sun.position.set(-5, 5, -30); scene.add(key, key.target, dome, dome.target, sun);

  if (cut) { roadThings.forEach((o) => { o.visible = false; }); boat.visible = false; seaMat.side = THREE.DoubleSide; const c = makeCut(scene, clara, seat, u.t, GL_WAVE, waveAt, aspect); return { scene, camera: c.camera, key, dome, update: c.update, keyAt: [-24, 26, 44], lens: 0.03 }; }
  const camera = new THREE.PerspectiveCamera(45, aspect, 0.4, 420);
  const work = (f: number) => {
    const t = f / 30; u.tip.value = headAt(f);
    let d = 0; const Z = new THREE.Matrix4().makeScale(0, 0, 0), lift = TOP + 1.98, R = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(side.x, 0, side.y);
    thrown.forEach((q, i) => {
      const rel = q.land - FLY, td = q.d - 1.5, a = f - rel, WALK = 2.1; // the throw happens at a = 0
      // the man
      let md = td, mw = q.w, lean = 0, arm = 1, hop = 0;
      if (a < 0) { const left = Math.max(0, -a - 6) / 30 * WALK; md = td - left; mw = mix(q.w, q.lane, sm(left, 0, 3)); hop = left > 0 ? Math.abs(Math.sin(t * 7 + i)) * 0.07 : 0; lean = -0.12 * sm(a, -6, -2); }
      else { const go = Math.max(0, a - 12) / 30 * WALK; lean = 0.38 * sm(a, 0, 4) * (1 - sm(a, 8, 16)); arm = 1 - sm(a, 5, 14); md = td - go; mw = mix(q.w, i % 2 ? 0.35 : 1.25, sm(go, 0, 2.2)); hop = go > 0 ? Math.abs(Math.sin(t * 7 + i)) * 0.07 : 0; }
      const [mx, mz] = place(md, mw), y = TOP + hop; R.setFromAxisAngle(AX, -lean);
      const put = (m: THREE.InstancedMesh, k: number, lx: number, ly: number, sc: number, rot = R) => { P.set(side.x * lx, ly, side.y * lx).applyQuaternion(R); P.x += mx; P.y += y; P.z += mz; m.setMatrixAt(k, M.compose(P, rot, S.setScalar(sc))); };
      put(wB, i, 0, 0, MAN); put(wH, i, 0, 1.42, 1); put(wC, i, 0, 1.45, 1);
      for (const e of [-1, 1]) { const out = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(dir.x, 0, dir.y), e * mix(2.85, 0.1, arm)); put(wA, i * 2 + (e > 0 ? 1 : 0), e * 0.33, 0.98, 1, R.clone().multiply(out)); }
      // the stone: over his head, through the air, then part of the road
      const [lx, lz] = place(q.d, q.w); let px = lx, py = q.y, pz = lz, tip = 0;
      if (a < 0) { P.set(0, lift - TOP, 0).applyQuaternion(R); px = mx + P.x; py = y + P.y; pz = mz + P.z; }
      else if (a < FLY) { const k = a / FLY, [sx, sz] = place(td, q.w); px = mix(sx, lx, k); pz = mix(sz, lz, k); py = mix(lift, q.y, k * k) + 0.9 * k * (1 - k); tip = k * (1 - k) * 2.2; }
      stoneMesh.setMatrixAt(i, M.compose(P.set(px, py, pz), new THREE.Quaternion().setFromAxisAngle(AX, -tip).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw + q.ry)), S.set(q.sz[0], q.sz[1], q.sz[2]).multiplyScalar(mix(0.8, 1, cl(a / FLY)))));
      const w = f - q.land + 2; if (w > 0 && w < 30) for (let j = 0; j < 110 && d < 420; j++) { const an = j * 2.4 + q.k * 9, v = 0.8 + ((q.k * 7 + j * 0.37) % 1) * 1.3, T = w / 30; drops.setMatrixAt(d++, M.compose(P.set(lx + dir.x * 0.4 + Math.cos(an) * (0.4 + v * T), 0.1 + (3.1 + v * 1.7) * T - 6.4 * T * T, lz + dir.y * 0.4 + Math.sin(an) * (0.4 + v * T)), Q.identity(), S.setScalar((0.45 + ((j * 0.31) % 1) * 0.75) * (1 - 0.5 * T)))); }
    });
    while (d < 420) drops.setMatrixAt(d++, Z); for (const m of [drops, stoneMesh, wB, wH, wC, wA]) m.instanceMatrix.needsUpdate = true;
  };
  // the boat rides the same waves; returns her place in it
  const ride = (t: number, ry = 0.62) => {
    const cx = Math.cos(ry), sx = Math.sin(ry), h = (a: number, b: number) => waveAt(BOAT.x + cx * a + sx * b, BOAT.z - sx * a + cx * b, t), y = (h(0.9, 0) + h(-0.9, 0) + h(0, 0.4) + h(0, -0.4)) / 4;
    boat.position.set(BOAT.x, y + 0.02, BOAT.z); boat.rotation.set(0, ry, 0); const pitch = Math.atan2(h(0.9, 0) - h(-0.9, 0), 1.8) * 0.8, roll = Math.atan2(h(0, -0.4) - h(0, 0.4), 0.8) * 0.45; boat.rotateZ(pitch); boat.rotateX(roll);
    u.boat.value.set(BOAT.x, BOAT.z, cx, -sx);
    seat.position.set(BOAT.x, y - 0.02, BOAT.z); seat.quaternion.copy(boat.quaternion).multiply(Q.setFromEuler(E.set(0, -ry, 0)));
  };
  if (CFG[shot]) return direct(shot, cfg, { scene, std, add, inst, blocks, stoneBox, at, off, place, boat, seat, clara, camera, u, key, dome, sun, work, ride, BOAT, roadThings, cityThings, siege, PLK, plank, stakes, men: [wB, wH, wC, wA, drops], peg, skin, armGeo, pine, oak, stoneMat, GATE, GAP, len, dir, side, yaw, D0, waveAt, rnd: r, fixed, fixedMesh, stoneMesh, drops });
  const update = (f: number) => {
    const t = f / 30; u.t.value = t; work(f); ride(t);
    const k = sm(f, 0, SEA_FRAMES); camera.position.set(mix(-0.75, -0.35, k), mix(5.0, 4.5, k), mix(11.8, 10.9, k)); camera.lookAt(mix(0.3, 0.16, k), mix(3.45, 3.3, k), -1); camera.updateMatrixWorld();
    const back = sm(f, 96, 118); clara.update({ x: 0, z: 0, look: [3, -20], turn: 0.52 * (1 - back) + 0.06, conduct: sm(f, 4, 18) * (1 - back), point: 0, headTurn: 0.75 * (1 - back) }, f, camera.position.clone().sub(seat.position));
    return { focus: 9.5, exposure: 1.0 };
  };
  return { scene, camera, key, dome, update, keyAt: [-38, 33, 36], lens: 0.02 };
};
