const { ART, createCanvas } = require('./h.js');
const fs = require('fs');
const out = (name, src, S) => { const c = createCanvas(src.width * S, src.height * S), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, c.width, c.height); fs.writeFileSync('out/' + name + '.png', c.toBuffer('image/png')); };
for (const k of ['pfoertner', 'blechwerkstatt', 'maschinenhalle', 'prueflabor', 'kraftwerk']) { const s = ART.BUILD[k].ok; out('bau_' + k, s.c, 4); console.log(k, s.c.width, s.c.height); }
out('emblem', ART.EMBLEM.c, 4); console.log('emblem', ART.EMBLEM.c.width, ART.EMBLEM.c.height);
