// Service worker de "Mis Rutas": la app funciona sin conexión y sirve los mapas descargados.
const APP = 'app-v3';
const LF = 'https://unpkg.com/leaflet@1.9.4/dist/';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './icon-maskable-512.png', LF + 'leaflet.css', LF + 'leaflet.js',
  LF + 'images/layers.png', LF + 'images/layers-2x.png', LF + 'images/marker-icon.png',
  LF + 'images/marker-icon-2x.png', LF + 'images/marker-shadow.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('app-') && k !== APP).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Teselas del IGN: primero las descargadas; si no están, a la red.
  if (url.hostname === 'www.ign.es' && url.pathname.startsWith('/wmts/')) {
    e.respondWith(caches.open('teselas').then(c => c.match(req.url)).then(r => r || fetch(req)));
    return;
  }
  // Leaflet: de la caché si está.
  if (url.hostname === 'unpkg.com') {
    e.respondWith(caches.match(req.url).then(r => r || fetch(req).then(n => {
      const cp = n.clone(); caches.open(APP).then(c => c.put(req.url, cp)); return n;
    })));
    return;
  }
  // La propia app: primero la red (para recibir actualizaciones); sin red, la copia guardada.
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(APP).then(c => c.put(req, cp)); }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
  }
});
