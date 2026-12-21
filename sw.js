/* Menú UACh: la página abre AL INSTANTE con la copia guardada y se
   actualiza en segundo plano; menú y avisos también salen de la copia
y se actualizan en segundo plano. Sin conexión, lo último guardado. */
const CACHE = 'menu-uach-v22';
const SHELL = ['./', 'index.html', 'manifest.json', 'icon.png', 'menu.json', 'avisos.json', 'v1/index.html'];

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
  const isData = /(menu|avisos)\.json$/.test(url.pathname);

  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(event.request, {ignoreSearch: true});
      const network = fetch(event.request, {cache: 'no-cache'})
        .then(response => {
          if (response && response.ok) cache.put(event.request, response.clone());
          return response;
        })
        .catch(() => null);
      /* todo, incluidos menú y avisos: copia al instante,
         actualización en segundo plano para la próxima apertura */
      if (url.searchParams.has('refresh') || url.searchParams.has('sugerencia')) { const fresh = await network; if (fresh) return fresh; }
      if (hit) { event.waitUntil(network); return hit; }
      if (isData) return (await network) || cache.match('index.html');
      /* página y recursos: copia inmediata + actualización en segundo plano */
      if (hit) { event.waitUntil(network); return hit; }
      const fresh = await network;
      return fresh || cache.match('index.html');
    })
  );
});
