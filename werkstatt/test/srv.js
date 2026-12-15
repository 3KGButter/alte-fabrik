// Gemeinsame Testhilfe: statischer Server für game3 (API leer -> Mock) und Login
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || '/home/claude/af/game3';
exports.start = () => new Promise(res => { const srv = http.createServer((q, s) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } let body = d; if (f.endsWith('config.js')) body = d.toString().replace(/window.API_URL = '[^']*'/, "window.API_URL = ''");
    s.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream' }); s.end(body); }); });
  srv.listen(0, () => res({ srv, url: `http://localhost:${srv.address().port}/index.html` })); });
exports.grab = async (p, f) => { const d = await p.evaluate(() => document.getElementById('game').toDataURL()); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); };
