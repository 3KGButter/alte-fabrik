// Prüft die gebaute Vorschau: lädt, Login DEMO, Hof und alle Hallen ohne Fehler
const { chromium } = require('playwright'); const f = process.argv[2];
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 820 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + f); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('altefabrik_tut', '1'); }); await p.goto('file://' + f);
  await p.fill('#inTag', 'DEMO'); await p.fill('#inPin', '0000'); await p.click('#btnLogin'); await p.waitForSelector('#app:not(.hidden)'); await p.waitForTimeout(2500);
  for (const v of ['blechwerkstatt', 'maschinenhalle', 'prueflabor', 'kraftwerk', 'pfoertner', 'hof']) { await p.evaluate(v => window.__G && window.__G.setView(v), v); await p.waitForTimeout(800); }
  console.log(errs.length ? 'FEHLER: ' + errs.join(' | ') : 'ok'); await b.close(); })();
