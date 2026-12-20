// ===================== ÜBERBLICK FÜR DIE IPHONE-WIDGETS (v188) =====================
// Eigene Datei im Apps-Script-Projekt neben Code.gs. In Code.gs gibt es KEINE eigene doGet() mehr:
// diese hier ersetzt sie (zwei Funktionen mit gleichem Namen vertragen sich nicht).
// Aufruf: .../exec?ueberblick=1  – nur lesen, ohne Anmeldung.
// Es gehen nur Zahlen je Klasse hinaus: keine Gamertags, keine einzelnen Spielstände.
// Der Überblick wird 10 Minuten zwischengespeichert, damit mehrere Widgets die Tabelle nicht ständig lesen.
//
// Woher die Zahlen kommen:
// - Meilensteine, Lok:   wie im Leitstand (XP-Rechner bzw. Blatt „Fortschritt“).
// - Hängt fest:          Schüler mit Spielstand (also mit Zugang), ohne Game over, Boss noch offen, deren Zahl erledigter Quests seit der
//                        Wochensicherung der Vorwoche gleich geblieben ist (= mind. 7 Tage keine neue Quest). „lang“: seit der Sicherung vor 2 Wochen.
//                        Hat in einer Klasse im selben Zeitraum NIEMAND eine Quest abgegeben (Praktikum, Arbeitsprobe), heißt sie „pause“.
// - Diese Woche:         erledigte Quests jetzt minus Wochensicherung dieser Woche; frühere Wochen aus den Sicherungen.
//                        Die Sicherung entsteht bei der ersten Anfrage einer neuen Woche (meist Montag).
// - Fabrik:              aus den Spielständen: wie viele Schüler welches Gebäude repariert haben, wer alles ausgebaut hat,
//                        und wie viele Schüler 0, 1, … 5 Gebäude haben (verteilung).

function doGet(e) {
  if (e && e.parameter && e.parameter.ueberblick) {
    const cache = CacheService.getScriptCache(), alt = cache.get('widget188');
    if (alt) return ContentService.createTextOutput(alt).setMimeType(ContentService.MimeType.JSON);
    MEMO_ = {};
    try {
      const out = JSON.stringify(ueberblick_(snapshot_(), widgetDaten_()));
      try { cache.put('widget188', out, 600); } catch (err) {}
      return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
    } catch (err) { console.warn('Überblick', err); return json_({ ok: false, error: 'Überblick nicht lesbar.' }); }
  }
  return json_({ ok: true, msg: 'Die Alte Fabrik – Schnittstelle läuft.' });
}

// Liest die Wochensicherungen des Blatts „Fortschritt“ (Anzahl erledigter Quests je Gamertag) und die Spielstände.
function widgetDaten_() {
  const ss = SpreadsheetApp.getActive(), jetzt = new Date(), archiv = {}, wochen = [];
  for (let i = 0; i < ARCHIV_WOCHEN; i++) {
    const w = wocheJetzt_(new Date(jetzt.getTime() - i * 7 * 864e5)); wochen.push(w);
    const sh = ss.getSheetByName('Archiv ' + w + ' Fortschritt');
    if (!sh || sh.getLastRow() < 2) continue;
    const m = {}; sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues().forEach(r => { const t = String(r[0]).trim(); if (t) m[t] = (String(r[2]).match(/1/g) || []).length; });
    archiv[w] = m;
  }
  const staende = {}, st = ss.getSheetByName('Spielstaende');
  if (st && st.getLastRow() > 1) st.getRange(2, 1, st.getLastRow() - 1, 2).getValues().forEach(r => {
    const t = String(r[0]).trim(); if (!t) return; try { staende[t] = JSON.parse(r[1]); } catch (err) {} });
  return { wochen: wochen, archiv: archiv, staende: staende };   // wochen[0] = diese Woche, [1] = Vorwoche …
}

function ueberblick_(snap, extra) {
  extra = extra || { wochen: [], archiv: {}, staende: {} };
  const prof = snap.profile || {}, done = snap.done || {}, kl = {}, A = extra.archiv, W = extra.wochen;
  const bau = Object.keys(REGELN.buildings), fab = { schueler: 0, gebaeude: bau.map(() => 0), fertig: 0, verteilung: bau.concat(['']).map(() => 0) };
  Object.keys(prof).forEach(t => {
    const p = prof[t];
    if (!p || !p.klasse || (p.level || 0) === 0) return;
    const bits = done[t] || '', n = (bits.match(/1/g) || []).length;
    const qs = snap.quests.map((q, i) => Object.assign({}, q, { done: bits.charAt(i) === '1' }));
    const c = kontextAusQuests_(qs, p, '');
    const ms = c.bossDefeated ? 5 : c.areas.ms4 ? 4 : c.areas.ms3 ? 3 : c.areas.ms2 ? 2 : 1;
    const k = kl[p.klasse] = kl[p.klasse] || { schueler: 0, ms: [0, 0, 0, 0, 0], xp: 0, fest: null, lang: null, wochen: W.map(() => null), spieler: 0, neu1: 0, neu2: 0 };
    k.schueler++; k.ms[ms - 1]++; k.xp += Number(p.xp) || 0;
    // hängt fest: nur wer den Boss noch vor sich hat
    const vor1 = A[W[1]] && A[W[1]][t], vor2 = A[W[2]] && A[W[2]][t], spielt = !!extra.staende[t];
    if (spielt) k.spieler++;
    if (vor1 !== undefined) k.neu1 += Math.max(0, n - vor1);
    if (vor2 !== undefined) k.neu2 += Math.max(0, n - vor2);
    if (A[W[1]]) { k.fest = k.fest || 0; if (spielt && ms < 5 && vor1 !== undefined && n <= vor1) k.fest++; }
    if (A[W[2]]) { k.lang = k.lang || 0; if (spielt && ms < 5 && vor2 !== undefined && n <= vor2) k.lang++; }
    // Quests je Woche: [diese, Vorwoche, …]
    W.forEach((w, i) => {
      const bis = i === 0 ? n : (A[W[i - 1]] ? A[W[i - 1]][t] : undefined), ab = A[w] ? A[w][t] : undefined;
      if (bis === undefined || !A[w]) return;
      k.wochen[i] = (k.wochen[i] || 0) + Math.max(0, bis - (ab === undefined ? 0 : ab));
    });
    // Fabrik
    const s = extra.staende[t];
    if (s && s.b) { fab.schueler++; let z = 0; bau.forEach((b, i) => { if (s.b[b]) { fab.gebaeude[i]++; z++; } }); fab.verteilung[z]++; if (allesAusgebaut_(s)) fab.fertig++; }
  });
  const klassen = Object.keys(kl).sort().map(n => {
    const k = kl[n], lok = lokFortschritt_(snap, n);
    return { klasse: n, schueler: k.schueler, ms: k.ms, schnittXp: Math.round(k.xp / k.schueler), lok: lok ? lok.prozent : 0,
      fest: k.fest, lang: k.lang, wochen: k.wochen, spieler: k.spieler,
      pause: k.fest !== null && k.neu1 === 0, pauseLang: k.lang !== null && k.neu2 === 0 };
  });
  return { ok: true, at: snap.at || Date.now(), wochen: W, klassen: klassen,
    fabrik: { schueler: fab.schueler, zugang: klassen.filter(k => k.spieler > 0).reduce((a, k) => a + k.schueler, 0), fertig: fab.fertig, verteilung: fab.verteilung, gebaeude: bau.map((b, i) => ({ id: b, name: REGELN.buildings[b].name, n: fab.gebaeude[i] })) } };
}
