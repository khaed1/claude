import * as THREE from 'three';
import { rng } from './layout.mjs';
import { woodTexture } from './textures';
import type { makeClara } from './clara';
import v from '../voice/short2/04.json';

// The sea cut open like a model in resin: stakes go into the mud, stones are packed between them, timber goes on top.
// The order follows Arrian 2.18. Everything that falls leaves somebody's hands first.
const cl = (x: number) => Math.min(1, Math.max(0, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };
const at = (w: string, n = 0) => Math.round(v.words.filter((x) => x.w.toLowerCase().startsWith(w))[n].s * 30) + 4;
export const CUE = { stakes: at('stakes'), stones: at('stones'), timber: at('timber') };
export const CUT_FRAMES = Math.round(v.words[v.words.length - 1].e * 30) + 26;

const MUD = -3.7, FACE = 2.85, DECK = 1.0;
export const makeCut = (scene: THREE.Scene, clara: ReturnType<typeof makeClara>, seat: THREE.Group, time: { value: number }, glWave: string, wave: (x: number, z: number, t: number) => number, aspect: number) => {
  const r = rng(31), std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const q = new THREE.InstancedMesh(g, m, n); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; for (let i = 0; i < n; i++) q.setMatrixAt(i, Z); scene.add(q); return q; };
  const set = (m: THREE.InstancedMesh, i: number, p: number[], s: number[], rx = 0, ry = 0, rz = 0) => m.setMatrixAt(i, M.compose(P.set(p[0], p[1], p[2]), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s[0], s[1], s[2])));
  const pine = woodTexture({ base: '#d3a873', dark: '#a06f3f', seed: 3, rings: 14 }), oak = woodTexture({ base: '#9a6a42', dark: '#5b3a22', seed: 6, rings: 18 });

  // mud with a cut face that shows its layers
  const mudTex = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d')!; ['#75583a', '#694c31', '#5b4029', '#4b3422', '#3d2a1c'].forEach((q, i) => { x.fillStyle = q; x.beginPath(); x.moveTo(0, 256); for (let k = 0; k <= 64; k++) x.lineTo(k * 16, i * 46 + (i ? Math.sin(k * 0.39 + i * 2) * 7 + Math.sin(k * 0.17 + i) * 9 : -9)); x.lineTo(1024, 256); x.fill(); }); for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(30,18,10,.35)' : 'rgba(170,135,95,.3)'; x.beginPath(); x.arc(r() * 1024, r() * 256, 0.6 + r() * 2.4, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const mud = new THREE.Mesh(new THREE.BoxGeometry(26, 5, 12), [std({ color: '#5b4029' }), std({ color: '#5b4029' }), std({ color: '#8a6b48', roughness: 1 }), std({ color: '#3d2a1c' }), std({ map: mudTex, color: '#a9b0a6', roughness: 1 }), std({ color: '#3d2a1c' })]);
  mud.position.set(0, MUD - 2.5, 2.6 - 6.02); mud.receiveShadow = true; scene.add(mud);
  // the water: a dark back, and a clear front face whose top edge follows the waves
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.4), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; void main(){ gl_FragColor = vec4(mix(vec3(.010,.050,.058), vec3(.045,.21,.215), q.y * q.y), 1.); }' })); deep.position.set(0, MUD + 1.7, -5.2); scene.add(deep);
  const fg = new THREE.PlaneGeometry(26, 1, 260, 1);
  const face = new THREE.Mesh(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: time }, vertexShader: `uniform float t; varying vec2 q; varying float top; ${glWave} void main(){ vec3 p = position; float h = wv(vec2(p.x, ${FACE.toFixed(2)}), t); top = h; p.y = p.y > 0. ? h : ${MUD.toFixed(2)}; p.z = 0.; q = p.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float t; varying vec2 q; varying float top; void main(){ float d = top - q.y; float ray = pow(.5 + .5 * sin(q.x * 1.7 + q.y * .55 + t * .7) * sin(q.x * .9 - t * .5 + 1.), 3.) * smoothstep(3.6, 0., d);
      vec3 c = mix(vec3(.06,.27,.27), vec3(.012,.075,.085), smoothstep(0., 3.6, d)) + vec3(.12,.2,.16) * ray * .5; float a = mix(.16, .44, smoothstep(0., 3.6, d)) + ray * .07; float line = smoothstep(.075, .03, d); gl_FragColor = vec4(mix(c, vec3(.85,.86,.74), line), mix(a, .92, line)); }` }));
  face.position.set(0, 0, FACE); face.renderOrder = 5; scene.add(face);

  const grain = oak.clone(); grain.rotation = Math.PI / 2; grain.repeat.set(1.4, 0.35); grain.needsUpdate = true;
  // stakes: three rows. The four new columns are hammered in, the others already stand.
  const NEW = [-3.55, -2.35, -1.15, 0.05], OLD = [1.25, 2.45, 3.65, 4.85, 6.05], ROWS = [2.62, -0.3, -2.9];
  const stakeGeo = (() => { const g = new THREE.CylinderGeometry(0.15, 0.15, 5.1, 14); g.translate(0, 2.95, 0); const c = new THREE.CylinderGeometry(0.15, 0.015, 0.45, 14); c.translate(0, 0.2, 0); return [g, c]; })();
  const stakes = stakeGeo.map((g) => inst(g, std({ map: grain, color: '#d9b48c' }), 27)), DOWN = MUD - 1.45, UP = MUD - 0.1;
  const hitAt = (i: number, k: number) => CUE.stakes - 5 + (i % 2) * 6 + k * 12; // frame of blow k on column i
  const sunk = (i: number, f: number) => { let d = 0; for (let k = 0; k < 4; k++) d += sm(f, hitAt(i, k), hitAt(i, k) + 3) / 4; return d; };

  // stones: slots between the stakes, filled from the mud up
  const slots: { x: number; y: number; z: number; s: number[]; k: number }[] = []; const LAY = 5, H = (0.62 - MUD) / LAY;
  for (let l = 0; l < LAY; l++) for (let c = 0; c < 4; c++) slots.push({ x: 0.65 - c * 1.2 + (r() - 0.5) * 0.06, y: MUD + H * (l + 0.5), z: 2.0, s: [0.97 + r() * 0.08, H * 0.97, 0.95], k: r() });
  const N = slots.length, span = Math.max(40, CUE.timber - CUE.stones + 4), stoneAt = (i: number) => CUE.stones - 8 + (i / N) * span; // leaves the hands
  const stoneGeo = (() => { const g = new THREE.IcosahedronGeometry(0.5, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)].map((q) => q / 0.5), m = Math.pow(a.reduce((t, q) => t + Math.pow(Math.abs(q), 5), 0), 1 / 5); p.setXYZ(i, (a[0] / m) * 0.5, (a[1] / m) * 0.5, (a[2] / m) * 0.5); } g.computeVertexNormals(); return g; })(); // rounded blocks
  const sc = ['#cdbf9f', '#bfae8a', '#d8cba8', '#b09c78'], stones = inst(stoneGeo, std({ roughness: 0.95 }), N); slots.forEach((q, i) => stones.setColorAt(i, C.set(sc[Math.floor(q.k * 4)])));
  const old = inst(stoneGeo, std({ roughness: 0.95 }), 260); let n = 0;
  for (let l = 0; l < LAY; l++) for (let c = 0; c < 6; c++) for (let z = 0; z < 5; z++) { set(old, n, [1.85 + c * 1.2, MUD + H * (l + 0.5), 2.0 - z * 1.15], [0.98 + r() * 0.08, H * 0.97, 1.05]); old.setColorAt(n++, C.set(sc[Math.floor(r() * 4)]).multiplyScalar(0.92)); }
  const back = inst(stoneGeo, std({ roughness: 0.95 }), 80); let nb = 0; const backs: { m: number[]; s: number[]; f: number }[] = []; // the rows behind fill up with the front one
  slots.forEach((q, i) => { for (let z = 1; z < 5; z++) { backs.push({ m: [q.x, q.y, q.z - z * 1.15], s: q.s, f: stoneAt(i) + 30 }); back.setColorAt(nb++, C.set(sc[Math.floor(r() * 4)]).multiplyScalar(0.8)); } });

  // timber deck
  const planks = 9, deckGeo = new THREE.BoxGeometry(1, 0.3, 0.72), deckMat = std({ map: pine }), deckNew = inst(deckGeo, deckMat, planks), deckOld = inst(deckGeo, deckMat, planks);
  for (let i = 0; i < planks; i++) { const k = 0.86 + r() * 0.2; set(deckOld, i, [5.3, DECK - 0.15, FACE - 0.42 - i * 0.77], [9.1, 1, 1]); deckOld.setColorAt(i, C.setRGB(k, k, k)); deckNew.setColorAt(i, C.setRGB(k * 1.05, k * 1.02, k)); }

  // the pile the men take their stones from
  const pileAt = (i: number) => { const l = i < 9 ? 0 : i < 16 ? 1 : 2, j = i - [0, 9, 16][l]; return [4.35 + (j % 3) * 0.95 + l * 0.2, DECK + 0.3 + l * 0.56, -1.2 - Math.floor(j / 3) * 1.0 - l * 0.2]; };

  // people
  const peg = new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.5, 0.04], [0.47, 0.3], [0.34, 0.6], [0.2, 0.68], [0, 0.68]].map(([x, y]) => new THREE.Vector2(x * 0.83, y * 1.73)), 22), skin = std({ color: '#c98f5e', roughness: 0.6 });
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.62, 4, 8); armGeo.translate(0, 0.32, 0);
  const MEN = 10, B = inst(peg, std({ roughness: 0.6 }), MEN), Hd = inst(new THREE.SphereGeometry(0.27, 22, 16), skin, MEN), Hr = inst(new THREE.SphereGeometry(0.285, 22, 12, 0, 6.3, 0, 1.35), std({ color: '#3a2216' }), MEN), Ar = inst(armGeo, skin, MEN * 2);
  for (let i = 0; i < MEN; i++) B.setColorAt(i, C.set(['#b5483a', '#e9dcc0', '#c9843f', '#8c4a3f'][i % 4]));
  const R = new THREE.Quaternion(), V = new THREE.Vector3();
  // yaw: the way he faces (0 = towards the camera), lean: forward, up: arms raised in front of him
  const man = (i: number, x: number, y: number, z: number, yaw: number, lean: number, up: number) => { R.setFromEuler(E.set(lean, yaw, 0, 'YXZ')); const put = (m: THREE.InstancedMesh, k: number, p: number[], q = R) => { V.set(p[0], p[1], p[2]).applyQuaternion(R); m.setMatrixAt(k, M.compose(P.set(x + V.x, y + V.y, z + V.z), q, S.setScalar(1))); }; put(B, i, [0, 0, 0]); put(Hd, i, [0, 1.42, 0]); put(Hr, i, [0, 1.45, -0.015]); for (const e of [0, 1]) put(Ar, i * 2 + e, [e ? 0.33 : -0.33, 0.98, 0.05], R.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(mix(2.9, 0.25, up), 0, (e ? 1 : -1) * mix(0.25, 0.12, up))))); };
  const mallet = [new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), new THREE.CylinderGeometry(0.2, 0.2, 0.55, 18)].map((g, i) => { if (i) g.rotateX(Math.PI / 2); g.translate(0, i ? 1.42 : 0.75, 0); return inst(g, std({ map: oak }), 4); });
  const raft = new THREE.Group(); for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 5.4, 12), std({ map: oak })); o.rotation.z = Math.PI / 2; o.position.set(0, 0, -i * 0.35); raft.add(o); } raft.traverse((o) => { o.castShadow = o.receiveShadow = true; }); scene.add(raft);
  const puffs = inst(new THREE.SphereGeometry(1, 10, 8), std({ color: '#a98a62', roughness: 1 }), 160), bubbles = inst(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#cfe6dc' }), 200), drops = inst(new THREE.SphereGeometry(0.045, 6, 5), std({ color: '#f3e8cd', roughness: 0.3 }), 260);

  const camera = new THREE.PerspectiveCamera(40, aspect, 0.4, 420);
  const update = (f: number) => {
    const t = f / 30; time.value = t; let np = 0, bb = 0, dr = 0;
    // 1. stakes
    let s = 0; for (const z of ROWS) { NEW.forEach((x, i) => { const d = sunk(i + (z < 0 ? 1 : 0), f), y = mix(UP, DOWN, d); for (const g of stakes) g.setMatrixAt(s, M.makeTranslation(x, y, z)); s++; }); OLD.forEach((x) => { for (const g of stakes) g.setMatrixAt(s, M.makeTranslation(x, DOWN, z)); s++; }); }
    const leave = sm(f, CUE.stones - 26, CUE.stones + 14), rz = mix(1.45, -9, leave), rx = mix(-1.75, -6, leave), bob = wave(rx, rz, t) * 0.5 + 0.02;
    raft.position.set(rx, bob, rz + 0.1);
    NEW.forEach((x, i) => {
      let a = 1.05; for (let k = 0; k < 4; k++) { const q = f - hitAt(i, k); if (q > -5 && q <= 0) a = mix(1.05, -0.62, Math.pow(cl((q + 5) / 5), 2)); else if (q > 0 && q < 8 && k < 3) a = mix(-0.62, 1.05, sm(q, 1, 7)); else if (q > 0 && k === 3) a = mix(-0.62, 0.35, sm(q, 4, 14)); } // mallet: + behind the head, - on the stake
      const mx = x + rx + 1.75, mz = rz - 0.55; man(i, mx, bob + 0.15, mz, 0, 0.1 - a * 0.13, 0.85); // facing us, the stake is right in front of him
      const top = mix(UP, DOWN, sunk(i, f)) + 5.5, hy = bob + 1.45, reach = Math.asin(cl((hy + 0.35 - top) / 1.5)); // on contact the head meets the top of the stake
      const ang = a < 0 ? mix(0, 1.25 + reach * 0.6, -a / 0.62) : -a * 0.75; for (const g of mallet) set(g, i, [mx, hy + 0.05, mz + 0.3], [1, 1, 1], ang);
      for (let k = 0; k < 4; k++) { const q = f - hitAt(i, k); if (q > 0 && q < 26) for (let j = 0; j < 5; j++) { const an = j * 1.3 + i, w = q / 26; set(puffs, np++, [x + Math.cos(an) * w * 0.6, MUD + 0.05 + w * 0.42, 2.55 + Math.abs(Math.sin(an)) * w * 0.25], [0.19, 0.15, 0.17].map((c) => c * Math.sin(Math.PI * Math.sqrt(w)))); } }
    });
    // 2. stones: pile, hands, water, slot
    const thr = [[1.75, 1.5], [1.75, 0.35], [1.75, -0.8], [1.75, -1.95]];
    const lean = [0, 0, 0, 0], arm = [0, 0, 0, 0];
    slots.forEach((q, i) => {
      const a = f - stoneAt(i), w = i % 4, [tx, tz] = thr[w], hold = [tx - 0.1, DECK + 1.98, tz];
      let p: number[], tip = 0; const pick = -11;
      if (a < pick) p = pileAt(N - 1 - i);
      else if (a < 0) { const k = sm(a, pick, -3), o = pileAt(N - 1 - i); p = [mix(o[0], hold[0], k), mix(o[1], hold[1], k) + Math.sin(k * Math.PI) * 0.5, mix(o[2], hold[2], k)]; }
      else { const air = 11, end = [q.x, 0.1, q.z]; if (a < air) { const k = a / air; p = [mix(hold[0], end[0], k), mix(hold[1], end[1], k * k) + 1.1 * k * (1 - k), mix(hold[2], end[2], k)]; tip = k * (1 - k) * 2; }
        else { const dist = 0.1 - q.y, dur = 5 + dist * 4.2, k = cl((a - air) / dur); p = [q.x + Math.sin(k * Math.PI) * 0.08, mix(0.1, q.y, k), q.z]; tip = Math.sin(k * Math.PI) * 0.35;
          const b = a - air; if (b < 20) for (let j = 0; j < 12 && dr < 260; j++) { const an = j * 2.4, vv = 0.5 + ((j * 0.37) % 1) * 1.1, T = b / 30; set(drops, dr++, [q.x + Math.cos(an) * vv * T, 0.1 + (2.2 + vv) * T - 6.5 * T * T, Math.min(q.z + Math.sin(an) * vv * T, FACE - 0.1)], [1, 1, 1]); }
          for (let j = 0; j < 8 && bb < 200; j++) { const e = b - j * 1.4, y0 = mix(0.1, q.y, cl((j * 1.4) / dur)), y = y0 + e * 0.05; if (e > 0 && y < -0.05 && j * 1.4 < dur) set(bubbles, bb++, [q.x + Math.sin(j * 3 + e * 0.3) * 0.22, y, 2.7], [1, 1, 1].map((c) => c * (0.5 + ((j * 0.61) % 1)))); }
          const l = b - dur; if (q.y < MUD + H && l > 0 && l < 24) for (let j = 0; j < 6 && np < 160; j++) { const an = j * 1.05, m = l / 24; set(puffs, np++, [q.x + Math.cos(an) * (0.4 + m * 0.4), MUD + 0.08 + m * 0.35, 2.2 + Math.abs(Math.sin(an)) * 0.25], [0.2, 0.15, 0.16].map((c) => c * Math.sin(Math.PI * Math.sqrt(m)))); } } }
      if (a > pick && a < 9) { arm[w] = Math.max(arm[w], sm(a, pick, -4) * (1 - sm(a, 3, 8))); lean[w] = Math.max(lean[w], 0.32 * sm(a, 0, 4) * (1 - sm(a, 5, 9))); }
      set(stones, i, p, q.s.map((c) => c * (a < 0 ? 0.72 : mix(0.72, 1, cl(a / 20)))), 0, 0, tip);
    });
    backs.forEach((q, i) => { const k = sm(f, q.f, q.f + 6); if (k > 0) set(back, i, [q.m[0], q.m[1], q.m[2]], q.s.map((c) => c * k)); else back.setMatrixAt(i, Z); });
    const go = sm(f, CUE.timber + 22, CUE.timber + 50); thr.forEach(([x, z], i) => man(4 + i, x - go * (1.6 + (i % 2) * 1.5), DECK + Math.abs(Math.sin(t * 8 + i)) * 0.06 * Math.sin(go * Math.PI), z, -Math.PI / 2, lean[i], arm[i])); // face the island side
    // 3. timber: slid out over the stones from the finished road
    for (let i = 0; i < planks; i++) { const k = 1 - Math.pow(1 - cl((f - CUE.timber + 6 - i * 2.2) / 15), 3); if (k <= 0) deckNew.setMatrixAt(i, Z); else set(deckNew, i, [mix(3.3, -1.7, k), DECK - 0.15 + 0.32 * Math.sin(Math.PI * Math.min(1, k * 1.02)) * (k < 0.98 ? 1 : 0) , FACE - 0.42 - i * 0.77], [4.9, 1, 1]); }
    for (const [m, k] of [[puffs, np], [bubbles, bb], [drops, dr]] as [THREE.InstancedMesh, number][]) for (let i = k; i < m.count; i++) m.setMatrixAt(i, Z);
    for (const m of [...stakes, stones, back, deckNew, B, Hd, Hr, Ar, ...mallet, puffs, bubbles, drops]) m.instanceMatrix.needsUpdate = true;
    const k = sm(f, 0, CUT_FRAMES); camera.position.set(mix(-0.5, -0.1, k), mix(3.6, 3.0, k), mix(21.4, 20.2, k)); camera.lookAt(mix(-0.25, 0, k), 0.55, 0); camera.updateMatrixWorld();
    seat.position.set(3.05, DECK, 1.75); seat.quaternion.identity();
    clara.update({ x: 0, z: 0, look: [-5, 1.2], turn: 0.42, headTurn: 0.6, conduct: 0.55 * sm(f, 2, 14), nod: 0.1 }, f, camera.position.clone().sub(seat.position));
    return { focus: 18.8, exposure: 1.08 };
  };
  return { camera, update };
};
