// ===================== KURS-ÜBERBLICK FÜR DAS IPHONE-WIDGET (v186) =====================
// Eigene Datei im Apps-Script-Projekt neben Code.gs. In Code.gs die alte Funktion doGet() löschen,
// denn diese hier ersetzt sie (zwei Funktionen mit gleichem Namen vertragen sich nicht).
// Aufruf: .../exec?ueberblick=1  – nur lesen, ohne Anmeldung.
// Es gehen nur Zahlen je Klasse hinaus: keine Gamertags, keine einzelnen Spielstände.

function doGet(e) {
  if (e && e.parameter && e.parameter.ueberblick) {
    MEMO_ = {};
    try { return json_(ueberblick_(snapshot_())); }
    catch (err) { console.warn('Überblick', err); return json_({ ok: false, error: 'Überblick nicht lesbar.' }); }
  }
  return json_({ ok: true, msg: 'Die Alte Fabrik – Schnittstelle läuft.' });
}

// Je Klasse: Schüler im Spiel (ohne Game over), wie viele gerade in welchem Meilenstein stehen (MS1 … MS4, 5 = Boss besiegt),
// Schnitt der XP und Lok-Fortschritt in Prozent.
function ueberblick_(snap) {
  const prof = snap.profile || {}, done = snap.done || {}, kl = {};
  Object.keys(prof).forEach(t => {
    const p = prof[t];
    if (!p || !p.klasse || (p.level || 0) === 0) return;
    const bits = done[t] || '';
    const qs = snap.quests.map((q, i) => Object.assign({}, q, { done: bits.charAt(i) === '1' }));
    const c = kontextAusQuests_(qs, p, '');
    const ms = c.bossDefeated ? 5 : c.areas.ms4 ? 4 : c.areas.ms3 ? 3 : c.areas.ms2 ? 2 : 1;
    const k = kl[p.klasse] = kl[p.klasse] || { schueler: 0, ms: [0, 0, 0, 0, 0], xp: 0 };
    k.schueler++; k.ms[ms - 1]++; k.xp += Number(p.xp) || 0;
  });
  const klassen = Object.keys(kl).sort().map(n => {
    const k = kl[n], lok = lokFortschritt_(snap, n);
    return { klasse: n, schueler: k.schueler, ms: k.ms, schnittXp: Math.round(k.xp / k.schueler), lok: lok ? lok.prozent : 0 };
  });
  return { ok: true, at: snap.at || Date.now(), klassen: klassen };
}
