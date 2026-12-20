#!/usr/bin/env node
// Playwright screenshots and layout checks of the model pages against the LIVE
// Sepolia registry and storage providers (network required).
//
//   npm install --no-save playwright@1 && npx playwright install chromium   # if Playwright is not installed
//   node test/visual/screenshots.mjs [--out DIR] [--check] [--download]
//
// Builds the site, serves dist/ with `vite preview` on a free port, then opens
// each page at 1440px and 390px in light and dark: the SmolLM2 model card,
// files and versions tabs, a fine-tune (shows "Trained from") and an open file
// panel. It fails when a page is wider than the viewport outside a scroll
// container, when the h1 or the three tabs are missing, or when the page logs
// an error. With --download it also runs a real checked browser download of
// archive/timm/mobilenetv3_small_100.lamb_in1k (blob path) and compares each
// saved file's SHA-256 with the manifest. HTTPS_PROXY is passed to Chromium.
// --check writes no screenshots. Exit 1 on any failed check.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const withDownload = args.includes('--download');
const outIndex = args.indexOf('--out');
const outDir = resolve(outIndex >= 0 ? args[outIndex + 1] : join(root, 'docs', 'screenshots'));

const SMOL = 'archive/huggingfacetb/smollm2-135m-instruct';
const PAGES = [
  { name: 'model', hash: `#/m/${SMOL}`, ready: 'text=Matches what the publisher signed' },
  { name: 'files', hash: `#/m/${SMOL}/files`, ready: 'text=model.safetensors' },
  { name: 'versions', hash: `#/m/e2e-test/demo-ft/versions`, ready: 'text=Initial upload' },
  { name: 'finetune', hash: '#/m/e2e-test/demo-ft', ready: 'text=Fine-tuned from' },
  { name: 'file-panel', hash: `#/m/${SMOL}/files`, ready: 'text=model.safetensors', open: 'config.json' },
];
const WIDTHS = [1440, 390];
const SCHEMES = ['light', 'dark'];
const MOBILENET = {
  hash: '#/m/archive/timm/mobilenetv3_small_100.lamb_in1k',
  files: {
    'model.safetensors': '46d2c063b18125884c48937afa4c49e18128869e52e8db96df48bf0a4d7ff697',
    'config.json': '07194b4b5f5140b0d1d1b80c49b6568b726c6e2f88858340cb7618061816b6e8',
  },
};

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright');
  } catch {
    console.error('Playwright is not installed. Run: npm install --no-save playwright@1 && npx playwright install chromium');
    process.exit(2);
  }
}

/** Elements wider than the viewport that are not inside a horizontal scroller. */
function overflow() {
  const width = document.documentElement.clientWidth;
  return [...document.querySelectorAll('body *')]
    .filter(el => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.right <= width + 1) return false;
      for (let p = el.parentElement; p; p = p.parentElement) {
        const style = getComputedStyle(p);
        if (/(auto|scroll|hidden)/.test(style.overflowX) && p.getBoundingClientRect().right <= width + 1) return false;
      }
      return true;
    })
    .slice(0, 5)
    .map(el => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
}

const failures = [];
const fail = (message) => { failures.push(message); console.log(`  FAIL ${message}`); };

await build({ root, logLevel: 'warn' });
const server = await preview({ root, preview: { port: 0, host: '127.0.0.1' }, logLevel: 'warn' });
const base = server.resolvedUrls.local[0];
const { chromium } = loadPlaywright();
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const browser = await chromium.launch({ proxy });
if (!checkOnly) mkdirSync(outDir, { recursive: true });

try {
  for (const page of PAGES) {
    for (const width of WIDTHS) {
      for (const scheme of SCHEMES) {
        const label = `${page.name}-${width}-${scheme}`;
        const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
        const tab = await context.newPage();
        const errors = [];
        tab.on('pageerror', error => errors.push(error.message));
        tab.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
        await tab.goto(base + page.hash);
        try {
          await tab.locator(page.ready).first().waitFor({ timeout: 45_000 });
        } catch {
          fail(`${label}: never showed ${page.ready}`);
        }
        if (page.open) {
          await tab.getByRole('button', { name: page.open, exact: true }).click();
          await tab.locator('#file-detail-h').waitFor();
        }
        await tab.waitForTimeout(800);
        const wide = await tab.evaluate(overflow);
        if (wide.length) fail(`${label}: wider than the viewport: ${wide.join(', ')}`);
        if (await tab.locator('h1').count() !== 1) fail(`${label}: expected one h1`);
        const tabs = await tab.locator('nav[aria-label="Model sections"] a').allTextContents();
        if (tabs.length !== 3 || !/^Model card/.test(tabs[0])) fail(`${label}: tabs are ${JSON.stringify(tabs)}`);
        if (errors.length) fail(`${label}: page errors: ${errors.join(' | ')}`);
        if (!checkOnly) await tab.screenshot({ path: join(outDir, `${label}.png`), fullPage: true });
        console.log(`ok ${label}`);
        await context.close();
      }
    }
  }

  if (withDownload) {
    const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 1000 } });
    // Headless Chromium: take the browser-downloads path (no folder picker).
    await context.addInitScript(() => { delete window.showDirectoryPicker; delete window.showSaveFilePicker; });
    const tab = await context.newPage();
    const downloads = [];
    tab.on('download', download => downloads.push(download));
    await tab.goto(base + MOBILENET.hash);
    await tab.getByRole('button', { name: /Download model/ }).click();
    await tab.getByText(/files? match|could not be fetched/).first().waitFor({ timeout: 120_000 });
    await tab.waitForTimeout(500);
    for (const download of downloads) {
      const name = download.suggestedFilename();
      const digest = createHash('sha256').update(readFileSync(await download.path())).digest('hex');
      if (digest !== MOBILENET.files[name]) fail(`download ${name}: SHA-256 ${digest}`);
      else console.log(`ok download ${name} SHA-256 matches`);
    }
    if (downloads.length !== Object.keys(MOBILENET.files).length) fail(`download: got ${downloads.length} files`);
    if (!checkOnly) await tab.screenshot({ path: join(outDir, 'download-1440-light.png') });
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise(done => server.httpServer.close(done));
}

if (failures.length) {
  console.log(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log(checkOnly ? '\nAll checks passed.' : `\nAll checks passed. Screenshots in ${outDir}`);
