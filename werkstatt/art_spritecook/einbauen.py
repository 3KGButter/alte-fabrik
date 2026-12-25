#!/usr/bin/env python3
"""SpriteCook-Animationen (art_spritecook/*/sheet.png, 34x34 je Bild) in die Figurenstreifen von figpx.js einbauen.
Neue Bewegungen: kaffee (7), strecken (10), winken (8). Varianten ohne eigene Animation bekommen die einer Grundfigur mit
gleichem Umriss, umgefärbt über eine Farbtabelle aus den vorhandenen Bildern. Aufruf: python3 einbauen.py <figpx.js>"""
import re, sys, io, base64, json
from collections import Counter, defaultdict
from PIL import Image
P = sys.argv[1]; src = open(P).read()
CW, CH = 38, 40
ANIM = json.loads(re.search(r'const ANIM = (\{.*?\});', src).group(1))
HT = json.loads(re.search(r'const HT = (\[.*?\]);', src).group(1))
if 'kaffee' in ANIM: sys.exit('schon eingebaut')
sheets = dict(re.findall(r'"(\w+)": "([A-Za-z0-9+/=]+)"', re.search(r'const SHEET = \{(.*?)\};', src, re.S).group(1)))
img = {k: Image.open(io.BytesIO(base64.b64decode(v))).convert('RGBA') for k, v in sheets.items()}
N = img['v0'].width // CW
cell = lambda k, i: img[k].crop((i * CW, 0, (i + 1) * CW, CH))
def frames(name):
    s = Image.open(f'{name}/sheet.png').convert('RGBA'); return [s.crop((i * 34, 0, (i + 1) * 34, 34)) for i in range(s.width // 34)]
def alpha(im): return [p[3] > 127 for p in im.getdata()]
def place(f, ox, oy):
    c = Image.new('RGBA', (CW, CH)); c.paste(f, (ox, oy), f); return c
def best_offset(ref, f0):
    ra = alpha(ref); best = None
    for ox in range(-4, 9):
        for oy in range(-4, 12):
            a = alpha(place(f0, ox, oy)); sc = sum(x == y for x, y in zip(ra, a))
            if best is None or sc > best[0]: best = (sc, ox, oy)
    return best[1], best[2]
NEU = {'kaffee': lambda base: frames(f'kaffee_{base}')[1:8], 'strecken': lambda base: frames(f'strecken_{base}'), 'winken': lambda base: frames(f'winken_{base}')}
REF = {'kaffee': 24, 'strecken': 24, 'winken': 53}   # Bezugsbild für die Lage (Seitenansicht stehend, Winken von vorn)
ROH = {'kaffee': 0, 'strecken': 0, 'winken': 0}       # Bild der SpriteCook-Folge, das dem Bezugsbild entspricht
eigen = {'kaffee': ['v0', 'v1', 'v3'], 'strecken': ['v0'], 'winken': ['v0']}
def umriss_gleich(a, b):
    sc = [sum(x == y for x, y in zip(alpha(cell(a, i)), alpha(cell(b, i)))) / (CW * CH) for i in (24, 30, 53, 0, 3)]; return min(sc)
def farbtabelle(a, b):
    m = defaultdict(Counter)
    for i in range(N):
        for pa, pb in zip(cell(a, i).getdata(), cell(b, i).getdata()):
            if pa[3] > 127 and pb[3] > 127: m[pa[:3]][pb[:3]] += 1
    return {k: v.most_common(1)[0][0] for k, v in m.items()}
def umfaerben(f, tab):
    o = f.copy(); px = o.load()
    for y in range(o.height):
        for x in range(o.width):
            p = px[x, y]
            if p[3] < 128: continue
            if p[:3] in tab: q = tab[p[:3]]
            else:   # nächste bekannte Farbe
                k = min(tab, key=lambda c: sum((c[j] - p[j]) ** 2 for j in range(3))); q = tab[k]
            px[x, y] = (*q, p[3])
    return o
bericht = {}
neue_bilder = {k: [] for k in img}
neue_anim = {}
for name in ['kaffee', 'strecken', 'winken']:
    start = N + sum(len(v) for v in neue_anim.values()); cnt = None
    for k in img:
        quelle = k if k in eigen[name] else max(eigen[name], key=lambda b: umriss_gleich(b, k))
        ug = umriss_gleich(quelle, k)
        if ug < .97:   # Umriss passt nicht: alte Bewegung behalten
            alt = ANIM['coffee' if name == 'kaffee' else 'wave']; fr = [cell(k, alt[i % len(alt)]) for i in range(len(NEU[name](eigen[name][0])))]; bericht[(name, k)] = 'alt'
        else:
            fs = NEU[name](quelle); f0 = frames(f'{name}_{quelle}')[ROH[name]]; ox, oy = best_offset(cell(quelle, REF[name]), f0)
            fr = [place(f, ox, oy) for f in fs]
            if quelle != k: fr = [umfaerben(f, farbtabelle(quelle, k)) for f in fr]; bericht[(name, k)] = f'von {quelle} ({ug:.3f})'
            else: bericht[(name, k)] = f'eigen ({ox},{oy})'
        neue_bilder[k] += fr; cnt = len(fr)
    neue_anim[name] = list(range(start, start + cnt))
for (n, k), v in sorted(bericht.items()): print(n, k, v)
ht_neu = HT + [HT[REF[n]] for n in neue_anim for _ in neue_anim[n]]
for k in img:
    w = img[k].width + CW * len(neue_bilder[k]); o = Image.new('RGBA', (w, CH)); o.paste(img[k], (0, 0))
    for i, f in enumerate(neue_bilder[k]): o.paste(f, (img[k].width + i * CW, 0))
    b = io.BytesIO(); o.save(b, 'PNG'); sheets[k] = base64.b64encode(b.getvalue()).decode()
ANIM.update(neue_anim)
src = re.sub(r'const ANIM = \{.*?\};', 'const ANIM = ' + json.dumps(ANIM, separators=(',', ':')) + ';', src, count=1)
src = re.sub(r'const HT = \[.*?\];', 'const HT = ' + json.dumps(ht_neu, separators=(',', ':')) + ';', src, count=1)
for k, v in sheets.items(): src = re.sub(r'"' + k + r'": "[A-Za-z0-9+/=]+"', '"' + k + '": "' + v + '"', src, count=1)
src = src.replace("// (Helm, Hemd, Latzhose, Haut, Haare).", "// (Helm, Hemd, Latzhose, Haut, Haare). v190: Kaffee, Strecken, Winken mit SpriteCook animiert (art_spritecook/einbauen.py).", 1)
open(P, 'w').write(src); print('ANIM neu:', {k: (v[0], len(v)) for k, v in neue_anim.items()})
