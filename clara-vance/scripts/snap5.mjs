// Fast look at short 5: node scripts/snap5.mjs "hook:0,20,40" "claw:0,30" -> out/snap5-1.jpg, out/snap5-2.jpg ...
import { buildSync } from 'esbuild'; import { createRequire } from 'module'; import fs from 'fs';
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
buildSync({ entryPoints: ['scripts/audit5.entry.ts'], bundle: true, outfile: 'out/snap5.js', loader: { '.json': 'json' }, logLevel: 'error' });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(process.argv.slice(2).map(async (a, i) => { const [s, f] = a.split(':'), p = await b.newPage(); p.on('pageerror', (e) => console.log(s, String(e))); await p.addScriptTag({ path: 'out/snap5.js' }); const d = await p.evaluate(([s, f]) => window.snap(s, f), [s, f.split(',').map(Number)]); fs.writeFileSync(`out/snap5-${i + 1}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }));
await b.close();
