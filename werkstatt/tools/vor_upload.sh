#!/bin/bash
# Prüfungen vor dem Hochladen (neu aufgebaut am 15.12. nach Verlust des Arbeitsordners; die alten Einzeltests sind weg)
set -e; cd /home/claude/af
for f in game3/js/*.js game3/sw.js; do node --check "$f" || { echo "SYNTAXFEHLER $f"; exit 1; }; done; echo "Syntax ok"
python3 tools/mk_sw.py
python3 tools/build_preview.py /tmp/vor_upload_vorschau.html > /dev/null
node test/preview_check.js /tmp/vor_upload_vorschau.html | grep -q '^ok' || { echo "Vorschau hat Fehler"; node test/preview_check.js /tmp/vor_upload_vorschau.html; exit 1; }; echo "Vorschau ok"
cd test; for v in maschinenhalle blechwerkstatt prueflabor kraftwerk hof; do node raum.js $v 2 300 vu_$v | grep -q 'keine Fehler' || { echo "Fehler in $v"; exit 1; }; done; echo "Räume ok"
BLOCK=1 node mebisknopf186.js | grep -q "ok$" && node mebisknopf186.js | grep -q "ok$" || { echo "Mebis-Knopf fehlerhaft"; exit 1; }; echo "Mebis-Knopf ok"
echo "== alles bestanden"
