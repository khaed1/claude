import { FRONT, CLARA, T } from './layout.mjs';
import tl from './timeline.json';
import { cueP, lenP } from './promokit';
import type { ClaraPose } from './clara';
import type { RigState } from './rig';

// One entry per 3D shot. Frames are local to the shot; cues come from the recorded voice.
type Cam = { p: number[]; l: number[]; focus?: number[]; fov?: number; roll?: number; lens?: number };
type State = { t?: number; clara?: ClaraPose; rig?: RigState; exposure?: number };
export type Shot = { set: 'arena' | 'rig'; frames: number; at: (f: number) => State; cam: (f: number) => Cam };

const cl = (x: number) => Math.min(1, Math.max(0, x));
export const sm = (f: number, a: number, b: number) => { const t = cl((f - a) / (b - a)); return t * t * (3 - 2 * t); };
const inCubic = (f: number, a: number, b: number) => Math.pow(cl((f - a) / (b - a)), 2.4);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const orbit = (az: number, d: number, h: number, l: number[], extra = {}): Cam => ({ p: [l[0] + Math.cos(FRONT + az) * d, h, l[2] + Math.sin(FRONT + az) * d], l, ...extra });
export const scene = (n: string) => tl.scenes.find((s) => s.name === n)!;
// local frame at which the nth word starting with `w` is spoken
export const cue = (sc: string, line: string, w: string, n = 0) => tl.voice.find((v) => v.line === line)!.words.filter((x) => x.w.toLowerCase().startsWith(w))[n].s - scene(sc).start;
const len = (n: string) => scene(n).dur + scene(n).tail;
const shake = (f: number, a: number, amp: number, decay = 9) => (f < a ? 0 : Math.sin((f - a) * 2.3) * amp * Math.exp(-(f - a) / decay));

export const P_FALL = cueP('arena', 'stadium', 'fell') - 1; // promo
export const PRE = 16; // the arena still stands while the pan lands, then it goes
const HOOK_CAM = { az: 0.02, d: 13.2, h: 3.9, l: [0.05, 1.0, 1.0] };
const stand = { x: CLARA[0], z: CLARA[1], look: [0.9, 0.6] as [number, number] };

const g = { one: cue('ground', 'ground', 'one'), sink: cue('ground', 'ground', 'sinks'), posts: cue('ground', 'ground', 'posts'), carry: cue('ground', 'ground', 'carry') };
const j = { fast: cue('joints', 'joints', 'badly'), crowd: cue('joints', 'joints', 'so'), stamp: cue('joints', 'joints', 'stamping') };
const lw = { slab: cue('law', 'law', 'until'), solid: cue('law', 'law', 'solid') };

const facing = (a: number) => ({ x: 0, z: 0, look: [Math.sin(a - 0.16), Math.cos(a - 0.16)] as [number, number], turn: 1 });
const SHEET: { pose: ClaraPose; close?: boolean }[] = [
  { pose: facing(0) }, { pose: facing(0.75) }, { pose: facing(Math.PI / 2) }, { pose: facing(Math.PI) },
  { pose: { ...facing(0.6), x: -0.32, look: [-0.32 + Math.sin(0.48), Math.cos(0.48)], point: 1 } }, { pose: { ...facing(0.3), conduct: 1 } }, { pose: { ...facing(0.5), flinch: 1, grave: true } }, { pose: { ...facing(0), sad: 1, grave: true } },
  { pose: facing(0), close: true }, { pose: { ...facing(0), grave: true }, close: true }, { pose: { ...facing(0), sad: 1, shut: true }, close: true }, { pose: facing(0.75), close: true },
];

export const shots: Record<string, Shot> = {
  // Clara touches one post, the ring lets go, and time stops half way down while the camera keeps moving.
  hook: {
    set: 'arena', frames: len('hook'),
    at: (f) => ({ t: f < 12 ? 124 : T.fall + (f < 66 ? (f - 12) * 0.62 : 33.5 + 9 * (1 - Math.exp(-(f - 66) / 14))), clara: { ...stand, turn: 0.9, point: 1 - 0.6 * sm(f, 16, 30), tap: Math.sin(cl((f - 2) / 9) * Math.PI) * 1.6, flinch: sm(f, 16, 28), grave: f > 16 } }),
    cam: (f) => orbit(HOOK_CAM.az + 0.36 * sm(f, 30, 150), mix(HOOK_CAM.d, 10.8, sm(f, 8, 120)), mix(HOOK_CAM.h, 3.0, sm(f, 20, 130)), HOOK_CAM.l),
  },
  build: {
    set: 'arena', frames: len('build'),
    at: (f) => ({ t: mix(-14, 84, Math.pow(cl(f / (len('build') - 14)), 0.85)), clara: { ...stand, turn: 0.25, conduct: 1 } }),
    cam: (f) => orbit(mix(-0.55, -0.12, sm(f, 0, 160)), mix(16.4, 13.6, sm(f, 0, 150)), mix(8.6, 6.2, sm(f, 0, 150)), [0, 0.95, 0.8]),
  },
  coins: {
    set: 'rig', frames: len('coins'),
    at: (f) => ({ rig: { kind: 'coins', coins: f + 4 } }),
    cam: (f) => ({ p: [mix(1.2, 0.6, sm(f, 0, 80)), mix(2.2, 1.9, sm(f, 0, 80)), mix(8.0, 6.9, sm(f, 0, 80))], l: [0.14, 0.95, 0], fov: 34 }),
  },
  // Skim over the front wall and into the seats while they fill.
  crowd: {
    set: 'arena', frames: len('crowd'),
    at: (f) => ({ t: mix(71, 124, cl(f / 132)) }),
    cam: (f) => { const k = sm(f, 0, len('crowd')); return orbit(mix(-0.95, 0.35, k), mix(8.6, 6.6, k), mix(5.8, 4.1, k), [0, mix(0.7, 1.0, k), mix(-0.2, -0.9, k)], { fov: 42 }); },
  },
  ground: {
    set: 'rig', frames: len('ground'),
    at: (f) => {
      const a = 0.34 * inCubic(f, g.sink - 3, g.sink + 9), n = 0.1 * inCubic(f, g.carry, g.carry + 8), o = 0.17 * inCubic(f, g.carry + 14, g.carry + 24);
      const drop = (i: number) => { const s = g.one - 26 + i * 6; return 1 - cl((f - s) / 9) ** 2; };
      return { rig: { kind: 'ground', sink: [0, n, a, n + o, o * 0.3], load: [0, 1, 2, 3, 4].map(drop) }, clara: { x: -1.3, z: 1.3, look: [0, 0.2], turn: 0.62 * sm(f, g.one - 6, g.one + 8), point: sm(f, g.one, g.one + 12), tap: Math.max(0, Math.sin((f - g.sink + 14) * 0.45)) * (f > g.sink - 14 && f < g.sink ? 1 : 0), flinch: 0.7 * sm(f, g.carry + 14, g.carry + 24), grave: f > g.sink } };
    },
    cam: (f) => { const k = sm(f, g.one, g.sink), z = sm(f, g.sink + 8, g.carry + 20); const y = shake(f, g.sink + 8, 0.03) + shake(f, g.carry + 8, 0.03); return { p: [mix(mix(0.9, 0.35, k), 0.1, z), mix(3.0, 2.0, k) + y, mix(mix(11.6, 9.4, k), 9.9, z)], l: [mix(-0.3, -0.12, k), mix(1.55, 1.42, k) + y, 0], focus: [0, 1.2, 0.1], fov: 37 }; },
  },
  joints: {
    set: 'rig', frames: len('joints'),
    at: (f) => {
      const P = 13, n = (f - j.crowd) / P, on = f > j.crowd ? 1 : 0, ph = n - Math.floor(n), amp = on * Math.min(1, 0.25 + n * 0.13);
      return { rig: { kind: 'joints', jump: on * Math.sin(ph * Math.PI) * Math.min(1, 0.4 + n * 0.1), sway: amp * 0.13 * Math.sin(n * Math.PI) * (1 + 0.6 * sm(f, j.stamp, scene('joints').dur)), loose: 0.3 + 0.12 * Math.sin(f * 0.5) * (1 - on) + 0.75 * sm(f, j.crowd, scene('joints').dur), nailDrop: f > j.stamp + 6 ? (f - j.stamp - 6) / 30 : 0 } };
    },
    cam: (f) => { const k = sm(f, j.crowd - 10, j.crowd + 38), P = 13, hit = f > j.crowd ? (f - j.crowd) % P : 99, y = Math.exp(-hit / 3) * 0.035; return { p: [mix(1.2, 0.5, k), mix(2.75, 2.35, k) + y, mix(4.4, 9.4, k)], l: [mix(0.05, 0, k), mix(2.28, 1.75, k) + y, 0], fov: 37 }; },
  },
  fall: {
    set: 'arena', frames: len('fall'),
    at: (n) => { const f = Math.max(0, n - PRE); return { t: n < PRE ? 124 : T.fall + f * 0.98, clara: { ...stand, turn: 0.8, flinch: sm(f, 4, 12) * (1 - 0.5 * sm(f, 60, 96)), hop: Math.sin(cl((f - 5) / 9) * Math.PI), grave: true } }; },
    cam: (n) => { const f = Math.max(0, n - PRE), e = Math.min(1, f / 14) * Math.exp(-Math.max(0, f - 46) / 24) * 0.05; const c = orbit(mix(-0.14, 0.12, sm(n, -30, 118)), mix(15.6, 14.0, sm(n, -30, 118)), mix(6.0, 5.0, sm(n, -30, 118)), [0, 0.95, 0.9]); c.p[0] += Math.sin(f * 2.1) * e; c.p[1] += Math.sin(f * 2.7 + 1) * e; return c; },
  },
  // promo: straight down on the ring, then down to the bench while it goes. Boards end up on the lens (see scene.ts)
  pfall: {
    set: 'arena', frames: lenP('arena'),
    at: (f) => ({ t: f < P_FALL ? 124 : T.fall + (f - P_FALL) * 1.12 }),
    cam: (f) => { const k = sm(f, 5, P_FALL - 8), e = Math.exp(-Math.max(0, f - P_FALL - 8) / 26) * cl((f - P_FALL) / 10) * 0.05, el = mix(1.5, 0.27, k), d = mix(mix(7.5, 12.6, sm(f, 0, 26)), 11.8, k) - 1.4 * sm(f, P_FALL + 6, P_FALL + 100), az = FRONT, l = [mix(0, 0.1, k), mix(0.2, 1.35, k), mix(0, 0.6, k)]; return { p: [l[0] + Math.cos(az) * Math.cos(el) * d + Math.sin(f * 2.1) * e, l[1] + Math.sin(el) * d + Math.sin(f * 2.7) * e, l[2] + Math.sin(az) * Math.cos(el) * d], l, fov: 42, roll: 2.4 * Math.pow(1 - cl(f / 27), 2.4), lens: mix(0.02, 0.05, k) }; },
  },
  toll: {
    set: 'arena', frames: len('toll'),
    at: (f) => ({ t: 381, exposure: 0.9, clara: { ...stand, turn: 0.72 * (1 - sm(f, 34, 62)), sad: 1 - 0.7 * sm(f, 52, 78), shut: f < 40, grave: true } }),
    cam: (f) => { const k = sm(f, -20, len('toll')); return orbit(mix(0.12, 0.3, k), mix(9.6, 6.9, k), mix(3.1, 2.3, k), [mix(0.1, -0.08, k), mix(0.95, 1.25, k), 2.9], { focus: [CLARA[0], 1.2, CLARA[1]] }); },
  },
  law: {
    set: 'rig', frames: len('law'),
    at: (f) => {
      const slab = 4.2 * (1 - cl((f - (lw.slab - 34)) / 14) ** 2), fr = 3.2 * (1 - cl((f - (lw.slab - 14)) / 13) ** 2);
      return { rig: { kind: 'law', slab, frame: fr, load: [0, 1, 2, 3, 4].map((i) => 1 - cl((f - (lw.slab + 6 + i * 5)) / 9) ** 2) }, clara: { x: -1.3, z: 1.3, look: [0, 0.2], turn: 0.35 + 0.25 * sm(f, lw.slab - 20, lw.slab), point: sm(f, lw.slab - 30, lw.slab - 16), high: 0.4, tap: Math.max(0, Math.sin((f - lw.solid) * 0.5)) * (f > lw.solid && f < lw.solid + 13 ? 1 : 0), hop: Math.sin(cl((f - lw.slab + 20) / 8) * Math.PI) } };
    },
    cam: (f) => { const y = shake(f, lw.slab - 20, 0.07, 6) + shake(f, lw.slab - 1, 0.03, 5); return { p: [mix(-0.5, 0.5, sm(f, 0, len('law'))), 2.5 + y, mix(11.2, 10, sm(f, 0, len('law')))], l: [-0.15, 1.5 + y, 0], fov: 37 }; },
  },
  // Lands on the exact framing of the first shot, pointer on the post, so the short loops.
  end: {
    set: 'arena', frames: len('end'),
    at: (f) => { const n = len('end'), turn = sm(f, n - 62, n - 34); return { t: 124, clara: { ...stand, turn: 0.9 * turn, headTurn: 0.9 * turn, point: sm(f, n - 56, n - 30), nod: 0.09 * Math.sin(f * 0.3) * (1 - turn) } }; },
    cam: (f) => { const k = sm(f, 10, len('end') - 6); return orbit(mix(0.42, HOOK_CAM.az, k), mix(8.2, HOOK_CAM.d, k), mix(2.3, HOOK_CAM.h, k), [mix(-0.1, HOOK_CAM.l[0], k), mix(1.3, HOOK_CAM.l[1], k), mix(2.7, HOOK_CAM.l[2], k)], { focus: [mix(CLARA[0], 0.8, k), 1.2, mix(CLARA[1], 1.9, k)] }); },
  },
  // Character sheet for the style guide: one pose per frame, starting at frame 10. Not used in any episode.
  sheet: {
    set: 'rig', frames: 10 + 12,
    at: (n) => ({ rig: { kind: 'empty' }, clara: SHEET[Math.min(11, Math.max(0, Math.round(n) - 10))].pose }),
    cam: (n) => (SHEET[Math.min(11, Math.max(0, Math.round(n) - 10))].close ? { p: [0, 1.62, 3.3], l: [0, 1.5, 0], fov: 32, focus: [0, 1.5, 0.2] } : { p: [0, 1.5, 7.4], l: [0, 0.93, 0], fov: 27 }),
  },
};
