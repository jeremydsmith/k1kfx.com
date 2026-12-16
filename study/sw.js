// Network-first service worker: always tries fresh files, falls back to the cache offline.
const CACHE = 'tcup-v4';
const CORE = ['./', 'index.html', 'app.css', 'app.js', 'sync.js', 'merge.js', 'shot.js', 'firebase-config.js', 'data/pool.json', 'data/drills.json', 'img/figure-T1.jpg', 'img/figure-T2.jpg', 'img/figure-T3.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    // only keep real answers: a 404 or a Wi-Fi login page must never be cached as app.js or pool.json
    if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
