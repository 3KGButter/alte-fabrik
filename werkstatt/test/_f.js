const { chromium } = require('playwright'); const T = require('./srv'); const fs = require('fs');
(async () => { const { srv, url } = await T.start(); const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(2500);
  for (let i = 0; i < 48; i++) {
    const d = await p.evaluate(i => { const c = document.createElement('canvas'); c.width = 240; c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#6b5a5a'; g.fillRect(0, 0, 240, 48);
      const t = i * .125; [[0, 'coffee'], [1, 'stretch'], [3, 'wave'], [2, 'coffee'], [4, 'stretch'], [1, 'wave']].forEach(([vi, pose], j) => { const W = WORKERS.set('big', vi); let s;
        if (pose === 'coffee') { const u = (t * .17 * 2.5 + j * .2) % 1, K = W.kaffee; s = u < .6 ? K[0] : K[Math.min(K.length - 1, Math.floor((u - .6) / .4 * K.length))]; }
        else if (pose === 'stretch') { const u = (t * .12 * 2.5 + j * .3) % 1, K = W.strecken; s = u < .55 ? W.idle[Math.floor(t * 7) % W.idle.length] : K[Math.min(K.length - 1, Math.floor((u - .55) / .45 * K.length))]; }
        else s = W.winken ? W.winken[Math.floor(t * 8) % W.winken.length] : W.wave[0];
        WORKERS.put(g, s, 20 + j * 38, 44, false); }); return c.toDataURL(); }, i);
    fs.writeFileSync(`/tmp/fz_${String(i).padStart(2, '0')}.png`, Buffer.from(d.split(',')[1], 'base64')); }
  console.log(errs.join('\n') || 'keine Fehler'); await b.close(); srv.close(); })();
