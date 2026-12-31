// Frigogames senza rete: prima si prova la rete, poi la copia salvata (così resta leggibile l'ultima edizione).
// Alla rete si chiede sempre la versione più recente: dopo un aggiornamento basta ricaricare una volta.
const C = 'frigo-31';
const BASE = ['./', 'style.css', 'app.js', 'manifest.webmanifest', 'edizioni/ultima.json', 'edizioni/indice.json', 'img/frigo.png',
  'fonts/Knewave-Regular.ttf', 'fonts/Poppins-Regular.ttf', 'fonts/Poppins-Bold.ttf', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(BASE))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith('frigo-') && n !== C).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(C).then(c => c.put(r, copy))); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: r.mode === 'navigate' }).then(m => m || Response.error())));
});
