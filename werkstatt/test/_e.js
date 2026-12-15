const { chromium } = require('playwright'); const f = process.argv[2];
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const cdp = await p.context().newCDPSession(p); await cdp.send('Runtime.enable');
  cdp.on('Runtime.exceptionThrown', e => console.log(JSON.stringify(e.exceptionDetails).slice(0, 400)));
  await p.goto('file://' + f); await p.waitForTimeout(1500); await b.close(); })();
