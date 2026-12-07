// Vorschau-Modus ohne Server: nutzt dieselben Spielregeln wie das Apps Script (server-logic.js = Kopie von Code.gs)
'use strict';
window.MockServer = (() => {
  const Q = (ms, hq, xp, n) => ({ ms, hq, xp, n });
  const QUESTS = [
    Q('MS1', 1, 19, 'Grundregeln des technischen Zeichnens'), Q('MS1', 1, 70, 'Linienarten'), Q('MS1', 1, 50, 'Feedback Grundlagen'),
    Q('MS2', 1, 70, 'Regeln: Bemaßung von flachen, eckigen Werkstücken in einer Ansicht'), Q('MS2', 1, 170, 'Bemaßung von flachen, eckigen Werkstücken in einer Ansicht - Lochblech'),
    Q('MS2', 1, 220, 'Bemaßung von flachen, eckigen Werkstücken in einer Ansicht - Stahlblech'), Q('MS2', 0, 340, 'Bemaßung von flachen, eckigen Werkstücken in einer Ansicht - Kantblech'),
    Q('MS2', 1, 100, 'Regeln: Bemaßung von flachen, abgerundeten Werkstücken in einer Ansicht'), Q('MS2', 1, 260, 'Bemaßung von flachen, abgerundeten Werkstücken in einer Ansicht - Radialblech'),
    Q('MS2', 0, 320, 'Bemaßung von flachen, abgerundeten Werkstücken in einer Ansicht - Führungszapfen'), Q('MS2', 0, 410, 'Bemaßung von flachen, abgerundeten Werkstücken in einer Ansicht - Lasche'),
    Q('MS2', 1, 80, 'wiederholtes Feedback'),
    Q('MS3', 1, 380, 'Erklärvideo: Was ist überhaupt eine Dreitafelprojektion?'), Q('MS3', 1, 190, 'Ergänzungsaufgabe zum Erklärvideo'), Q('MS3', 1, 120, 'Regeln: Darstellen von verdeckten Kanten'),
    Q('MS3', 0, 260, 'Raumbilder zuordnen - eckige WST'), Q('MS3', 1, 480, 'Darstellung in drei Ansichten von eckigen Werkstücken - Stufennut'), Q('MS3', 0, 670, 'Darstellung in drei Ansichten von eckigen Werkstücken - Fräsprisma'),
    Q('MS3', 1, 140, 'Regeln: Darstellen und Bemaßen von schrägen Flächen'), Q('MS3', 0, 310, 'Raumbilder zuordnen - schräge Flächen'), Q('MS3', 1, 770, 'Darstellung in drei Ansichten von schrägen Flächen - Prismenführung'),
    Q('MS3', 0, 860, 'Darstellung in drei Ansichten von schrägen Flächen - Konsolenstütze'), Q('MS3', 1, 170, 'Regeln: Darstellen und Bemaßen von Drehteilen'), Q('MS3', 0, 360, 'Raumbilder zuordnen - Drehteile'),
    Q('MS3', 1, 960, 'Darstellung in drei Ansichten von Drehteilen - Zylinderabstufung'), Q('MS3', 0, 920, 'Darstellung in drei Ansichten von Drehteilen - Passstück'), Q('MS3', 0, 250, 'Erklärvideo: Konstruktion schräg geschnittener Drehteile'),
    Q('MS3', 0, 360, 'Raumbilder zuordnen - Drehteile schräg geschnitten'), Q('MS3', 0, 640, 'Darstellung in drei Ansichten von Drehteilen schräg geschnitten - Formzylinder'),
    Q('MS3', 0, 830, 'Darstellung in drei Ansichten von Drehteilen schräg geschnitten - Einspannzapfen'), Q('MS3', 0, 770, 'Darstellung in drei Ansichten von Drehteilen schräg geschnitten - Hohlzylinder'),
    Q('MS4', 0, 200, 'Regeln: Schnittdarstellungen im Vollschnitt'), Q('MS4', 0, 520, 'Darstellung von Schnittansichten im Vollschnitt - Spannklaue'), Q('MS4', 0, 370, 'Quiz: Vollschnitt'),
    Q('MS4', 0, 730, 'Darstellung von Schnittansichten im Vollschnitt - Spannoberteil'), Q('MS4', 0, 210, 'Regeln: Schnittdarstellungen im Halb- und Teilschnitt'),
    Q('MS4', 0, 1140, 'Darstellung von Schnittansichten im Teilschnitt - Flansch'), Q('MS4', 0, 830, 'Darstellung von Schnittansichten im Teilschnitt - Spannplatte'),
    Q('MS4', 0, 230, 'Regeln: Gewindedarstellung'), Q('MS4', 0, 980, 'Darstellung von Gewinden - Schraubkloben'), Q('MS4', 0, 1040, 'Darstellung von Gewinden - Gabelkopf'),
    Q('MS5', 1, 2500, '1. Arbeitsprobe')
  ].map(q => Object.assign(q, { hq: !!q.hq, url: 'https://lernplattform.mebis.bycs.de/' }));   /* Vorschau: Beispiel-Adresse, echte Adressen kommen aus dem Blatt „Links“ */

  // Vorschau-Fortschritt, umschaltbar mit ?stand=frueh | mitte | weit | alles
  let STAND = 'mitte';
  try { STAND = new URLSearchParams(location.search).get('stand') || localStorage.getItem('altefabrik_mock_stand') || 'mitte'; } catch (e) {}
  /* Wunsch-Fortschritt je Stand; danach sorgt kette() dafür, dass er zum Kurs passt:
     Hauptquests nur der Reihe nach, Nebenquests nur hinter einer erledigten Hauptquest (MS5 = Arbeitsprobe zählt nicht zur Kette). */
  const MS3_START = QUESTS.findIndex(q => q.ms === 'MS3');
  const wunsch = (q, i) => {
    if (STAND === 'alles') return true;
    if (STAND === 'frueh') return q.ms === 'MS1' && i < 2;
    if (STAND === 'weit') return q.ms !== 'MS4' || i % 2 === 0;
    return q.ms === 'MS1' || q.ms === 'MS2' || (q.ms === 'MS3' && i - MS3_START < 9 && (q.hq || i % 2 === 0));
  };
  const kette = () => { let k = true; return QUESTS.map((q, i) => { if (q.ms === 'MS5') return wunsch(q, i); const d = wunsch(q, i) && k; if (q.hq) k = k && d; return d; }); };
  let DONE = null, doneStand = null;   /* neu berechnen, wenn der Stand umgeschaltet wird */
  const done = (q, i) => { if (doneStand !== STAND) { DONE = kette(); doneStand = STAND; } return DONE[i]; };
  const LV = [[0, '†', 'GameOver'], [1, 1, 'Noob'], [42, 2, 'Kritzelpraktikant'], [143, 3, 'Radierkrümelkönig'], [332, 4, 'Bleistiftmassakrierer'], [640, 5, 'Linienverwackler'], [1096, 6, 'Geodreieckamateur'], [1728, 7, 'Zirkelverbieger'], [2567, 8, 'Zeichenbrettbrecher'], [3640, 9, 'Geometrieguru'], [4976, 10, 'Zirkelbändiger'], [6602, 11, 'Zeichenbrett-Titan'], [8545, 12, 'Projektionsmajestro'], [10831, 13, 'Toleranz-Tüftler'], [13486, 14, 'Zeichenprofi'], [16536, 15, 'Meisterkonstrukteur'], [20003, 16, 'Chefingenieur']].map(([ab, level, stufe]) => ({ ab, level: String(level), stufe }));
  const MXP = Number(new URLSearchParams(location.search).get('xp')) || 9950;   /* ?xp=… für Tests */
  const profile = (() => { let l = LV[0]; LV.forEach(e => { if (MXP >= e.ab) l = e; }); return { xp: MXP, level: parseInt(l.level, 10) || 0, stufe: l.stufe, klasse: 'Vorschau', naechste: naechsteStufe_(LV, MXP) }; })();
  const KEY = 'altefabrik_mock_state3';
  let offset = 0; // Zeitsprung für Produktionstest
  try { offset = Number(localStorage.getItem(KEY + '_off')) || 0; } catch (e) {}

  function ctx() {
    const quests = QUESTS.map((q, i) => Object.assign({}, q, { done: done(q, i) }));
    const c = kontextAusQuests_(quests, profile, new Date().toISOString());
    const lq = new URLSearchParams(location.search).get('lok');   /* v168: ?lok=… setzt den Klassendurchschnitt für Tests, sonst zählt der eigene Stand */
    let lt = null; try { lt = localStorage.getItem(KEY + '_lok'); } catch (e) {}
    c.lok = lokWerte_(lq !== null ? Number(lq) : lt !== null ? Number(lt) || 0 : 0, 'Vorschau');   /* Vorschau: eigener Zähler (Knopf „Klassen-Lok“), unabhängig vom Mebis-Stand */
    return c;
  }
  function load(c) { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} return bauFertig_(migriere_(s, c), Date.now() + offset); }   /* fällige Bauten fertigstellen wie auf dem Server */
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); localStorage.setItem(KEY + '_off', String(offset)); } catch (e) {} }
  function answer(state, c) {
    return Object.assign(antwort_({ tag: 'Vorschau', klasse: 'Vorschau' }, state, c), { now: Date.now() + offset, mock: true });
  }
  async function call(req) {   /* v150: wie der Server: mit kurz: 1 ohne Regeln */
    const r = await call0(req);
    if (req && req.kurz && r && r.rules && req.action && req.action !== 'login') { const k = Object.assign({}, r); delete k.rules; return k; }
    return r;
  }
  async function call0(req) {
    await new Promise(r => setTimeout(r, 200));
    if (String(req.tag || '').toLowerCase() === 'leitstand' && /^mebis/.test(req.action || '')) return mebisMock(req);   /* v170: nur in diesem Browser, nichts geht an Google */
    if (String(req.tag || '').toLowerCase() === 'leitstand') return leitstandMock();   /* Leitstand der Lehrkraft mit erfundenen Gamertags */
    const c = ctx(), state = load(c);
    if (!req.action || req.action === 'login') { if (allesAusgebaut_(state) && state.gears) { state.gears = 0; save(state); } return answer(state, c); }   /* wie der Server */
    if (req.action === 'mockReset') { offset = 0; const s = neuerStand_(); save(s); return answer(s, c); }
    if (req.action === 'mockBau') { if (state.bau) for (const k in state.bau) state.bau[k] = Date.now() + offset - 1000; bauFertig_(state, Date.now() + offset); save(state); return Object.assign(answer(state, c), { msg: 'Bauarbeiten abgeschlossen' }); }   /* nur für Tests */
    if (req.action === 'mockSkip') { offset += 12 * 3600000; save(state); return Object.assign(answer(state, c), { msg: '+12 Stunden vorgespult' }); }
    if (req.action === 'mockStand') { try { localStorage.setItem('altefabrik_mock_stand', req.stand); } catch (e) {} STAND = req.stand; const c2 = ctx(); return Object.assign(answer(state, c2), { msg: 'Fortschritt: ' + req.stand }); }
    if (req.action === 'mockParts') { PART_KEYS_.forEach(k => state.store[k] = (state.store[k] || 0) + 300); save(state); return Object.assign(answer(state, c), { msg: '+300 Teile jeder Sorte' }); }
    if (req.action === 'rangliste') {   // erfundene Gamertags für die Vorschau
      const NAMES = ['Zahnradprofi', 'Blechbieger', 'Fraesfuchs', 'Drehwurm', 'Gewindeguru', 'Kantenkoenig', 'Spaenesammler', 'Nutenmeister', 'Schraubstock', 'Messschieber', 'Pixelpresse', 'Kurbelkind', 'Stahlstern', 'Funkenflug', 'Hebelheld', 'Lochblech', 'Passfeder', 'Bohrfutter', 'Werkbankwolf', 'Toleranztiger', 'Kugellager', 'Senkkopf'];
      const mk = (kl, me) => { const l = NAMES.map((n, i) => ({ tag: kl === '11T1' ? n : n + kl.slice(-1), xp: 5200 - i * 190 - (i % 3) * 20 })); if (me) l.splice(13, 0, { tag: me, xp: 2800 }); return l.sort((a, b) => b.xp - a.xp).map((e, i) => Object.assign(e, { p: i + 1, level: Math.max(1, Math.floor(e.xp / 400)), stufe: ['Bleistiftspitzer', 'Linienverwackler', 'Geodreieckamateur', 'Maßstabsmeister'][Math.min(3, Math.floor(e.xp / 1500))] })); };
      if (String(req.tag).toLowerCase() === 'demo') { const kl = ['11T1', '11T2', '11T3', '11T4'].indexOf(req.klasse) >= 0 ? req.klasse : '11T1'; return { ok: true, lehrer: true, klassen: ['11T1', '11T2', '11T3', '11T4'], klasse: kl, liste: mk(kl) }; }
      const all = mk('11T1', req.tag); return { ok: true, klasse: '11T1', liste: all.slice(0, 5), ich: all.find(e => e.tag === req.tag), gesamt: all.length };
    }
    if (req.action === 'mockLokTag') { delete state.lokTag; save(state); return Object.assign(answer(state, c), { msg: 'Das Lok-Geschenk liegt wieder bereit.' }); }   /* v168 */
    if (req.action === 'mockLok') { let v = 0; try { v = Number(localStorage.getItem(KEY + '_lok')) || 0; } catch (e) {} const sch = REGELN.lok.ziel / REGELN.lok.stufen; v = v >= REGELN.lok.ziel - 1e-6 ? 0 : Math.round((v + sch) * 10) / 10; try { localStorage.setItem(KEY + '_lok', String(v)); } catch (e) {} const c2 = ctx(); return Object.assign(answer(state, c2), { msg: `Klassen-Lok: Ø ${String(v).replace('.', ',')} Quests (Stufe ${c2.lok.stufe} von 5)` }); }   /* v168: Vorschau – Klassen-Lok durchschalten */
    if (req.action === 'mockStamps') { state.stamps = (state.stamps || 0) + 10; save(state); return Object.assign(answer(state, c), { msg: '+10 Stempel' }); }
    if (req.action === 'mockRich') { state.gears = (state.gears || 0) + 500; save(state); return Object.assign(answer(state, c), { msg: '+500 Zahnräder' }); }
    const res = aktion_(req.action, req, state, c, Date.now() + offset);
    if (!res.ok) return Object.assign(answer(load(c), c), { ok: false, error: res.error });
    save(state);
    return Object.assign(answer(state, c), { msg: res.msg || '', got: res.got });
  }
  function mebisMock(req) {
    const K = KEY + '_mebis'; let m = {}; try { m = JSON.parse(localStorage.getItem(K) || '{}'); } catch (e) {}
    m.liste = m.liste || [];
    if (req.action === 'mebisInfo') return { ok: true, pruef: m.pruef || '', liste: m.liste, mock: true };
    if (req.action === 'mebisKlassen') {
      if (req.ergaenzen && m.pruef && m.pruef !== req.pruef) return { ok: false, error: 'Das Schlüsselwort passt nicht zur gespeicherten Zuordnung.' };
      const liste = req.ergaenzen ? m.liste : []; req.liste.forEach(e => { const i = liste.findIndex(x => x.f === e.f); const r = { f: e.f, t: e.t, k: e.k || '' }; if (i >= 0) liste[i] = r; else liste.push(r); });
      m.liste = liste; m.pruef = req.pruef; localStorage.setItem(K, JSON.stringify(m));
      return { ok: true, anzahl: liste.length, xp: req.xpRechner ? req.liste.length : 0, neu: 0, mock: true };
    }
    if (req.action === 'mebisImport') { m.letzter = { zeilen: req.zeilen.length - 1, spalten: req.zeilen[0].length, beispiel: req.zeilen.slice(1, 4).map(r => r.slice(0, 6)) }; localStorage.setItem(K, JSON.stringify(m)); return { ok: true, zeilen: req.zeilen.length - 1, mock: true }; }
    if (req.action === 'mebisSetze') { m.hand = m.hand || {}; const h = m.hand[req.schueler] = m.hand[req.schueler] || {}; h[req.feld] = req.feld === 'badges' ? (req.wert || []) : !!req.wert; localStorage.setItem(K, JSON.stringify(m)); return { ok: true, leitstand: leitstandMock().leitstand, mock: true }; }   /* v173 */
    if (req.action === 'mebisQuelle') { m.quelle = req.quelle === 'code' ? 'code' : 'rechner'; localStorage.setItem(K, JSON.stringify(m)); return { ok: true, quelle: m.quelle, leitstand: leitstandMock().leitstand, mock: true }; }
    if (req.action === 'mebisPin' || req.action === 'mebisSchluesselNeu') { if (String(req.pin2) !== '123456') return { ok: false, error: 'Die PIN stimmt nicht.' }; if (req.action === 'mebisSchluesselNeu') { delete m.pruef; localStorage.setItem(K, JSON.stringify(m)); } return { ok: true, mock: true }; }   /* v181 */
    if (req.action === 'mebisSetzeViele') { m.hand = m.hand || {}; (req.liste || []).forEach(e => { const h = m.hand[e.schueler] = m.hand[e.schueler] || {}; ['boss', 'gameover'].forEach(f => { if (f in e) h[f] = !!e[f]; }); if ('badges' in e) h.badges = e.badges || []; }); localStorage.setItem(K, JSON.stringify(m)); return { ok: true, leitstand: leitstandMock().leitstand, mock: true }; }   /* v175 */
    if (req.action === 'mebisUebernehmen') { m.hand = m.hand || {}; (m.hand['Hebelheld'] = m.hand['Hebelheld'] || {}).gameover = true; localStorage.setItem(K, JSON.stringify(m)); return { ok: true, uebernommen: 1, leitstand: leitstandMock().leitstand, mock: true }; }
    if (req.action === 'mebisVergleich') { const h = (m.hand || {})['Hebelheld'] || {}; return { ok: true, anzahl: 88, abweichungen: [], mehr: 0, quelle: m.quelle || 'rechner', mock: true, vorschlag: h.gameover ? [] : [{ tag: 'Hebelheld', text: 'Game over' }] }; }
    return { ok: false, error: 'Unbekannte Aktion.' };
  }
  function leitstandMock() {
    const T = ['Zahnradprofi', 'Blechbieger', 'Fraesfuchs', 'Drehwurm', 'Gewindeguru', 'Kantenkoenig', 'Spaenesammler', 'Nutenmeister', 'Schraubstock', 'Messschieber', 'Pixelpresse', 'Kurbelkind', 'Stahlstern', 'Funkenflug', 'Hebelheld', 'Lochblech', 'Passfeder', 'Federring', 'Bolzenbaer', 'Rasterkatze', 'Tuschefee', 'Lineallotse', 'Zirkelzorro', 'Winkelwal', 'Skizzenspatz'];
    const lvl = xp => { let l = LV[0]; LV.forEach(e => { if (xp >= e.ab) l = e; }); return l; };
    const profile = {}, done = {}; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    [['11T1', 24], ['11T2', 21], ['11T3', 25], ['11T4', 18]].forEach(([kl, n], k) => { for (let i = 0; i < n; i++) {
      const tag = T[i] + (k ? k + 1 : ''), xp0 = Math.round(300 + rnd() * rnd() * 9000 + (k === 2 ? 900 : 0)), xp = k === 0 && i >= n - 3 ? 0 : xp0, l = lvl(xp);   /* 11T1: drei Schüler auf Game over */
      profile[tag] = { xp, level: parseInt(l.level, 10) || 0, stufe: l.stufe, klasse: kl };
      let left = xp; done[tag] = QUESTS.map(q => { if (left >= q.xp) { left -= q.xp; return '1'; } return '0'; }).join(''); } });
    let m = {}; try { m = JSON.parse(localStorage.getItem(KEY + '_mebis') || '{}'); } catch (e) {}
    const hand = m.hand || {}, code = m.quelle === 'code';   /* v173: Werte von Hand wie im Blatt „Fortschritt“ */
    Object.keys(hand).forEach(t => { const h = hand[t], p = profile[t]; if (!p) return;
      if (code) { p.xp = h.gameover ? 0 : p.xp + (h.boss ? QUESTBUCH.boss.xp : 0); const l = lvl(p.xp); p.level = parseInt(l.level, 10) || 0; p.stufe = l.stufe; }
      if ((h.badges || []).length) p.badges = h.badges;
      if (h.boss) p.boss = true; });
    const snap = { quests: QUESTS, done, profile, ranks: {}, levels: LV, stand: new Date().toISOString(), at: Date.now() };
    const r = leitstand_(snap); r.leitstand.badges.forEach(b => { if (b.id === 'b8') b.anzahl = 6; }); r.leitstand.hand = hand; r.leitstand.quelle = code ? 'code' : 'rechner'; r.mock = true; return r;
  }
  return { call };
})();
