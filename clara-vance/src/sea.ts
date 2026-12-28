import * as THREE from 'three';
import { rng } from './layout.mjs';
import { makeClara } from './clara';
import { woodTexture } from './textures';
import type { SceneApi } from './scene';

// Look test for the war format: no workbench. A carved-model sea at dusk, the island of Tyre, the causeway
// growing stone by stone, and Clara in a small painted boat. One scale for everything: Clara is as tall as the soldiers,
// the siege towers and the walls are about six times her height.
const cl = (x: number) => Math.min(1, Math.max(0, x));
const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// The same waves drive the water in the shader and everything that floats on it.
const WAVES = [[0.95, 0.3, 0.55, 0.12, 1.0], [-0.4, 0.92, 0.95, 0.075, 1.45], [0.66, -0.75, 1.8, 0.034, 2.1], [0.2, 0.98, 3.3, 0.014, 2.9]];
const waveAt = (x: number, z: number, t: number) => WAVES.reduce((s, [dx, dz, k, a, w]) => s + a * (2 * Math.pow(Math.sin((x * dx + z * dz) * k + t * w) * 0.5 + 0.5, 1.7) - 0.9), 0);
const GL_WAVE = `float wv(vec2 p, float t){ float s = 0.; ${WAVES.map(([dx, dz, k, a, w]) => `s += ${a.toFixed(4)} * (2. * pow(sin(dot(p, vec2(${dx.toFixed(3)}, ${dz.toFixed(3)})) * ${k.toFixed(3)} + t * ${w.toFixed(3)}) * .5 + .5, 1.7) - .9);`).join(' ')} return s * mix(1., .35, smoothstep(22., 48., -p.y)); }`;
const GL_NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;

const A = new THREE.Vector2(8.6, 9), B = new THREE.Vector2(1.5, -46); // mainland end, island end of the causeway
const ISLE = new THREE.Vector3(0.5, 0, -58), CITY = 5, MAN = 6.4, HALF = 2.9, TOP = 1.0, BOAT = new THREE.Vector3(-0.42, 0, 2.4);

export const SEA_FRAMES = 150;
export const createSea = (renderer: THREE.WebGLRenderer, aspect: number): SceneApi => {
  const scene = new THREE.Scene(), r = rng(77);
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o });
  const pine = woodTexture({ base: '#d3a873', dark: '#a06f3f', seed: 1, rings: 26 }), oak = woodTexture({ base: '#8a5d3a', dark: '#51321d', seed: 2, rings: 34 });
  const add = (m: THREE.Object3D, to: THREE.Object3D = scene) => { m.traverse((o) => { o.castShadow = o.receiveShadow = true; }); to.add(m); return m; };

  // ---- painted dusk sky, also what the water reflects
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; ${GL_NOISE}
      void main(){ vec3 n = normalize(d); float h = max(n.y, 0.);
        vec3 c = mix(vec3(.60,.22,.065), vec3(.24,.085,.07), smoothstep(0., .15, h)); c = mix(c, vec3(.028,.040,.066), smoothstep(.08, .38, h)); c = mix(c, vec3(.012,.014,.024), smoothstep(.3, .8, h));
        float g = max(dot(n, normalize(vec3(-.165, .125, -1.))), 0.); c += vec3(1.3,.45,.11) * pow(g, 90.) * .45 + vec3(3.4, 1.35, .38) * smoothstep(.9990, .99915, g);
        vec2 q = vec2(atan(n.x, -n.z) * 5., h * 26.); float cl = smoothstep(.52, .8, ns(q + 3.) * .65 + ns(q * 2.3) * .35) * smoothstep(.04, .12, h) * smoothstep(.6, .25, h); c = mix(c, vec3(.40,.12,.06) * (1. - h * 1.2), cl * .6);
        gl_FragColor = vec4(c, 1.); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), skyMat); scene.add(sky);
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), skyMat));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0.02).texture; scene.environmentIntensity = 0.75;
  scene.fog = new THREE.Fog('#5a2a1a', 25, 190);

  // ---- the sea
  const u = { t: { value: 0 }, tip: { value: 0.5 }, boat: { value: new THREE.Vector4(BOAT.x, BOAT.z, 1, 0) } };
  const seaGeo = new THREE.PlaneGeometry(360, 360, 460, 460); seaGeo.rotateX(-Math.PI / 2);
  { const p = seaGeo.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v) / 180, 2.3) * 180; p.setX(i, f(p.getX(i))); p.setZ(i, f(p.getZ(i))); } } // fine near the camera
  const seaMat = std({ color: '#ffffff', roughness: 0.24 });
  seaMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: u.t, uTip: u.tip, uBoat: u.boat });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT; varying vec3 wp; ${GL_WAVE}`)
      .replace('#include <beginnormal_vertex>', 'float e = .03; float h0 = wv(position.xz, uT); vec3 objectNormal = normalize(vec3(h0 - wv(position.xz + vec2(e, 0.), uT), e, h0 - wv(position.xz + vec2(0., e), uT)));')
      .replace('#include <begin_vertex>', 'vec3 transformed = position + vec3(0., h0, 0.); wp = transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uT, uTip; uniform vec4 uBoat; varying vec3 wp; ${GL_NOISE}
      float seg(vec2 p, vec2 a, vec2 b){ vec2 q = b - a; float k = clamp(dot(p - a, q) / dot(q, q), 0., 1.); return length(p - a - q * k); }`)
      .replace('#include <color_fragment>', `
        float n1 = ns(wp.xz * 3.2 + vec2(uT * .5, -uT * .3)), n2 = ns(wp.xz * 9. - vec2(uT * .7, uT * .2));
        vec3 sea = mix(vec3(.006,.030,.050), vec3(.022,.105,.125), smoothstep(-.16, .2, wp.y));
        vec2 A = vec2(${A.x.toFixed(2)}, ${A.y.toFixed(2)}), B = vec2(${B.x.toFixed(2)}, ${B.y.toFixed(2)});
        float dc = (seg(wp.xz, A, mix(A, B, uTip)) - 3.3) * .4;
        vec2 iq = (wp.xz - vec2(${ISLE.x.toFixed(2)}, ${ISLE.z.toFixed(2)})) / vec2(19.6, 13.6); float di = (length(iq) - 1.) * 6.;
        vec2 bq = wp.xz - uBoat.xy; bq = vec2(uBoat.z * bq.x + uBoat.w * bq.y, -uBoat.w * bq.x + uBoat.z * bq.y); float db = (length(bq / vec2(1.62, .62)) - 1.) * .55;
        float edge = min(min(dc, di), db), lace = n1 * .6 + n2 * .4;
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

  // ---- the island city
  const city: B[] = [], RX = 3.35, RZ = 2.25, stone = ['#c9bea6', '#bfae90', '#d2c6ab'];
  const N = 124; for (let c = 0; c < 16; c++) for (let i = 0; i < N; i++) { const a = ((i + (c % 2) * 0.5) / N) * Math.PI * 2; city.push({ p: [Math.cos(a) * RX, 0.23 + c * 0.1, Math.sin(a) * RZ], s: [0.155, 0.097, 0.3], ry: Math.atan2(-Math.cos(a) * RZ, -Math.sin(a) * RX) , c: stone[Math.floor(r() * 3)], v: 0.85 + r() * 0.25 }); }
  for (let i = 0; i < N; i += 2) { const a = (i / N) * Math.PI * 2; city.push({ p: [Math.cos(a) * RX, 1.88, Math.sin(a) * RZ], s: [0.1, 0.12, 0.2], ry: Math.atan2(-Math.cos(a) * RZ, -Math.sin(a) * RX), c: stone[1] }); }
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.02 + i * 0.12), x = Math.cos(a) * RX * 1.01, z = Math.sin(a) * RZ * 1.02; for (let k = 0; k < 20; k++) city.push({ p: [x, 0.18 + k * 0.12, z], s: [0.62 + (k % 2) * 0.012, 0.116, 0.56 + (k % 2) * 0.012], ry: 0.05 * (r() - 0.5) + a, c: stone[k % 3], v: 0.9 + r() * 0.18 }); for (const [ox, oz] of [[-0.22, 0.2], [0.22, 0.2], [0.22, -0.2], [-0.22, -0.2]]) { const q = Math.cos(a), w = Math.sin(a); city.push({ p: [x + ox * q + oz * w, 2.6, z - ox * w + oz * q], s: [0.18, 0.2, 0.17], ry: a, c: stone[0] }); } }
  for (let i = 0; i < 230; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.82, h = 0.9 + (1 - d) * 1.9 + r() * 0.55, w = 0.2 + r() * 0.22; const x = Math.cos(a) * d * RX, z = Math.sin(a) * d * RZ; city.push({ p: [x, 0.4 + h / 2, z], s: [w, h, w * (0.8 + r() * 0.4)], ry: r() * 0.5, c: ['#dcc9a0', '#cfae78', '#e2d5b8', '#b98a5a'][Math.floor(r() * 4)], v: 0.85 + r() * 0.25 }); if (r() < 0.75) city.push({ p: [x, 0.4 + h * 0.8, z + w * 0.5], s: [0.035, 0.06, 0.03], c: '#ffb04a', v: r() < 0.5 ? 3.2 : 0.12 }); }
  const isle = new THREE.Group(); isle.position.copy(ISLE); isle.scale.setScalar(CITY); scene.add(isle); isle.add(blocks(city, std({ roughness: 0.85 })));
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 0.7, 48), std({ color: '#7a6a52', roughness: 1 })); rock.scale.set(3.75, 1, 2.6); rock.position.set(0, 0, 0); add(rock, isle);
  // temple of Melqart on the high point
  const temple: B[] = [{ p: [-0.2, 2.98, 0], s: [1.5, 0.3, 1.1], c: '#e2d5b8' }, { p: [-0.2, 3.92, 0], s: [1.5, 0.18, 1.1], c: '#e2d5b8' }]; for (let i = 0; i < 6; i++) temple.push({ p: [-0.85 + i * 0.26, 3.48, 0.45], s: [0.12, 0.72, 0.12], c: '#efe3c6' }); isle.add(blocks(temple, std({})));
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.9, 0.42, 4), std({ color: '#a83222' })); roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.9); roof.position.set(-0.2, 4.2, 0); add(roof, isle);

  // ---- the causeway: every stone falls into place when the head of the work reaches it
  const dir = B.clone().sub(A), len = dir.length(); dir.normalize(); const side = new THREE.Vector2(-dir.y, dir.x), yaw = Math.atan2(-dir.y, dir.x);
  const stones = Array.from({ length: 3600 }, (_, i) => { const s = (i + r() * 40) / 3640, w = (r() * 2 - 1) * HALF, top = r() < 0.6; return { s, x: A.x + dir.x * len * s + side.x * w, z: A.y + dir.y * len * s + side.y * w, y: top ? TOP - 0.2 + r() * 0.05 : -0.1 + r() * 0.7, sz: [0.55 + r() * 0.5, 0.34 + r() * 0.16, 0.45 + r() * 0.35], ry: yaw + (r() - 0.5) * 0.5, k: r() }; });
  const stoneMesh = blocks(stones.map((q) => ({ p: [q.x, q.y, q.z], s: q.sz, c: ['#c9bea6', '#b9a582', '#a89272', '#d6c8a6'][Math.floor(q.k * 4)], v: 0.72 + r() * 0.35 })), std({ roughness: 0.95 }));
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 5), std({ color: '#f3e8cd', roughness: 0.3 }), 420); drops.frustumCulled = false; scene.add(drops);
  const headAt = (f: number) => mix(0.44, 0.66, cl(f / SEA_FRAMES)), landing = (s: number) => ((s - 0.44) / 0.22) * SEA_FRAMES;

  // soldiers and two wheeled towers follow the work
  const peg = new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.5, 0.04], [0.47, 0.3], [0.34, 0.6], [0.2, 0.68], [0, 0.68]].map(([x, y]) => new THREE.Vector2(x * 0.13, y * 0.27)), 10);
  const men = Array.from({ length: 70 }, (_, i) => ({ s: -0.36 + (i / 70) * 0.33 + r() * 0.01, w: (r() * 2 - 1) * 2.4, k: r() }));
  const bodies = new THREE.InstancedMesh(peg, std({ roughness: 0.55 }), men.length), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 10, 8), std({ color: '#e8b04c', roughness: 0.3, metalness: 0.5 }), men.length);
  men.forEach((m, i) => bodies.setColorAt(i, C.set(['#b5483a', '#b5483a', '#e9dcc0', '#8c4a3f'][Math.floor(m.k * 4)]))); for (const m of [bodies, heads]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  const shields = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.052, 0.052, 0.01, 24), std({ color: '#c08a35', roughness: 0.35, metalness: 0.6 }), men.length); shields.castShadow = shields.receiveShadow = true; shields.frustumCulled = false; scene.add(shields);
  const towers = [0, 1].map(() => { const g = new THREE.Group(); const wood = std({ map: pine }), dk = std({ map: oak }); const bx = (x: number, y: number, z: number, px: number, py: number, pz: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m); o.position.set(px, py, pz); g.add(o); }; for (let k = 0; k < 8; k++) { const w = 0.47 - k * 0.022, y = 0.2 + k * 0.22; bx(w, 0.2, w, 0, y + 0.03, 0, wood); bx(w + 0.05, 0.026, w + 0.05, 0, y + 0.14, 0, dk); for (const x of [-1, 0, 1]) { bx(0.05, 0.075, 0.02, x * w * 0.3, y + 0.03, w / 2 + 0.002, std({ color: '#1a120c' })); bx(0.02, 0.2, 0.024, (x + 0.5) * w * 0.3 * (x === 1 ? 1.03 : 1), y + 0.03, w / 2 + 0.002, dk); } } for (const x of [-0.2, 0.2]) for (const z of [-0.17, 0.17]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 18), dk); w.rotation.z = Math.PI / 2; w.position.set(x, 0.1, z); g.add(w); } add(g); return g; });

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
  const key = new THREE.SpotLight('#ffd0a0', 2.5, 0, 0.52, 0.5, 0); key.target.position.set(2, 2, -24); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.camera.near = 20; key.shadow.camera.far = 170; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
  const dome = new THREE.DirectionalLight('#8fa9cc', 0.8); dome.castShadow = true; dome.shadow.mapSize.set(2048, 2048); Object.assign(dome.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: -80, far: 110 }); dome.shadow.bias = -0.001; dome.shadow.normalBias = 0.09;
  const sun = new THREE.DirectionalLight('#ff8a3c', 2.2); sun.position.set(-5, 5, -30); scene.add(key, key.target, dome, dome.target, sun);

  const camera = new THREE.PerspectiveCamera(42, aspect, 0.4, 420), ry = 0.62;
  const update = (f: number) => {
    const t = f / 30, head = headAt(f);
    u.t.value = t; u.tip.value = head;
    const place = (s: number, w: number) => [A.x + dir.x * len * s + side.x * w, A.y + dir.y * len * s + side.y * w];
    let d = 0; const Z = new THREE.Matrix4().makeScale(0, 0, 0);
    stones.forEach((q, i) => {
      const a = f - landing(q.s); // frames since it landed
      if (a < -12) stoneMesh.setMatrixAt(i, Z); else { const k = a < 0 ? (a / 12) ** 2 : 0; stoneMesh.setMatrixAt(i, M.compose(P.set(q.x, q.y + k * 7, q.z), Q.setFromEuler(E.set(k * 2 * (q.k - 0.5), q.ry, k * 1.6)), S.set(q.sz[0], q.sz[1], q.sz[2]))); }
      if (a > 0 && a < 20 && landing(q.s) > 0) for (let j = 0; j < 3 && d < 420; j++) { const an = q.k * 40 + j * 2.1, v = 0.35 + ((q.k * 7 + j * 0.37) % 1) * 0.5, T = a / 30; drops.setMatrixAt(d++, M.compose(P.set(q.x + Math.cos(an) * v * 2.4 * T, 0.1 + (3.4 + v * 2) * T - 9 * T * T, q.z + Math.sin(an) * v * 2.4 * T), Q.identity(), S.setScalar(0.6 + q.k * 0.8))); }
    });
    while (d < 420) drops.setMatrixAt(d++, Z); drops.instanceMatrix.needsUpdate = stoneMesh.instanceMatrix.needsUpdate = true;
    men.forEach((m, i) => { const [x, z] = place(head + m.s, m.w), hop = Math.abs(Math.sin(t * 5 + m.k * 9)) * 0.12; bodies.setMatrixAt(i, M.compose(P.set(x, TOP + hop, z), Q.identity(), S.setScalar(MAN))); heads.setMatrixAt(i, M.compose(P.set(x, TOP + 0.225 * MAN + hop, z), Q.identity(), S.setScalar(MAN))); ; if (m.k < 0.7) shields.setMatrixAt(i, M.compose(P.set(x - 0.045 * MAN, TOP + 0.1 * MAN + hop, z + 0.055 * MAN), Q.setFromEuler(E.set(Math.PI / 2, 0, 0.6)), S.setScalar(MAN))); else shields.setMatrixAt(i, Z); }); shields.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    towers.forEach((g, i) => { const [x, z] = place(head - 0.06, i ? 1.45 : -1.45); g.scale.setScalar(4.6); g.position.set(x, TOP, z); g.rotation.set(0, yaw - Math.PI / 2, Math.sin(t * 2 + i) * 0.012); });
    // the boat rides the same waves
    const cx = Math.cos(ry), sx = Math.sin(ry), h = (a: number, b: number) => waveAt(BOAT.x + cx * a + sx * b, BOAT.z - sx * a + cx * b, t), y = (h(0.9, 0) + h(-0.9, 0) + h(0, 0.4) + h(0, -0.4)) / 4;
    boat.position.set(BOAT.x, y + 0.02, BOAT.z); boat.rotation.set(0, ry, 0); const pitch = Math.atan2(h(0.9, 0) - h(-0.9, 0), 1.8) * 0.8, roll = Math.atan2(h(0, -0.4) - h(0, 0.4), 0.8) * 0.45; boat.rotateZ(pitch); boat.rotateX(roll);
    u.boat.value.set(BOAT.x, BOAT.z, cx, -sx);
    const k = sm(f, 0, SEA_FRAMES); camera.position.set(mix(-0.75, -0.35, k), mix(3.5, 2.9, k), mix(11.4, 10.0, k)); camera.lookAt(mix(0.3, 0.16, k), mix(2.75, 2.75, k), -1); camera.updateMatrixWorld();
    seat.position.set(BOAT.x, y - 0.02, BOAT.z); seat.quaternion.copy(boat.quaternion).multiply(Q.setFromEuler(E.set(0, -ry, 0)));
    const back = sm(f, 96, 118); clara.update({ x: 0, z: 0, look: [5, -14], turn: 0.52 * (1 - back) + 0.06, conduct: sm(f, 4, 18) * (1 - back), point: 0, headTurn: 0.75 * (1 - back) }, f, camera.position.clone().sub(seat.position));
    return { focus: 9.5, exposure: 1.0 };
  };
  return { scene, camera, key, dome, update, keyAt: [-38, 33, 36], lens: 0.02 };
};
