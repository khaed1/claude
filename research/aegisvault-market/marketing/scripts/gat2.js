const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch();
  const p = await b.newPage({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36' });
  const names = ['Keepsafe','Legendary Software Labs','BP Mobile','Maple Labs','Wraxle','Binspir','IdeaSolutions','Impala Studios'];
  for (const n of names) {
    try {
      await p.goto('https://adstransparency.google.com/?region=anywhere', { waitUntil: 'networkidle', timeout: 45000 });
      const inp = p.locator('input').first();
      await inp.click(); await inp.fill(n); await p.waitForTimeout(3500);
      const sugg = (await p.innerText('body')).replace(/\s+/g,' ');
      const i = sugg.indexOf(n);
      console.log('=== SUGG', n, '::', sugg.slice(Math.max(0,i-50), i+500));
      const opt = p.locator('material-select-item, [role=option]').first();
      if (await opt.count()) {
        await opt.click(); await p.waitForTimeout(6000);
        const t = (await p.innerText('body')).replace(/\s+/g,' ');
        console.log('=== RES', n, p.url(), '::', t.slice(0, 900));
        await p.screenshot({ path: `${out}/gat_${n.replace(/ /g,'_')}.png`, fullPage: false });
      }
    } catch (e) { console.log('ERR', n, e.message.slice(0,200)); }
    await p.waitForTimeout(3000);
  }
  await b.close();
})();
