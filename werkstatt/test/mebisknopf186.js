// v186: Mebis-Knopf – Lesezeichen auf einer nachgebauten Mebis-Seite ausführen, Leitstand öffnet sich und liest den Bericht ein
const { chromium } = require('playwright'); const http = require('http'); const T = require('./srv');
const NAMEN = ['Anna Test', 'Bernd Probe', 'Carla Muster'];
const CSV = '\ufeffNachname Vorname,E-Mail-Adresse,Aufgabe 1,Aufgabe 2\n' + NAMEN.map((n, i) => `${n},x${i}@schule.de,Abgeschlossen,${i % 2 ? 'Abgeschlossen' : 'Nicht abgeschlossen'}`).join('\n') + '\n';
(async () => { const { srv, url } = await T.start();
  const ms = http.createServer((q, s) => { const u = new URL(q.url, 'http://x');   // wie ByCS: Berichtsseite mit Formular „Tabellendaten herunterladen als“, CSV nur über das Formular
    if (u.pathname === '/report/progress/index.php' && u.searchParams.get('dataformat') === 'csv' && u.searchParams.get('course') === '7' && u.searchParams.get('sesskey') === 'abc') { s.writeHead(200, { 'Content-Type': 'text/csv' }); return s.end(CSV); }
    if (u.pathname === '/report/progress/index.php') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end('<!doctype html><body class="course-7"><form method="get" action="http://' + q.headers.host + '/report/progress/index.php"><input type="hidden" name="course" value="7"><input type="hidden" name="sesskey" value="abc"><label>Tabellendaten herunterladen als <select name="dataformat"><option value="csv">CSV</option><option value="excel">Excel</option></select></label><button type="submit">Herunterladen</button></form></body>'); }
    s.writeHead(200, { 'Content-Type': 'text/html' }); s.end('<!doctype html><body class="path-course course-7">Kurs</body>'); }).listen(0);
  const mUrl = `http://lernplattform.bycs.localhost:${ms.address().port}/course/view.php?id=7`;
  const b = await chromium.launch(); let p = await b.newPage({ viewport: { width: 1180, height: 820 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); const fail = m => { console.log('FEHLER', m); process.exitCode = 1; };
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('altefabrik_tut', '1'); });
  const code = await p.evaluate(async namen => { const M = MEBIS._test, w = 'testwort1', pr = await M.pruefwert(w), liste = []; const tags = ['Hebelheld', 'Zahnrad', 'Funke'];
    for (let i = 0; i < namen.length; i++) liste.push({ f: await M.finger(w, namen[i]), t: tags[i], k: '11T' });
    await MockServer.call({ tag: 'leitstand', pin: '1', action: 'mebisKlassen', pruef: pr, liste }); localStorage.setItem('altefabrik_mebisWort', w); return M.knopfCode(); }, NAMEN);
  if (!code.startsWith('javascript:')) fail('kein Lesezeichen-Code'); require('fs').writeFileSync('/tmp/knopf.js', code.slice(11));
  await p.goto(mUrl); const BLOCK = process.env.BLOCK === '1'; if (BLOCK) await p.evaluate(() => { window.open = () => null; });
  const tab = p.context().waitForEvent('page'); await p.evaluate(c => { eval(c.slice(11)); }, code);
  if (BLOCK) { await p.waitForSelector('a[target=_blank]', { timeout: 10000 }); if (!p.url().includes('course/view.php')) fail('Seite verlassen'); await p.click('a[target=_blank]'); }
  const mp = p; p = await tab; p.on('pageerror', e => errs.push(e.message)); await p.waitForURL(u => u.toString().startsWith(url), { timeout: 10000 }); await p.waitForTimeout(800);
  if (!mp.url().includes('course/view.php')) fail('Mebis-Tab wurde verändert: ' + mp.url());
  const adr = p.url(); if (adr.includes('#') || adr.includes('mebis=')) fail('Adresse nicht gesäubert: ' + adr.slice(0, 80));
  await p.fill('#inTag', 'leitstand'); await p.fill('#inPin', '1'); await p.click('#btnLogin');
  await p.waitForSelector('.lmodal', { timeout: 15000 }).catch(() => fail('kein Dialog'));
  await p.waitForTimeout(1500); const txt = await p.evaluate(() => (document.querySelector('.lmodal') || {}).innerText || '');
  if (!/3\s*von\s*3/.test(txt)) fail('Zusammenfassung unerwartet: ' + txt.slice(0, 200));
  if (NAMEN.some(n => txt.includes(n))) fail('Name sichtbar obwohl zugeordnet');
  await p.click('#mOk'); await p.waitForTimeout(1500); const fertig = await p.evaluate(() => document.querySelector('.lmodal') && document.querySelector('.lmodal').innerText);
  if (!/eingelesen/.test(fertig || '')) fail('nicht übernommen: ' + (fertig || '').slice(0, 120));
  const gesendet = await p.evaluate(() => localStorage.getItem('altefabrik_mock_state3_mebis') || Object.keys(localStorage).filter(k => /mebis/.test(k)).map(k => localStorage.getItem(k)).join(''));
  if (NAMEN.some(n => gesendet.includes(n)) || /schule\.de/.test(gesendet)) fail('Namen/Mail im gesendeten Import');
  if (errs.length) fail(errs.join(' | '));
  console.log(process.exitCode ? 'mebisknopf186 FEHLGESCHLAGEN' : 'mebisknopf186 ok'); await b.close(); srv.close(); ms.close(); })();
