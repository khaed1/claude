import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import slab from './data/slab.json';
import tl from './timeline-promo.json';

// Things the promo shots share: the voice cues, letters cut from wood, and the wave that carries one sea into the next.
export const cl = (x: number) => Math.min(1, Math.max(0, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
export const sceneP = (n: string) => tl.scenes.find((q) => q.name === n)!;
export const RING_LEAD = 30; // the battle is already running while the snake closes its circle
export const lenP = (n: string) => sceneP(n).dur;
export const cueP = (sc: string, line: string, w: string) => tl.voice.find((q) => q.line === line)!.words.find((x) => x.w.toLowerCase().startsWith(w))!.s - sceneP(sc).start;
// spring from 0 to 1 with one small overshoot
export const pop = (f: number, a: number, d = 9) => { const t = (f - a) / d; return t <= 0 ? 0 : 1 - Math.exp(-t * 4) * Math.cos(t * 5.2); };

type G = Record<string, { w: number; d: string }>;
const glyphs = slab.g as G;
// one letter, `cap` high, standing on y = 0, centred on x = 0 and z = 0
export const letterGeo = (c: string, cap: number, depth: number, bevel = 0.02) => {
  const k = cap / slab.cap, g0 = glyphs[c]; const sh = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${g0.d}"/></svg>`).paths.flatMap((p) => SVGLoader.createShapes(p));
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth / k, bevelEnabled: true, bevelSize: bevel * cap / k, bevelThickness: bevel * cap / k, bevelSegments: 2, curveSegments: 8 }); g.translate(-g0.w / 2, 0, -depth / k / 2); g.scale(k, k, k);
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getY(i) * 0.35 / cap + c.charCodeAt(0) * 0.13, p.getX(i) * 0.35 / cap + c.charCodeAt(0) * 0.29); return g;
};
export const letterW = (c: string, cap: number) => (glyphs[c].w * cap) / slab.cap;
// a word as separate letters. Each letter is a group whose origin is the middle of its foot
export const word = (s: string, cap: number, depth: number, front: THREE.Material, side: THREE.Material, gap = 0.02) => {
  const W = [...s].map((c) => letterW(c, cap) + gap * cap), T = W.reduce((a, b) => a + b, 0); let x = -T / 2;
  return { width: T, letters: [...s].map((c, i) => { const g = new THREE.Group(), m = new THREE.Mesh(letterGeo(c, cap, depth), [front, side]); m.castShadow = m.receiveShadow = true; g.add(m); const x0 = x + W[i] / 2; x += W[i]; g.position.x = x0; g.name = 'letter'; return { g, m, x: x0, w: W[i] }; }) };
};

// lit by its own lamp, so it looks the same in two different scenes
export const ownLight = (o: { color?: string; map?: THREE.Texture; gain?: number; amb?: number; side?: THREE.Side; vertexColors?: boolean }) => new THREE.ShaderMaterial({ side: o.side ?? THREE.FrontSide, vertexColors: o.vertexColors ?? false, uniforms: { c: { value: new THREE.Color(o.color ?? '#ffffff') }, k: { value: o.gain ?? 1 }, amb: { value: o.amb ?? 0.34 }, t: { value: o.map ?? null }, uM: { value: o.map ? 1 : 0 }, off: { value: new THREE.Vector2() } },
  vertexShader: `varying vec3 n; varying vec2 vU; varying vec3 vC; void main(){ vU = uv; vC = vec3(1.);
    #ifdef USE_COLOR
    vC = color;
    #endif
    mat4 m = modelViewMatrix;
    #ifdef USE_INSTANCING
    m = m * instanceMatrix;
    #endif
    n = normalize(mat3(m) * normal); gl_Position = projectionMatrix * m * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 c; uniform float k, uM, amb; uniform sampler2D t; uniform vec2 off; varying vec3 n; varying vec2 vU; varying vec3 vC; void main(){ vec3 q = normalize(n) * (gl_FrontFacing ? 1. : -1.); vec3 a = c * vC; if (uM > .5) a *= texture2D(t, vU + off).rgb; float d = max(dot(q, normalize(vec3(-.45, .7, .55))), 0.); vec3 h = normalize(vec3(-.45, .7, 1.55)); gl_FragColor = vec4(k * (a * (amb + .8 * d) + .35 * pow(max(dot(q, h), 0.), 40.)), 1.); }` });

// water that rises over the lens. up: 0 below the frame, 1 the lens is under water
export const makeWave = (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d')!; const gr = x.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#5fb0ae'); gr.addColorStop(0.1, '#2f8a90'); gr.addColorStop(0.45, '#17616c'); gr.addColorStop(1, '#0d3f4c'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024);
  // foam lace: the edges between cells, thinner with depth
  { const id = x.getImageData(0, 0, 1024, 1024), d = id.data, cells = (q: number, sx: number, sy: number, wrap: number) => { const ix = Math.floor(q * sx), iy = Math.floor(sy); let f1 = 9, f2 = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const cx = ix + a, cy = iy + b, k = (((cx % wrap) + wrap) % wrap) * 57 + cy * 131, px = cx + 0.15 + 0.7 * hash(k, 1), py = cy + 0.15 + 0.7 * hash(k, 2), r = Math.hypot(q * sx - px, sy - py); if (r < f1) { f2 = f1; f1 = r; } else if (r < f2) f2 = r; } return f2 - f1; };
    for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) { const v = j / 1024, q = i / 1024 + 0.012 * Math.sin(j * 0.031) * 1, e1 = cells(((q % 1) + 1) % 1, 7, v * 15 + 0.2 * Math.sin(i * 0.02), 7), e2 = cells(((q % 1) + 1) % 1, 19, v * 38, 19), w1 = 0.16 * (1 - v * 0.75), foam = Math.min(1, Math.max(0, 1 - e1 / w1) * (0.9 - 0.75 * v) + Math.max(0, 1 - e2 / 0.14) * (0.45 - 0.5 * v) + Math.max(0, 1 - v * 16)), o = (j * 1024 + i) * 4; d[o] += (244 - d[o]) * foam; d[o + 1] += (240 - d[o + 1]) * foam; d[o + 2] += (224 - d[o + 2]) * foam; } x.putImageData(id, 0, 0); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  const D = 3, NX = 40, NY = 14, root = new THREE.Group(); root.name = 'wave'; root.renderOrder = 9; scene.add(root);
  const g = new THREE.PlaneGeometry(1, 1, NX, NY), m = new THREE.Mesh(g, ownLight({ map: t, gain: 0.95, side: THREE.DoubleSide })); m.frustumCulled = false; root.add(m);
  const N = 700, beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), ownLight({ gain: 1.15, amb: 0.62 }), N); beads.frustumCulled = false; root.add(beads); const C = new THREE.Color(); for (let i = 0; i < N; i++) beads.setColorAt(i, C.set(['#f7f0de', '#e6efe6', '#bfe0dc', '#fbf6ea'][i % 4]));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return (f: number, up: number, spin = 1) => { root.visible = up > 0.001; if (!root.visible) return; root.position.copy(camera.position); root.quaternion.copy(camera.quaternion);
    const h = 2 * D * Math.tan((camera.fov * Math.PI) / 360), w = h * camera.aspect, top = mix(-0.62, 0.72, up) * h, crest = (a: number) => top + h * (0.045 * Math.sin(a * 7 + f * 0.22 * spin) + 0.022 * Math.sin(a * 17 - f * 0.31) + 0.10 * (a - 0.5) * spin);
    const p = g.attributes.position; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const a = i / NX, b = j / NY, y = crest(a) - b * h * 1.6; p.setXYZ(j * (NX + 1) + i, (a - 0.5) * w * 1.25, y, -D + 0.32 * Math.exp(-b * 9) + 0.05 * Math.sin(a * 11 + b * 9 + f * 0.2)); } p.needsUpdate = true; g.computeVertexNormals(); (m.material as THREE.ShaderMaterial).uniforms.off.value.set(f * 0.004, 0);
    for (let i = 0; i < N; i++) { const a = hash(i, 11), fly = i % 3 === 0, r = (fly ? 0.004 + 0.014 * hash(i, 12) ** 2 : 0.008 + 0.020 * hash(i, 12) ** 2) * h; const life = (hash(i, 13) + f * (0.035 + 0.02 * hash(i, 14))) % 1, y = fly ? crest(a) + h * (0.36 * life * (1 - life) * 4 * hash(i, 15) - 0.02) : crest(a) + (hash(i, 16) - 0.62) * h * 0.055 + 0.02 * h * Math.sin(f * 0.3 + i); beads.setMatrixAt(i, M.compose(P.set((a - 0.5) * w * 1.25 + 0.03 * w * Math.sin(f * 0.13 + i * 3), y, -D + 0.33 + 0.12 * hash(i, 17)), Q.identity(), S.setScalar(r))); } beads.instanceMatrix.needsUpdate = true; };
};

// seven boards that close over the lens. The arena ends behind them and the table opens from behind them, so the cut cannot be seen
export const makeBoards = (scene: THREE.Scene, camera: THREE.PerspectiveCamera, map: THREE.Texture) => {
  const root = new THREE.Group(), m = ownLight({ map, gain: 0.62 }), ORD = [3, 0, 5, 1, 6, 2, 4], TILT = [0.06, -0.09, 0.05, -0.04, 0.08, -0.06, 0.03], D = 1.9; root.name = 'boards'; scene.add(root);
  const b = ORD.map((_, i) => { const q = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 0.05), m.clone()); q.frustumCulled = false; const u = q.geometry.attributes.uv as THREE.BufferAttribute; for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) * 1.2 + i * 0.37, u.getY(j) * 0.25 + i * 0.31); root.add(q); return q; });
  // shut: 0..1 per board. open: they are lifted off, upwards; otherwise they fall in from the scene
  return (shut: (i: number) => number, gain: number, open = false) => { root.position.copy(camera.position); root.quaternion.copy(camera.quaternion); const k = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((21 * Math.PI) / 180); root.scale.set(k, k, 1);
    b.forEach((q, i) => { const e = shut(i), r = 1 - e, sd = i % 2 ? 1 : -1, y = (ORD[i] - 3) * 0.225; q.visible = e > 0; if (open) { q.position.set(0.02 * sd + 0.25 * sd * r, y + (1.25 - y) * r, -D + 0.055 * i); q.rotation.set(0, 0, TILT[i] + 0.3 * sd * r); } else { q.position.set(sd * 0.9 * r + 0.02 * sd, mix(1.6, y, e), -D + 0.055 * i - 1.2 * r); q.rotation.set(r * 2.6 * sd, 0, TILT[i] + r * 1.3 * sd); } (q.material as THREE.ShaderMaterial).uniforms.k.value = gain; }); };
};
export const BOARD_DIM = 0.2; // how bright the closed boards are at the cut
