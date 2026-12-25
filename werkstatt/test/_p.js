// Pause in der Blechwerkstatt (Maschinen aus): Kaffee, Strecken, Winken
const { chromium } = require('playwright'); const T = require('./srv');
(async () => { const { srv, url } = await T.start(); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 820 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.evaluate(() => (localStorage.clear(), localStorage.setItem('altefabrik_tut', '1'))); await p.goto(url);
  await p.fill('#inTag', 'T'); await p.fill('#inPin', '1'); await p.click('#btnLogin'); await p.waitForSelector('#app:not(.hidden)');
  await p.evaluate(async () => { const A = b => MockServer.call(Object.assign({ tag: 'x', pin: 'y' }, b)); await A({ action: 'mockStand', stand: 'alles' }); for (let i = 0; i < 12; i++) await A({ action: 'mockRich' }); for (const id of ['pfoertner', 'blechwerkstatt', 'maschinenhalle']) await A({ action: 'build', building: id }); await A({ action: 'mockBau' }); });
  await p.click('[data-p="menu"]'); await p.click('[data-act="refresh"]'); await p.waitForTimeout(500);
  await p.evaluate(() => { window.FORCE_T = .45; window.FORCE_WX = 'klar'; window.__G.setView('blechwerkstatt'); }); await p.waitForTimeout(1500);
  for (let i = 0; i < 60; i++) { await T.grab(p, `/tmp/pz_${String(i).padStart(2, '0')}.png`); await p.waitForTimeout(110); }
  console.log(errs.join('\n') || 'keine Fehler'); await b.close(); srv.close(); })();
