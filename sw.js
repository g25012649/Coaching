// Réseau d'abord pour recevoir les mises à jour, copie locale quand la salle ne capte pas.
const C = 'juju-2';
const FILES = ['./', 'style.css', 'lib.js', 'parse.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'fonts/barlow-latin-400-normal.woff2', 'fonts/barlow-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('juju-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(C), stop = new AbortController(), t = setTimeout(() => stop.abort(), 3000);
    try { const r = await fetch(e.request.url, { signal: stop.signal, cache: 'no-cache' }); if (r.ok) c.put(e.request.url, r.clone()); return r; }
    catch (err) { return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await c.match('./')) || Response.error(); }
    finally { clearTimeout(t); }
  })());
});
