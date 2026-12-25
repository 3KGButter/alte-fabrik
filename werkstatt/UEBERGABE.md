# Übergabe (neu angelegt 15.12.2026 – alter Arbeitsordner beim Neuaufsetzen der Umgebung verloren)

- Live auf GitHub: v183 (dd893a2). Arbeitsstand: /home/claude/af/game3 = v185 (nicht hochgeladen), lokal per git gesichert.
- v184/v185 aus dem Verlauf nachgebaut: Vögel/Schirm/Lok-Licht/Geschenk (INNER.GIFT), Mecha-Kegel schmal, Düsenlicht move:1,
  Kraftwerk lauter + Arm-Zwischenschritt, Bergkanten weich (weichLayer, nur bei Lichtsprüngen), DUNST, Fensterglanz (GLZ),
  Torstrahler, Raumschein mit Verdecker-Maske, Stangenlader/Kran Stufe 3, Abkant-Anschlag, Träger + Hebebühne,
  Gabelstapler (art_stapler/, pxl + selout.py) mit Zufalls-Nachschub, Tafel-Schein ohne Kran (HSRC).
- 15.12.: Berge lila beim Vorspulen behoben (Überblendung nur bei Lichtsprüngen); Zeitregler stellt die Uhr (T_OFF), Zeit läuft weiter.
- Werkzeuge neu: tools/build_preview.py, tools/mk_sw.py (sha1[:8]), tools/vor_upload.sh, test/srv.js, test/raum.js, test/preview_check.js.
- Fehlt noch (alt, verloren): die vielen Einzeltests (regeln, mebis, leit_alle …), ENTSCHEIDUNGEN.md (alte Fassung in den Uploads), apps-script/Code.gs-Arbeitskopie (deployt ist v183).
- Ablauf ab 15.12. (Wunsch des Nutzers): Zwischenstände immer in den GitHub-Zweig „arbeit“ sichern (Spielordner + werkstatt/ mit Werkzeugen, Tests, art_stapler).
  Live (main) erst nach seinem „Go“. Beim Einbau in main den Ordner werkstatt/ weglassen.
- 15.12.: v185 live (main c5af9da). Code.gs unverändert (v183).
- 23.12.: v186 im Zweig arbeit: Mebis-Knopf (Lesezeichen in Mebis holt Bericht Aktivitätsabschluss, Übergabe im #-Teil, Test test/mebisknopf186.js). Noch nicht live.
- 23.12.: v186 live (main). Code.gs unverändert.
- 23.12.: v187 live. Mebis-Kursnummer KURS in js/mebis.js jedes Schuljahr anpassen (2026/27: 2570917).
- 23.12.: v188 live (Lesezeichen baut Download-Formular nach).
- 23.12.: v189 live (Lesezeichen öffnet neuen Tab).

## 25.12.2026 – v190 live (main ddcf4e8)
- Farbstimmung, Kantenlicht, Lichtstrahlen (Innenräume), Glühwürmchen/Pollen/Schmetterlinge
- Arbeiter-Posen kaffee/strecken/winken (SpriteCook, art_spritecook/einbauen.py)
- Hund im Pförtnerhaus (SpriteCook), Reiher am Teich + Igel nachts (pxl, art_tiere/)
- Mebis-Lesezeichen: Overlay-Link wenn Popup blockiert
- SpriteCook: 176 Credits verbraucht, 318 übrig. Code.gs unverändert.

## 25.12.2026 – v191 live
- Kantenlicht halb so stark, weiche Rampen; Farbstimmung stufenlos; Mond weich; Hund hinter Boden-Deko; mintro schon bei startCut gemerkt
