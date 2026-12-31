// Scene timings for the promo, from the recorded voice. Run after voice.py.
import fs from 'node:fs';
const id = 'promo', v = JSON.parse(fs.readFileSync(`voice/${id}.json`)), fr = (s) => Math.round(s * 30);
const W = Object.fromEntries(v.lines.map((l, i) => [l.id, JSON.parse(fs.readFileSync(`voice/${id}/${String(i).padStart(2, '0')}.json`)).words]));
const end = (l) => fr(W[l].at(-1).e);
const scenes = [], voice = []; let t = 0;
// every picture has time to arrive, to be read, and to leave
const scene = (name, line, lead, after) => { const s = t; const i = v.lines.findIndex((l) => l.id === line); voice.push({ line, file: `${id}/${String(i).padStart(2, '0')}.mp3`, start: s + lead, words: W[line].map((w) => ({ w: w.w.replace('...', ''), s: s + lead + fr(w.s), e: s + lead + fr(w.e) })) }); t += lead + end(line) + after; scenes.push({ name, start: s, dur: t - s, tail: 0, kind: '3d' }); };
scene('claw', 'claw', 10, 42); // the ship falls, the wave comes slowly
scene('island', 'island', 30, 36);
scene('monster', 'monster', 28, 40);
scene('circle', 'circle', 20, 34);
scene('arena', 'stadium', 14, 62); // boards slide over the lens, the next scene opens from behind the same boards
const s = t; const say = (line, d) => { const i = v.lines.findIndex((l) => l.id === line); voice.push({ line, file: `${id}/${String(i).padStart(2, '0')}.mp3`, start: t + d, words: W[line].map((w) => ({ w: w.w.replace('...', ''), s: t + d + fr(w.s), e: t + d + fr(w.e) })) }); t += d + end(line); };
say('table', 46); say('name', 14); say('start', 13); t += 48;
scenes.push({ name: 'table', start: s, dur: t - s, tail: 0, kind: '3d' });
fs.writeFileSync('src/timeline-promo.json', JSON.stringify({ fps: 30, total: t, scenes, voice }, null, 1));
console.log(t, (t / 30).toFixed(1) + 's', scenes.map((s) => `${s.name}:${s.start}+${s.dur}`).join(' ')); for (const l of voice) { const sc = scenes.findLast((q) => q.start <= l.start); console.log(sc.name, l.words.map((w) => `${w.w}@${w.s - sc.start}`).join(' ')); }
