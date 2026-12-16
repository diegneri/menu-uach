/* Menú UACh: abre al instante con lo último guardado y se actualiza
   en segundo plano cuando hay conexión. Sin conexión muestra la copia. */
const CACHE = 'menu-uach-v2';
const SHELL = ['./', 'index.html', 'manifest.json', 'icon.png', 'menu.json', 'avisos.json'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(SHELL.map(u => cache.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  /* copia inmediata + actualización en segundo plano */
  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(event.request, {ignoreSearch: true});
      const network = fetch(event.request, {cache: 'no-cache'})
        .then(response => {
          if (response && response.ok) cache.put(event.request, response.clone());
          return response;
        })
        .catch(() => null);
      if (hit) {
        event.waitUntil(network);
        return hit;
      }
      const fresh = await network;
      return fresh || cache.match('index.html');
    })
  );
});
