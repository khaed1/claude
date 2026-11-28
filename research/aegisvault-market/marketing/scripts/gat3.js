const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch();
  const p = await b.newPage({ viewport:{width:1280,height:2200}, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36' });
  const advs = {Keepsafe:'AR07492544059592933377', PPV:'AR04915114875090370561', Maple:'AR05316397689645039617', IdeaSol:'AR10436481821578362881'};
  for (const [n,id] of Object.entries(advs)) {
    await p.goto(`https://adstransparency.google.com/advertiser/${id}?region=anywhere`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(9000);
    await p.screenshot({ path: `${out}/grid_${n}.png` });
    const links = await p.$$eval('a[href*="/creative/"]', as => [...new Set(as.map(a => a.href))]);
    console.log('==', n, 'creatives on first page:', links.length);
    for (const l of links.slice(0, n==='Keepsafe'?6:3)) {
      try {
        await p.goto(l, { waitUntil: 'domcontentloaded', timeout: 45000 }); await p.waitForTimeout(7000);
        const t = (await p.innerText('body')).replace(/\s+/g,' ');
        const i = t.indexOf('Last shown');
        console.log('  ', l.split('?')[0].split('/').slice(-1)[0], '::', t.slice(Math.max(0,i-200), i+400));
      } catch(e) { console.log('ERR', e.message.slice(0,100)); }
      await p.waitForTimeout(2000);
    }
  }
  await b.close();
})();
