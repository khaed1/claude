// Simulates the collapse once with Rapier and stores every transform, so rendering is frame-exact.
import RAPIER from '@dimforge/rapier3d-compat';
import fs from 'node:fs';
import { buildPieces, bayAngle, FRONT, angDist, T, PANEL, PEG, rng, CLARA, buildStart } from '../src/layout.mjs';
await RAPIER.init();
const { pieces } = buildPieces();
const r = rng(99);
const world = new RAPIER.World({ x: 0, y: -6.5, z: 0 });
const SUB = 4;
world.timestep = 1 / 30 / SUB;
world.createCollider(RAPIER.ColliderDesc.cuboid(30, 0.5, 30).setTranslation(0, -0.5, 0).setFriction(0.9));
// Clara stands on the bench; timber should bounce off her, not pass through
world.createCollider(RAPIER.ColliderDesc.cylinder(1, 0.42).setTranslation(CLARA[0], 1, CLARA[1]));
const bodies = pieces.map((p) => {
  const b = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...p.pos).setRotation({ x: p.quat[0], y: p.quat[1], z: p.quat[2], w: p.quat[3] }).setLinearDamping(0.08).setAngularDamping(0.5));
  const add = (d) => world.createCollider(d.setFriction(0.62).setRestitution(0.06).setDensity(1), b);
  const [x, y, z] = p.size;
  if (p.kind === 'peg') add(RAPIER.ColliderDesc.cylinder(PEG.h / 2, PEG.r * 0.85));
  else if (p.kind === 'panel') { // two piers and a lintel, matching the arch opening
    add(RAPIER.ColliderDesc.cuboid(x * 0.11, y / 2, z / 2).setTranslation(-x * 0.37, 0, 0));
    add(RAPIER.ColliderDesc.cuboid(x * 0.11, y / 2, z / 2).setTranslation(x * 0.37, 0, 0));
    add(RAPIER.ColliderDesc.cuboid(x * 0.48, y * 0.13, z / 2).setTranslation(0, y * 0.36, 0));
  } else add(RAPIER.ColliderDesc.cuboid(x * 0.485, y * 0.47, z * 0.47));
  return b;
});
// failure runs around the ring from the front, both ways
const release = pieces.map((p) => angDist(bayAngle(p.bay), FRONT) / Math.PI * 1.75 + (p.kind === 'post' ? 0 : 0.05) + (p.kind === 'peg' ? 0.03 : 0));
const live = pieces.map(() => false);
const buf = new Float32Array(T.simFrames * pieces.length * 7);
const energy = [];
let prev = pieces.map(() => 0);
for (let f = 0; f < T.simFrames; f++) {
  bodies.forEach((b, i) => { const t = b.translation(), q = b.rotation(); buf.set([t.x, t.y, t.z, q.x, q.y, q.z, q.w], (f * pieces.length + i) * 7); });
  let hit = 0;
  for (let s = 0; s < SUB; s++) {
    const time = (f + s / SUB) / 30;
    pieces.forEach((p, i) => {
      if (live[i] || time < release[i]) return;
      live[i] = true;
      const b = bodies[i];
      b.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      const l = Math.hypot(p.pos[0], p.pos[2]), o = [p.pos[0] / l, p.pos[2] / l];
      // Tacitus: it fell both inwards and outwards. Upper outer parts lean out, the seating slides in.
      const out = p.kind === 'panel' || p.kind === 'cornice' ? 0.75 * p.pos[1] : p.kind === 'post' ? (r() - 0.35) * 0.9 : -0.35;
      b.setLinvel({ x: o[0] * out + (r() - 0.5) * 0.35, y: -0.25, z: o[1] * out + (r() - 0.5) * 0.35 }, true);
      b.setAngvel({ x: (r() - 0.5) * 1.6, y: (r() - 0.5) * 1.0, z: (r() - 0.5) * 1.6 }, true);
    });
    world.step();
  }
  bodies.forEach((b, i) => { const v = b.linvel(), m = Math.hypot(v.x, v.y, v.z); hit += Math.max(0, prev[i] - m) * (pieces[i].kind === 'peg' ? 0.4 : 1); prev[i] = m; });
  energy.push(+hit.toFixed(2));
}
fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/sim.bin', Buffer.from(buf.buffer));
fs.writeFileSync('public/sim.json', JSON.stringify({ count: pieces.length, frames: T.simFrames, energy, T, landings: pieces.filter((p) => p.kind !== 'peg').map((p) => +(buildStart(p) + 9).toFixed(2)) }));
const last = (T.simFrames - 1) * pieces.length * 7;
let maxR = 0, maxY = 0; for (let i = 0; i < pieces.length; i++) { maxR = Math.max(maxR, Math.hypot(buf[last + i * 7], buf[last + i * 7 + 2])); maxY = Math.max(maxY, buf[last + i * 7 + 1]); }
console.log({ count: pieces.length, maxR, maxY, energy: energy.filter((_, i) => i % 8 === 0) });
