# Weiche Außenkontur: nur außen (Löcher wie das Fahrerhaus bleiben frei), Farbe = abgedunkelte Nachbarfarbe
import sys; from PIL import Image; from collections import deque
def selout(im, k=.42):
    im = im.convert('RGBA'); W, H = im.size; out = Image.new('RGBA', (W + 2, H + 2)); out.paste(im, (1, 1)); px = out.load(); W += 2; H += 2
    aussen = [[False] * H for _ in range(W)]; q = deque([(0, 0)]); aussen[0][0] = True
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H and not aussen[nx][ny] and px[nx, ny][3] < 128: aussen[nx][ny] = True; q.append((nx, ny))
    neu = {}
    for x in range(W):
        for y in range(H):
            if not aussen[x][y]: continue
            nb = [px[x + dx, y + dy] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + dx < W and 0 <= y + dy < H and px[x + dx, y + dy][3] >= 128]
            if nb: r, g, b, _ = nb[0]; neu[(x, y)] = (int(r * k + 29 * (1 - k) * .5), int(g * k + 24 * (1 - k) * .5), int(b * k + 38 * (1 - k) * .5), 255)
    for (x, y), c in neu.items(): px[x, y] = c
    return out
src, n, dst = sys.argv[1], int(sys.argv[2]), sys.argv[3]
im = Image.open(src); w = im.width // n; fr = [selout(im.crop((i * w, 0, (i + 1) * w, im.height))) for i in range(n)]
o = Image.new('RGBA', (fr[0].width * n, fr[0].height))
for i, f in enumerate(fr): o.paste(f, (i * f.width, 0))
o.save(dst)
