const { chromium } = require('playwright'); const T = require('./srv');
(async () => { const { srv, url } = await T.start(); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 820 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('altefabrik_tut', '1'); }); await p.addInitScript(() => { window.FORCE_WX = 'klar'; window.DAY_MINUTES = .5; }); await p.goto(url);
  await p.fill('#inTag', 'DEMO'); await p.fill('#inPin', '0000'); await p.click('#btnLogin'); await p.waitForTimeout(1500); await p.evaluate(() => { const P = window.DAY_MINUTES * 60000, roh = ((Date.now() % P) / P + .35) % 1; window.T_OFF = ((.2 - roh) % 1 + 1) % 1; });
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(4000); const t = await p.evaluate(() => { const P = (window.DAY_MINUTES) * 60000; return ((Date.now() % P) / P + .35 + (window.T_OFF || 0)) % 1; }); await T.grab(p, `/tmp/c_${i}.png`); console.log(i, t.toFixed(3)); }
  console.log(errs.join('\n') || 'keine Fehler'); await b.close(); srv.close(); })();
