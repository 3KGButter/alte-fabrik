#!/usr/bin/env python3
"""Inhalts-Kennungen setzen (neu aufgebaut am 15.12.): ?v=<sha1[:8]> an style.css und allen js/-Skripten in index.html,
meta sounds-v, CORE-Liste und STAND in sw.js. Nur die Versionsnummer (meta spiel-version) wird von Hand geändert.
Aufruf: python3 mk_sw.py [ordner]   (Standard: /home/claude/af/game3)"""
import re, sys, os, hashlib
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/af/game3'
def h(p): return hashlib.sha1(open(os.path.join(ROOT, p), 'rb').read()).hexdigest()[:8]
ip = os.path.join(ROOT, 'index.html'); html = open(ip, encoding='utf-8').read()
html = re.sub(r'href="style\.css(\?v=[0-9a-f]*)?"', lambda m: f'href="style.css?v={h("style.css")}"', html)
html = re.sub(r'src="js/([a-z_\-]+\.js)(\?v=[0-9a-f]*)?"', lambda m: f'src="js/{m.group(1)}?v={h("js/" + m.group(1))}"', html)
html = re.sub(r'<meta name="sounds-v" content="[0-9a-f]*">', f'<meta name="sounds-v" content="{h("js/sounds-data.js")}">', html)
open(ip, 'w', encoding='utf-8').write(html)
ver = re.search(r'<meta name="spiel-version" content="(\d+)">', html).group(1)
sp = os.path.join(ROOT, 'sw.js'); sw = open(sp, encoding='utf-8').read()
def eintrag(m):
    u = m.group(1); base = u.split('?')[0]
    if base.endswith('.css') or (base.startswith('js/') and base.endswith('.js')): return f'"{base}?v={h(base)}"'
    return f'"{u}"'
sw = re.sub(r'"([^"\n]+)"(?=,?\n)', eintrag, sw)
core = re.search(r'const CORE = \[(.*?)\];', sw, re.S).group(1)
stand = hashlib.sha1(core.encode()).hexdigest()[:8]
sw = re.sub(r"const STAND = '[0-9a-f]*'", f"const STAND = '{stand}'", sw)
sw = re.sub(r'// Offline-Ablage \(Spiel v\d+, Stand [0-9a-f]+\)', f'// Offline-Ablage (Spiel v{ver}, Stand {stand})', sw)
open(sp, 'w', encoding='utf-8').write(sw)
# Prüfen: jede Datei aus CORE existiert, jede Kennung passt
fehl = [u for u in re.findall(r'"([^"]+)"', core) if u not in ('./',) and not os.path.exists(os.path.join(ROOT, u.split('?')[0]))]
print('v' + ver, 'Stand', stand, '| fehlende Dateien:', fehl or 'keine')
