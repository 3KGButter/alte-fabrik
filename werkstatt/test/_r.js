const { chromium } = require('playwright'); const T = require('./srv');
(async () => { const { srv, url } = await T.start(); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 820 } });
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('altefabrik_tut', '1'); }); await p.addInitScript(() => { window.FORCE_WX = 'klar'; window.FORCE_T = .7; }); await p.goto(url);
  await p.fill('#inTag', 'DEMO'); await p.fill('#inPin', '0000'); await p.click('#btnLogin'); await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => JSON.stringify(window.__RIM))); await b.close(); srv.close(); })();
