const { chromium } = require('playwright'); const T = require('./srv');
(async () => { const { srv, url } = await T.start(); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 820 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('altefabrik_tut', '1'); }); await p.addInitScript(() => { window.FORCE_WX = 'klar'; }); await p.goto(url);
  await p.fill('#inTag', 'DEMO'); await p.fill('#inPin', '0000'); await p.click('#btnLogin'); await p.waitForTimeout(3000);
  for (const t of [.3, .45, .6, .7]) { await p.evaluate(t => window.FORCE_T = t, t); await p.waitForTimeout(3500); await T.grab(p, `/tmp/b_${t}.png`); }
  console.log(errs.join('\n') || 'keine Fehler'); await b.close(); srv.close(); })();
