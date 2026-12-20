const { ART, createCanvas } = require('./h.js');
const fs = require('fs');
const W = 384, HZ = 118, EXT = 34, H = HZ + EXT, S = 4;
const LIGHT = { nacht: 1, morgen: 1, frueh: 1, gold: 1, abend: 1 };
const frames = { nacht: 0.0, morgen: 0.16, frueh: 0.22, vormittag: 0.33, mittag: 0.48, nachmittag: 0.63, gold: 0.74, abend: 0.83 };
for (const [name, t] of Object.entries(frames)) {
  const k = ART.skyAt(t);
  const c = createCanvas(W, H), g = c.getContext('2d');
  // extra sky above: top colour
  g.fillStyle = ART.rgb(k.top); g.fillRect(0, 0, W, EXT + 2);
  const sc = createCanvas(W, HZ + 4), s2 = sc.getContext('2d');
  ART.backdrop(s2, k, HZ, 40, t);
  g.drawImage(sc, 0, EXT);
  // veil over the land: fades the hills toward the sky's bottom colour so text stays readable
  const y0 = EXT + 50, v = g.createLinearGradient(0, y0, 0, H);
  const b = (LIGHT[name] ? k.top : k.bot).map(x => x | 0);
  v.addColorStop(0, `rgba(${b},0)`); v.addColorStop(0.45, `rgba(${b},0.6)`); v.addColorStop(1, `rgba(${b},0.78)`);
  g.fillStyle = v; g.fillRect(0, y0, W, H - y0);
  if (LIGHT[name]) { g.fillStyle = `rgba(${k.top.map(x => x | 0)},0.25)`; g.fillRect(0, 0, W, H); }
  const big = createCanvas(W * S, H * S), gb = big.getContext('2d'); gb.imageSmoothingEnabled = false; gb.drawImage(c, 0, 0, W * S, H * S);
  fs.writeFileSync('out/sky_' + name + '.png', big.toBuffer('image/png'));
}
console.log('ok');
