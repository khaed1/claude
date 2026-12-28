import * as THREE from 'three';
import { T } from './layout.mjs';

// Clara: a turned-and-painted wooden figure, about a third taller than the arena she built.
// She has no lip-sync on purpose. All acting is head, arms, lean and blink.
const cl = (x: number) => Math.min(1, Math.max(0, x));
const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };

const faceTexture = (skin: THREE.Texture, blink: number, sad = 0) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d')!;
  x.drawImage(skin.image as HTMLCanvasElement, 0, 0, 1024, 512);
  x.fillStyle = 'rgba(236,200,158,.55)'; x.fillRect(0, 0, 1024, 512);
  // face is centred on u = 0.25 of the sphere, which faces +Z
  const cx = 256, cy = 268;
  for (const s of [-1, 1]) {
    const g = x.createRadialGradient(cx + s * 62, cy + 48, 0, cx + s * 62, cy + 48, 34); g.addColorStop(0, 'rgba(196,84,58,.5)'); g.addColorStop(1, 'rgba(196,84,58,0)'); x.fillStyle = g; x.fillRect(cx + s * 62 - 40, cy, 80, 90);
    x.fillStyle = x.strokeStyle = '#2a1810'; x.lineCap = 'round';
    if (blink > 0.5) { x.lineWidth = 6; x.beginPath(); x.arc(cx + s * 38, cy - 6, 13, 0.25, Math.PI - 0.25); x.stroke(); }
    else { x.beginPath(); x.ellipse(cx + s * 38, cy, 9, 14, 0, 0, 7); x.fill(); x.fillStyle = '#fff4dd'; x.beginPath(); x.arc(cx + s * 38 + 3, cy - 5, 3.4, 0, 7); x.fill(); }
    x.strokeStyle = '#4a3325'; x.lineWidth = 7; x.beginPath(); x.moveTo(cx + s * 20, cy - 39 - 10 * sad); x.quadraticCurveTo(cx + s * 40, cy - 51 + 3 * sad, cx + s * 60, cy - 38 + 4 * sad); x.stroke();
    x.strokeStyle = 'rgba(110,66,40,.55)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx + s * 25, cy + 56); x.quadraticCurveTo(cx + s * 34, cy + 64, cx + s * 33, cy + 74); x.stroke(); // laugh lines: she is about fifty
  }
  x.strokeStyle = '#8e3a2c'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx - 17, cy + 72); x.quadraticCurveTo(cx, cy + 79 - 13 * sad, cx + 17, cy + 71); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

export const makeClara = (skin: THREE.Texture, dark: THREE.Texture) => {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.55, ...o });
  const wood = std({ map: skin }), coat = std({ color: '#5f6a3c' }), coatDark = std({ color: '#475030' }), scarf = std({ color: '#27415c' }), apron = std({ color: '#a9713f', roughness: 0.8 });
  const hair = std({ map: dark, color: '#a88a78', roughness: 0.45 }), grey = std({ color: '#b9afa2' }), boot = std({ color: '#3c2417', roughness: 0.4 }), brass = std({ color: '#d1a045', metalness: 0.95, roughness: 0.25 });
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(p[0], p[1], p[2]); return o; };
  const lathe = (pts: number[][], seg = 40) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(36), seg);

  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  root.add(body);
  const legs = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.13, 0.36, 0); g.add(mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.34, 16), wood, [0, -0.13, 0])); const b = mesh(new THREE.SphereGeometry(0.1, 20, 14), boot, [0, -0.3, 0.035]); b.scale.set(0.85, 0.62, 1.4); g.add(b); root.add(g); return g; });
  // long coat
  const coatMesh = mesh(lathe([[0.36, 0.26], [0.365, 0.3], [0.32, 0.5], [0.25, 0.74], [0.235, 0.86], [0.255, 1.0], [0.215, 1.12], [0.1, 1.2], [0.05, 1.21]]), coat); coatMesh.scale.z = 0.86; body.add(coatMesh);
  const hem = mesh(new THREE.TorusGeometry(0.36, 0.014, 8, 48), coatDark, [0, 0.275, 0]); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.86; body.add(hem);
  // apron: a partial lathe hugging the coat front
  const ap = new THREE.LatheGeometry(new THREE.SplineCurve([[0.352, 0.36], [0.335, 0.5], [0.268, 0.74], [0.252, 0.86], [0.268, 0.99]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(24), 24, -0.72, 1.44);
  const apm = mesh(ap, new THREE.MeshStandardMaterial({ color: '#a9713f', roughness: 0.8, side: THREE.DoubleSide })); apm.scale.z = 0.88; body.add(apm);
  const tie = mesh(new THREE.TorusGeometry(0.243, 0.014, 8, 48), apron, [0, 0.84, 0]); tie.rotation.x = Math.PI / 2; tie.scale.y = 0.88; body.add(tie);
  const pocket = mesh(new THREE.BoxGeometry(0.18, 0.11, 0.02), std({ color: '#8d5a30', roughness: 0.8 }), [0, 0.63, 0.268]); pocket.rotation.x = -0.27; body.add(pocket);
  const rule = mesh(new THREE.BoxGeometry(0.03, 0.16, 0.012), brass, [0.045, 0.7, 0.262]); rule.rotation.x = -0.27; body.add(rule);
  const sc = mesh(new THREE.TorusGeometry(0.118, 0.052, 14, 36), scarf, [0, 1.195, 0]); sc.rotation.x = Math.PI / 2 + 0.12; body.add(sc);
  const tail = mesh(new THREE.BoxGeometry(0.085, 0.24, 0.03), scarf, [0.09, 1.07, 0.21]); tail.rotation.set(-0.12, 0.2, 0.14); body.add(tail);

  // head
  head.position.set(0, 1.23, 0); body.add(head);
  const open = faceTexture(skin, 0), shut = faceTexture(skin, 1, 1), grave = faceTexture(skin, 0, 1);
  const faceMat = std({ map: open, roughness: 0.5 });
  const skull = mesh(new THREE.SphereGeometry(0.225, 48, 36), faceMat, [0, 0.23, 0]); skull.scale.set(0.95, 1.1, 0.96); head.add(skull);
  const nose = mesh(new THREE.SphereGeometry(0.03, 16, 12), wood, [0, 0.2, 0.222]); nose.scale.set(0.8, 1.15, 0.95); head.add(nose);
  // hair: a cap that sits back off the forehead, parted fringe, bun held by a pencil
  const cap = mesh(new THREE.SphereGeometry(0.25, 48, 30, 0, Math.PI * 2, 0, Math.PI * 0.53), hair, [0, 0.245, -0.022]); cap.scale.set(0.98, 1.08, 1.0); cap.rotation.x = -0.52; head.add(cap);
  for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.115, 24, 18), hair, [s * 0.158, 0.285, 0.055]); l.scale.set(0.5, 1.05, 0.95); l.rotation.z = s * 0.16; head.add(l); }
  const streak = mesh(new THREE.TorusGeometry(0.2485, 0.009, 8, 40, 1.5), grey); streak.rotation.y = -Math.PI / 2 + 0.42; cap.add(streak); // grey streak set into the hair
  head.add(mesh(new THREE.SphereGeometry(0.115, 28, 20), hair, [0, 0.5, -0.12]));
  const pen = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8), std({ color: '#c8942f' }), [0, 0.5, -0.12]); pen.rotation.set(0.2, 0, 1.15); head.add(pen);
  for (const s of [-1, 1]) {
    const g = mesh(new THREE.TorusGeometry(0.052, 0.0065, 10, 36), brass, [s * 0.06, 0.233, 0.222]); g.rotation.y = s * 0.2; head.add(g);
    const arm = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.17, 6), brass, [s * 0.158, 0.24, 0.142]); arm.rotation.set(Math.PI / 2, 0, s * 0.58); head.add(arm);
  }
  const br = mesh(new THREE.TorusGeometry(0.013, 0.005, 8, 14, Math.PI), brass, [0, 0.237, 0.235]); head.add(br);

  // arms with visible ball joints
  const mkArm = (s: number) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.235, 1.075, 0);
    sh.add(mesh(new THREE.SphereGeometry(0.078, 20, 16), coat)); sh.add(mesh(new THREE.CapsuleGeometry(0.057, 0.2, 6, 18), coat, [0, -0.15, 0]));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(mesh(new THREE.SphereGeometry(0.056, 18, 14), wood)); el.add(mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.19, 18), coat, [0, -0.13, 0])); el.add(mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.035, 18), coatDark, [0, -0.215, 0]));
    const hand = new THREE.Group(); hand.position.y = -0.285; el.add(hand);
    const palm = mesh(new THREE.SphereGeometry(0.055, 18, 14), wood); palm.scale.set(0.8, 1.15, 0.65); hand.add(palm);
    const th = mesh(new THREE.CapsuleGeometry(0.016, 0.045, 4, 10), wood, [-s * 0.035, 0.0, 0.03]); th.rotation.z = -s * 0.5; hand.add(th);
    body.add(sh); return { sh, el, hand };
  };
  const L = mkArm(-1), R = mkArm(1);
  const wand = mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.85, 10), brass, [0, -0.34, 0.0]); R.hand.add(wand); R.hand.add(mesh(new THREE.SphereGeometry(0.022, 12, 10), brass, [0, -0.77, 0]));

  const blinkAt = [38, 96, 143, 205, 238, 352, 404];
  const update = (f: number, cam: THREE.Vector3) => {
    const camYaw = Math.atan2(cam.x - root.position.x, cam.z - root.position.z);
    const toModel = Math.atan2(0.9 - root.position.x, 0.6 - root.position.z); // faces the arena
    // 0 = to camera, 1 = to the model
    const turn = 0.36 * sm(f, 116, 134) + 0.3 * sm(f, 246, 256) - 0.66 * sm(f, 368, 392);
    let d = toModel - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    root.rotation.y = camYaw + 0.16 + d * turn;
    const br2 = Math.sin(f * 0.09) * 0.012;
    const flinch = sm(f, 258, 264) * (1 - sm(f, 300, 340)), sad = sm(f, 350, 376);
    body.rotation.x = -0.13 * flinch + 0.05 * sad + br2; body.rotation.z = Math.sin(f * 0.05) * 0.018;
    head.rotation.set(0.05 + 0.24 * sad * (1 - 0.72 * sm(f, 384, 402)) - 0.12 * flinch, -0.12 + 0.5 * d * 0.4 * (sm(f, 118, 132) - sm(f, 368, 388)) + Math.sin(f * 0.043) * 0.05, 0.05 * Math.sin(f * 0.06) + 0.07 * sad);
    // right arm: conducts the build, points at the faults, then drops
    const conduct = 1 - sm(f, 96, 116), point = sm(f, 126, 142) * (1 - sm(f, 244, 254)), tap = Math.max(0, Math.sin((f - 158) * 0.4)) * (f > 158 && f < 178 ? 1 : 0) + Math.max(0, Math.sin((f - 190) * 0.4)) * (f > 190 && f < 210 ? 1 : 0);
    const second = sm(f, 182, 194) * point;
    R.sh.rotation.set(-0.15 - 1.5 * conduct - 1.05 * point - 0.55 * second + 0.1 * tap - 0.6 * flinch, 0, 0.18 + 0.55 * conduct + 0.75 * point + Math.sin(f * 0.22) * 0.2 * conduct);
    R.el.rotation.set(-0.35 - 0.75 * conduct - 0.12 * point - 0.9 * flinch + Math.sin(f * 0.22 + 0.8) * 0.18 * conduct, 0, 0);
    // left arm: on the hip, then to the chest
    L.sh.rotation.set(-0.12 - 0.75 * flinch - 0.62 * sad, 0, -0.62 + 0.3 * flinch + 0.42 * sad); L.el.rotation.set(-0.5 - 1.0 * flinch - 1.35 * sad, 0, 1.15 * (1 - flinch) * (1 - sad) + 0.75 * sad);
    const hop = Math.sin(cl((f - 257) / 9) * Math.PI) * 0.07; root.position.y = hop; legs.forEach((l, i) => { l.rotation.x = hop * (i ? 3 : -3); });
    faceMat.map = blinkAt.some((b) => f >= b && f < b + 4) || (f > 356 && f < 382) ? shut : f > 250 ? grave : open;
  };
  return { root, update };
};
