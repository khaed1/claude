// Scene timings for the promo, from the recorded voice. Run after voice.py.
import fs from 'node:fs';
const id = 'promo', v = JSON.parse(fs.readFileSync(`voice/${id}.json`)), fr = (s) => Math.round(s * 30);
const W = Object.fromEntries(v.lines.map((l, i) => [l.id, JSON.parse(fs.readFileSync(`voice/${id}/${String(i).padStart(2, '0')}.json`)).words]));
const end = (l) => fr(W[l].at(-1).e);
const scenes = [], voice = []; let t = 0;
// each picture gets less time than the one before it, until the arena falls
const scene = (name, line, lead, after) => { const s = t; const i = v.lines.findIndex((l) => l.id === line); voice.push({ line, file: `${id}/${String(i).padStart(2, '0')}.mp3`, start: s + lead, words: W[line].map((w) => ({ w: w.w, s: s + lead + fr(w.s), e: s + lead + fr(w.e) })) }); t += lead + end(line) + after; scenes.push({ name, start: s, dur: t - s, tail: 0, kind: '3d' }); };
scene('claw', 'claw', 5, 14); // the ship has to fall
scene('island', 'island', 5, 5);
scene('monster', 'monster', 4, 5);
scene('circle', 'circle', 4, 5);
scene('arena', 'stadium', 3, 24); // boards over the lens, only wood
scenes.push({ name: 'dark', start: t, dur: 21, tail: 0, kind: 'black' }); t += 21;
const s = t; const say = (line, d) => { const i = v.lines.findIndex((l) => l.id === line); voice.push({ line, file: `${id}/${String(i).padStart(2, '0')}.mp3`, start: t + d, words: W[line].map((w) => ({ w: w.w, s: t + d + fr(w.s), e: t + d + fr(w.e) })) }); t += d + end(line); };
say('table', 14); say('name', 14); say('start', 13); t += 34;
scenes.push({ name: 'table', start: s, dur: t - s, tail: 0, kind: '3d' });
fs.writeFileSync('src/timeline-promo.json', JSON.stringify({ fps: 30, total: t, scenes, voice }, null, 1));
console.log(t, (t / 30).toFixed(1) + 's', scenes.map((s) => `${s.name}:${s.start}+${s.dur}`).join(' ')); for (const l of voice) { const sc = scenes.findLast((q) => q.start <= l.start); console.log(sc.name, l.words.map((w) => `${w.w}@${w.s - sc.start}`).join(' ')); }
