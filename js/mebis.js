/* v170: Mebis-Daten im Leitstand einlesen (nur Lehrkraft).
   - „Mebis-Export einlesen“: CSV aus Mebis (Bericht „Aktivitätsabschluss“) → Namen werden auf diesem Gerät zu Gamertags → XP-Rechner.
   - „Klassen einlesen“: einmal im Schuljahr den Mebis Umwandler (Blatt „Zuordnung“) oder eine CSV (Klasse, Name, Gamertag).
   Datenschutz: Namen verlassen das Gerät nicht. Zum Server gehen nur Fingerabdrücke (HMAC-SHA-256 aus Name und Schlüsselwort),
   Gamertags und die Häkchen. Das Schlüsselwort kennt nur die Lehrkraft; es bleibt in diesem Browser gespeichert. */
const MEBIS = (() => {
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
  async function exportEinlesen() {
    const f = await datei('.csv,text/csv,text/comma-separated-values'); if (!f) return;
    warten('Datei wird gelesen …');
    let rows; try { rows = csv(await f.text()); } catch (e) { return meldung('Datei nicht lesbar', 'Bitte den Bericht „Aktivitätsabschluss“ in Mebis als CSV herunterladen.'); }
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
      meldung('Fertig', `${r.zeilen} Zeilen sind im XP-Rechner.${neu.length ? ' ' + neu.length + ' neue Zuordnung' + (neu.length > 1 ? 'en' : '') + ' gespeichert.' : ''}${r.mock ? '<br><span class="lmklein">Vorschau: nichts wurde an Google geschickt.</span>' : ''}`);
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

  function menue(knopf) {
    const offen = document.querySelector('.lmenue'); if (offen) { offen.remove(); return; }
    const m = document.createElement('div'); m.className = 'lmenue'; m.setAttribute('role', 'menu');
    m.innerHTML = `<button role="menuitem" data-m="export">Mebis-Berichte (CSV) einlesen</button><button role="menuitem" data-m="klassen">Klassen einlesen</button>`;
    const r = knopf.getBoundingClientRect(); m.style.top = (r.bottom + 6) + 'px'; m.style.right = Math.max(6, innerWidth - r.right) + 'px';
    m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; m.remove(); (b.dataset.m === 'export' ? exportEinlesen : klassenEinlesen)().catch(err => meldung('Fehler', esc(err.message || err))); };
    document.body.appendChild(m); setTimeout(() => document.addEventListener('pointerdown', function weg(e) { if (!m.contains(e.target) && e.target !== knopf && !knopf.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', weg); } }), 0);
  }
  function an(root, apiFn, nachher) { wurzel = root; api = apiFn; nachImport = nachher; }
  return { an, menue, _test: { csv, finger, pruefwert, xlsxBlatt, norm } };
})();
