#!/usr/bin/env python3
"""Baut die Vorschau (Demo) als eine einzige HTML-Datei: alle Skripte, CSS und Schriften eingebettet, API leer -> Mock-Server.
Aufruf: python3 build_preview.py <ziel.html>   (neu aufgebaut am 15.12. nach Verlust des Arbeitsordners)"""
import re, sys, base64, os
ROOT = '/home/claude/af/game3'
def lies(p): return open(os.path.join(ROOT, p), encoding='utf-8').read()
html = lies('index.html')
css = lies('style.css')
css = re.sub(r'url\("(fonts/[^"]+\.woff2)"\)', lambda m: 'url("data:font/woff2;base64,' + base64.b64encode(open(os.path.join(ROOT, m.group(1)), 'rb').read()).decode() + '")', css)
html = re.sub(r'<link rel="(manifest|preload|apple-touch-icon|apple-touch-startup-image)"[^>]*>\n?', '', html)
html = re.sub(r'<link rel="stylesheet" href="style\.css[^"]*">', lambda m: '<style>\n' + css + '\n</style>', html)
def skript(m):
    name = m.group(1); src = lies('js/' + name)
    if name == 'config.js': src = re.sub(r"window\.API_URL = '[^']*'", "window.API_URL = ''", src)
    return '<script>\n' + src.replace('</script', '<\\/script') + '\n</script>'
html = re.sub(r'<script src="js/([a-z_\-]+\.js)(\?v=[^"]*)?"></script>', skript, html)
# Aufnahmen gleich mitliefern (sonst lädt sfx.js sie als Datei nach)
snd = '<script>\n' + lies('js/sounds-data.js').replace('</script', '<\\/script') + '\n</script>\n'
k = html.rfind('</body>'); html = html[:k] + snd + html[k:] if k >= 0 else html + snd   # nur das letzte </body> (Skripte enthalten selbst '</body>' in Texten)
bad = re.findall(r'(?:src|href)="(?!data:|#|https?:)[^"]+"', html)
open(sys.argv[1], 'w', encoding='utf-8').write(html)
print(sys.argv[1], len(html.encode()), 'Bytes', '| externe Verweise:', len(bad), bad[:5])
