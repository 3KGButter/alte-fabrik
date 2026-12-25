const { chromium } = require('playwright'); const T = require('./srv');
(async () => { const { srv, url } = await T.start(); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 820 } });
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('altefabrik_tut', '1'); }); await p.addInitScript(() => { window.FORCE_WX = 'klar'; window.FORCE_T = .02; }); await p.goto(url);
  await p.fill('#inTag', 'DEMO'); await p.fill('#inPin', '0000'); await p.click('#btnLogin'); await p.waitForTimeout(3000);
  for (let i = 0; i < 40; i++) { await T.grab(p, `/tmp/ff_${String(i).padStart(2, '0')}.png`); await p.waitForTimeout(120); }
  await p.evaluate(() => window.FORCE_T = .45); await p.waitForTimeout(2500);
  for (let i = 0; i < 30; i++) { await T.grab(p, `/tmp/bf_${String(i).padStart(2, '0')}.png`); await p.waitForTimeout(80); }
  await b.close(); srv.close(); })();
