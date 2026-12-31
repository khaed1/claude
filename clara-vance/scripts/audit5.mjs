// Collision check for short 5: node scripts/audit5.mjs [shot ...]
import { buildSync } from 'esbuild'; import { createRequire } from 'module'; import fs from 'fs';
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
buildSync({ entryPoints: ['scripts/audit5.entry.ts'], bundle: true, outfile: 'out/audit5.js', loader: { '.json': 'json' }, logLevel: 'error' });
const all = JSON.parse(fs.readFileSync('src/timeline5.json')).scenes.map((s) => s.name), shots = process.argv.slice(2).length ? process.argv.slice(2) : all;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([0, 1, 2, 3].map(async (w) => { for (let i = w; i < shots.length; i += 4) { const p = await b.newPage(); p.on('pageerror', (e) => console.log(shots[i], String(e))); await p.addScriptTag({ path: 'out/audit5.js' }); const r = await p.evaluate((s) => [...window.audit(s), ...window.jumps(s)], shots[i]); console.log(`== ${shots[i]}\n   ${r.join('\n   ') || 'clean'}`); await p.close(); } }));
await b.close();
