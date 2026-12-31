import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeClara } from './clara';
import { GL_NOISE, GL_WAVE, waveAt } from './sea';
import { wallTexture, woodTexture } from './textures';
import type { SceneApi } from './scene';
import tl from './timeline5.json';

// Short 5: the claw of Archimedes. A working model on Clara's bench: a block of sea in a wooden tray, and the
// sea wall of Syracuse cut open so that both sides of the machine show. Land is at -x, sea at +x, the cut faces +z.
// The machine and the ship are one mechanism: the beam's angle and the length of the chain decide where the ship is.
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number[], b: number[], t: number) => a.map((x, i) => mix(x, b[i], t));
const hash = (i: number, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
export const scene5 = (n: string) => tl.scenes.find((q) => q.name === n)!;
export const cue5 = (sc: string, w: string, n = 0) => tl.voice.find((q) => q.line === sc)!.words.filter((x) => x.w.toLowerCase().startsWith(w))[n].s - scene5(sc).start;
export const len5 = (n: string) => scene5(n).dur + scene5(n).tail;

const WS = 2.4, WH = 0.36; // the sea of short 2, made smaller for a smaller model
export const wave = (x: number, z: number, t: number) => WH * waveAt(x * WS, z * WS, t);
// the machine
const PIV = [-1.1, 4.45], LONG = 4.05, SHORT = 2.15, REST = -14, HIGH = 42, CHAIN = 1.95, BOW = [5.12, 0.66]; // BOW: where the claw holds the ship
const rad = (d: number) => (d * Math.PI) / 180;

export const createSyracuse = (renderer: THREE.WebGLRenderer, aspect: number, shot: string): SceneApi => {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0906');
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.65, ...o });
  const add = <T extends THREE.Object3D>(o: T, to: THREE.Object3D = scene): T => { o.traverse((q) => { q.castShadow = q.receiveShadow = true; }); to.add(o); return o; };
  const pine = woodTexture({ base: '#d3a873', dark: '#a06f3f', seed: 1, rings: 26 }), oak = woodTexture({ base: '#8a5d3a', dark: '#51321d', seed: 2, rings: 34 });
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(), C = new THREE.Color(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p = [0, 0, 0], to: THREE.Object3D = scene, r = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(p[0], p[1], p[2]); o.rotation.set(r[0], r[1], r[2]); return add(o, to); };
  const box = (w: number, h: number, d: number, p: number[], m: THREE.Material, to: THREE.Object3D = scene, r = [0, 0, 0]) => mesh(new THREE.BoxGeometry(w, h, d), m, p, to, r);
  const beam = (a: number[], b: number[], t: number, m: THREE.Material, to: THREE.Object3D = scene, t2 = t) => { const p = new THREE.Vector3(...(a as [number, number, number])), q = new THREE.Vector3(...(b as [number, number, number])), o = new THREE.Mesh(new THREE.BoxGeometry(t, p.distanceTo(q), t2), m); o.position.copy(p).add(q).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); return add(o, to); };
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, to: THREE.Object3D = scene) => { const q = new THREE.InstancedMesh(g, m, n); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; to.add(q); return q; };
  const tint = (g: THREE.BufferGeometry, col: string, p = [0, 0, 0], r = [0, 0, 0]) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(1, 1, 1))); const c = new THREE.Color(col), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
  const paint = std({ vertexColors: true, roughness: 0.6 }), iron = std({ color: '#3d3f44', metalness: 0.75, roughness: 0.42 }), lead = std({ color: '#6d7480', metalness: 0.55, roughness: 0.5 }), bronze = std({ color: '#c08a35', metalness: 0.75, roughness: 0.3 }), rope = std({ color: '#c9a56e', roughness: 1 });
  const wPine = std({ map: pine }), wOak = std({ map: oak });

  // ---- the workshop: bench, tray, dark wall with pinned drawings
  const X0 = -7.2, X1 = 15, ZB = -17, ZF = 2.7;
  { const t = oak.clone(); t.repeat.set(4, 6); t.needsUpdate = true; mesh(new THREE.BoxGeometry(90, 0.5, 60), std({ map: t, color: '#c9a184', roughness: 0.5 }), [4, -3.05, -6]); const w = new THREE.Mesh(new THREE.PlaneGeometry(110, 60), std({ map: wallTexture(), color: '#a08c70', roughness: 1 })); w.position.set(4, 24, -34); w.receiveShadow = true; scene.add(w);
    const c = document.createElement('canvas'); c.width = 700; c.height = 900; const x = c.getContext('2d')!; x.fillStyle = '#d8c49a'; x.fillRect(0, 0, 700, 900); x.strokeStyle = '#4b3320'; x.lineWidth = 7; x.beginPath(); x.arc(350, 300, 190, 0, 7); x.stroke(); x.strokeRect(160, 110, 380, 380); x.beginPath(); x.moveTo(160, 300); x.lineTo(540, 300); x.moveTo(100, 760); x.lineTo(600, 640); x.moveTo(300, 710); x.lineTo(270, 830); x.lineTo(330, 830); x.lineTo(300, 710); x.stroke(); x.strokeRect(75, 765, 60, 60); const pt = new THREE.CanvasTexture(c); pt.colorSpace = THREE.SRGBColorSpace;
    for (const [px, py, s, r] of [[-8, 15, 7, 0.05], [2, 19, 6, -0.06], [13, 13, 8, 0.03]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 1.28), std({ map: pt, color: '#cbb58c', roughness: 1 })); q.position.set(px, py, -33.8); q.rotation.z = r; scene.add(q); } }
  { const f = std({ map: pine, color: '#d9b48c' }), y = -2.3; box(X1 - X0 + 1.2, 1.1, 0.45, [(X0 + X1) / 2, y, ZF + 0.25], f); box(X1 - X0 + 1.2, 3.1, 0.45, [(X0 + X1) / 2, y + 1, ZB - 0.25], f); for (const x of [X0 - 0.35, X1 + 0.35]) box(0.45, 3.1, ZF - ZB, [x, y + 1, (ZF + ZB) / 2], f); }

  // ---- the sea: a block with a cut front face
  const NS = 6, u = { t: { value: 0 }, sh: { value: Array.from({ length: NS }, () => new THREE.Vector4(99, 0, 1, 0)) }, sl: { value: Array.from({ length: NS }, () => 0) }, sp: { value: [new THREE.Vector4(0, 0, -1, 0), new THREE.Vector4(0, 0, -1, 0)] } };
  const SHORE = 1.05, shore = (z: number) => SHORE + 0.16 * Math.sin(z * 1.7) + 0.1 * Math.sin(z * 4.1 + 1);
  const ringH = (x: number, z: number) => u.sp.value.reduce((s, q) => { if (q.z < 0) return s; const d = Math.hypot(x - q.x, z - q.y), w = q.z * 2.6; return s + q.w * 0.3 * Math.exp(-((d - w) ** 2) * 2.2) * Math.exp(-q.z * 1.3); }, 0);
  const level = (x: number, z: number) => wave(x, z, u.t.value) + ringH(x, z);
  const HEAD = `uniform float uT; uniform vec4 uSp[2]; ${GL_WAVE}
    float lv(vec2 p){ float s = ${WH.toFixed(3)} * wv(p * ${WS.toFixed(2)}, uT); for (int i = 0; i < 2; i++) if (uSp[i].z >= 0.) { float d = length(p - uSp[i].xy) - uSp[i].z * 2.6; s += uSp[i].w * .3 * exp(-d * d * 2.2) * exp(-uSp[i].z * 1.3); } return s; }`;
  const seaMat = std({ color: '#ffffff', roughness: 0.2 });
  seaMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: u.t, uSh: u.sh, uSl: u.sl, uSp: u.sp });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 wp; ${HEAD}`)
      .replace('#include <beginnormal_vertex>', 'float e = .03; float h0 = lv(position.xz); vec3 objectNormal = normalize(vec3(h0 - lv(position.xz + vec2(e, 0.)), e, h0 - lv(position.xz + vec2(0., e))));')
      .replace('#include <begin_vertex>', 'vec3 transformed = position + vec3(0., h0, 0.); wp = transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT; uniform vec4 uSh[${NS}]; uniform float uSl[${NS}]; uniform vec4 uSp[2]; varying vec3 wp; ${GL_NOISE}`)
      .replace('#include <color_fragment>', `
        vec2 q0 = wp.xz * ${WS.toFixed(2)}; float n1 = ns(q0 * 3.2 + vec2(uT * .5, -uT * .3)), n2 = ns(q0 * 9. - vec2(uT * .7, uT * .2)), lace = n1 * .6 + n2 * .4;
        vec3 sea = mix(vec3(.006,.034,.054), vec3(.020,.120,.140), smoothstep(-.07, .09, wp.y));
        float edge = (wp.x - (${SHORE} + .16 * sin(wp.z * 1.7) + .1 * sin(wp.z * 4.1 + 1.))) * 1.5;
        for (int i = 0; i < ${NS}; i++) if (uSl[i] > .01) { vec2 b = wp.xz - uSh[i].xy; b = vec2(uSh[i].z * b.x + uSh[i].w * b.y, -uSh[i].w * b.x + uSh[i].z * b.y); float l = uSl[i]; b.x -= clamp(b.x, 0., l); edge = min(edge, (length(b) - .40) * 1.6 + .05); }
        float foam = smoothstep(.20 + .1 * sin(uT * 1.6 + wp.x), 0., edge - lace * .22 + .06) + smoothstep(.03, 0., abs(edge - .34 - .1 * sin(uT * .9) - lace * .3)) * .2 * smoothstep(.35, .6, n2);
        for (int i = 0; i < 2; i++) if (uSp[i].z >= 0.) { float d = length(wp.xz - uSp[i].xy), R = uSp[i].z * 2.6; foam += uSp[i].w * (smoothstep(.55, 0., abs(d - R) - lace * .4) + .9 * smoothstep(R + .1, 0., d) * smoothstep(.3, .65, lace)) * exp(-uSp[i].z * .9); }
        foam += smoothstep(.062, .10, wp.y + (lace - .5) * .06) * .4 * smoothstep(.45, .7, n2); foam = clamp(foam, 0., 1.);
        diffuseColor.rgb = mix(sea, vec3(.82,.78,.68), foam * .85);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .9, foam);')
      .replace('#include <normal_fragment_maps>', `
        vec2 q = q0 * 5.; float e2 = .09; float a0 = ns(q + uT * .6) + .5 * ns(q * 2.3 - uT * .8), ax = ns(q + vec2(e2, 0.) + uT * .6) + .5 * ns((q + vec2(e2, 0.)) * 2.3 - uT * .8), az = ns(q + vec2(0., e2) + uT * .6) + .5 * ns((q + vec2(0., e2)) * 2.3 - uT * .8);
        normal = normalize(normal + (viewMatrix * vec4(a0 - ax, 0., a0 - az, 0.)).xyz * .8);`);
  };
  { const g = new THREE.PlaneGeometry(X1 - 0.4, ZF - ZB, 230, 230); g.rotateX(-Math.PI / 2); g.translate((X1 + 0.4) / 2, 0, (ZF + ZB) / 2); const m = new THREE.Mesh(g, seaMat); m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
    // the cut face follows the same waves
    const fm = std({ color: '#ffffff', roughness: 0.12, transparent: true }); fm.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uT: u.t, uSp: u.sp }); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 fp; ${HEAD}`).replace('#include <begin_vertex>', 'float up = step(-.001, position.y); vec3 transformed = position + vec3(0., up * lv(position.xz), 0.); fp = vec2(position.y, transformed.x);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 fp;').replace('#include <color_fragment>', 'float dp = clamp(-fp.x / 1.9, 0., 1.); diffuseColor.rgb = mix(vec3(.030,.150,.165), vec3(.006,.030,.050), dp); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35,.60,.58), smoothstep(.030, .010, dp)); diffuseColor.a = mix(.72, .96, dp);'); };
    const f = new THREE.PlaneGeometry(X1 - 0.4, 2, 260, 1); f.translate((X1 + 0.4) / 2, -1, ZF); const q = new THREE.Mesh(f, fm); q.frustumCulled = false; scene.add(q); }

  // ---- rock and wall. The front end is a clean cut: big outer blocks, rubble inside
  const ashlar = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#7d6b50'; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const v = 0.88 + hash(j * 7 + ((i + 4) % 4), 3) * 0.18; x.fillStyle = `rgb(${212 * v},${192 * v},${156 * v})`; x.fillRect(i * 128 + (j % 2) * 64 + 2, j * 64 + 2, 124, 60); } for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${hash(i, 1) < 0.5 ? '70,55,35' : '255,245,220'},${hash(i, 2) * 0.12})`; x.fillRect(hash(i, 3) * 512, hash(i, 4) * 512, 2 + hash(i, 5) * 9, 2 + hash(i, 6) * 3); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
  const stone = std({ map: ashlar, roughness: 0.92 }), TILE = 2.6;
  const sbox = (w: number, h: number, d: number, p: number[], to: THREE.Object3D = scene) => { const g = new THREE.BoxGeometry(w, h, d), q = g.attributes.uv; for (let i = 0; i < q.count; i++) { const f = Math.floor(i / 4); q.setXY(i, (q.getX(i) * (f < 2 ? d : w)) / TILE, (q.getY(i) * (f === 2 || f === 3 ? d : h)) / TILE); } return mesh(g, stone, p, to); };
  const GY = 0.75, WT = 3.55, WX0 = -0.5, WX1 = 0.5, CUT = 1.75, wallLen = CUT - ZB; // ground level, wall top, inner and outer face, where it is cut
  const slope = (e: number) => (e > 0.75 ? GY : mix(-1.1, GY, sm(e, -0.9, 0.75)));
  { const rock = std({ color: '#8d7a5c', roughness: 1, flatShading: true });
    { const n = 46, g = new THREE.PlaneGeometry(1, 1, 40, n * 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) + 0.5, z = mix(ZF, ZB, p.getY(i) + 0.5), x = mix(X0, SHORE + 0.9, a), e = shore(z) - x, y = slope(e), edge0 = z > ZF - 0.05 ? 0 : 1; p.setXYZ(i, x + edge0 * (e < 0.8 ? (hash(i, 1) - 0.5) * 0.1 : 0), y + edge0 * (e < 0.7 ? (hash(i, 2) - 0.5) * 0.16 : 0), z); } g.computeVertexNormals(); const m = mesh(g, std({ color: '#a08a66', roughness: 1, side: THREE.DoubleSide })); m.castShadow = false; }
    { const s = new THREE.Shape(); s.moveTo(X0, -2); s.lineTo(X0, GY); for (let i = 0; i <= 24; i++) { const x = mix(shore(ZF) - 0.75, shore(ZF) + 0.9, i / 24); s.lineTo(x, slope(shore(ZF) - x)); } s.lineTo(shore(ZF) + 1.2, -2); const g = new THREE.ShapeGeometry(s); g.translate(0, 0, ZF + 0.012); const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#7a6547'; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${hash(i, 1) < 0.5 ? '50,38,22' : '190,165,120'},${0.1 + hash(i, 2) * 0.25})`; x.beginPath(); x.ellipse(hash(i, 3) * 512, hash(i, 4) * 256, 6 + hash(i, 5) * 40, 1 + hash(i, 6) * 2.4, 0.06, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.2, 0.55); mesh(g, std({ map: t, roughness: 1 })); }
    const im = inst(new THREE.IcosahedronGeometry(1, 1), rock, 90); for (let i = 0; i < 90; i++) { const z = mix(ZF - 0.3, ZB, (i + hash(i, 9) * 0.6) / 90), q = 0.14 + hash(i, 1) * 0.24; im.setMatrixAt(i, M.compose(P.set(shore(z) - 0.12 + (hash(i, 2) - 0.5) * 0.5, 0.05 + hash(i, 8) * 0.12, z), Q.setFromEuler(E.set(hash(i, 3) * 3, hash(i, 4) * 3, hash(i, 5) * 3)), S.set(q * 1.3, q * 0.9, q))); } }
  sbox(0.34, WT - GY + 0.3, wallLen, [WX1 - 0.17, (WT + GY) / 2 - 0.15, (CUT + ZB) / 2]); sbox(0.34, WT - GY, wallLen, [WX0 + 0.17, (WT + GY) / 2, (CUT + ZB) / 2]); box(WX1 - WX0 - 0.6, WT - GY - 0.05, wallLen - 0.05, [(WX0 + WX1) / 2, (WT + GY) / 2, (CUT + ZB) / 2 - 0.02], std({ color: '#6b583d', roughness: 1 })); sbox(WX1 - WX0 + 0.12, 0.16, wallLen + 0.03, [(WX0 + WX1) / 2, WT + 0.05, (CUT + ZB) / 2]);
  { const rb = inst(new THREE.IcosahedronGeometry(1, 0), std({ color: '#b39d78', roughness: 1, flatShading: true }), 60); for (let i = 0; i < 60; i++) { const q = 0.07 + hash(i, 1) * 0.07; rb.setMatrixAt(i, M.compose(P.set(mix(WX0 + 0.38, WX1 - 0.38, (i % 4) / 3), mix(GY + 0.1, WT - 0.1, (Math.floor(i / 4) + hash(i, 2) * 0.5) / 15), CUT - 0.05), Q.setFromEuler(E.set(hash(i, 3) * 3, hash(i, 4) * 3, 0)), S.set(q, q, 0.09))); }
    const mer: number[] = []; for (let z = CUT - 0.32; z > ZB; z -= 0.86) if (Math.abs(z - 0.35) > 0.62) mer.push(z); const mm = inst(new THREE.BoxGeometry(0.3, 0.42, 0.52), std({ color: '#d3bf97', roughness: 0.95 }), mer.length); mer.forEach((z, i) => mm.setMatrixAt(i, M.compose(P.set(WX1 - 0.12, WT + 0.34, z), Q.identity(), S.set(1, 1, 1)))); // battlements
    const sl: number[] = []; for (let z = CUT - 0.75; z > ZB; z -= 0.86) sl.push(z); const sm1 = inst(new THREE.BoxGeometry(0.05, 0.34, 0.09), std({ color: '#1d130b', roughness: 1 }), sl.length); sl.forEach((z, i) => sm1.setMatrixAt(i, M.compose(P.set(WX1 - 0.005, GY + 0.95, z), Q.identity(), S.set(1, 1, 1)))); } // the slits, at the height of a man

  // ---- people: turned pegs, the same family as in the other shorts. Each kind is one mesh. 0.5 high
  const ball = (r: number) => new THREE.SphereGeometry(r, 18, 14), tube = (a: number, b: number, h: number) => new THREE.CylinderGeometry(a, b, h, 20);
  const body = (robe: string, hem: string) => [tint(tube(0.095, 0.105, 0.035), '#4a2f1c', [0, 0.018, 0]), tint(tube(0.055, 0.092, 0.25), robe, [0, 0.16, 0]), tint(tube(0.0935, 0.097, 0.022), hem, [0, 0.045, 0])];
  const face = (sk: string) => [tint(ball(0.066), sk, [0, 0.345, 0]), ...[-1, 1].map((e) => tint(ball(0.0095), '#1a100a', [e * 0.024, 0.352, 0.061]))];
  const cap5 = (col: string) => tint(new THREE.SphereGeometry(0.0705, 18, 8, 0, 6.3, 0, 1.35), col, [0, 0.352, -0.008], [-0.18, 0, 0]);
  const arms = (sk: string, up: number) => [-1, 1].map((e) => { const g = new THREE.CapsuleGeometry(0.018, 0.11, 4, 8); g.translate(0, 0.06, 0); return tint(g, sk, [e * 0.066, 0.25, 0.01], [mix(2.7, 0.9, up), 0, -e * 0.25]); });
  const PEOPLE = {
    greek: () => mergeGeometries([...body('#e9dcc0', '#33566e'), ...face('#c98f5e'), cap5('#33211a'), ...arms('#c98f5e', 1)])!,
    greek2: () => mergeGeometries([...body('#33566e', '#e9dcc0'), ...face('#b57a4c'), cap5('#1f140e'), ...arms('#b57a4c', 1)])!,
    roman: () => mergeGeometries([...body('#b5342a', '#e2c27a'), ...face('#c98f5e'), tint(new THREE.SphereGeometry(0.074, 18, 9, 0, 6.3, 0, 1.45), '#d9a62e', [0, 0.355, 0]), tint(new THREE.BoxGeometry(0.02, 0.05, 0.12), '#c22a1c', [0, 0.44, -0.005]), ...arms('#c98f5e', 0.6), tint(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 20), '#b5342a', [0.03, 0.19, 0.115], [Math.PI / 2, 0, 0]), tint(tube(0.03, 0.03, 0.04), '#e2c27a', [0.03, 0.19, 0.12], [Math.PI / 2, 0, 0])])!,
    old: () => mergeGeometries([...body('#f3ead6', '#7a3f8a'), ...face('#d29a6b'), tint(new THREE.TorusGeometry(0.062, 0.017, 8, 20, Math.PI), '#ece7dc', [0, 0.345, -0.012], [Math.PI / 2, 0, 0]), tint(new THREE.SphereGeometry(0.05, 14, 10), '#ece7dc', [0, 0.30, 0.038]), tint(new THREE.ConeGeometry(0.038, 0.11, 12), '#ece7dc', [0, 0.245, 0.058], [Math.PI - 0.15, 0, 0]), tint(new THREE.TorusGeometry(0.075, 0.018, 8, 24, 3.6), '#7a3f8a', [0, 0.215, 0], [Math.PI / 2 + 0.5, 0.3, 0.4]), ...arms('#d29a6b', 0.75)])!, // bald on top, white beard
  };
  const man = (kind: keyof typeof PEOPLE, x: number, y: number, z: number, yaw: number, k = 1.15) => { const g = new THREE.Group(); mesh(PEOPLE[kind](), paint, [0, 0, 0], g); g.scale.setScalar(k); g.position.set(x, y, z); g.rotation.set(0, yaw, 0, 'YXZ'); scene.add(g); return g; };

  // ---- a five: long, low, three rows of oars, bronze ram, eye on the bow. Origin: stern at the waterline, bow towards +x
  const L5 = 5.3, OARS = 13, rim = (a: number) => 0.44 + (a < 0.5 ? 0.95 * Math.pow(1 - a * 2, 3.4) : 0.34 * Math.pow(a * 2 - 1, 4)), hw = (a: number) => 0.40 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a * 2 - 1), 3.2)), 0.62) + 0.02;
  const hullGeo = (() => { const U = 48, V = 14, pos: number[] = [], uv: number[] = [], ix: number[] = []; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const a = i / U, th = ((j / V) * 2 - 1) * Math.PI / 2, D = (rim(a) + 0.32 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a * 2 - 1), 5)), 0.8) + 0.01); pos.push(a * L5, rim(a) - D * Math.pow(Math.cos(th), 0.62), hw(a) * Math.sin(th)); uv.push(a * 2.6, (j / V) * 1.2); if (i < U && j < V) { const n = i * (V + 1) + j; ix.push(n, n + 1, n + V + 1, n + 1, n + V + 2, n + V + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
  const side = (y: number, a0: number, a1: number, s: number, r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => { const a = mix(a0, a1, i / 29); return new THREE.Vector3(a * L5, y > 9 ? rim(a) : y, s * (hw(a) + 0.004) * (y > 9 ? 1 : y > 0.3 ? 0.995 : 0.965)); })), 60, r, 6);
  const fit = mergeGeometries([ // everything painted: deck, rails, wales, outrigger, stern fan, eyes
    (() => { const s = new THREE.Shape(); for (let i = 0; i <= 30; i++) { const a = mix(0.1, 0.94, i / 30); s[i ? 'lineTo' : 'moveTo'](a * L5, hw(a) * 0.97); } for (let i = 30; i >= 0; i--) { const a = mix(0.1, 0.94, i / 30); s.lineTo(a * L5, -hw(a) * 0.97); } const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }); return tint(g, '#c89a63', [0, 0.40, 0], [Math.PI / 2, 0, 0]); })(),
    ...[-1, 1].flatMap((s) => [tint(side(10, 0.0, 1, s, 0.022), '#a83222'), tint(side(0.17, 0.05, 0.95, s, 0.016), '#e2c27a'), tint(new THREE.BoxGeometry(3.5, 0.05, 0.1), '#a83222', [2.6, 0.40, s * 0.43]), tint(new THREE.BoxGeometry(3.4, 0.13, 0.02), '#d8b98a', [2.6, 0.49, s * 0.46]), tint(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20), '#fbf1dc', [4.93, 0.36, s * 0.185], [Math.PI / 2, 0, 0]).rotateY(0), tint(new THREE.CylinderGeometry(0.036, 0.036, 0.018, 16), '#27415c', [4.94, 0.36, s * 0.188], [Math.PI / 2, 0, 0])]),
    ...[0, 1, 2, 3].map((i) => { const c = new THREE.CatmullRomCurve3([[0.05, 1.3, 0], [-0.16, 1.62 + i * 0.05, 0], [0.02 + i * 0.05, 1.95 + i * 0.02, 0], [0.3 + i * 0.1, 1.98 - i * 0.07, 0]].map((q) => new THREE.Vector3(...(q as [number, number, number])))); const g = new THREE.TubeGeometry(c, 20, 0.022, 6); return tint(g, i % 2 ? '#e2c27a' : '#a83222', [0, 0, (i - 1.5) * 0.045]); }),
    tint(new THREE.BoxGeometry(0.1, 0.62, 0.09), '#8a5d3a', [5.27, 0.5, 0]), tint(new THREE.BoxGeometry(0.16, 0.1, 0.13), '#a83222', [5.27, 0.84, 0]), tint(new THREE.BoxGeometry(0.42, 0.42, 0.44), '#a83222', [0.72, 0.66, 0]), tint(new THREE.BoxGeometry(0.5, 0.05, 0.52), '#e2c27a', [0.72, 0.89, 0]),
  ].map((g) => { g.deleteAttribute('uv'); return g; }))!;
  const ramGeo = mergeGeometries([(() => { const g = new THREE.CylinderGeometry(0.055, 0.11, 0.62, 4, 1); g.rotateY(Math.PI / 4); g.rotateZ(-Math.PI / 2); g.translate(5.52, 0.02, 0); return g; })(), ...[-0.07, 0, 0.07].map((y) => { const g = new THREE.BoxGeometry(0.3, 0.026, 0.24); g.translate(5.74, 0.02 + y, 0); return g; })])!;
  const oarGeo = (() => { const a = new THREE.CylinderGeometry(0.013, 0.013, 1.0, 6); a.translate(0, -0.42, 0); const b = new THREE.BoxGeometry(0.075, 0.26, 0.014); b.translate(0, -0.98, 0); return mergeGeometries([a, b])!; })();
  const hullMat = std({ map: oak, color: '#f0cfa8', side: THREE.DoubleSide }), oarMat = std({ map: pine, color: '#efd3ab' });
  // where the marines stand on deck: x along the ship, z across
  const CREW = [[1.5, -0.2], [1.95, 0.16], [2.4, -0.17], [2.85, 0.18], [3.3, -0.14], [3.7, 0.12], [4.1, -0.08], [4.4, 0.06]];
  type Ship = { g: THREE.Group; set: (i: { x: number; y: number; z: number; yaw: number; pitch: number; roll?: number; row?: number; stow?: number }, f: number) => void; crew: THREE.InstancedMesh };
  const makeShip = (seed = 0): Ship => {
    const g = new THREE.Group(); g.rotation.order = 'YZX'; mesh(hullGeo, hullMat, [0, 0, 0], g); mesh(fit, paint, [0, 0, 0], g); mesh(ramGeo, bronze, [0, 0, 0], g); scene.add(g);
    const oars = inst(oarGeo, oarMat, OARS * 6, g), crew = inst(PEOPLE.roman(), paint, CREW.length, g);
    return { g, crew, set: ({ x, y, z, yaw, pitch, roll = 0, row = 1, stow = 0 }, f) => {
      g.position.set(x, y, z); g.rotation.set(roll, yaw, pitch, 'YZX'); const ph = (f / 30) * 3.4 + seed;
      let k = 0; for (const s of [-1, 1]) for (let l = 0; l < 3; l++) for (let i = 0; i < OARS; i++) { const j = seed * 100 + k, loose = stow * (hash(j, 1) - 0.5), sw = 0.42 * Math.sin(ph - i * 0.05) * row + loose * 1.3, dip = 0.16 * Math.max(0, Math.cos(ph - i * 0.05)) * row; oars.setMatrixAt(k++, M.compose(P.set(1.02 + i * 0.262 + l * 0.085, [0.40, 0.27, 0.15][l], s * [0.46, 0.4, 0.38][l]), Q.setFromEuler(E.set(-s * ([1.02, 0.92, 0.84][l] + dip + stow * hash(j, 2) * 0.5) , sw * s * -1, sw * 0.7, 'YXZ')), S.setScalar(1))); } oars.instanceMatrix.needsUpdate = true; } };
  };

  // ---- the machine: one post behind the wall, one beam, a lead weight on the short arm, an iron hand on a chain
  const MZ = 0.35; // the plane it works in
  const post = new THREE.Group(); post.position.set(PIV[0], 0, MZ); scene.add(post);
  for (const s of [-1, 1]) { beam([0, GY, s * 0.42], [0, PIV[1] + 0.35, s * 0.2], 0.17, wPine, post); beam([-0.75, GY, s * 0.5], [-0.05, PIV[1] - 0.55, s * 0.24], 0.12, wPine, post); beam([0.5, GY, s * 0.5], [0.05, PIV[1] - 0.95, s * 0.25], 0.12, wPine, post); } box(1.5, 0.14, 0.16, [-0.14, GY + 0.07, 0.5], wOak, post); box(1.5, 0.14, 0.16, [-0.14, GY + 0.07, -0.5], wOak, post); box(0.16, 0.13, 1.0, [0, GY + 1.5, 0], wOak, post);
  const axle = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.78, 20), bronze, [0, PIV[1], 0], post, [Math.PI / 2, 0, 0]); void axle;
  const arm = new THREE.Group(); arm.position.set(PIV[0], PIV[1], MZ); arm.rotation.order = 'YZX'; scene.add(arm);
  { const g = new THREE.BoxGeometry(LONG + SHORT, 0.24, 0.2, 24, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (LONG - SHORT) / 2, k = x > 0 ? 1 - 0.42 * (x / LONG) : 1 - 0.1 * (-x / SHORT); p.setXYZ(i, x, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); mesh(g, std({ map: pine, color: '#e8c79c' }), [0, 0, 0], arm);
    for (const x of [-SHORT + 0.12, -1.2, 0.55, 1.7, 2.9, 4.1]) { const k = x > 0 ? 1 - 0.42 * (x / LONG) : 1; box(0.1, 0.27 * k, 0.23 * k, [x, 0, 0], iron, arm); } mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 24), iron, [0, 0, 0], arm, [Math.PI / 2, 0, 0]);
    mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 24), bronze, [LONG, -0.02, 0], arm, [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) box(0.3, 0.2, 0.025, [LONG - 0.05, 0, s * 0.06], iron, arm); }
  const link = (() => { const g = new THREE.TorusGeometry(0.052, 0.0155, 8, 16); g.scale(0.72, 1.12, 1); return g; })(), LINK = 0.082;
  const chain = inst(link, iron, 170), hang = inst(link, iron, 40);
  const chainTo = (m: THREE.InstancedMesh, pts: THREE.Vector3[], k0 = 0) => { let k = k0; for (let s = 0; s < pts.length - 1; s++) { const a = pts[s], b = pts[s + 1], d = a.distanceTo(b), n = Math.max(1, Math.round(d / LINK)); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); for (let i = 0; i < n && k < m.count; i++, k++) m.setMatrixAt(k, M.compose(P.copy(a).lerp(b, (i + 0.5) / n), Q.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), k % 2 ? Math.PI / 2 : 0)), S.setScalar(1))); } while (k < m.count) m.setMatrixAt(k++, Z); m.instanceMatrix.needsUpdate = true; };
  const weight = new THREE.Group(); scene.add(weight); { const g = new THREE.CylinderGeometry(0.34, 0.46, 0.82, 4, 1); g.rotateY(Math.PI / 4); mesh(g, lead, [0, -0.5, 0], weight); mesh(new THREE.TorusGeometry(0.09, 0.028, 8, 20), iron, [0, -0.04, 0], weight); box(0.62, 0.05, 0.62, [0, -0.3, 0], iron, weight); }
  // the iron hand: four hooked fingers on a ring, they can open and close
  const claw = new THREE.Group(), fingers: THREE.Group[] = []; scene.add(claw); mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.13, 16), iron, [0, -0.05, 0], claw); mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 18), iron, [0, 0.06, 0], claw);
  for (let i = 0; i < 4; i++) { const h = new THREE.Group(), f = new THREE.Group(); h.rotation.y = Math.PI / 4 + (i * Math.PI) / 2; h.add(f); f.position.set(0.09, -0.08, 0); const c = new THREE.CatmullRomCurve3([[0, 0], [0.17, -0.1], [0.24, -0.28], [0.19, -0.46], [0.04, -0.55]].map(([x, y]) => new THREE.Vector3(x, y, 0))); mesh(new THREE.TubeGeometry(c, 22, 0.033, 8), iron, [0, 0, 0], f); mesh(new THREE.ConeGeometry(0.034, 0.12, 8), iron, [0.0, -0.565, 0], f, [0, 0, 1.25]); mesh(ball(0.05), iron, [0, 0, 0], f); claw.add(h); fingers.push(f); }
  // the rope that lets the chain go: from a block on the short arm down to the old man's hand
  const cord = inst(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), rope, 60); const cordTo = (pts: THREE.Vector3[]) => { let k = 0; for (let s = 0; s < pts.length - 1 && k < 60; s++, k++) { const a = pts[s], b = pts[s + 1]; cord.setMatrixAt(k, M.compose(P.copy(a).add(b).multiplyScalar(0.5), Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()), S.set(1, a.distanceTo(b), 1))); } while (k < 60) cord.setMatrixAt(k++, Z); cord.instanceMatrix.needsUpdate = true; };
  const sagged = (a: THREE.Vector3, b: THREE.Vector3, sag: number, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = a.clone().lerp(b, t); q.y -= sag * 4 * t * (1 - t); return q; });

  // ---- spray
  const drops = inst(new THREE.SphereGeometry(0.03, 7, 6), std({ color: '#dff0ee', roughness: 0.12 }), 760); drops.castShadow = false;
  type Burst = { t: number; x: number; z: number; w: number; n: number; up: number; out: number }; let bursts: Burst[] = [], drip: { on: (f: number) => number; at: (f: number, k: number) => number[] } | null = null;
  const spray = (f: number) => { let k = 0; const put = (x: number, y: number, z: number, s: number) => { if (k < 760) drops.setMatrixAt(k++, M.compose(P.set(x, y, z), Q.identity(), S.setScalar(s))); };
    bursts.forEach((b, bi) => { const t = (f - b.t) / 30; if (t < 0 || t > 1.5) return; for (let i = 0; i < b.n; i++) { const a = hash(i, bi) * 6.283, v = 0.35 + hash(i, bi + 7) * 0.9, r0 = hash(i, bi + 3), y = 0.05 + b.up * v * t - 4.6 * t * t; if (y > -0.05) put(b.x + (r0 - 0.5) * b.w + Math.cos(a) * b.out * v * t, y, b.z + (hash(i, bi + 5) - 0.5) * 0.7 + Math.sin(a) * b.out * v * t, (0.6 + 1.7 * hash(i, bi + 9) ** 2) * (1 - 0.4 * t)); } });
    if (drip) for (let i = 0; i < 260; i++) { const life = 0.5 + hash(i, 1) * 0.35, c = f / 30 / life + hash(i, 2), n = Math.floor(c), u1 = c - n, born = (n - hash(i, 2)) * life * 30, pw = drip.on(born); if (hash(i * 13 + n, 4) > pw || born < 0) continue; const p = drip.at(born, hash(i + n * 31, 6)), T = u1 * life; const y = p[1] - 4.6 * T * T; if (y > 0) put(p[0] + (hash(i, 8) - 0.5) * 0.1, y, p[2] + (hash(i + n, 9) - 0.5) * 0.5, 0.35 + hash(i, 3) * 0.5); }
    while (k < 760) drops.setMatrixAt(k++, Z); drops.instanceMatrix.needsUpdate = true; };

  // ---- the mechanism. deg: angle of the beam, ch: length of chain below the tip, yaw: turned away along the wall
  const tip = (deg: number) => [PIV[0] + LONG * Math.cos(rad(deg)), PIV[1] + LONG * Math.sin(rad(deg)) - 0.15];
  const machine = (deg: number, ch: number, open: number, at?: number[], tilt = 0) => { // at: where the claw really is, if something holds it
    arm.rotation.set(0, 0, rad(deg)); const [tx, ty] = tip(deg), c = at ?? [tx, ty - ch, MZ], T = new THREE.Vector3(tx, ty, MZ), top = new THREE.Vector3(c[0], c[1] + 0.1, c[2]);
    claw.position.set(c[0], c[1], c[2]); claw.rotation.z = -tilt; fingers.forEach((g) => { g.rotation.z = open * 0.62; }); const slack = ch - T.distanceTo(top) - 0.1; const mid = slack > 0.02 ? sagged(T, top, Math.min(0.7, Math.sqrt(slack * 0.5)), 10).map((q, i) => { q.x += 0.25 * Math.sin((i / 10) * Math.PI) * Math.min(1, slack); return q; }) : [T, top];
    const along = [0.3, 0.6, 0.9].map((k) => { const r = LONG * k; return new THREE.Vector3(PIV[0] + r * Math.cos(rad(deg)) - 0.17 * Math.sin(rad(deg)), PIV[1] + r * Math.sin(rad(deg)) + (0.17 - 0.05 * k) * Math.cos(rad(deg)), MZ); }); const run = [...along, new THREE.Vector3(tx + 0.13, ty + 0.12, MZ), new THREE.Vector3(tx, ty, MZ)]; chainTo(chain, [...run.slice(0, 4), ...mid]);
    const sx = PIV[0] - (SHORT - 0.12) * Math.cos(rad(deg)), sy = PIV[1] - (SHORT - 0.12) * Math.sin(rad(deg)); chainTo(hang, [new THREE.Vector3(sx, sy - 0.1, MZ), new THREE.Vector3(sx, sy - 0.95, MZ)]); weight.position.set(sx, sy - 0.98, MZ); return { sx, sy, along }; };
  // the ship when the claw holds its bow: the stern stays in the water
  const held = (c: number[], sink: number) => { const hy = c[1] - 0.5 + sink; let a = -0.3, b = 1.45; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (BOW[0] * Math.sin(m) + BOW[1] * Math.cos(m) < hy) a = m; else b = m; } return { pitch: a, x: c[0] + 0.02 + BOW[0] * Math.cos(a) - BOW[1] * Math.sin(a), y: -sink }; };
  const bowAt = (s: { x: number; y: number; pitch: number }) => [s.x - (BOW[0] * Math.cos(s.pitch) - BOW[1] * Math.sin(s.pitch)), s.y + BOW[0] * Math.sin(s.pitch) + BOW[1] * Math.cos(s.pitch)];
  const foamAt = (i: number, x: number, z: number, yaw: number, len: number) => { u.sh.value[i].set(x, z, Math.cos(yaw), -Math.sin(yaw)); u.sl.value[i] = len; };

  // ---- light and camera
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene((() => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; void main(){ vec3 n = normalize(d); vec3 c = mix(vec3(.10,.07,.05), vec3(.34,.30,.26), smoothstep(-.1, .8, n.y)); c += vec3(3.2,2.3,1.3) * smoothstep(.90, .97, dot(n, normalize(vec3(-.5,.7,.5)))) + vec3(.5,.7,.95) * smoothstep(.75, .95, dot(n, normalize(vec3(.8,.35,-.5)))); gl_FragColor = vec4(c, 1.); }' }))); return s; })(), 0.03).texture; scene.environmentIntensity = 0.55;
  const key = new THREE.SpotLight('#ffe0b4', 3.1, 0, 0.62, 0.7, 0); key.target.position.set(2, 1, -2); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.camera.near = 5; key.shadow.camera.far = 70; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.014;
  const dome = new THREE.DirectionalLight('#a9bcdc', 0.9); dome.castShadow = true; dome.shadow.mapSize.set(2048, 2048); Object.assign(dome.shadow.camera, { left: -13, right: 13, top: 14, bottom: -14, near: -30, far: 45 }); dome.shadow.bias = -0.0008; dome.shadow.normalBias = 0.025; dome.target.position.set(3, 0, -4); scene.add(key, key.target, dome, dome.target);
  const camera = new THREE.PerspectiveCamera(36, aspect, 0.3, 160); let lens = 0.04;
  const cam = (p: number[], q: number[], fov = 36) => { camera.fov = fov; camera.position.set(p[0], p[1], p[2]); camera.lookAt(q[0], q[1], q[2]); camera.updateMatrixWorld(); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const clara = makeClara(woodTexture({ base: '#e2bb8a', dark: '#c4935f', seed: 9, rings: 12 }), oak); add(clara.root);

  // the crew at the machine
  const crewUp = () => { const old = man('old', -2.15, GY, 1.75, 1.1, 1.75), a = man('greek', -3.35, GY, 1.95, 1.0, 1.55), b = man('greek2', -4.3, GY, -0.3, 1.0, 1.4), c = man('greek', -2.0, GY, -1.1, 1.4, 1.4), d = man('greek2', -4.9, GY, 0.6, 1.3, 1.4); return { old, others: [a, b, c, d] }; };

  const SETTLE = -0.33; // how deep a swamped ship lies
  const shots: Record<string, () => (f: number) => { focus: number; exposure: number }> = {
    // both sides at once: the hand takes the bow, then the lead goes down and the bow goes up
    grab: () => { const fr = cue5('grab', 'front'), be = cue5('grab', 'behind'), wt = cue5('grab', 'weight'), N = len5('grab'); clara.root.visible = false; const ship = makeShip(1), { old, others } = crewUp(); const T0 = f0(fr);
      function f0(x: number) { return x - 4; }
      drip = { on: (f) => (f > wt + 6 ? 0.9 : 0), at: () => [0, 0, 0] };
      const state = (f: number) => { const deg = mix(REST, 7, Math.pow(cl((f - wt + 2) / (N - wt + 2)), 1.7)); const [tx, ty] = tip(deg), lift = sm(f, wt - 4, wt + 10); const come = mix(1.5, 0, 1 - Math.pow(1 - cl((f + 6) / (T0 + 2)), 2)); void lift; return { deg, tx, ty, come }; };
      const shipOn = (f: number) => { const s = state(f), c = [s.tx, s.ty - CHAIN, MZ], h = held(c, 0.02), bob = level(6, MZ) * (1 - sm(f, wt, wt + 14)); return { s, c, x: h.x + s.come, y: h.y + bob * 0.5, pitch: h.pitch }; };
      drip.at = (f, k) => { const h = shipOn(f), a = 1.2 + k * 3.8; return [h.x - a * Math.cos(h.pitch), h.y + a * Math.sin(h.pitch) - 0.15, MZ]; };
      return (f) => { u.t.value = f / 30 + 3; const h = shipOn(f), up = sm(f, wt, N); const cy = f < T0 ? mix(h.c[1] + 0.85, h.c[1], sm(f, 2, T0)) : h.c[1]; const ch = CHAIN - (cy - h.c[1]); machine(h.s.deg, ch, 1 - sm(f, T0 - 3, T0 + 4), [h.c[0], cy, MZ], 0.55 * Math.max(0, h.pitch) );
        ship.set({ x: h.x, y: h.y, z: MZ, yaw: Math.PI, pitch: h.pitch, roll: 0.03 * Math.sin(f * 0.1), row: 1 - sm(f, T0 - 6, T0 + 4), stow: 0.5 * up }, f); foamAt(0, h.x, MZ, Math.PI, 5.2 * (1 - 0.62 * up));
        CREW.forEach(([cx, cz], i) => { const sway = up * 0.16 * Math.sin(f * 0.35 + i); ship.crew.setMatrixAt(i, M.compose(P.set(cx - up * 0.25 * hash(i, 1), 0.4, cz), Q.setFromEuler(E.set(sway, Math.PI / 2 + (hash(i, 2) - 0.5) * 0.7, -h.pitch * 0.55 * up, 'YXZ')), S.setScalar(1.05))); }); ship.crew.instanceMatrix.needsUpdate = true;
        const hand = new THREE.Vector3(-2.02, GY + 0.72, 1.82), blk = new THREE.Vector3(PIV[0] - 0.55 * Math.cos(rad(h.s.deg)), PIV[1] - 0.55 * Math.sin(rad(h.s.deg)) + 0.16, MZ + 0.05); cordTo(sagged(blk, hand, 0.12)); old.rotation.x = -0.1 * sm(f, wt - 10, wt); others.forEach((m, i) => { m.position.y = GY + Math.abs(Math.sin(f * 0.2 + i)) * 0.03 * sm(f, be, wt); m.rotation.x = 0.1 * Math.sin(f * 0.18 + i * 2) * sm(f, be, wt); });
        spray(f); const k = sm(f, be - 14, be + 18), e = sm(f, wt - 6, N); const d = cam(lerp(lerp([5.2, 2.7, 9.8], [1.6, 4.6, 22.5], k), [1.8, 4.8, 22.2], e), lerp(lerp([3.6, 1.5, 0], [0.45, 2.7, 0], k), [0.6, 3.2, 0], e), 38); lens = mix(0.025, 0.05, k); return { focus: d, exposure: 1.1 }; }; },
    // up on its stern, a breath, then the rope runs free
    tail: () => { const ta = cue5('tail', 'tail'), go = cue5('tail', 'go') + 2, N = len5('tail'); clara.root.visible = false; const ship = makeShip(1), { old, others } = crewUp(); const degAt = (f: number) => mix(7, HIGH, sm(f, -8, ta - 2)) + (f > go ? 3.2 * Math.exp(-(f - go) * 0.09) * Math.sin((f - go) * 0.5) : 0.5 * Math.exp(-Math.max(0, f - ta) * 0.1) * Math.sin((f - ta) * 0.45) * (f > ta ? 1 : 0));
      const top = (f: number) => { const [tx, ty] = tip(degAt(f)); return held([tx, ty - CHAIN, MZ], mix(0.02, 0.26, sm(f, -8, ta))); }; const H = top(go), G = 0.0046, OUT = 7.0, HIT = go + Math.sqrt((H.pitch + 0.04) / G);
      const pose = (f: number) => { if (f <= go) return { ...top(f), roll: 0 }; const a = f - go; if (f < HIT) return { x: mix(H.x, OUT, sm(a / (HIT - go), -0.1, 1.15)), y: mix(H.y, -0.05, cl(a / (HIT - go))), pitch: H.pitch - G * a * a, roll: 0.0028 * a * a / 4 }; const b = f - HIT, x = OUT - 0.05 + 0.35 * (1 - Math.exp(-b * 0.08)), dive = Math.exp(-b * 0.10); return { x, y: mix(-0.05, SETTLE, sm(b, 0, 26)), pitch: -0.04 - 0.24 * Math.sin(Math.min(b * 0.22, Math.PI * 2)) * dive - 0.05 * sm(b, 4, 24), roll: 0.0028 * (HIT - go) ** 2 / 4 + 0.26 * sm(b, 0, 22) }; };
      bursts = [{ t: HIT - 1, x: 3.9, z: MZ, w: 4.2, n: 520, up: 4.6, out: 1.7 }, { t: HIT + 1, x: 2.2, z: MZ, w: 1.4, n: 230, up: 6.2, out: 1.3 }]; drip = { on: (f) => (f < ta + 6 ? 0.9 : f < go ? 0.4 : 0), at: (f, k) => { const h = pose(f), a = 1.0 + k * 4; return [h.x - a * Math.cos(h.pitch), h.y + a * Math.sin(h.pitch) - 0.15, MZ]; } };
      const off = [2, 4, 7].map((i) => i); // these three lose their grip
      return (f) => { u.t.value = f / 30 + 3 + len5('grab') / 30; const h = pose(f), deg = degAt(f), b = bowAt(h), fallen = f > HIT; u.sp.value[0].set(3.9, MZ, f > HIT ? (f - HIT) / 30 : -1, 1.0); u.sp.value[1].set(2.3, MZ, f > HIT + 3 ? (f - HIT - 3) / 30 : -1, 0.7);
        const [tx, ty] = tip(deg), free = sm(f, HIT - 5, HIT + 5), cx = mix(b[0], b[0] + 0.2, free), cyy = Math.max(b[1] + 0.5 - 0.3 * free, 0.2), cl0 = f <= go ? [tx, ty - CHAIN, MZ] : [cx, cyy, MZ + 0.35 * free]; const need = Math.hypot(tx - cl0[0], ty - cl0[1]); machine(deg, f <= go ? CHAIN : need + 0.25 + 0.35 * free, free, cl0, 0.55 * Math.max(0, h.pitch) * (1 - free));
        ship.set({ x: h.x, y: h.y, z: MZ, yaw: Math.PI, pitch: h.pitch, roll: h.roll, row: 0, stow: 0.5 + 0.5 * sm(f, go, HIT) }, f); foamAt(0, h.x, MZ, Math.PI, fallen ? 5.2 : 0.7);
        const st = sm(f, -8, ta); CREW.forEach(([cx0, cz], i) => { const j = off.indexOf(i), t0 = [ta - 14, ta - 2, ta + 9][j] ?? 1e9; if (j >= 0 && f > t0) { const a = (f - t0) / 30, h0 = pose(t0), wx = h0.x - (cx0 * Math.cos(h0.pitch) - 0.4 * Math.sin(h0.pitch)), wy = h0.y + cx0 * Math.sin(h0.pitch) + 0.4 * Math.cos(h0.pitch); const y = wy + 0.6 * a - 4.6 * a * a; const w = new THREE.Vector3(wx + 0.9 * a, y, MZ + cz + (0.9 + j * 0.1) * a); ship.g.updateMatrixWorld(true); const inv = ship.g.matrixWorld.clone().invert(); w.applyMatrix4(inv); if (y < -0.5) ship.crew.setMatrixAt(i, Z); else ship.crew.setMatrixAt(i, M.compose(P.copy(w), Q.setFromEuler(E.set(a * 5, a * 3, a * 4)), S.setScalar(1.05))); return; }
          const slide = Math.max(0, cx0 - 1.25 - i * 0.2) * 0.75 * st, thrown = f > HIT ? Math.max(0, 0.3 * Math.sin((f - HIT) * 0.25) * Math.exp(-(f - HIT) * 0.12)) : 0; ship.crew.setMatrixAt(i, M.compose(P.set(cx0 - slide, 0.4 + thrown, cz + (i % 2 ? 0.05 : -0.05) * st), Q.setFromEuler(E.set(0.12 * Math.sin(f * 0.4 + i) * st, Math.PI / 2 + (hash(i, 2) - 0.5) * 0.7, -h.pitch * 0.62 + 0.9 * sm(f, HIT, HIT + 6) * (hash(i, 5) - 0.3), 'YXZ')), S.setScalar(1.05))); }); ship.crew.instanceMatrix.needsUpdate = true;
        const pull = sm(f, go - 9, go), hand = new THREE.Vector3(-2.02 - 0.22 * pull, GY + 0.72 - 0.14 * pull, 1.82), blk = new THREE.Vector3(PIV[0] - 0.55 * Math.cos(rad(deg)), PIV[1] - 0.55 * Math.sin(rad(deg)) + 0.16, MZ + 0.05); cordTo(sagged(blk, hand, mix(0.12, 0.5, sm(f, go, go + 6)))); old.rotation.x = -0.1 - 0.22 * pull * (1 - 0.6 * sm(f, go + 6, go + 20)); others.forEach((m, i) => { m.position.y = GY + Math.abs(Math.sin(f * 0.45 + i)) * 0.1 * sm(f, HIT, HIT + 6); });
        spray(f); const k = sm(f, 0, go), s = f > HIT ? Math.exp(-(f - HIT) * 0.16) * 0.09 : 0, z = sm(f, go, HIT + 6), d = cam(lerp(lerp([1.8, 4.8, 22.2], [2.0, 4.6, 21.6], k), [3.6, 5.6, 19.8], z).map((v, i) => v + (i < 2 ? s * Math.sin(f * 2.3 + i) : 0)), lerp(lerp([0.6, 3.2, 0], [0.6, 3.5, 0], k), [2.95, 2.4, 0], z), 38); lens = 0.05; return { focus: d, exposure: 1.1 }; }; },
  };
  void C; const update = (shots[shot] ?? shots.grab)();
  return { scene, camera, key, dome, keyAt: [-9, 17, 17], get lens() { return lens; }, update };
};
