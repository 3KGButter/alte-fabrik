// Offline-Ablage (Spiel v183, Stand 6d878e98): erzeugt mit tools/mk_sw.py, nicht von Hand ändern.
// Alle Dateien liegen in EINER Ablage. Jede Datei trägt eine Kennung nach ihrem Inhalt (?v=…): Bei einem Update
// werden nur geänderte Dateien neu geholt, unveränderte bleiben auf dem Gerät. Spielstände (Google) laufen nie hierüber.
const STAND = '6d878e98', C = 'altefabrik-dateien';
const CORE = [
"./",
"index.html",
"manifest.json",
"style.css?v=51351486",
"js/config.js?v=a9128f2e",
"js/server-logic.js?v=1c9c2bcd",
"js/mock.js?v=3ae6adf1",
"js/ufer_spr.js?v=9e139baa",
"js/badges.js?v=3207444d",
"js/sfx.js?v=51f2d0ad",
"js/art.js?v=9e4305f3",
"js/licht.js?v=a52a9352",
"js/figpx.js?v=f44e8519",
"js/workers.js?v=9d3edb5a",
"js/werkmeister.js?v=db0bb214",
"js/overlay.js?v=8ff1f2ac",
"js/icons.js?v=091e6b11",
"js/lok.js?v=3cf7d043",
"js/scene.js?v=792987e1",
"js/interior.js?v=bcc3c533",
"js/badgeroom.js?v=764b29ae",
"js/leitraum.js?v=8e060a18",
"js/mebis.js?v=2c1c267b",
"js/leitstand.js?v=9312e6d0",
"js/game.js?v=407c730b",
"js/sounds-data.js?v=53b05994",
"fonts/pixelify-sans-latin-400-normal-fabrik.woff2",
"fonts/pixelify-sans-latin-600-normal-fabrik.woff2",
"icons/apple-touch-icon.png",
"icons/icon-192.png",
"icons/icon-512.png",
"icons/icon-maskable-512.png"
];
const voll = u => new URL(u, self.registration.scope).href;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(async c => { for (const u of CORE) { const fest = u !== './' && u !== 'index.html'; if (fest && await c.match(u)) continue; try { await c.add(new Request(u, { cache: 'reload' })); } catch (x) {} } }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  const soll = new Set(CORE.map(voll));
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('altefabrik-') && k !== C).map(k => caches.delete(k))))   // alte Ablagen (bis v182) weg
    .then(() => caches.open(C)).then(c => c.keys().then(rs => Promise.all(rs.filter(r => r.url.includes('?v=') && !soll.has(r.url)).map(r => c.delete(r))))) // veraltete Fassungen weg
    .then(() => self.clients.claim()));
});
const merke = (req, res) => { if (res && res.ok && res.type === 'basic') { const k = res.clone(); caches.open(C).then(c => c.put(req, k)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    e.respondWith(new Promise(ok => {
      let fertig = false; const vomGeraet = () => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'));
      const t = setTimeout(() => vomGeraet().then(r => { if (r && !fertig) { fertig = true; ok(r); } }), 4000);
      fetch(req).then(r => { merke(req, r.clone()); if (!fertig) { fertig = true; clearTimeout(t); ok(r); } })
        .catch(() => vomGeraet().then(r => { if (!fertig) { fertig = true; clearTimeout(t); ok(r || Response.error()); } }));
    }));
    return;
  }
  if (url.search.includes('v=')) { e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => merke(req, res)))); return; }
  e.respondWith(caches.match(req).then(r => { const n = fetch(req).then(res => merke(req, res)).catch(() => r); return r || n; }));
});
