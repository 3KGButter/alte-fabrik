/* v170: Mebis-Daten im Leitstand einlesen (nur Lehrkraft).
   - „Mebis-Export einlesen“: CSV aus Mebis (Bericht „Aktivitätsabschluss“) → Namen werden auf diesem Gerät zu Gamertags → XP-Rechner.
   - „Klassen einlesen“: einmal im Schuljahr den Mebis Umwandler (Blatt „Zuordnung“) oder eine CSV (Klasse, Name, Gamertag).
   Datenschutz: Namen verlassen das Gerät nicht. Zum Server gehen nur Fingerabdrücke (HMAC-SHA-256 aus Name und Schlüsselwort),
   Gamertags und die Häkchen. Das Schlüsselwort kennt nur die Lehrkraft; es bleibt in diesem Browser gespeichert. */
const MEBIS = (() => {
  /* v186: Mebis-Knopf (Lesezeichen in Mebis) bringt den Bericht „Aktivitätsabschluss“ im #-Teil der Adresse mit.
     Der #-Teil geht nie an einen Server (auch nicht an GitHub); er wird sofort aus der Adresse und dem Verlauf entfernt. */
  let WARTET = null, wartetFertig = null;
  (() => { try { const h = location.hash; if (h.indexOf('#mebis=') !== 0) return; history.replaceState(null, '', location.pathname + location.search);
      const d = decodeURIComponent(h.slice(7)), roh = atob(d.slice(1)), bytes = Uint8Array.from(roh, c => c.charCodeAt(0));
      WARTET = d[0] === 'z' ? new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : Promise.resolve(new TextDecoder().decode(bytes));
      WARTET.catch(() => {}); } catch (e) { WARTET = Promise.reject(e); WARTET.catch(() => {}); } })();
  const KEY = 'altefabrik_mebisWort', enc = new TextEncoder();
  const norm = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let api = null, nachImport = null, wurzel = null;

  /* ---------- Fingerabdrücke ---------- */
  async function hmac(wort, text) {
    const k = await crypto.subtle.importKey('raw', enc.encode(wort.trim()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(text)));
    return [...b.slice(0, 16)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const finger = (wort, name) => hmac(wort, 'name:' + norm(name));
  const pruefwert = wort => hmac(wort, 'pruef:alte-fabrik');
  const wortGemerkt = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const wortMerken = w => { try { localStorage.setItem(KEY, w); } catch (e) {} };

  /* ---------- CSV ---------- */
  function csv(text) {
    text = text.replace(/^﻿/, '');
    const erste = text.split(/\r?\n/, 1)[0], tr = [',', ';', '\t'].sort((a, b) => erste.split(b).length - erste.split(a).length)[0];
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) { const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
      if (c === '"') q = true; else if (c === tr) { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim()));
  }

  /* ---------- kleine XLSX-Lesehilfe (ZIP + XML, nur das Nötigste) ---------- */
  async function zipDateien(buf) {
    const d = new DataView(buf), u8 = new Uint8Array(buf); let e = buf.byteLength - 22;
    while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Keine Excel-Datei');
    const n = d.getUint16(e + 10, true); let p = d.getUint32(e + 16, true); const out = {};
    for (let i = 0; i < n; i++) {
      const art = d.getUint16(p + 10, true), gr = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), kl = d.getUint16(p + 32, true), off = d.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + kl;
      out[name] = async () => { const start = off + 30 + d.getUint16(off + 26, true) + d.getUint16(off + 28, true), roh = u8.subarray(start, start + gr);
        if (art === 0) return new TextDecoder().decode(roh);
        const s = new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return new Response(s).text(); };
    }
    return out;
  }
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  async function xlsxBlatt(buf, gesucht) {
    const z = await zipDateien(buf), wb = xml(await z['xl/workbook.xml']()), rels = xml(await z['xl/_rels/workbook.xml.rels']());
    const blaetter = [...wb.getElementsByTagName('sheet')], bl = blaetter.find(b => gesucht.test(b.getAttribute('name')));
    if (!bl) return null;
    const rid = bl.getAttribute('r:id') || bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const ziel = [...rels.getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === rid).getAttribute('Target').replace(/^\/?(xl\/)?/, '');
    const ss = z['xl/sharedStrings.xml'] ? [...xml(await z['xl/sharedStrings.xml']()).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
    const sh = xml(await z['xl/' + ziel]()), zellen = {};
    for (const c of sh.getElementsByTagName('c')) {
      const ref = c.getAttribute('r'), t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0];
      let w = t === 'inlineStr' ? [...c.getElementsByTagName('t')].map(x => x.textContent).join('') : v ? v.textContent : '';
      if (t === 's') w = ss[Number(w)] || '';
      zellen[ref] = w;
    }
    return zellen;
  }

  /* ---------- Oberfläche ---------- */
  function dialog(html) {
    schliessen(); const d = document.createElement('div'); d.className = 'lmodal'; d.innerHTML = `<div class="lmodalbox" role="dialog" aria-modal="true">${html}</div>`;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-zu]')) schliessen(); });
    document.body.appendChild(d); const f = d.querySelector('input:not([type=checkbox]), button.gold'); if (f) setTimeout(() => f.focus(), 50); return d;
  }
  function schliessen() { const d = document.querySelector('.lmodal'); if (d) d.remove(); }
  const meldung = (titel, text) => dialog(`<h3>${titel}</h3><p>${text}</p><div class="lmbtns"><button class="lmbtn gold" data-zu>OK</button></div>`);
  const warten = text => dialog(`<h3>Einen Moment …</h3><p>${text}</p>`);
  /* Safari auf iPad/iPhone meldet die Auswahl nur, wenn das Datei-Feld im Dokument hängt; daher kurz einhängen und danach entfernen */
  function datei(accept) { return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
    i.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'; document.body.appendChild(i);
    let fertig = false; const ende = f => { if (fertig) return; fertig = true; i.remove(); res(f); };
    i.addEventListener('change', () => ende(i.files && i.files[0] || null)); i.addEventListener('input', () => ende(i.files && i.files[0] || null)); i.addEventListener('cancel', () => ende(null));
    i.click(); }); }

  async function wortFragen(info, neu) {
    return new Promise(res => {
      const d = dialog(neu
        ? `<h3>Schlüsselwort festlegen</h3><p>Nur damit werden aus Namen Fingerabdrücke. Es wird nirgends hochgeladen, merk es dir gut (z. B. einen kurzen Satz). Auf einem anderen Gerät fragt der Leitstand einmal danach.</p>
           <input class="lminput" type="password" id="mW1" placeholder="Schlüsselwort" autocomplete="off"><input class="lminput" type="password" id="mW2" placeholder="noch einmal" autocomplete="off"><p class="lmfehl" id="mF"></p>
           <div class="lmbtns"><button class="lmbtn" data-zu>Abbrechen</button><button class="lmbtn gold" id="mOk">Weiter</button></div>`
        : `<h3>Schlüsselwort</h3><p>Dieses Gerät kennt dein Schlüsselwort noch nicht. Bitte einmal eingeben, danach merkt es sich der Leitstand hier.</p>
           <input class="lminput" type="password" id="mW1" placeholder="Schlüsselwort" autocomplete="off"><p class="lmfehl" id="mF"></p>
           <div class="lmbtns"><button class="lmbtn" data-zu>Abbrechen</button><button class="lmbtn gold" id="mOk">Weiter</button></div>`);
      d.addEventListener('click', e => { if (e.target.closest('[data-zu]')) res(null); });
      const ok = async () => { const w = d.querySelector('#mW1').value.trim(), f = d.querySelector('#mF');
        if (w.length < 6) { f.textContent = 'Bitte mindestens 6 Zeichen.'; return; }
        if (neu && w !== d.querySelector('#mW2').value.trim()) { f.textContent = 'Die beiden Eingaben sind verschieden.'; return; }
        if (!neu && info.pruef && await pruefwert(w) !== info.pruef) { f.textContent = 'Das Schlüsselwort stimmt nicht.'; return; }
        wortMerken(w); res(w); };
      d.querySelector('#mOk').onclick = ok; d.querySelectorAll('input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') ok(); });
    });
  }

  /* ---------- Mebis-Export einlesen ---------- */
  async function exportEinlesen(text) {
    let f = null; if (text === undefined) { f = await datei('.csv,text/csv,text/comma-separated-values'); if (!f) return; }
    warten(f ? 'Datei wird gelesen …' : 'Bericht aus Mebis wird gelesen …');
    let rows; try { rows = csv(f ? await f.text() : await text); } catch (e) { return meldung('Datei nicht lesbar', 'Bitte den Bericht „Aktivitätsabschluss“ in Mebis als CSV herunterladen.'); }
    if (rows.length < 2 || !/mail/i.test(rows[0][1] || '')) return meldung('Unerwartete Datei', 'Das sieht nicht wie der Mebis-Bericht „Aktivitätsabschluss“ aus (Spalte B sollte „E-Mail-Adresse“ heißen).');
    const info = await api({ action: 'mebisInfo' }); if (!info || !info.ok) return meldung('Keine Verbindung', (info && info.error) || 'Der Server antwortet nicht.');
    if (!info.liste.length) return meldung('Noch keine Klassen', 'Bitte zuerst einmal „Klassen einlesen“ (Schuljahresbeginn).');
    let wort = wortGemerkt(); if (wort && await pruefwert(wort) !== info.pruef) wort = '';
    if (!wort) { wort = await wortFragen(info, false); if (!wort) return; }
    warten('Namen werden auf diesem Gerät zugeordnet …');
    const karte = {}; info.liste.forEach(e => { karte[e.f] = e; });
    const daten = [];
    for (const r of rows.slice(1)) { const fp = await finger(wort, r[0]); daten.push({ r, fp, e: karte[fp] }); }
    const fehlend = daten.filter(x => !x.e), tags = [...new Set(info.liste.map(e => e.t))].sort();
    zusammenfassung(daten, fehlend, tags, rows[0], info, wort);
  }
  function zusammenfassung(daten, fehlend, tags, kopf, info, wort) {
    const ok = daten.length - fehlend.length;
    const d = dialog(`<h3>Mebis-Export</h3><p><b>${ok}</b> von ${daten.length} Zeilen zugeordnet.</p>
      ${fehlend.length ? `<p>Unbekannt (nur hier auf dem Gerät sichtbar). Gamertag eintragen oder leer lassen, z. B. bei Lehrkräften:</p>
        <div class="lmliste">${fehlend.map((x, i) => `<label class="lmzeile"><span>${esc(x.r[0] || '(ohne Namen)')}</span><input class="lminput" list="mTags" data-i="${i}" placeholder="Gamertag" autocomplete="off"></label>`).join('')}</div>
        <datalist id="mTags">${tags.map(t => `<option value="${esc(t)}">`).join('')}</datalist>` : ''}
      <p class="lmklein">An Google gehen nur Gamertags und Häkchen, keine Namen und keine E-Mail-Adressen.</p><p class="lmfehl" id="mF"></p>
      <div class="lmbtns"><button class="lmbtn" data-zu>Abbrechen</button><button class="lmbtn gold" id="mOk">In den XP-Rechner übernehmen</button></div>`);
    d.querySelector('#mOk').onclick = async () => {
      const neu = [];
      d.querySelectorAll('input[data-i]').forEach(i => { const t = i.value.trim(), x = fehlend[Number(i.dataset.i)]; if (t) { const k = (info.liste.find(e => e.t.toLowerCase() === t.toLowerCase()) || {}); x.e = { t: k.t || t, k: k.k || '' }; neu.push({ f: x.fp, t: x.e.t, k: x.e.k }); } });
      const zeilen = [kopf.map(v => v)].concat(daten.map(x => { const z = x.r.slice(); z[0] = x.e ? x.e.t : 'nicht zugeordnet'; z[1] = ''; return z; }));
      warten('Wird in den XP-Rechner geschrieben …');
      if (neu.length) { const r = await api({ action: 'mebisKlassen', ergaenzen: true, pruef: info.pruef, liste: neu }); if (!r || !r.ok) return meldung('Nicht gespeichert', esc((r && r.error) || 'Keine Verbindung.')); }
      const r = await api({ action: 'mebisImport', zeilen });
      if (!r || !r.ok) return meldung('Nicht übernommen', esc((r && r.error) || 'Keine Verbindung.'));
      if (nachImport) nachImport(r);
      meldung('Fertig', `Fortschritt von ${r.zeilen} Schülern ist eingelesen.${neu.length ? ' ' + neu.length + ' neue Zuordnung' + (neu.length > 1 ? 'en' : '') + ' gespeichert.' : ''}${r.mock ? '<br><span class="lmklein">Vorschau: nichts wurde an Google geschickt.</span>' : ''}`);
    };
  }

  /* ---------- Klassen einlesen ---------- */
  async function klassenEinlesen() {
    const f = await datei('.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv'); if (!f) return;
    warten('Klassenliste wird gelesen …');
    let liste = [];
    try {
      if (/\.csv$/i.test(f.name)) {
        const rows = csv(await f.text()), k = rows[0].map(norm), iK = k.findIndex(x => /klasse/.test(x)), iN = k.findIndex(x => /name/.test(x)), iT = k.findIndex(x => /gamertag/.test(x));
        if (iN < 0 || iT < 0) throw new Error('Spalten');
        rows.slice(1).forEach(r => { if (r[iN] && r[iT]) liste.push({ name: r[iN], t: r[iT].trim(), k: iK >= 0 ? r[iK].trim() : '' }); });
      } else {
        const z = await xlsxBlatt(await f.arrayBuffer(), /^zuordnung$/i); if (!z) throw new Error('Blatt');
        let block = -1, platz = 0;
        for (let r = 1; r <= 400; r++) {
          if (/^klasse\s*:/i.test(z['A' + r] || '')) { block++; platz = -1; continue; }   // Kopf eines Klassenblocks
          if (/^vorname$/i.test(z['A' + r] || '')) { platz = 0; continue; }
          if (block < 0 || platz < 0) continue;
          const name = (z['D' + r] || '').trim(), t = (z['E' + r] || '').trim();
          if (name && t) liste.push({ name, t, k: (z['C' + r] || '').trim(), b: block, j: platz });
          platz++;
        }
      }
    } catch (e) { return meldung('Datei nicht lesbar', 'Bitte den Mebis Umwandler (.xlsx mit Blatt „Zuordnung“) oder eine CSV mit den Spalten Klasse, Name, Gamertag wählen.'); }
    if (!liste.length) return meldung('Keine Schüler gefunden', 'In der Datei stehen keine Namen mit Gamertag.');
    const doppelt = liste.map(x => x.t.toLowerCase()).filter((t, i, a) => a.indexOf(t) !== i);
    if (doppelt.length) return meldung('Gamertag doppelt', 'Bitte zuerst in der Datei ändern: ' + esc([...new Set(doppelt)].join(', ')));
    const klassen = [...new Set(liste.map(x => x.k).filter(Boolean))];
    const info = await api({ action: 'mebisInfo' }); if (!info || !info.ok) return meldung('Keine Verbindung', (info && info.error) || 'Der Server antwortet nicht.');
    const d = dialog(`<h3>Klassen einlesen</h3><p><b>${liste.length}</b> Schüler in ${klassen.length} Klasse${klassen.length === 1 ? '' : 'n'} (${esc(klassen.join(', '))}).</p>
      ${info.liste.length ? `<p class="lmwarn">Die bisherige Zuordnung (${info.liste.length} Schüler) wird ersetzt.</p>` : ''}
      ${liste.some(x => x.b !== undefined) ? `<label class="lmcheck"><input type="checkbox" id="mXp"><span><b>Nur zu Schuljahresbeginn:</b> Klassen und Gamertags auch in den XP-Rechner schreiben und Zugänge mit PIN anlegen</span></label>` : ''}
      <div class="lmbtns"><button class="lmbtn" data-zu>Abbrechen</button><button class="lmbtn gold" id="mOk">Weiter</button></div>`);
    d.querySelector('#mOk').onclick = async () => {
      const xp = !!(d.querySelector('#mXp') || {}).checked;
      if (xp && !confirm('Die Klassenblöcke im XP-Rechner (Klasse und Gamertag) werden neu geschrieben. Nur zu Beginn des Schuljahres. Fortfahren?')) return;
      const wort = await wortFragen(info, true); if (!wort) return;
      warten('Fingerabdrücke werden auf diesem Gerät berechnet …');
      const out = []; for (const x of liste) out.push({ f: await finger(wort, x.name), t: x.t, k: x.k, b: x.b, j: x.j });
      const r = await api({ action: 'mebisKlassen', pruef: await pruefwert(wort), liste: out, xpRechner: xp });
      if (!r || !r.ok) return meldung('Nicht gespeichert', esc((r && r.error) || 'Keine Verbindung.'));
      meldung('Klassen gespeichert', `${r.anzahl} Schüler zugeordnet. Ab jetzt reicht „Mebis-Export einlesen“.${xp ? `<br>XP-Rechner: ${r.xp} Gamertags eingetragen, ${r.neu} neue Zugänge.` : ''}${r.mock ? '<br><span class="lmklein">Vorschau: nichts wurde an Google geschickt.</span>' : ''}`);
    };
  }


  /* ---------- v173: Spielregeln, XP-Berechnung, Schüler von Hand ---------- */
  const BADGE_TXT = b => b.krit || (b.hq ? 'alle Hauptquests in ' + b.hq.join(', ') : b.all ? 'alle Quests in ' + b.all.join(', ') : b.mecha ? 'Riesen-Mecha fertig gebaut (im Spiel)' : '');
  function spielregeln() {
    const Q = QUESTBUCH.quests, ms = [...new Set(Q.map(q => q.ms))];
    const summe = Q.reduce((a, q) => a + q.xp, 0);
    const teile = ms.map(m => { const l = Q.filter(q => q.ms === m), s = l.reduce((a, q) => a + q.xp, 0);
      return `<tr class="lrms"><th colspan="3">${esc(m)}</th><th class="lrz">${s}</th></tr>` + l.map(q => `<tr><td>${esc(q.k)}</td><td>${esc(q.n)}</td><td>${q.hq ? '<b class="lrhq">Haupt</b>' : 'Neben'}</td><td class="lrz">${q.xp}</td></tr>`).join(''); }).join('');
    const lv = QUESTBUCH.levels.map(e => `<tr><td>${esc(e.level)}</td><td>${esc(e.stufe)}</td><td class="lrz">ab ${e.ab}</td></tr>`).join('');
    const bd = REGELN.badges.map(b => `<tr><td><i class="lrb ${b.color}"></i>${esc(b.name)}</td><td>${esc(BADGE_TXT(b))}</td></tr>`).join('');
    dialog(`<h3>Spielregeln</h3>
      <p>Alle Quests mit XP. Änderungen bitte über Claude, dann neu bereitstellen.</p>
      <div class="lrtab"><table><thead><tr><th>Kürzel</th><th>Aktivität in Mebis</th><th>Art</th><th class="lrz">XP</th></tr></thead><tbody>${teile}
      <tr class="lrms"><th colspan="3">${esc(QUESTBUCH.boss.n)} (von Hand)</th><th class="lrz">${QUESTBUCH.boss.xp}</th></tr>
      <tr class="lrsum"><th colspan="3">Höchstens möglich</th><th class="lrz">${summe + QUESTBUCH.boss.xp}</th></tr></tbody></table></div>
      <h4>Level</h4><div class="lrtab"><table><thead><tr><th>Level</th><th>Stufe</th><th class="lrz">XP</th></tr></thead><tbody>${lv}</tbody></table></div>
      <p class="lrklein">Game over (von Hand) setzt die XP auf 0.</p>
      <h4>Badges</h4><div class="lrtab"><table><tbody>${bd}</tbody></table></div>
      <div class="lmbtns"><button class="lmbtn gold" data-zu>Schließen</button></div>`);
  }
  async function xpBerechnung() {
    warten('Ich vergleiche den XP-Rechner mit der Rechnung im Code …');
    const r = await api({ action: 'mebisVergleich' }); if (!r || !r.ok) return meldung('Keine Verbindung', esc((r && r.error) || 'Der Server antwortet nicht.'));
    const n = r.abweichungen.length + r.mehr, code = r.quelle === 'code', vs = code ? [] : (r.vorschlag || []);   /* v177: nach dem Umschalten gelten nur noch die Haken im Leitstand */
    const liste = n ? `<div class="lrtab"><table><thead><tr><th>Gamertag</th><th>XP-Rechner</th><th>Code</th><th>Grund</th></tr></thead><tbody>${r.abweichungen.map(a => `<tr><td>${esc(a.tag)}</td><td>${esc(a.rechner)}</td><td>${esc(a.code)}</td><td>${esc(a.grund || '')}</td></tr>`).join('')}</tbody></table></div>${r.mehr ? `<p>… und ${r.mehr} weitere.</p>` : ''}` : '';
    const vliste = vs.length ? `<h4>Haken aus dem XP-Rechner</h4><p>${vs.length === 1 ? 'Bei 1 Schüler steht' : `Bei ${vs.length} Schülern stehen`} im XP-Rechner andere Haken als im Leitstand:</p><div class="lrtab"><table><tbody>${vs.map(v => `<tr><td>${esc(v.tag)}</td><td>${esc(v.text)}</td></tr>`).join('')}</tbody></table></div>` : '';
    const d = dialog(`<h3>XP-Berechnung</h3>
      <p>Zurzeit rechnet <b>${code ? 'der Code' : 'der XP-Rechner (Tabelle)'}</b>.</p>
      <p>Gegenprobe (Boss und Game over wie im XP-Rechner): <b>${r.anzahl - n}</b> von ${r.anzahl} Schülern stimmen überein${n ? `, <b>${n}</b> weichen ab` : ''}.</p>${liste}${vliste}
      <p class="lrklein">${code ? 'Zurück zum XP-Rechner geht jederzeit; Boss, Game over und Badges aus dem Leitstand zählen dann nicht.' : 'Nach dem Umschalten zählen Boss, Game over und Badges aus dem Leitstand. Die Haken im XP-Rechner werden nicht mehr gelesen.'}</p>
      <div class="lmbtns"><button class="lmbtn" data-zu>Schließen</button>${vs.length ? '<button class="lmbtn" data-ueb>Haken übernehmen</button>' : ''}<button class="lmbtn gold" data-q="${code ? 'rechner' : 'code'}">${code ? 'Zurück zum XP-Rechner' : 'Auf Code umschalten'}</button></div>`);
    const ub = d.querySelector('[data-ueb]'); if (ub) ub.onclick = async () => { warten('Übernehme Boss und Game over …');
      const x = await api({ action: 'mebisUebernehmen' }); if (!x || !x.ok) return meldung('Nicht übernommen', esc((x && x.error) || 'Keine Verbindung.'));
      if (nachImport) nachImport(x); xpBerechnung(); };
    d.querySelector('[data-q]').onclick = async e => { const q = e.target.dataset.q; warten('Umschalten …');
      const x = await api({ action: 'mebisQuelle', quelle: q }); if (!x || !x.ok) return meldung('Nicht umgeschaltet', esc((x && x.error) || 'Keine Verbindung.'));
      if (nachImport) nachImport(x); meldung('Umgeschaltet', q === 'code' ? 'Die XP rechnet jetzt der Code.' : 'Die XP kommen wieder aus dem XP-Rechner.'); };
  }
  function schueler(tag, D) {
    const h = ((D && D.hand) || {})[tag] || {}, code = D && D.quelle === 'code';
    const hb = REGELN.badges.filter(b => b.id !== 'b8'), er = ((D && D.erreicht) || {})[tag] || [];
    const d = dialog(`<h3>${esc(tag)}</h3>
      ${code ? '' : '<p class="lrwarn">Die XP kommen noch aus dem XP-Rechner. Boss und Game over wirken erst nach dem Umschalten (Menü → XP-Berechnung).</p>'}
      <label class="lrchk"><input type="checkbox" id="sBoss" ${h.boss ? 'checked' : ''}> Boss besiegt (+${QUESTBUCH.boss.xp} XP)</label>
      <label class="lrchk"><input type="checkbox" id="sGo" ${h.gameover ? 'checked' : ''}> Game over (XP auf 0)</label>
      <h4>Badges</h4>
      ${hb.map(b => { const auto = er.indexOf(b.id) >= 0;
        if (b.hand) return `<label class="lrchk"><input type="checkbox" data-b="${b.id}" ${(h.badges || []).indexOf(b.id) >= 0 ? 'checked' : ''}> <i class="lrb ${b.color}"></i>${esc(b.name)}<small>${esc(BADGE_TXT(b))}</small></label>`;
        return `<div class="lrchk lrfest${auto ? ' lrauto' : ''}"><span class="lrsym">${auto ? '✓' : '–'}</span><i class="lrb ${b.color}"></i>${esc(b.name)}<small>${auto ? 'erreicht' : esc(BADGE_TXT(b))}</small></div>`; }).join('')}
      <p class="lrklein">Die Badges kommen automatisch aus den Quests, Papierkonstrukt mit dem Boss-Haken. Nur Katapult vergibst du von Hand.</p>
      <div class="lmbtns"><button class="lmbtn" data-zu>Abbrechen</button><button class="lmbtn gold" id="sOk">Speichern</button></div>`);
    d.querySelector('#sOk').onclick = async () => {
      const boss = d.querySelector('#sBoss').checked, go = d.querySelector('#sGo').checked, bg = [...d.querySelectorAll('[data-b]')].filter(i => i.checked).map(i => i.dataset.b);
      const alt = { boss: !!h.boss, gameover: !!h.gameover, badges: (h.badges || []).join(',') };
      const auf = []; if (boss !== alt.boss) auf.push(['boss', boss]); if (go !== alt.gameover) auf.push(['gameover', go]); if (bg.join(',') !== alt.badges) auf.push(['badges', bg]);
      if (!auf.length) return schliessen();
      warten('Speichern …'); const e = { schueler: tag }; auf.forEach(([f, w]) => { e[f] = w; });
      const r = await api({ action: 'mebisSetzeViele', liste: [e] }); if (!r || !r.ok) return meldung('Nicht gespeichert', esc((r && r.error) || 'Keine Verbindung.'));
      if (nachImport) nachImport(r); schliessen();
    };
  }

  /* v175: ganze Klasse auf einmal: Boss, Katapult (2. Arbeitsprobe), Game over – ein Speichern */
  function klasseBearbeiten(D, kl) {
    const K = (D && D.klassen) || []; if (!K.length) return meldung('Keine Klassen', 'Bitte zuerst Klassen und einen Mebis-Bericht einlesen.');
    kl = kl && K.some(k => k.klasse === kl) ? kl : K[0].klasse;
    const k = K.find(x => x.klasse === kl), H = (D.hand || {}), code = D.quelle === 'code';
    const zeile = e => { const h = H[e.tag] || {}, b7 = (h.badges || []).indexOf('b7') >= 0;
      return `<tr data-t="${esc(e.tag)}"><td>${esc(e.tag)}</td><td class="lrc"><input type="checkbox" data-f="boss" ${h.boss ? 'checked' : ''}></td><td class="lrc"><input type="checkbox" data-f="b7" ${b7 ? 'checked' : ''}></td><td class="lrc"><input type="checkbox" data-f="gameover" ${h.gameover ? 'checked' : ''}></td></tr>`; };
    const d = dialog(`<h3>Klasse bearbeiten</h3>
      <div class="lrkl">${K.map(x => `<button class="lmbtn${x.klasse === kl ? ' gold' : ''}" data-kl="${esc(x.klasse)}">${esc(x.klasse)}</button>`).join('')}</div>
      ${code ? '' : '<p class="lrwarn">Die XP kommen noch aus dem XP-Rechner. Boss und Game over wirken erst nach dem Umschalten.</p>'}
      <div class="lrtab"><table class="lrklt"><thead><tr><th>Gamertag</th><th class="lrc">Boss<br><small>+${QUESTBUCH.boss.xp} XP</small></th><th class="lrc">Katapult<br><small>2. Arbeitsprobe</small></th><th class="lrc">Game<br>over</th></tr>
      <tr class="lralle"><td>alle</td><td class="lrc"><input type="checkbox" data-alle="boss"></td><td class="lrc"><input type="checkbox" data-alle="b7"></td><td></td></tr></thead>
      <tbody>${k.liste.map(zeile).join('')}</tbody></table></div>
      <p class="lrklein">Erst alle anhaken, dann einzelne wieder herausnehmen. Gespeichert wird alles auf einmal.</p>
      <div class="lmbtns"><button class="lmbtn" data-zu>Abbrechen</button><button class="lmbtn gold" id="kOk">Speichern</button></div>`);
    const boxen = f => [...d.querySelectorAll(`tbody [data-f="${f}"]`)];
    const alleStand = () => ['boss', 'b7'].forEach(f => { const b = boxen(f), a = d.querySelector(`[data-alle="${f}"]`); a.checked = b.length && b.every(x => x.checked); a.indeterminate = !a.checked && b.some(x => x.checked); });
    d.querySelectorAll('[data-alle]').forEach(a => a.onchange = () => { boxen(a.dataset.alle).forEach(x => { x.checked = a.checked; }); });
    d.querySelectorAll('tbody input').forEach(x => x.addEventListener('change', alleStand)); alleStand();
    const sammeln = () => { const liste = [];
      d.querySelectorAll('tbody tr').forEach(tr => { const t = tr.dataset.t, h = H[t] || {}, e = { schueler: t }; let an = false;
        const boss = tr.querySelector('[data-f="boss"]').checked, go = tr.querySelector('[data-f="gameover"]').checked, b7 = tr.querySelector('[data-f="b7"]').checked;
        if (boss !== !!h.boss) { e.boss = boss; an = true; }
        if (go !== !!h.gameover) { e.gameover = go; an = true; }
        const alt = h.badges || []; if (b7 !== (alt.indexOf('b7') >= 0)) { e.badges = alt.filter(b => b !== 'b7').concat(b7 ? ['b7'] : []); an = true; }
        if (an) liste.push(e); });
      return liste; };
    d.querySelectorAll('[data-kl]').forEach(b => b.onclick = () => { if (sammeln().length && !confirm0()) return; klasseBearbeiten(D, b.dataset.kl); });
    function confirm0() { const p = d.querySelector('.lrklein'); if (p.dataset.w) return true; p.dataset.w = 1; p.innerHTML = '<b class="lrhq">Noch nicht gespeichert.</b> Nochmal tippen verwirft die Änderungen.'; return false; }
    d.querySelector('#kOk').onclick = async () => { const liste = sammeln(); if (!liste.length) return schliessen();
      warten(`Speichere ${liste.length} Schüler …`);
      const r = await api({ action: 'mebisSetzeViele', liste }); if (!r || !r.ok) return meldung('Nicht gespeichert', esc((r && r.error) || 'Keine Verbindung.'));
      if (nachImport) nachImport(r); schliessen(); };
  }

  /* v181: Schlüsselwort anzeigen (nur auf einem Gerät, das es kennt) und im Notfall neu festlegen – beides mit Leitstand-PIN */
  const pinFeld = '<input class="lminput" type="password" inputmode="numeric" id="sPin" placeholder="Leitstand-PIN" autocomplete="off"><p class="lmfehl" id="sF"></p>';
  async function schluesselAnzeigen() {
    const w = wortGemerkt();
    if (!w) return meldung('Schlüsselwort', 'Dieses Gerät kennt das Schlüsselwort nicht. Schau auf dem Gerät nach, auf dem du zuletzt Klassen oder einen Mebis-Bericht eingelesen hast – oder lege im Notfall ein neues fest (Menü → Schlüsselwort neu festlegen).');
    const d = dialog(`<h3>Schlüsselwort anzeigen</h3><p>Zur Sicherheit bitte die Leitstand-PIN eingeben.</p>${pinFeld}<div class="lmbtns"><button class="lmbtn" data-zu>Abbrechen</button><button class="lmbtn gold" id="sOk">Anzeigen</button></div>`);
    d.querySelector('#sOk').onclick = async () => { const f = d.querySelector('#sF'); f.textContent = '';
      const r = await api({ action: 'mebisPin', pin2: d.querySelector('#sPin').value.trim() }); if (!r || !r.ok) { f.textContent = (r && r.error) || 'Keine Verbindung.'; return; }
      dialog(`<h3>Dein Schlüsselwort</h3><p class="lrwort">${esc(w)}</p><p class="lrklein">Gib es auf dem anderen Gerät beim ersten Einlesen ein. Es wird nirgends hochgeladen.</p><div class="lmbtns"><button class="lmbtn gold" data-zu>Schließen</button></div>`); };
  }
  async function schluesselNeu() {
    const d = dialog(`<h3>Schlüsselwort neu festlegen</h3>
      <p>Nur für den Notfall, wenn das alte Schlüsselwort auf keinem Gerät mehr bekannt ist.</p>
      <p><b>Was passiert:</b> Die bisherige Zuordnung von Namen zu Gamertags gilt nicht mehr. Fortschritt, XP, Haken und Badges bleiben erhalten – sie hängen am Gamertag. Danach legst du ein neues Schlüsselwort fest und liest <b>alle Klassenlisten einmal neu</b> ein; erst dann klappt der Mebis-Bericht wieder.</p>
      ${pinFeld}<input class="lminput" id="sNeu" placeholder="Zur Bestätigung NEU eintippen" autocomplete="off" autocapitalize="characters">
      <div class="lmbtns"><button class="lmbtn" data-zu>Abbrechen</button><button class="lmbtn gold" id="sOk">Neu festlegen</button></div>`);
    d.querySelector('#sOk').onclick = async () => { const f = d.querySelector('#sF'); f.textContent = '';
      const best = d.querySelector('#sNeu').value.trim().toUpperCase(); if (best !== 'NEU') { f.textContent = 'Bitte zur Bestätigung NEU eintippen.'; return; }
      const r = await api({ action: 'mebisSchluesselNeu', pin2: d.querySelector('#sPin').value.trim(), bestaetigt: 'NEU' }); if (!r || !r.ok) { f.textContent = (r && r.error) || 'Keine Verbindung.'; return; }
      try { localStorage.removeItem(KEY); } catch (e) {}
      const d2 = dialog(`<h3>Zurückgesetzt</h3><p>Lies jetzt die Klassenlisten neu ein. Dabei legst du das neue Schlüsselwort fest.</p><div class="lmbtns"><button class="lmbtn" data-zu>Später</button><button class="lmbtn gold" id="sKl">Klassen einlesen</button></div>`);
      d2.querySelector('#sKl').onclick = () => klassenEinlesen().catch(err => meldung('Fehler', esc(err.message || err))); };
  }
  function menue(knopf) {
    const offen = document.querySelector('.lmenue'); if (offen) { offen.remove(); return; }
    const m = document.createElement('div'); m.className = 'lmenue'; m.setAttribute('role', 'menu');
    m.innerHTML = `<button role="menuitem" data-m="export">Mebis-Berichte (CSV) einlesen</button><button role="menuitem" data-m="knopf">Mebis-Lesezeichen einrichten</button><button role="menuitem" data-m="klassen">Klassen einlesen</button><button role="menuitem" data-m="klasse">Klasse bearbeiten</button><button role="menuitem" data-m="regeln">Spielregeln</button><button role="menuitem" data-m="xp">XP-Berechnung</button><button role="menuitem" data-m="wort">Schlüsselwort anzeigen</button><button role="menuitem" data-m="wortneu">Schlüsselwort neu festlegen</button>`;
    const r = knopf.getBoundingClientRect(); m.style.top = (r.bottom + 6) + 'px'; m.style.right = Math.max(6, innerWidth - r.right) + 'px';
    m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; m.remove(); ({ export: exportEinlesen, klassen: klassenEinlesen, regeln: async () => spielregeln(), klasse: async () => klasseBearbeiten(window.LEIT_DATEN && window.LEIT_DATEN(), window.LEIT_KLASSE && window.LEIT_KLASSE()), xp: xpBerechnung, knopf: knopfEinrichten, wort: schluesselAnzeigen, wortneu: schluesselNeu })[b.dataset.m]().catch(err => meldung('Fehler', esc(err.message || err))); };
    document.body.appendChild(m); setTimeout(() => document.addEventListener('pointerdown', function weg(e) { if (!m.contains(e.target) && e.target !== knopf && !knopf.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', weg); } }), 0);
  }
  function an(root, apiFn, nachher) { wurzel = root; api = apiFn; nachImport = nachher;
    if (WARTET && !wartetFertig) { wartetFertig = 1; const t = WARTET; WARTET = null; setTimeout(() => exportEinlesen(t).catch(err => meldung('Bericht aus Mebis nicht lesbar', 'Bitte wie bisher in Mebis herunterladen und über „Mebis-Berichte (CSV) einlesen“ wählen.<br><span class="lmklein">' + esc(err.message || err) + '</span>')), 600); } }
  /* v187: Mebis läuft unter lernplattform.bycs.de – Adresse mit „mebis“ ODER „bycs“ zählt. v186: Lesezeichen für Mebis. Läuft in Mebis (dort ist man angemeldet), holt den Bericht „Aktivitätsabschluss“ des offenen Kurses als CSV
     und öffnet damit diesen Leitstand. Kein Passwort, nichts wird gespeichert, Namen bleiben auf dem Gerät. */
  const KURS = '2570917';   /* v187: Kurs „fpV – Technisches Zeichnen 2026/2027“; gilt, wenn das Lesezeichen außerhalb des Kurses angetippt wird. Jedes Schuljahr anpassen. */
  function knopfCode() {
    const ziel = location.origin + location.pathname;
    const js = `(async()=>{let w=null;const F=m=>{try{w&&w.close()}catch(x){}alert(m)};try{const Z=${JSON.stringify(ziel)},q=new URLSearchParams(location.search),m=document.body.className.match(/\\bcourse-(\\d+)\\b/),id=(m&&m[1]!=='1'?m[1]:0)||q.get('course')||(/course\\/view/.test(location.pathname)?q.get('id'):0)||'${KURS}';`
      + `if(!/mebis|bycs/.test(location.host)||!id)return alert('Bitte zuerst in Mebis den Kurs öffnen, dann das Lesezeichen antippen.');`
      /* v189: Leitstand in einem neuen Tab – sofort beim Antippen öffnen (sonst blockt der Browser das Fenster), Mebis bleibt offen */
      + `w=window.open('','_blank');if(w){try{w.opener=null;w.document.title='Die Alte Fabrik';w.document.body.innerHTML='<p style="font:18px sans-serif;padding:2em">Bericht wird aus Mebis geholt …</p>'}catch(x){}}`
      /* v188: Download-Formular der Berichtsseite nachbauen (ByCS: Auswahl „Tabellendaten herunterladen als“ + Knopf), statt eine Adresse zu raten */
      + `const P=location.origin+'/report/progress/index.php',o={credentials:'same-origin'},doc=new DOMParser().parseFromString(await (await fetch(P+'?course='+id,o)).text(),'text/html'),`
      + `sel=[...doc.querySelectorAll('select')].find(x=>[...x.options].some(y=>/^csv$/i.test(y.value))),f=sel&&sel.closest('form');let r;`
      + `if(f){const p=new URLSearchParams();f.querySelectorAll('input[name],select[name]').forEach(e=>{if(e===sel)p.set(e.name,[...sel.options].find(y=>/^csv$/i.test(y.value)).value);else if(!/submit|button|file/.test(e.type)&&!(/checkbox|radio/.test(e.type)&&!e.checked))p.append(e.name,e.value)});`
      + `const u=new URL(f.getAttribute('action')||P,P);if(/post/i.test(f.getAttribute('method')||''))r=await fetch(u,Object.assign({method:'POST',body:p},o));else{p.forEach((v,k)=>u.searchParams.set(k,v));r=await fetch(u,o)}}`
      + `else r=await fetch(P+'?course='+id+'&format=csv',o);const t=await r.text();`
      + `if(!r.ok||!/mail/i.test(t.split('\\n')[0]))return F('Mebis hat den Bericht nicht geliefert (Status '+r.status+', '+(r.headers.get('content-type')||'?').split(';')[0]+', '+(f?'Formular gefunden':'kein Formular')+'). Bitte wie bisher von Hand herunterladen und Claude diese Meldung schicken.');`
      + `let d;if(window.CompressionStream){const b=new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));d='z'+btoa(s)}`
      + `else{const b=new TextEncoder().encode(t);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));d='t'+btoa(s)}`
      /* v190: blockt der Browser den neuen Tab (Chrome bei Lesezeichen), bleibt Mebis stehen und zeigt einen Knopf – sein Klick öffnet den Tab sicher */
      + `const zl=Z+'#mebis='+encodeURIComponent(d);if(w&&!w.closed){w.location.href=zl;return}`
      + `const bx=document.createElement('div');bx.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(20,16,30,.55);display:flex;align-items:center;justify-content:center;font:16px sans-serif';`
      + `bx.innerHTML='<div style="background:#fff;color:#222;padding:22px 26px;border-radius:12px;max-width:420px;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.35)"><b>Bericht ist geholt.</b><p style="margin:10px 0 16px">Jetzt den Leitstand in einem neuen Tab öffnen:</p><a target="_blank" rel="noopener" style="display:inline-block;background:#e8a83a;color:#1d1826;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Leitstand öffnen</a><p style="margin:14px 0 0"><button style="border:0;background:none;color:#666;cursor:pointer">Abbrechen</button></p></div>';`
      + `const a=bx.querySelector('a');a.href=zl;a.onclick=()=>setTimeout(()=>bx.remove(),50);bx.querySelector('button').onclick=()=>bx.remove();document.body.appendChild(bx)}catch(e){F('Mebis-Lesezeichen: '+e.message)}})()`;
    return 'javascript:' + js;
  }
  async function knopfEinrichten() {
    const code = knopfCode();
    const d = dialog(`<h3>Mebis-Lesezeichen einrichten</h3>
      <p>Ein Lesezeichen, das du in Mebis antippst. Es holt den Bericht „Aktivitätsabschluss“ des offenen Kurses und öffnet damit diesen Leitstand in einem neuen Tab – Mebis bleibt offen. Danach geht es weiter wie beim Einlesen einer Datei.</p>
      <p><b>Am Rechner:</b> diesen Knopf in die Lesezeichenleiste ziehen:</p><p style="text-align:center"><a class="lmbtn gold" id="kLink" draggable="true" style="display:inline-block;white-space:nowrap;text-decoration:none">→ Alte Fabrik</a></p>
      <p><b>Auf dem iPad (Safari):</b></p>
      <ol class="lmklein" style="text-align:left;margin:0 0 .6em 1.2em;padding:0">
        <li>Unten „Code kopieren“ tippen.</li>
        <li>Irgendeine Seite als Lesezeichen sichern (Teilen → Lesezeichen hinzufügen), Name: <b>→ Alte Fabrik</b>.</li>
        <li>Lesezeichen öffnen → Bearbeiten → das Lesezeichen antippen → die Adresse ganz löschen und den kopierten Code einsetzen → Fertig.</li>
      </ol>
      <p><b>Benutzen:</b> In Mebis den Kurs öffnen, dann das Lesezeichen „→ Alte Fabrik“ antippen (auf dem iPad: in der Adressleiste „Alte Fabrik“ tippen und das Lesezeichen wählen).</p>
      <p class="lmklein">Kein Passwort wird gespeichert. Die Namen gehen nur von Mebis auf dein Gerät, nicht zu Google und nicht zu GitHub.</p><p class="lmfehl" id="kF"></p>
      <div class="lmbtns"><button class="lmbtn" data-zu>Schließen</button><button class="lmbtn gold" id="kKopie">Code kopieren</button></div>`);
    const a = d.querySelector('#kLink'); a.setAttribute('href', code); a.onclick = e => { e.preventDefault(); d.querySelector('#kF').textContent = 'Nicht hier antippen – in die Lesezeichenleiste ziehen und in Mebis benutzen.'; };
    d.querySelector('#kKopie').onclick = async () => { const f = d.querySelector('#kF');
      try { await navigator.clipboard.writeText(code); f.textContent = 'Kopiert. Jetzt das Lesezeichen anlegen (Schritt 2).'; }
      catch (e) { const t = document.createElement('textarea'); t.value = code; t.style.cssText = 'width:100%;height:5em;font-size:11px'; f.textContent = 'Kopieren ging nicht automatisch – bitte den Text markieren und kopieren:'; f.after(t); t.select(); } };
  }
  return { an, menue, schueler, spielregeln, klasseBearbeiten, _test: { csv, finger, pruefwert, xlsxBlatt, norm, knopfCode } };
})();
