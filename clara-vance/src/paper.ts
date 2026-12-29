import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { makeClara } from './clara';
import { rng } from './layout.mjs';
import type { SceneApi } from './scene';
import { woodTexture } from './textures';
import v from '../voice/short3/04.json';

// The myth format: a paper theatre lit by lamps. Everything is cut paper with a real edge, on layers, so it throws real shadows.
// Nine locks of hair become nine snakes. Same nine, same order, same colours in every scene, and on Minerva's breastplate at the end.
const cl = (x: number) => Math.min(1, Math.max(0, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };
const LEAD = 6, at = (w: string, n = 0) => Math.round(v.words.filter((x) => x.w.toLowerCase().startsWith(w))[n].s * 30) + LEAD;
export const PCUE = { lead: LEAD, punished: at('punished'), medusa: at('medusa'), that: at('that'), hair: at('hair'), became: at('became'), snakes: at('snakes') };
export const PAPER_FRAMES = Math.round(v.words[v.words.length - 1].e * 30) + LEAD + 34;
export const SNAKES = ['#5f8f6b', '#c98a2e', '#3f7d86', '#8a9a3c', '#b8553a', '#4c8a72', '#d0a03c', '#37697d', '#7d8f45'];

export const createPaper = (renderer: THREE.WebGLRenderer, aspect: number, shot: string): SceneApi => {
  const r = rng(77), scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0f17');
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.92, ...o });
  const add = (o: THREE.Object3D, to: THREE.Object3D = scene) => { o.traverse((q) => { q.castShadow = q.receiveShadow = true; }); to.add(o); return o; };
  const pine = woodTexture({ base: '#c99a63', dark: '#8f5f35', seed: 4, rings: 22 }), oak = woodTexture({ base: '#7a4d2e', dark: '#452a18', seed: 2, rings: 30 });

  // paper: fibres and a little tooth
  const fibre = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const g = 205 + r() * 50; x.fillStyle = `rgba(${g},${g - 4},${g - 12},.5)`; x.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 420; i++) { x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.4)' : 'rgba(150,140,120,.22)'; x.lineWidth = 0.8; const a = r() * 512, b = r() * 512, t = r() * 6.3; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * 12, b + Math.sin(t) * 12, a + Math.cos(t + 0.6) * 24, b + Math.sin(t + 0.6) * 24); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(0.45, 0.45); return t; })();
  const edge = (col: string) => '#' + new THREE.Color(col).lerp(new THREE.Color('#f3e8cd'), 0.45).getHexString();
  const shapes = (d: string) => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => SVGLoader.createShapes(p));
  const cut = (d: string, col: string, z: number, to: THREE.Object3D, depth = 0.045) => { const g = new THREE.ExtrudeGeometry(shapes(d), { depth, bevelEnabled: false, curveSegments: 20 }), m = new THREE.Mesh(g, [std({ map: fibre, color: col }), std({ color: edge(col) })]); m.position.z = z; add(m, to); return m; };
  const flip = (d: string) => { let i = 0; return d.replace(/-?\d*\.?\d+/g, (n) => (i++ % 2 ? n : String(-parseFloat(n)))); }; // mirror left and right; absolute M, C, L only
  const both = (d: string, col: string, z: number, to: THREE.Object3D, depth = 0.045) => [cut(d, col, z, to, depth), cut(flip(d), col, z, to, depth)];
  const disc = (x: number, y: number, q: number) => `M${x + q} ${y} C${x + q} ${y + q * 0.55} ${x + q * 0.55} ${y + q} ${x} ${y + q} C${x - q * 0.55} ${y + q} ${x - q} ${y + q * 0.55} ${x - q} ${y} C${x - q} ${y - q * 0.55} ${x - q * 0.55} ${y - q} ${x} ${y - q} C${x + q * 0.55} ${y - q} ${x + q} ${y - q * 0.55} ${x + q} ${y}Z`;
  const box = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0} L${x1} ${y0} L${x1} ${y1} L${x0} ${y1}Z`;
  const brass = std({ color: '#d1a045', metalness: 0.8, roughness: 0.35 }), brad = (x: number, y: number, z: number, to: THREE.Object3D, s = 0.06) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 18, 12), brass); m.scale.z = 0.5; m.position.set(x, y, z); add(m, to); };

  // ---- the stage
  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 8), std({ map: pine, color: '#a9794e', roughness: 0.7 })); floor.position.set(0, -0.15, -0.6); add(floor);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(12, 0.75, 0.25), std({ map: oak, roughness: 0.6 })); lip.position.set(0, -0.3, 3.45); add(lip);
  const set = new THREE.Group(); scene.add(set);
  cut(box(-8, -1, 8, 13), '#26324a', -5.2, set); for (let i = 0; i < 26; i++) cut(disc(-5 + r() * 10, 5.2 + r() * 6, 0.025 + r() * 0.03), '#e9dcc0', -5.13, set, 0.02);
  // Minerva's temple: a far wall, then two rows of columns
  const column = (x: number, w: number, h: number, col: string, z: number) => { cut(box(x - w, 0, x + w, h), col, z, set); for (let k = -1; k <= 1; k++) cut(box(x + k * w * 0.55 - w * 0.1, 0.35, x + k * w * 0.55 + w * 0.1, h - 0.25), edge(col), z + 0.05, set, 0.02); cut(`M${x - w * 1.15} ${h - 0.2} L${x + w * 1.15} ${h - 0.2} L${x + w * 1.6} ${h + 0.2} L${x - w * 1.6} ${h + 0.2}Z`, col, z + 0.04, set, 0.07); cut(box(x - w * 1.45, 0, x + w * 1.45, 0.28), col, z + 0.04, set, 0.07); };
  for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) column(x, 0.3, 6.7, '#7b6f73', -3.9); cut(box(-6, 6.9, 6, 7.6), '#7b6f73', -3.85, set, 0.08); for (let i = -9; i < 10; i++) cut(box(i * 0.62 - 0.13, 7.0, i * 0.62 + 0.13, 7.5), '#a08a7c', -3.74, set, 0.04);
  cut(`M-6 7.6 L6 7.6 L0 9.9Z`, '#6d6269', -3.86, set, 0.08);
  for (const x of [-3.35, 3.35]) column(x, 0.48, 8.4, '#b39a7a', -2.2);
  // curtains
  for (const e of [-1, 1]) for (let k = 0; k < 3; k++) { const a = 2.95 + k * 0.42; const d = `M${a} -0.2 C${a - 0.3} 2 ${a + 0.18} 4 ${a - 0.12} 6 C${a - 0.3} 7.6 ${a - 0.1} 9 ${a} 12 L${a + 1.2} 12 L${a + 1.2} -0.2Z`; cut(e > 0 ? d : flip(d), ['#8c2a20', '#7a221b', '#661b17'][k], 1.0 - k * 0.12, set, 0.05); }

  // ---- Medusa
  const med = new THREE.Group(); med.position.set(0, 3.15, 0); scene.add(med); const SK = '#e3b184', HAIR = '#5b2c1d';
  cut('M-.95 .35 C-.95 1.25 .95 1.25 .95 .35 C1.02 -.4 .98 -1 .8 -1.55 L-.8 -1.55 C-.98 -1 -1.02 -.4 -.95 .35Z', '#43201a', -0.32, med);
  cut('M-.24 -.6 L.24 -.6 C.23 -1.02 .3 -1.2 .62 -1.32 C1.1 -1.45 1.42 -1.62 1.5 -2.1 L1.62 -3.3 L-1.62 -3.3 L-1.5 -2.1 C-1.42 -1.62 -1.1 -1.45 -.62 -1.32 C-.3 -1.2 -.23 -1.02 -.24 -.6Z', '#d9a679', -0.16, med);
  cut('M-.2 -.72 C-.1 -.98 .1 -.98 .2 -.72 L.24 -.6 L-.24 -.6Z', '#bd8458', -0.1, med, 0.02);
  const DR = '#efe2c6'; cut('M-1.18 -1.42 C-.7 -2.15 .7 -2.15 1.18 -1.42 C1.4 -1.6 1.5 -1.9 1.55 -2.3 L1.9 -3.3 L-1.9 -3.3 L-1.55 -2.3 C-1.5 -1.9 -1.4 -1.6 -1.18 -1.42Z', DR, -0.06, med, 0.06);
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.33; cut(`M${x * 0.72 - 0.02} ${-2.12 + Math.abs(i - 4) * 0.09} L${x * 0.72 + 0.03} ${-2.12 + Math.abs(i - 4) * 0.09} L${x * 1.15 + 0.07} -3.3 L${x * 1.15 - 0.05} -3.3Z`, '#d3c09a', 0.01, med, 0.025); }
  cut('M-1.18 -1.42 C-.7 -2.15 .7 -2.15 1.18 -1.42 L1.24 -1.52 C.74 -2.3 -.74 -2.3 -1.24 -1.52Z', '#c79a3b', 0.02, med, 0.05); for (const e of [-1, 1]) brad(e * 1.2, -1.47, 0.1, med, 0.1);
  const head = new THREE.Group(); med.add(head);
  cut('M0 -.86 C.2 -.86 .42 -.6 .5 -.3 C.58 0 .6 .35 .5 .6 C.4 .9 -.4 .9 -.5 .6 C-.6 .35 -.58 0 -.5 -.3 C-.42 -.6 -.2 -.86 0 -.86Z', SK, 0.0, head, 0.07);
  both(disc(0.33, -0.27, 0.105), '#dd9672', 0.07, head, 0.008);
  cut('M-.05 .24 C-.03 .1 -.04 -.05 -.085 -.2 C-.06 -.27 .06 -.27 .085 -.2 C.04 -.05 .03 .1 .05 .24Z', '#eec298', 0.07, head, 0.035);
  cut('M-.17 -.47 C-.1 -.43 -.04 -.4 0 -.425 C.04 -.4 .1 -.43 .17 -.47 C.1 -.56 -.1 -.56 -.17 -.47Z', '#b5483a', 0.07, head, 0.03); cut('M-.15 -.468 C-.08 -.478 .08 -.478 .15 -.468 C.08 -.495 -.08 -.495 -.15 -.468Z', '#6d241c', 0.1, head, 0.01);
  const ALM = (x: number, k = 1) => `M${x - 0.15} -.005 C${x - 0.08} ${0.095 * k} ${x + 0.07} ${0.1 * k} ${x + 0.15} .015 C${x + 0.08} -.075 ${x - 0.07} -.085 ${x - 0.15} -.005Z`;
  both(ALM(0.245), '#fbf4e2', 0.07, head, 0.012); const iris = [-1, 1].map((e) => { const g = new THREE.Group(); head.add(g); cut(disc(0, 0, 0.066), '#3c5a3a', 0.084, g, 0.008); cut(disc(0, 0, 0.034), '#1a120d', 0.094, g, 0.006); cut(disc(0.022, 0.025, 0.014), '#ffffff', 0.101, g, 0.004); g.position.x = e * 0.245; return g; });
  // the skin around the eyes hides the iris edges, lids come down over them
  const lids = [-1, 1].map((e) => { const g = new THREE.Group(); g.position.set(e * 0.245, 0.13, 0); head.add(g); cut('M-.17 .02 C-.08 .06 .08 .06 .17 .02 L.165 -.13 C.08 -.205 -.08 -.205 -.165 -.13Z', '#d69f73', 0.108, g, 0.012); cut('M-.17 -.125 C-.08 -.2 .08 -.2 .17 -.125 C.08 -.232 -.08 -.232 -.17 -.125Z', '#2a1610', 0.115, g, 0.012); return g; });
  const brows = [-1, 1].map((e) => { const g = new THREE.Group(); g.position.set(e * 0.25, 0.27, 0); head.add(g); const d = 'M-.17 -.03 C-.08 .06 .08 .075 .18 .0 C.08 .035 -.08 .02 -.17 -.03Z'; cut(e > 0 ? d : flip(d), '#4a2418', 0.075, g, 0.02); return g; });
  const tear = new THREE.Group(); head.add(tear); cut('M0 .07 C.02 .02 .04 0 .04 -.03 C.04 -.075 -.04 -.075 -.04 -.03 C-.04 0 -.02 .02 0 .07Z', '#8fc3cf', 0.09, tear, 0.02);
  both('M.0 .95 C.5 1.0 .78 .62 .74 .12 C.72 -.12 .66 -.24 .57 -.32 C.6 .1 .5 .46 .0 .66Z', HAIR, 0.09, head, 0.05); for (const q of [0.08, 0.17]) both(`M.02 ${0.9 - q} C.45 ${0.93 - q} ${0.72 - q * 0.5} .55 ${0.69 - q * 0.35} .08 C${0.69 - q * 0.45} .53 .43 ${0.9 - q} .02 ${0.87 - q}Z`, '#8b4a2b', 0.14, head, 0.012);
  // the red ribbon in her hair
  const rib = new THREE.Group(); head.add(rib); cut('M-.79 .36 C-.6 .95 -.3 1.06 0 1.06 C.3 1.06 .6 .95 .79 .36 L.7 .34 C.52 .82 .27 .93 0 .93 C-.27 .93 -.52 .82 -.7 .34Z', '#c0301f', 0.17, rib, 0.03);
  both('M0 1.0 C.16 1.2 .34 1.18 .34 1.0 C.34 .84 .16 .84 0 1.0Z', '#d23a27', 0.2, rib, 0.03); cut(disc(0, 1.0, 0.075), '#a3261a', 0.23, rib, 0.03);

  // ---- nine locks. Each is one strip of paper that bends; its length never changes.
  const strip = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d')!; // top half hair, bottom half scales; both grey, the colour comes from the mesh
    x.fillStyle = '#d6d6d6'; x.fillRect(0, 0, 1024, 128); for (let i = 0; i < 15; i++) { const y = 5 + i * 8.6; x.strokeStyle = i % 3 ? 'rgba(60,40,30,.5)' : 'rgba(255,250,235,.85)'; x.lineWidth = i % 3 ? 2 : 3; x.beginPath(); for (let k = 0; k <= 64; k++) x.lineTo(k * 16, y + Math.sin(k * 0.3 + i * 0.6) * 3); x.stroke(); }
    x.fillStyle = '#dcdcdc'; x.fillRect(0, 128, 1024, 128); for (let a = 0; a < 40; a++) { const cx = a * 25.6 + 12.8; x.fillStyle = a % 2 ? 'rgba(20,24,16,.62)' : 'rgba(255,248,222,.9)'; x.beginPath(); x.moveTo(cx - 12, 192); x.lineTo(cx, 153); x.lineTo(cx + 12, 192); x.lineTo(cx, 231); x.fill(); } x.fillStyle = 'rgba(20,24,16,.35)'; x.fillRect(0, 128, 1024, 9); x.fillRect(0, 247, 1024, 9);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const K = 56, makeLock = (th: number, len: number, z: number, wd: number, col: string, hairCol: string, i: number) => {
    const g = new THREE.BufferGeometry(), n = K + 1, pos = new Float32Array(n * 4 * 3), uv = new Float32Array(n * 4 * 2), mo = new Float32Array(n * 4), ix: number[] = [];
    for (let k = 0; k < n; k++) { for (let j = 0; j < 4; j++) { uv[(k * 4 + j) * 2] = k / K; uv[(k * 4 + j) * 2 + 1] = j % 2; } if (k < K) for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { const p = k * 4; ix.push(p + a, p + 4 + a, p + b, p + b, p + 4 + a, p + 4 + b); } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('mo', new THREE.BufferAttribute(mo, 1)); g.setIndex(ix);
    const mat = std({ map: strip, side: THREE.DoubleSide, flatShading: true, roughness: 0.85 }), A = new THREE.Color(hairCol), B = new THREE.Color(col);
    mat.onBeforeCompile = (s) => { s.uniforms.cA = { value: A }; s.uniforms.cB = { value: B }; s.vertexShader = 'attribute float mo; varying float vMo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMo = mo;');
      s.fragmentShader = 'uniform vec3 cA, cB; varying float vMo;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 hA = texture2D(map, vec2(vMapUv.x, 1. - vMapUv.y * .5)), hB = texture2D(map, vec2(vMapUv.x, .5 - vMapUv.y * .5)); diffuseColor.rgb = mix(hA.rgb * cA * 1.25, hB.rgb * cB, smoothstep(.35, .65, vMo));'); };
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; med.add(m);
    // the snake's head: hidden inside the tip of the lock until the change reaches it
    const hd = new THREE.Group(); med.add(hd); const dk = '#' + B.clone().multiplyScalar(0.55).getHexString(); cut('M-.1 -.07 C.02 -.2 .2 -.2 .33 -.07 C.38 -.02 .38 .02 .33 .07 C.2 .2 .02 .2 -.1 .07Z', col, 0, hd, 0.06); cut('M.0 -.03 C.08 -.1 .16 -.1 .22 0 C.16 .1 .08 .1 .0 .03Z', dk, 0.06, hd, 0.015);
    for (const e of [-1, 1]) { cut(disc(0.17, e * 0.095, 0.034), '#f6d365', 0.06, hd, 0.02); cut(disc(0.178, e * 0.095, 0.015), '#170d08', 0.08, hd, 0.008); } const tg = new THREE.Group(); hd.add(tg); tg.position.x = 0.34; cut('M0 -.012 L.12 -.012 L.2 -.06 L.15 0 L.2 .06 L.12 .012 L0 .012Z', '#c0301f', 0.02, tg, 0.015);
    const side = th > Math.PI / 2 + 0.01 ? -1 : 1, R0 = 0.8, root = [Math.cos(th) * 0.72, 0.18 + Math.sin(th) * 0.74];
    const Aw = (s: number) => wd * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, s * 1.25))) * (s > 0.72 ? Math.max(0.04, 1 - Math.pow((s - 0.72) / 0.28, 1.6)) : 1), Bw = (s: number) => wd * 0.72 * (s < 0.85 ? 1 : mix(1, 0.62, (s - 0.85) / 0.15));
    return (t: number, m0: number, alive: number) => { // m0: 0 hair, 1 snake; the change runs from the root to the tip
      let x = root[0], y = root[1], phi = 0; const ds = len / K, tan = side > 0 ? th - Math.PI / 2 : th + Math.PI / 2, down = side > 0 ? -Math.PI / 2 : Math.PI * 1.5, lift = sm(m0, 0.05, 1);
      for (let k = 0; k < n; k++) { const s = k / K, loc = sm(m0 * 1.5 - s * 0.5, 0, 1);
        const turned = Math.min(1, (s * len) / Math.max(0.05, Math.abs(down - tan) * R0)), pa = mix(tan, down, turned) + 0.2 * Math.sin(s * 11 + i * 1.3 + t * 0.7) * s;
        const pb = Math.PI / 2 + (th - Math.PI / 2) * 0.78 + (1.12 * Math.sin(s * 6.6 - t * (1.7 + (i % 3) * 0.25) + i * 2.1) * (0.3 + s) + 0.25 * Math.sin(t * 0.9 + i)) * (0.35 + 0.65 * alive);
        phi = mix(pa, pb, mix(lift, loc, 0.5)); const w = mix(Aw(s), Bw(s), loc) / 2, nx = -Math.sin(phi) * w, ny = Math.cos(phi) * w, zz = z + loc * s * 0.35;
        for (let j = 0; j < 4; j++) { const e = j % 2 ? 1 : -1, o = (k * 4 + j) * 3; pos[o] = x + nx * e; pos[o + 1] = y + ny * e; pos[o + 2] = zz + (j < 2 ? 0.05 : 0); mo[k * 4 + j] = loc; }
        x += Math.cos(phi) * ds; y += Math.sin(phi) * ds; }
      g.attributes.position.needsUpdate = g.attributes.mo.needsUpdate = true; g.computeVertexNormals();
      const h = sm(m0, 0.72, 1), pop = h * (1 + 0.25 * Math.sin(h * Math.PI)); hd.visible = h > 0.01; hd.position.set(x, y, z + 0.33); hd.rotation.z = phi; hd.scale.setScalar(Math.max(0.01, pop) * 1.12); const lick = Math.max(0, Math.sin(t * 5 + i * 1.9)) * alive; tg.scale.set(0.05 + lick, 1, 1); };
  };
  const order = [0, 8, 1, 7, 2, 6, 3, 5, 4], locks = order.map((i) => { const th = (200 - i * 27.5) * Math.PI / 180; return { i, up: makeLock(th, 2.3 + (i % 2) * 0.2 - (i === 0 || i === 8 ? 0.3 : 0), i > 1 && i < 7 ? -0.2 + (i % 2) * 0.07 : 0.1, 0.3, SNAKES[i], ['#6b3320', '#5b2c1d', '#7a3d26'][i % 3], i) }; });
  // finer strands that stay hair: Ovid says the snakes were mixed in among it
  const fine = Array.from({ length: 8 }, (_, i) => makeLock((186 - i * 24.6) * Math.PI / 180, 2.0 + (i % 3) * 0.2, -0.26, 0.13, '#5b2c1d', i % 2 ? '#8b4a2b' : '#4a2418', i + 20));

  // ---- Minerva: navy and gold, one arm on a brass pin
  const min = new THREE.Group(); scene.add(min); const NV = '#2f4a6b';
  cut('M-1.35 -6.2 L1.55 -6.2 C1.2 -2.6 1.15 -1.6 1.0 -.9 C.8 -.55 .45 -.45 .28 -.35 L-.3 -.35 C-.7 -.45 -1 -.7 -1.1 -1.1Z', NV, 0, min, 0.07); for (let i = 0; i < 6; i++) cut(`M${-0.8 + i * 0.33} -1.9 L${-0.74 + i * 0.33} -1.9 L${-1.02 + i * 0.46} -6.2 L${-1.14 + i * 0.46} -6.2Z`, '#223851', 0.07, min, 0.02);
  cut('M-.72 -.62 C-.3 -.45 .4 -.45 .82 -.68 C1.0 -1.2 .8 -1.75 .1 -1.95 C-.6 -1.75 -.9 -1.2 -.72 -.62Z', '#c79a3b', 0.07, min, 0.04); for (let a = 0; a < 5; a++) for (let b = 0; b < 4 - Math.abs(a - 2) * 0.7; b++) cut(disc(-0.45 + a * 0.26, -0.82 - b * 0.26, 0.1), b % 2 ? '#dab25a' : '#b5852c', 0.11, min, 0.015);
  cut('M-.2 -.4 L.26 -.4 L.24 .1 L-.2 .1Z', '#c98f63', 0.02, min);
  // her face in profile, looking down to the right
  const mh = new THREE.Group(); mh.position.set(0, 0.1, 0); min.add(mh); cut('M-.42 .1 C-.4 -.25 -.1 -.32 .16 -.36 C.32 -.36 .38 -.26 .36 -.16 C.4 -.1 .42 -.06 .38 0 C.46 .04 .5 .08 .47 .14 C.42 .26 .4 .4 .4 .62 L-.42 .72Z', '#e0ad80', 0.03, mh, 0.06); cut('M.17 .27 C.24 .33 .31 .33 .36 .28 C.3 .24 .22 .23 .17 .27Z', '#1a120d', 0.095, mh, 0.01); cut('M.12 .4 C.22 .43 .32 .4 .4 .33 L.4 .38 C.32 .46 .22 .48 .12 .45Z', '#4a2418', 0.095, mh, 0.012); cut('M.22 -.13 C.28 -.1 .34 -.1 .385 -.12 C.36 -.17 .28 -.18 .22 -.13Z', '#a3432f', 0.095, mh, 0.01);
  cut('M-.5 .02 C-.56 .9 -.3 1.25 .08 1.22 C.4 1.2 .56 .95 .56 .6 L.44 .52 L.3 .55 L.02 .5 L.0 -.1 C-.15 -.28 -.38 -.24 -.5 .02Z', '#c79a3b', 0.1, mh, 0.05); cut('M-.42 .3 C-.4 .8 -.22 1.05 .08 1.04 C.32 1.02 .44 .86 .46 .68 L.4 .66 C.36 .8 .28 .92 .08 .94 C-.14 .94 -.3 .72 -.33 .3Z', '#a5782a', 0.15, mh, 0.015);
  cut('M.62 1.1 C.45 1.7 -.3 1.85 -.75 1.3 C-1.05 .9 -1.05 .2 -.95 -.45 C-.8 .1 -.72 .7 -.42 1.0 C-.1 1.3 .3 1.28 .62 1.1Z', '#b5382a', 0.06, mh, 0.05); for (let i = 0; i < 8; i++) { const a = 0.75 + i * 0.27, c = Math.cos(a), s = Math.sin(a); cut(`M${c * 0.62 - 0.1} ${0.55 + s * 0.68} L${c * 0.66 - 0.1} ${0.6 + s * 0.68} L${c * 0.88 - 0.14} ${0.6 + s * 0.95} L${c * 0.84 - 0.14} ${0.55 + s * 0.95}Z`, '#7f231b', 0.11, mh, 0.01); }
  const arm = new THREE.Group(); arm.position.set(0.62, -0.78, 0.2); min.add(arm); cut('M-.17 .12 C.2 .24 .8 .2 1.35 .12 L1.35 -.1 C.8 -.16 .2 -.22 -.17 -.14Z', '#e0ad80', 0, arm, 0.06); cut('M-.24 .22 C.1 .32 .4 .28 .6 .22 L.56 -.22 C.3 -.3 0 -.28 -.24 -.2Z', NV, 0.05, arm, 0.05); cut(box(0.98, -0.13, 1.12, 0.17), '#c79a3b', 0.055, arm, 0.03); brad(0, 0, 0.13, arm, 0.085);
  const spear = new THREE.Group(); spear.position.set(1.4, 0.02, 0.07); arm.add(spear); cut(box(-1.55, -0.03, 0.72, 0.03), '#7a4d2e', 0, spear, 0.04); cut('M.66 .1 C.82 .14 1.0 .08 1.18 0 C1.0 -.08 .82 -.14 .66 -.1Z', '#e2c06a', -0.01, spear, 0.06); cut('M1.24 .15 C1.4 .22 1.56 .16 1.56 .03 C1.56 -.12 1.4 -.15 1.24 -.1Z', '#e0ad80', 0.12, arm, 0.04);

  // ---- Clara, at the side of the stage, and the footlights
  const clara = makeClara(woodTexture({ base: '#e2bb8a', dark: '#c4935f', seed: 9, rings: 12 }), oak); add(clara.root);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.6, 1.2) }); const foot = [-1.75, -0.6, 0.6].map((x) => { const g = new THREE.Group(); g.position.set(x, 0, 2.85); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.14, 20), brass); b.position.y = 0.07; add(b, g); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), glow); fl.scale.y = 1.9; fl.position.y = 0.25; g.add(fl); const l = new THREE.PointLight('#ff9d4a', 5, 9, 1.7); l.position.y = 0.45; g.add(l); scene.add(g); return { fl, l }; });

  const key = new THREE.SpotLight('#ffe3c0', 2.7, 0, 0.5, 0.6, 0); key.target.position.set(0, 3.4, -1); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.camera.near = 3; key.shadow.camera.far = 40; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012;
  const dome = new THREE.DirectionalLight('#9db2dc', 1.0); dome.castShadow = true; dome.shadow.mapSize.set(2048, 2048); Object.assign(dome.shadow.camera, { left: -8, right: 8, top: 10, bottom: -4, near: -20, far: 40 }); dome.shadow.bias = -0.0008; dome.shadow.normalBias = 0.02;
  scene.add(key, key.target, dome, dome.target, new THREE.HemisphereLight('#9fb0d8', '#6b4630', 0.7));
  const camera = new THREE.PerspectiveCamera(36, aspect, 0.5, 80), aim = new THREE.Vector3(), N = PAPER_FRAMES, C = PCUE, touch = C.that + 2;
  const start = (i: number) => touch + 6 + Math.abs(i - 4) * 6.5; // the touch runs outwards from the crown

  return { scene, camera, key, dome, keyAt: [-3.6, 9.4, 12.5], lens: 0.04, update: (f) => { const t = f / 30;
    // she comes in behind, lifts the spear, lowers it onto the crown of Medusa's hair, then leaves
    const come = sm(f, -14, 16), go = sm(f, touch + 26, touch + 62), lift = sm(f, C.punished - 4, C.punished + 20), low = sm(f, touch - 18, touch); min.position.set(mix(-3.9, -1.72, come) - 5.2 * go, 5.6 - 0.05 * Math.sin(t * 2) * (1 - low), -0.95); min.rotation.z = -0.03 - 0.05 * low + 0.05 * go; mh.rotation.z = -0.1 - 0.12 * low;
    arm.rotation.z = mix(mix(0.1, 1.0, lift), 0.42, low) + 0.4 * go; spear.rotation.z = mix(mix(0.15, -1.55, lift), -1.93, low) + 0.8 * go;
    for (const q of locks) { const s = start(q.i), m = sm(f, s, s + 36); q.up(t, m, sm(f, s + 20, s + 50)); } fine.forEach((q) => q(t, 0, 0));
    // the ribbon slides off and falls to the floor in front of her
    const fall = Math.max(0, f - (touch + 20)) / 30, fy = Math.min(3.13, 2.2 * fall * fall + 0.3 * fall), on = cl(fy / 0.7); const lie = sm(fy, 1.9, 3.13), sway = on * (1 - lie); rib.position.set(-0.35 * on + 0.3 * Math.sin(fall * 5) * sway, -fy, 0.6 * on + 1.75 * lie); rib.rotation.set(-1.5 * lie, 0, 0.5 * on + 0.25 * Math.sin(fall * 6) * sway);
    // Medusa: looks up at the spear, flinches at the touch, then her eyes go down and close halfway
    const jolt = f > touch ? Math.exp(-(f - touch) * 0.14) : 0, up = sm(f, C.punished + 4, C.punished + 20) * (1 - sm(f, C.became - 6, C.became + 8)), down = sm(f, C.became + 6, C.became + 26), glance = sm(f, start(4) + 26, start(4) + 34) * (1 - sm(f, C.became + 4, C.became + 14)); head.rotation.z = 0.05 * Math.sin(t * 1.1) * (1 - jolt) - 0.05 * jolt * Math.sin(f * 1.4) - 0.06 * down; head.position.y = -0.05 * jolt - 0.04 * down;
    const blink = f % 83 < 5 ? 1 : 0, shut = Math.max(blink, 0.62 * down, jolt > 0.5 ? 1 : 0); iris.forEach((g, i) => g.position.set((i ? 1 : -1) * 0.245 - 0.045 * up + 0.05 * glance, 0.035 * up + 0.03 * glance - 0.03 * down, 0)); lids.forEach((g) => { g.scale.y = mix(0.16, 1.02, shut); }); brows.forEach((g, i) => { g.rotation.z = (i ? 1 : -1) * -0.26 * Math.max(up * 0.7, down); g.position.y = 0.27 + 0.04 * up; });
    const tr = sm(f, C.snakes + 2, C.snakes + 44); tear.visible = tr > 0; tear.position.set(0.3, -0.1 - 0.42 * tr, 0); tear.scale.setScalar(Math.min(1, tr * 6));
    foot.forEach(({ fl, l }, i) => { const k = 1 + 0.12 * Math.sin(t * 11 + i * 2) + 0.07 * Math.sin(t * 23 + i); l.intensity = 5 * k; fl.scale.y = 1.9 * k; });
    const k = sm(f, 0, N), push = sm(f, C.medusa + 8, C.hair + 30); camera.position.set(mix(-0.35, 0.25, k), 3.6, mix(mix(14.4, 13.4, push), 15.9, sm(f, touch + 2, touch + 56))); camera.fov = 36; camera.lookAt(aim.set(0, mix(3.85, 3.7, sm(f, touch + 2, touch + 56)), 0));
    clara.update({ x: 1.55, z: 2.2, y: 0, look: [0, 0], turn: 0.1, headTurn: 0.4, sad: 0.8 * sm(f, touch, touch + 30), grave: true, high: 0, nod: -0.28 }, f, camera.position); camera.updateMatrixWorld();
    return { focus: camera.position.z - 0.1, exposure: 1.1 }; } };
};
