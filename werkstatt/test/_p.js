const { chromium } = require('playwright'); const f = process.argv[2];
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 820 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('file://' + f); await p.waitForTimeout(1500); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('altefabrik_tut', '1'); }); await p.goto('file://' + f); await p.waitForTimeout(1500);
  await p.fill('#inTag', 'DEMO'); await p.fill('#inPin', '0000'); await p.click('#btnLogin'); await p.waitForTimeout(4000);
  await p.screenshot({ path: '/tmp/pv.png' }); console.log(errs.slice(0, 5).join('\n') || 'keine Fehler'); await b.close(); })();
