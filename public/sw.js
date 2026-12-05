/* Jasithis Chess offline cache. Bump VERSION when files change. */
const VERSION = 'jc-2026-12-05d';
const ASSETS = ['./', './index.html', './pieces.css', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png',
  './js/chess.js', './js/data.js', './js/core.js', './js/coach.js', './js/app.js',
  './engine/stockfish-19-lite-single.js', './engine/stockfish-19-lite-single.wasm', './engine/stockfish-19-lite.js', './engine/stockfish-19-lite.wasm'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // never touch chess.com / Lichess calls
  const key = req.mode === 'navigate' ? './index.html' : req;
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok && r.type === 'basic') c.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
