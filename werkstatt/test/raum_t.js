// node raum.js <view> <bilder> <schritt_ms> <präfix> [kranStart]  – alles gebaut, alle Stationen auf höchster Stufe
const { chromium } = require('playwright'); const T = require('./srv'); const fs = require('fs');
const [view, n, step, pre, kran] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5], process.argv[6]];
(async () => { const { srv, url } = await T.start(); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1180, height: 820 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.evaluate(() => (localStorage.clear(), localStorage.setItem('altefabrik_tut', '1'))); await p.goto(url);
  await p.fill('#inTag', 'T'); await p.fill('#inPin', '1'); await p.click('#btnLogin'); await p.waitForSelector('#app:not(.hidden)');
  await p.evaluate(async () => { const A = b => MockServer.call(Object.assign({ tag: 'x', pin: 'y' }, b)); await A({ action: 'mockStand', stand: 'alles' }); let r = await A({ action: 'login' }); await A({ action: 'claim', quests: r.quests.filter(q => q.done).map(q => q.n) }); for (let i = 0; i < 12; i++) await A({ action: 'mockRich' }); for (const id of ['pfoertner', 'blechwerkstatt', 'maschinenhalle', 'prueflabor', 'kraftwerk']) await A({ action: 'build', building: id }); await A({ action: 'mockBau' }); for (const id of ['notstrom', 'abkant', 'lager', 'fraese', 'dreh', 'gewinde', 'montage']) { await A({ action: 'repair', station: id }); for (let k = 0; k < 4; k++) await A({ action: 'upgrade', station: id }); } });
  await p.click('[data-p="menu"]'); await p.click('[data-act="refresh"]'); await p.waitForTimeout(500);
  await p.evaluate(([v, t]) => { window.FORCE_T = t; window.FORCE_WX = 'klar'; window.__G.setView(v); }, [view, +(process.env.T || .45)]); await p.waitForTimeout(1500);
  for (let i = 0; i < n; i++) { if (kran !== undefined) await p.evaluate(u => window.FORCE_KRAN = u, +kran + i * .5); await T.grab(p, `/tmp/${pre}_${String(i).padStart(3, '0')}.png`); await p.waitForTimeout(step); }
  console.log(n, errs.join('\n') || 'keine Fehler'); await b.close(); srv.close(); })();
