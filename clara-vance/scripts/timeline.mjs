// Turns the recorded voice into scene timings (frames, 30 fps). Run after voice.py.
import fs from 'node:fs';
const FPS = 30, id = 'short1';
const v = JSON.parse(fs.readFileSync(`voice/${id}.json`));
const words = Object.fromEntries(v.lines.map((l, i) => [l.id, JSON.parse(fs.readFileSync(`voice/${id}/${String(i).padStart(2, '0')}.json`)).words]));
const at = (line, w, n = 0) => words[line].filter((x) => x.w.toLowerCase().startsWith(w))[n].s;
const fr = (s) => Math.round(s * FPS);
const scenes = []; const voice = []; let t = 0;
const scene = (name, dur, tail, kind = '3d') => { scenes.push({ name, start: t, dur, tail, kind }); t += dur; };
const say = (line, delay = 0) => { const i = v.lines.findIndex((l) => l.id === line); voice.push({ line, file: `${id}/${String(i).padStart(2, '0')}.mp3`, start: t + delay, words: words[line].map((w) => ({ w: w.w, s: t + delay + fr(w.s), e: t + delay + fr(w.e) })) }); return words[line].at(-1).e; };
let e = say('hook', 4); scene('hook', fr(e) + 14, 10);
e = say('build', 3); const m = fr(at('build', 'five')) - 3, c = fr(at('build', "he's")) - 2;
scene('build', m + 3, 10); scene('map', c - m, 8, '2d'); scene('coins', fr(e) - c + 9, 12);
e = say('crowd', 3); scene('crowd', fr(e) + 9, 14);
e = say('ground', 5); scene('ground', fr(e) + 11, 10);
e = say('joints', 2); scene('joints', fr(e) + 5, 12);
scene('fall', 118, 0); // 16 frames of the arena still standing (PRE in shots.ts), then the collapse
e = say('toll', 4); scene('toll', fr(e) + 14, 14);
e = say('law', 5); scene('law', fr(e) + 12, 10);
e = say('end', 4); scene('end', fr(e) + 12, 0);
fs.writeFileSync('src/timeline.json', JSON.stringify({ fps: FPS, total: t, scenes, voice }, null, 1));
console.log(t, (t / FPS).toFixed(1) + 's', scenes.map((s) => `${s.name}:${s.start}+${s.dur}`).join(' '));
