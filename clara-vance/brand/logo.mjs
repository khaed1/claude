// Tiny Ancients logo. node brand/logo.mjs -> brand/*.svg and out/logo/*.png
import fs from 'fs'; import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const DARK = '#1b100a', CREAM = '#f3e8cd', RED = '#b5342a', AMBER = '#f0b440', WOOD = '#d79a5f';
const f64 = (p) => fs.readFileSync('node_modules/@fontsource/' + p).toString('base64');
const css = `@font-face{font-family:Alfa;src:url(data:font/woff2;base64,${f64('alfa-slab-one/files/alfa-slab-one-latin-400-normal.woff2')})}@font-face{font-family:Frank;font-weight:800;src:url(data:font/woff2;base64,${f64('libre-franklin/files/libre-franklin-latin-800-normal.woff2')})}`;
// The wooden Roman, feet at 0,0, about 200 tall. line = colour of the gaps between parts
const man = (line, k = 1, x = 0, y = 0) => `<g transform="translate(${x} ${y}) scale(${k})">
 <path d="M-46 0 Q-50 0 -49 -8 L-31 -96 Q-28 -110 0 -110 Q28 -110 31 -96 L49 -8 Q50 0 46 0Z" fill="${RED}"/>
 <circle cx="0" cy="-130" r="35" fill="${WOOD}"/>
 <path d="M-39 -128 A39 39 0 0 1 39 -128 Q0 -142 -39 -128Z" fill="${AMBER}"/>
 <path d="M-12 -160 L-15 -190 Q-15 -202 0 -202 Q15 -202 15 -190 L12 -160Z" fill="${RED}"/>
 <circle cx="-13" cy="-122" r="5" fill="${DARK}"/><circle cx="13" cy="-122" r="5" fill="${DARK}"/>
 <circle cx="0" cy="-52" r="27" fill="${AMBER}" stroke="${line}" stroke-width="6"/><circle cx="0" cy="-52" r="8" fill="${RED}"/></g>`;
const column = (x, y, w, h) => { const c = w * 0.72, l = x - c / 2; return `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${w * 0.2}" rx="4" fill="${CREAM}"/><path d="M${x - w * 0.46} ${y + w * 0.24} H${x + w * 0.46} L${x + c / 2} ${y + w * 0.42} H${l}Z" fill="${CREAM}"/>${[0, 1, 2].map((i) => `<rect x="${l + i * c * 0.35}" y="${y + w * 0.47}" width="${c * 0.3}" height="${h - w * 0.72}" fill="${CREAM}"/>`).join('')}<rect x="${x - w / 2}" y="${y + h - w * 0.2}" width="${w}" height="${w * 0.2}" rx="4" fill="${CREAM}"/>`; };
const A = `${column(500, 545, 440, 370)}${man(DARK, 2.25, 500, 537)}`; // 1: tiny man on a column, together a T
const T = `<path d="M500 170 L850 345 H150Z" fill="${CREAM}"/><rect x="170" y="362" width="660" height="46" fill="${CREAM}"/>${column(248, 425, 116, 330)}${column(752, 425, 116, 330)}<rect x="150" y="772" width="700" height="46" rx="4" fill="${CREAM}"/>${man(DARK, 1.72, 500, 772)}`; // 2: temple with a man in place of the middle columns
const F = man(RED, 5.5, 500, 1215).replaceAll(`fill="${RED}"`, `fill="${CREAM}"`).replaceAll(`stroke="${RED}"`, `stroke="${CREAM}"`); // 3: the face of the show, close
const marks = { 'column': [DARK, A], 'temple': [DARK, T], 'roman': [RED, F] };
const svg = (vb, inner, w, h, st = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}">${st}${inner}</svg>`;
const word = (c) => `<text x="1000" y="470" font-family="Alfa" font-size="250" fill="${AMBER}">Tiny</text><text x="1000" y="735" font-family="Alfa" font-size="250" fill="${c}">Ancients</text>`;
fs.mkdirSync('out/logo', { recursive: true }); const b = await chromium.launch(), p = await b.newPage();
const shot = async (html, w, h, path, s = 1) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>${css}body{margin:0}svg{display:block}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); await p.screenshot({ path, omitBackground: true }); };
let sheet = '', i = 0; for (const [n, [bg, m]] of Object.entries(marks)) { i++; const full = `<rect width="1000" height="1000" fill="${bg}"/>${m}`; fs.writeFileSync(`brand/${n}.svg`, svg('0 0 1000 1000', full, 1000, 1000));
  await shot(svg('0 0 1000 1000', full, 1080, 1080), 1080, 1080, `out/logo/${n}.png`); const r = (s) => `<div style="border-radius:50%;overflow:hidden;width:${s}px;height:${s}px;flex:none">${svg('0 0 1000 1000', full, s, s)}</div>`;
  sheet += `<div style="display:flex;align-items:center;gap:50px;height:440px;padding:0 60px;border-bottom:2px solid #d8cbb0"><b style="font:800 70px Frank;color:#8a7a62;width:60px">${i}</b>${r(360)}${r(110)}${r(44)}<div style="background:${DARK};border-radius:24px;padding:10px 30px">${svg('120 130 2080 760', `${bg === DARK ? `<g transform="translate(95 80) scale(.86)">${m}</g>` : `<clipPath id="c"><circle cx="560" cy="510" r="350"/></clipPath><g clip-path="url(#c)"><rect width="1000" height="1000" fill="${bg}"/><g transform="translate(210 160) scale(.7)">${m}</g></g>`}${word(CREAM)}`, 700, 256)}</div></div>`; }
await shot(`<div style="background:#f6eedc">${sheet}</div>`, 1600, 1326, 'out/logo/options.png'); await b.close();
