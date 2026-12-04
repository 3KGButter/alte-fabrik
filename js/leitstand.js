// Leitstand: Tafel der Lehrkraft für das Smartboard (nur lesen, nur Gamertags)
// Seiten: Produktionszähler, Hall of Fame, Klassenvergleich, je Klasse eine Rangliste, Levelstufen, Badges.
// Blättert von selbst weiter; Wischen, Pfeile, Tasten oder die Seitenleiste springen gezielt (dann wartet die Automatik länger).
'use strict';
const LEITSTAND = (() => {
  const ANSICHT_MS = 8000;   /* v168: Klassen-Seite: drei Diagramme wechseln seitlich, je 8 s */
  const AUTO_MS = 40000, PAUSE_NACH_HAND_MS = 90000, NEU_LADEN_MS = 5 * 60000;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => Math.round(Number(n) || 0).toLocaleString('de-DE');
  const KL_FARBEN = ['#ffbd5a', '#7fd4c4', '#f08a6a', '#a8b8ff', '#d9a0f0'];
  let D = null, pages = [], idx = 0, timer = 0, t0 = 0, dauer = AUTO_MS, pausiert = false, laden = null, root = null, raf = 0, ladeTimer = 0;
  const BADGE_IMG = {};
  const SVG = d => `<svg viewBox="0 0 16 16" width="1.1em" height="1.1em" aria-hidden="true" shape-rendering="crispEdges" fill="currentColor">${d}</svg>`;
  const ICO = {
    pause: SVG('<rect x="3" y="2" width="4" height="12"/><rect x="9" y="2" width="4" height="12"/>'),
    play: SVG('<rect x="4" y="1" width="1" height="13"/><rect x="5" y="2" width="1" height="11"/><rect x="6" y="3" width="1" height="9"/><rect x="7" y="4" width="1" height="7"/><rect x="8" y="5" width="1" height="5"/><rect x="9" y="6" width="1" height="3"/><rect x="10" y="7" width="1" height="1"/><rect x="3" y="1" width="1" height="13"/>'),   /* v170: spitzes Dreieck */
    daten: SVG('<rect x="3" y="1" width="7" height="2"/><rect x="3" y="1" width="2" height="14"/><rect x="3" y="13" width="10" height="2"/><rect x="11" y="5" width="2" height="10"/><rect x="9" y="3" width="2" height="2"/><rect x="7" y="6" width="2" height="6"/><rect x="5" y="8" width="2" height="2"/><rect x="9" y="8" width="2" height="2"/>'),   /* v170: Blatt mit Pfeil nach oben */
    aus: SVG('<rect x="7" y="1" width="2" height="7"/><rect x="4" y="3" width="2" height="2"/><rect x="10" y="3" width="2" height="2"/><rect x="2" y="5" width="2" height="5"/><rect x="12" y="5" width="2" height="5"/><rect x="3" y="10" width="2" height="2"/><rect x="11" y="10" width="2" height="2"/><rect x="5" y="12" width="6" height="2"/>')
  };

  function badgeBild(id) {
    if (BADGE_IMG[id] !== undefined) return BADGE_IMG[id];
    let url = '';
    try {
      const rows = (window.BADGE_PIX || {})[id];
      if (rows) { const pal = Object.assign({}, ART.PAL, { k: '#2a5ec8', K: '#4d8cf0', '8': '#9a5a22', '9': '#d68e30' }); url = ART.buildSprite(rows, pal).c.toDataURL(); }
    } catch (e) { url = ''; }
    return (BADGE_IMG[id] = url);
  }

  // ---------- Seiten aus den Daten ----------
  function seitenBauen() {
    const p = [{ id: 'zaehler', kurz: 'Zähler', titel: 'Produktionszähler' }, { id: 'top', kurz: 'Top 10', titel: 'Hall of Fame' }, { id: 'vergleich', kurz: 'Klassen', titel: 'Klassen im Vergleich', dauer: 3 * ANSICHT_MS }   /* Gesamt → Schnitt → Gesamt */];
    D.klassen.forEach((k, i) => p.push({ id: 'kl:' + k.klasse, kurz: k.klasse, titel: 'Rangliste ' + k.klasse, kl: i }));
    p.push({ id: 'level', kurz: 'Level', titel: 'Levelstufen' }, { id: 'badges', kurz: 'Badges', titel: 'Verliehene Badges' });
    return p;
  }
  const klFarbe = kl => KL_FARBEN[Math.max(0, D.klassen.findIndex(k => k.klasse === kl)) % KL_FARBEN.length];
  function naechstes(xp) {
    const L = D.levels || []; if (!L.length) return null;
    let i = 0; L.forEach((e, j) => { if (xp >= e.ab) i = j; });
    const cur = L[i], nx = L[i + 1]; if (!nx) return { pct: 1, rest: 0, max: true };
    return { pct: Math.max(0, Math.min(1, (xp - cur.ab) / (nx.ab - cur.ab))), rest: nx.ab - xp };
  }
  const lvTxt = l => (l === 0 || l === '0') ? '†' : esc(l);
  const istGO = l => l === 0 || l === '0' || l === '†';
  const lvSpan = l => istGO(l) ? '<span class="llv lgo" title="Game over">†</span>' : `<span class="llv">Lv ${esc(l)}</span>`;   /* v143: Game over nur als Kreuz */
  const schnitt = k => { const m = k.liste.filter(e => (Number(e.xp) || 0) > 0); return m.length ? Math.round(m.reduce((a, e) => a + (Number(e.xp) || 0), 0) / m.length) : 0; };   /* v143: Schüler mit 0 XP zählen beim Durchschnitt nicht mit */

  function seiteHtml(pg) {
    if (pg.id === 'zaehler') {
      const badges = D.badges.reduce((a, b) => a + b.anzahl, 0);
      const ziffern = fmt(D.gesamtXp).split('').map(c => c === '.' ? '<span class="lpunkt">.</span>' : `<span class="lziff" data-z="${c}">${ziffSVG(c)}</span>`).join('');
      return `<div class="lzaehl"><div class="lzlabel">Ausgeschüttete XP aller Klassen</div><div class="lwerk" style="--z:${fmt(D.gesamtXp).replace(/\./g, '').length + (fmt(D.gesamtXp).split('.').length - 1) * .45}" aria-label="${fmt(D.gesamtXp)} XP">${ziffern}</div>
        <div class="lkacheln"><div class="lkachel"><b>${fmt(D.schueler)}</b><span>Schüler im Werk</span></div><div class="lkachel"><b>${fmt(D.quests)}</b><span>erledigte Quests</span></div><div class="lkachel"><b>${fmt(badges)}</b><span>verliehene Badges</span></div><div class="lkachel"><b>${fmt(D.schueler ? D.gesamtXp / D.schueler : 0)}</b><span>Ø XP pro Schüler</span></div></div></div>`;
    }
    if (pg.id === 'top') {
      return `<ol class="lliste ltop">${D.top.map(e => `<li class="${e.p <= 3 ? 'lp' + e.p : ''}"><span class="lplatz">${e.p}</span><span class="ltag">${esc(e.tag)}</span><span class="lkl" style="--kf:${klFarbe(e.klasse)}">${esc(e.klasse)}</span>${lvSpan(e.level)}<span class="lstufe">${esc(e.stufe)}</span><span class="lxp">${fmt(e.xp)} XP</span></li>`).join('')}</ol>`;
    }
    if (pg.id === 'vergleich') {
      /* v168: oben eine große Fallblatt-Tafel (Gesamt-XP / Durchschnitt XP klappen abwechselnd herunter), darunter in jeder Spalte die Klasse und ihre Lok */
      const G = (window.LOKBILD || {}).gross;
      const lok = k => { const st = k.lok ? k.lok.stufe : 0;
        return `<div class="llok" style="--kf:${klFarbe(k.klasse)}"><div class="llokname">${esc(k.klasse)}</div>
          <div class="llokbild${st >= 5 ? ' fertig' : ''}" role="img" aria-label="Lok der ${esc(k.klasse)}: Stufe ${st} von 5" style="${G && st ? `background-image:url(${G.url});background-size:${(G.n + G.fahrt) * 100}% 100%;background-position:${((st - 1) / (G.n + G.fahrt - 1) * 100).toFixed(3)}% 0;--r0:${(G.n / (G.n + G.fahrt - 1) * 100).toFixed(3)}%;--r1:${((G.n + G.fahrt) / (G.n + G.fahrt - 1) * 100).toFixed(3)}%;--rn:${G.fahrt}` : ''}"></div>
          <div class="lgleis${st >= 5 ? ' faehrt' : ''}"></div><div class="llokpz">${k.lok ? k.lok.prozent : 0} %</div></div>`; };
      return `<div class="lvgl"><div class="lflapwin" aria-live="off">${vglChart(0)}</div><div class="lloks" style="--n:${D.klassen.length}">${D.klassen.map(lok).join('')}</div></div>`;
    }
    if (pg.id.startsWith('kl:')) {
      const k = D.klassen[pg.kl], half = Math.ceil(k.liste.length / 2);
      const zeile = e => { const n = naechstes(e.xp); return `<li class="${e.p <= 3 ? 'lp' + e.p : ''}" data-tag="${esc(e.tag)}"><span class="lplatz">${e.p}</span><span class="ltag">${esc(e.tag)}</span>${lvSpan(e.level)}<span class="lxp">${fmt(e.xp)}</span>${n && !istGO(e.level) ? `<span class="lnext" title="${n.max ? 'höchstes Level' : 'noch ' + fmt(n.rest) + ' XP'}"><i style="width:${(n.pct * 100).toFixed(0)}%"></i></span>` : '<span class="lnext lleerb" aria-hidden="true"></span>'}</li>`; };
      const cols = k.liste.length > 12 ? [k.liste.slice(0, half), k.liste.slice(half)] : [k.liste];
      return `<div class="lklkopf" style="--kf:${klFarbe(k.klasse)}"><span>${fmt(k.anzahl)} Schüler</span><span>${fmt(k.summe)} XP zusammen</span><span title="ohne Schüler mit 0 XP">Ø ${fmt(schnitt(k))} XP</span><span class="lklhint">Balken: Weg bis zum nächsten Level</span></div>
        <div class="lspalten" style="--rows:${Math.max(8, cols[0].length)}">${cols.map(c => `<ol class="lliste lkl" start="${c[0] ? c[0].p : 1}">${c.map(zeile).join('')}</ol>`).join('')}</div>`;
    }
    if (pg.id === 'level' && window.LEIT_TREPPE && D.levels.length) {   /* Entwurf: Levelstufen als Treppe */
      const anz = {}; D.klassen.forEach(k => k.liste.forEach(e => { const l = String(e.level || 0); anz[l] = (anz[l] || 0) + 1; }));
      const L = D.levels, n = L.length;
      return `<div class="ltreppe" style="--n:${n}">${L.map((e, i) => { const key = e.level === '†' ? '0' : String(e.level), a = anz[key] || 0;
        return `<div class="lstufeT" style="--i:${i}"><div class="lsinfo"><b>${esc(e.level)}</b><span class="lsname">${esc(e.stufe) || '<em>noch ohne Namen</em>'}</span><span class="lsxp">${istGO(e.level) ? '' : 'ab '}${fmt(e.ab)} XP</span>${a ? `<span class="lsanz">${a} ${a === 1 ? 'Schüler' : 'Schüler'}</span>` : ''}</div><div class="lsblock"></div></div>`; }).join('')}<canvas class="lkletter" width="20" height="32"></canvas></div>`;
    }
    if (pg.id === 'level') {
      if (!D.levels.length) return '<p class="lleer">Die Leveltabelle wird beim nächsten Abruf aus dem XP-Rechner geladen.</p>';
      const anz = {}; D.klassen.forEach(k => k.liste.forEach(e => { const l = String(e.level || 0); anz[l] = (anz[l] || 0) + 1; }));
      const L = D.levels, half = Math.ceil(L.length / 2);
      const zeile = (e, i) => { const key = e.level === '†' ? '0' : String(e.level); const a = anz[key] || 0; return `<li style="--st:${i}"><span class="lstep">${esc(e.level)}</span><span class="lstufe2">${esc(e.stufe) || '<em>noch ohne Namen</em>'}</span><span class="lab">${istGO(e.level) ? '' : '<span class="lweg">ab </span>'}${fmt(e.ab)} XP</span><span class="lanz${a ? '' : ' null'}">${a ? a + '<span class="lweg"> Schüler</span>' : '–'}</span></li>`; };
      return `<div class="lspalten" style="--rows:${half}">${[L.slice(0, half), L.slice(half)].map((c, j) => `<ol class="lliste llevel">${c.map((e, i) => zeile(e, i + j * half)).join('')}</ol>`).join('')}</div>`;
    }
    if (pg.id === 'badges') {
      return `<div class="lbadges">${D.badges.map(b => { const img = badgeBild(b.id), pct = D.schueler ? b.anzahl / D.schueler : 0; return `<div class="lbadge ${esc(b.color)}">${img ? `<img src="${img}" alt="">` : ''}<div class="lbname">${esc(b.name)}</div><div class="lbzahl">${fmt(b.anzahl)}<small>× verliehen</small></div><div class="lbquote"><i style="width:${(pct * 100).toFixed(0)}%"></i></div></div>`; }).join('')}</div>`;
    }
    return '';
  }

  /* v159: Spielversion aus den Skriptadressen (?v=…), für die Lehrkraft oben rechts unter dem XP-Rechner-Stand */
  const SPIELV = (() => { try { const sc = [...document.scripts].map(x => /[?&]v=(\d+)/.exec(x.src)).find(Boolean); return sc ? sc[1] : ''; } catch (e) { return ''; } })();
  // ---------- Anzeige ----------
  function aufbauen() {
    root = document.createElement('div'); root.id = 'leit'; root.className = 'leit';
    root.innerHTML = `<header class="lhead"><div class="ltitel"><canvas class="emblem" data-emblem width="1" height="1" aria-hidden="true"></canvas><div><div class="lname">Leitstand</div><div class="lsub">Die Alte Fabrik</div></div></div>
      <h1 class="lseite" id="lSeite" aria-live="polite"></h1>
      <div class="lrechts"><button class="lknopf" id="lDaten" aria-label="Mebis-Daten einlesen" aria-haspopup="menu">${ICO.daten}</button>
        <button class="lknopf" id="lPause" aria-label="Automatisch weiterblättern anhalten"></button><button class="lknopf" id="lAus" aria-label="Abmelden">${ICO.aus}</button></div></header>
      <main class="lrahmen"><i class="lglanz" aria-hidden="true"></i><div class="lschirm" id="lSchirm"></div></main>
      <div class="lband" aria-hidden="true"></div>
      <nav class="lnav"><button class="lpfeil" id="lZur" aria-label="Vorherige Tafel">◀</button><span class="lstand" id="lStand"></span><div class="lchips" id="lChips" role="tablist" aria-label="Tafel wählen"></div><button class="lpfeil" id="lVor" aria-label="Nächste Tafel">▶</button></nav>`;
    document.body.appendChild(root);
    try { const E = ART.EMBLEM, c = root.querySelector('[data-emblem]'); if (E && c) { c.width = E.c.width; c.height = E.c.height; c.getContext('2d').drawImage(E.c, 0, 0); } } catch (e) {}
    const $ = id => root.querySelector('#' + id);
    $('lZur').onclick = () => gehe(idx - 1, true); $('lVor').onclick = () => gehe(idx + 1, true);
    $('lPause').onclick = () => { pausiert = !pausiert; SFX.play('click'); knopfPause(); starteTakt(AUTO_MS); };
    $('lChips').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) gehe(Number(b.dataset.i), true); });
    document.addEventListener('keydown', e => { if (!root || root.hidden) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') gehe(idx + 1, true); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') gehe(idx - 1, true); else if (e.key === ' ') { e.preventDefault(); $('lPause').click(); } });
    // Wischen auf der Tafel
    let sx = null, sy = 0; const sch = $('lSchirm');
    sch.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
    sch.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) gehe(idx + (dx < 0 ? 1 : -1), true); });
    sch.addEventListener('pointercancel', () => { sx = null; });
    setInterval(uhr, 1000); uhr();
    try { LEITRAUM.start(root, () => ({ t0, dauer, pausiert, seit: taktNr })); } catch (e) { console.warn('Kontrollraum nicht gezeichnet', e); }
  }
  function knopfPause() { const b = root.querySelector('#lPause'); b.innerHTML = pausiert ? ICO.play : ICO.pause; b.setAttribute('aria-label', pausiert ? 'Automatisch weiterblättern starten' : 'Automatisch weiterblättern anhalten'); b.classList.toggle('an', pausiert); }
  function uhr() {
    if (D && D.stand) { const s = new Date(D.stand); if (!isNaN(s)) root.querySelector('#lStand').textContent = 'XP-Stand ' + s.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ', ' + s.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + (SPIELV ? '\nSpiel v' + SPIELV : ''); }   /* v168: kürzer, damit die Reiter mittig stehen */
  }
  function chips() {
    const box = root.querySelector('#lChips'); setTimeout(() => { const on = box.querySelector('.lchip.on'); if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2; }, 0);   /* schmale Bildschirme: der aktive Reiter rückt in die Mitte der Leiste */
    box.innerHTML = pages.map((p, i) => `<button class="lchip${i === idx ? ' on' : ''}${p.id.startsWith('kl:') ? ' kl' : ''}" data-i="${i}" role="tab" aria-selected="${i === idx}"${p.id.startsWith('kl:') ? ` style="--kf:${klFarbe(p.id.slice(3))}"` : ''}>${esc(p.kurz)}</button>`).join('');
  }
  /* v168: Namen und Stufen, die nicht in ihre Spalte passen, werden kleiner geschrieben statt mit „…“ abgeschnitten (bis 60 %) */
  const textB = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; }, zuBreit = e => getComputedStyle(e).whiteSpace === 'nowrap' ? textB(e) > e.getBoundingClientRect().width - .5 : e.scrollWidth > e.clientWidth + 1;   /* genau messen: scrollWidth rundet */
  function einpassen(sch) {   /* gleiche Schriftgröße für alle Namen einer Liste, damit es ruhig aussieht; höchstens auf 70 % verkleinern */
    const gr = new Map(); (sch || root).querySelectorAll('.ltag, .lstufe, .lstufe2, .llokname, .lbname').forEach(e => { e.style.fontSize = ''; const k = e.closest('ol, .lbadges, .lloks') || e.parentElement; if (!gr.has(k)) gr.set(k, []); gr.get(k).push(e); });
    gr.forEach(L => { const f0 = L.map(e => parseFloat(getComputedStyle(e).fontSize)), sichtbar = L.filter(e => e.clientWidth);
      let f = Math.max(.7, Math.min(1, ...sichtbar.map(e => getComputedStyle(e).whiteSpace === 'nowrap' ? (e.getBoundingClientRect().width - 1) / textB(e) : e.scrollWidth > e.clientWidth + 1 ? .97 : 1)));
      for (let n = 0; n < 12 && f < 1; n++) { L.forEach((e, i) => { e.style.fontSize = (f0[i] * f) + 'px'; }); if (!sichtbar.some(zuBreit) || f <= .7) break; f = Math.max(.7, f - .03); } }); }
  function zeigen(richtung) {
    const pg = pages[idx], sch = root.querySelector('#lSchirm');
    fallblatt(root.querySelector('#lSeite'), pg.titel);
    sch.innerHTML = `<section class="ltafel t-${pg.id.replace(/[^a-z]/g, '')}${richtung ? (richtung > 0 ? ' von-rechts' : ' von-links') : ''}">${seiteHtml(pg)}</section>`;
    chips();
    einpassen(sch);
    if (pg.id === 'zaehler') hochzaehlen(sch);
    if (pg.id === 'level') kletterer(sch);
    clearInterval(slideTimer); if (pg.id === 'vergleich') diagrammWechsel(sch);
  }
  // v168: Klassen-Seite: zwei Diagramme wechseln wie ein großes Fallblatt (obere Hälfte klappt herunter, dann fällt die neue untere Hälfte)
  let slideTimer = 0;
  const VGL = [['Gesamt-XP je Klasse', k => k.summe], ['Ø XP pro Schüler', k => schnitt(k)]];
  function vglChart(v) {
    const [titel, wert] = VGL[v], max = Math.max(1, ...D.klassen.map(wert));
    return `<figure class="lchart"><figcaption>${titel}</figcaption><div class="lbars">${D.klassen.map(k => `<div class="lbarcol"><span class="lbarval">${fmt(wert(k))}</span><div class="lbar" style="--h:${(wert(k) / max * 100).toFixed(1)}%;--kf:${klFarbe(k.klasse)}"></div></div>`).join('')}</div></figure>`;
  }
  // Falz der Tafel genau in eine dunkle Fuge der Balkenstreifen legen (Streifen: 14 px Farbe, 3 px Fuge, von unten gezählt)
  function mitte(win) { const b = win.querySelector('.lbar'); if (!b) return; const r = win.getBoundingClientRect(), base = b.getBoundingClientRect().bottom - r.top;
    const k = Math.round((base - r.height / 2 - 15.5) / 17), y = base - 15.5 - 17 * k; if (y > 0 && y < r.height) win.style.setProperty('--mitte', (y - win.clientTop).toFixed(1) + 'px'); }   /* bezogen auf die Innenkante (ohne Rahmen) */
  window.addEventListener('resize', () => { const w = root && root.querySelector('.lflapwin'); if (w) mitte(w); });
  function diagrammWechsel(sch) {
    const win = sch.querySelector('.lflapwin'); if (!win) return; let v = 0;
    mitte(win); requestAnimationFrame(() => mitte(win));
    const ruhig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    slideTimer = setInterval(() => {
      const alt = vglChart(v); v = (v + 1) % VGL.length; const neu = vglChart(v);
      if (ruhig || !win.animate) { win.innerHTML = neu; return; }
      mitte(win);
      win.innerHTML = `<div class="lfl oben">${neu}</div><div class="lfl unten">${alt}</div><div class="lfl oben klappe a">${alt}</div><div class="lfl unten klappe b">${neu}</div>`;
      const a = win.querySelector('.klappe.a'), b = win.querySelector('.klappe.b');
      SFX.play('page', { vol: .35 });
      a.animate([{ transform: 'rotateX(0deg)', filter: 'brightness(1)' }, { transform: 'rotateX(-90deg)', filter: 'brightness(.55)' }], { duration: 320, easing: 'ease-in', fill: 'forwards' });
      b.animate([{ transform: 'rotateX(90deg)', filter: 'brightness(1.35)' }, { transform: 'rotateX(0deg)', filter: 'brightness(1)' }], { duration: 380, delay: 320, easing: 'cubic-bezier(.3,1.6,.6,1)', fill: 'forwards' })
        .onfinish = () => { if (win.isConnected) win.innerHTML = neu; };
    }, ANSICHT_MS);
  }
  // Überschrift als Fallblattanzeige wie am Bahnhof (v164): immer gleich viele, gleich große Blätter (so viele, wie der längste Titel braucht).
  // Der Titel steht mittig, übrige Blätter bleiben leer. Beim Wechsel klappt jedes Blatt der Reihe nach durchs Alphabet bis zu seinem Zeichen.
  const ZEICHEN = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜabcdefghijklmnopqrstuvwxyzäöüß0123456789';
  let fallTimer = 0, fbN = 0;
  function passen(el) { const head = el.parentElement; if (!head || !fbN) return; el.style.fontSize = '';
    const drei = getComputedStyle(head).gridTemplateColumns.split(' ').length === 3, re = head.querySelector('.lrechts'), li = head.querySelector('.ltitel');
    const frei = drei ? head.clientWidth - 2 * Math.max(re.scrollWidth, li.scrollWidth) - 2 * 12 - 8 : head.clientWidth - 8;
    const gr = parseFloat(getComputedStyle(el).fontSize), noetig = fbN * 1.0 * gr;
    if (noetig > frei && frei > 0) el.style.fontSize = Math.max(9, gr * frei / noetig) + 'px'; }
  window.addEventListener('resize', () => { const el = root && root.querySelector('#lSeite'); if (el) passen(el); if (root) einpassen(root.querySelector('#lSchirm')); });
  function fallblatt(el, text) {
    el.setAttribute('aria-label', text); clearInterval(fallTimer);
    const N = Math.max(...pages.map(p => p.titel.length), text.length);
    if (N !== fbN || el.children.length !== N) { fbN = N; el.innerHTML = '<span class="lfb" aria-hidden="true"> </span>'.repeat(N); passen(el); }
    const links = Math.floor((N - text.length) / 2), ziel = (' '.repeat(links) + text).padEnd(N).split('');
    const bl = Array.from(el.children), ruhig = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const setz = (b, z) => { b.textContent = z; b.classList.toggle('leer', z === ' '); if (!ruhig) { b.classList.remove('klapp'); void b.offsetWidth; b.classList.add('klapp'); } };
    // Weg je Blatt: alle Zeichen zwischen dem alten und dem neuen (höchstens die letzten 10, damit es nicht zu lange dauert)
    const wege = bl.map((b, i) => { const von = ZEICHEN.indexOf(b.textContent), nach = ZEICHEN.indexOf(ziel[i]);
      if (ruhig) return b.textContent === ziel[i] ? [] : [ziel[i]];
      const zuf = n => Array.from({ length: n }, () => ZEICHEN[1 + Math.floor(Math.random() * (ZEICHEN.length - 1))]);   /* v172: jedes Blatt klappt mindestens ein paar Mal, auch wenn das Zeichen gleich bleibt */
      if (b.textContent === ziel[i]) return ziel[i] === ' ' ? zuf(2).concat(' ') : zuf(3).concat(ziel[i]); if (von < 0 || nach < 0) return zuf(3).concat(ziel[i]);
      const w = []; for (let k = (von + 1) % ZEICHEN.length; ; k = (k + 1) % ZEICHEN.length) { w.push(ZEICHEN[k]); if (k === nach) break; } const r = w.slice(-10); return r.length < 4 ? zuf(4 - r.length).concat(r) : r; });
    let schritt = 0;
    const tick = () => { let fertig = true;
      wege.forEach((w, i) => { const s = schritt - Math.floor(i / 2); if (s >= 0 && s < w.length) setz(bl[i], w[s]); if (s < w.length - 1) fertig = false; });
      schritt++; if (fertig) clearInterval(fallTimer); };
    tick(); if (!ruhig) fallTimer = setInterval(tick, 55); else while (wege.some((w, i) => schritt - Math.floor(i / 2) < w.length)) tick();
  }
  // Kleine Figur steigt die Treppe hinauf, winkt oben und beginnt von vorn
  let kletterRaf = 0;
  function kletterer(sch) {
    const cv = sch.querySelector('.lkletter'), tr = sch.querySelector('.ltreppe'); cancelAnimationFrame(kletterRaf); if (!cv || !tr) return;
    const blocks = Array.from(tr.querySelectorAll('.lsblock')), g = cv.getContext('2d'), W = WORKERS.set('small', 2), t0 = performance.now();
    const step = now => {
      if (!cv.isConnected) return;
      const t = Math.max(0, (now - t0) / 1000), proStufe = 1.1, n = blocks.length, zyk = n * proStufe + 3, u = t % zyk, i = Math.min(n - 1, Math.floor(u / proStufe)), q = Math.min(1, (u - i * proStufe) / proStufe);
      const tb = tr.getBoundingClientRect(), b0 = blocks[i].getBoundingClientRect(), b1 = blocks[Math.min(n - 1, i + 1)].getBoundingClientRect();
      const oben = u >= n * proStufe - .2, k = tb.width / 600 * 1.0, sc = Math.max(2, Math.round(tb.height / 240)); tr.style.setProperty('--kh', (30 * sc + 6) + 'px');
      cv.style.width = 20 * sc + 'px'; cv.style.height = 32 * sc + 'px';
      const gehQ = Math.min(1, q / .7), hop = q > .7 ? Math.sin((q - .7) / .3 * Math.PI) * 6 : 0;
      const x = oben ? b0.left + b0.width / 2 : b0.left + b0.width * .3 + (q > .7 ? (b1.left - b0.left) * (q - .7) / .3 : b0.width * .4 * gehQ);
      const y = oben ? b0.top : (q > .7 ? b0.top + (b1.top - b0.top) * (q - .7) / .3 : b0.top) - hop * sc;
      cv.style.left = (x - tb.left - 10 * sc) + 'px'; cv.style.top = (y - tb.top - 31 * sc) + 'px';
      g.clearRect(0, 0, 20, 32);
      const fr = oben ? (W.wave || W.idle)[Math.floor(t * 3) % 2] : W.walk[Math.floor(t * 8) % W.walk.length];
      WORKERS.put(g, fr, 10, 30, false);
      kletterRaf = requestAnimationFrame(step);
    };
    kletterRaf = requestAnimationFrame(step);
  }
  /* v172: Zählwerk-Ziffern als eigene Pixelbilder (6×9, Striche überall 2 Pixel dick). Die Schrift hatte bei krummen Größen dünnere 2 und 5. */
  const ZF = { 0: [' #### ', '##  ##', '##  ##', '##  ##', '##  ##', '##  ##', '##  ##', '##  ##', ' #### '], 1: ['  ##  ', ' ###  ', '####  ', '  ##  ', '  ##  ', '  ##  ', '  ##  ', '  ##  ', '######'],
    2: [' #### ', '##  ##', '    ##', '    ##', '   ## ', '  ##  ', ' ##   ', '##    ', '######'], 3: [' #### ', '##  ##', '    ##', '    ##', '  ### ', '    ##', '    ##', '##  ##', ' #### '],
    4: ['##  ##', '##  ##', '##  ##', '##  ##', '######', '    ##', '    ##', '    ##', '    ##'], 5: ['######', '##    ', '##    ', '##### ', '    ##', '    ##', '    ##', '##  ##', ' #### '],
    6: [' #### ', '##    ', '##    ', '##### ', '##  ##', '##  ##', '##  ##', '##  ##', ' #### '], 7: ['######', '    ##', '    ##', '   ## ', '   ## ', '  ##  ', '  ##  ', '  ##  ', '  ##  '],
    8: [' #### ', '##  ##', '##  ##', '##  ##', ' #### ', '##  ##', '##  ##', '##  ##', ' #### '], 9: [' #### ', '##  ##', '##  ##', '##  ##', ' #####', '    ##', '    ##', '    ##', ' #### '] };
  const ZFC = {}; function ziffSVG(c) { if (ZFC[c]) return ZFC[c]; const z = ZF[c]; if (!z) return esc(c); let r = '';
    z.forEach((row, y) => { for (let x = 0; x < 6; x++) if (row[x] === '#') { let w = 1; while (row[x + w] === '#') w++; r += `<rect x="${x}" y="${y}" width="${w}" height="1"/>`; x += w - 1; } });
    return (ZFC[c] = `<svg class="lzsvg" viewBox="0 0 6 9" aria-hidden="true">${r}</svg><span class="sr">${c}</span>`); }
  function hochzaehlen(sch) {   // Zählwerk rollt einmal hoch
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ziff = Array.from(sch.querySelectorAll('.lziff')); if (!ziff.length) return;
    const ziel = ziff.map(z => z.dataset.z), start = performance.now(), zs = (z, c) => { if (z.dataset.a !== c) { z.dataset.a = c; z.innerHTML = ziffSVG(c); } };
    cancelAnimationFrame(raf);
    const step = now => { const t = Math.min(1, (now - start) / 1400); ziff.forEach((z, i) => { const fertig = t >= (i + 1) / ziff.length * .9 + .1 * (i / ziff.length); zs(z, fertig || t >= 1 ? ziel[i] : String(Math.floor(Math.random() * 10))); }); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function gehe(i, hand) {
    const n = pages.length, alt = idx; idx = ((i % n) + n) % n;
    if (hand) SFX.play('page', { vol: .7 });
    zeigen(hand ? (i < alt && !(alt === n - 1 && idx === 0) ? -1 : 1) : 1);
    starteTakt(hand ? PAUSE_NACH_HAND_MS : AUTO_MS);
  }
  let taktNr = 0;
  function starteTakt(ms) {
    clearTimeout(timer); if (ms === AUTO_MS && pages[idx] && pages[idx].dauer) ms = pages[idx].dauer; dauer = ms; t0 = performance.now(); taktNr++;
    if (!pausiert) timer = setTimeout(() => gehe(idx + 1, false), ms);
  }
  async function neuLaden() {
    try { const r = await laden(); if (r && r.ok && r.leitstand) { const id = pages[idx] && pages[idx].id; D = r.leitstand; pages = seitenBauen(); const j = pages.findIndex(p => p.id === id); idx = j >= 0 ? j : 0; zeigen(0); uhr(); } } catch (e) { console.warn('Leitstand: neu laden fehlgeschlagen', e); }
  }

  function start(daten, ladeFn, abmelden, gleichNeu) {
    D = daten; laden = ladeFn; pages = seitenBauen(); idx = 0;
    document.documentElement.classList.add('leitmodus');
    if (!root) aufbauen();
    root.querySelector('#lAus').onclick = () => { if (confirmAus()) abmelden(); };
    /* v170: Statt der Uhr (zeigt das Gerät selbst) ein Knopf für Mebis-Daten: Export einlesen und Klassen einlesen */
    const dk = root.querySelector('#lDaten');
    if (typeof MEBIS !== 'undefined' && window.LEIT_API && window.crypto && crypto.subtle) {
      root.addEventListener('click', e => { const li = e.target.closest('.ltafel li[data-tag]'); if (li && !e.target.closest('.lmodal')) { SFX.play('click'); MEBIS.schueler(li.dataset.tag, D); } });   /* v173: Schüler antippen: Boss, Game over, Badges von Hand */
      window.LEIT_DATEN = () => D; window.LEIT_KLASSE = () => { const id = pages[idx] && pages[idx].id; return id && id.indexOf('kl:') === 0 ? id.slice(3) : ''; };   /* v175: für „Klasse bearbeiten“ */
      MEBIS.an(root, window.LEIT_API, r => { if (r && r.leitstand) { const id = pages[idx] && pages[idx].id; D = r.leitstand; pages = seitenBauen(); const j = pages.findIndex(p => p.id === id); idx = j >= 0 ? j : 0; zeigen(0); uhr(); } });
      dk.onclick = () => { SFX.play('click'); ausBereit = 0; const a = root.querySelector('#lAus'); a.classList.remove('warn'); a.setAttribute('aria-label', 'Abmelden'); MEBIS.menue(dk); };
    } else dk.hidden = true;
    knopfPause(); zeigen(0); uhr(); starteTakt(AUTO_MS);
    clearInterval(ladeTimer); ladeTimer = setInterval(() => { if (!document.hidden) neuLaden(); }, NEU_LADEN_MS);
    if (gleichNeu) neuLaden();   /* v161: Start mit gespeicherten Zahlen, frische kommen sofort hinterher */
  }
  // Abmelden mit zweitem Tippen bestätigen (kein Browser-Dialog)
  let ausBereit = 0;
  function confirmAus() {
    const b = root.querySelector('#lAus');
    if (Date.now() - ausBereit < 3000) return true;
    { const m = document.querySelector('.lmenue'); if (m) m.remove(); }   /* v172: nur ein Schild auf einmal */
    ausBereit = Date.now(); b.classList.add('warn'); b.setAttribute('aria-label', 'Nochmal tippen zum Abmelden');   /* v143: Knopf bleibt gleich groß, der Hinweis hängt als Schild darunter */
    setTimeout(() => { b.classList.remove('warn'); b.setAttribute('aria-label', 'Abmelden'); }, 3000);
    return false;
  }
  return { start };
})();
