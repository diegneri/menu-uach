/* Menú UACh: abre al instante desde la copia guardada.
   - Shell (página/icono/manifest): caché primero; una versión nueva
     llega con el service worker nuevo (caché nueva), sin descargar
     745 KB en cada apertura en celulares lentos.
   - Menú y avisos: copia al instante y actualización en segundo
     plano para la próxima apertura.
   - La v1 NO se precarga (pesa 554 KB): se guarda solo si se visita. */
const CACHE = 'menu-uach-v62';
const IS_UPDATE = !!self.registration.active;
const SHELL = ['./', 'index.html', 'manifest.json', 'icon.png', 'menu.json', 'avisos.json', 'datos-pesados.js'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(SHELL.map(async u => {
        const fresh = await fetch(u + (u.includes('?') ? '&' : '?') + '__v=62', {cache:'reload'});
        if (fresh && fresh.ok) await cache.put(u, fresh);
      })))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(async () => {
        if (!IS_UPDATE) return;
        const wins = await self.clients.matchAll({type:'window', includeUncontrolled:true});
        await Promise.allSettled(wins
          .filter(c => c.url.includes('/menu-uach/') && !c.url.includes('/menu-uach/v1/'))
          .map(c => c.navigate(c.url)));
      })
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const isData = /(menu|avisos)\.json$/.test(url.pathname);
  const forceFresh = url.searchParams.has('refresh') || url.searchParams.has('sugerencia');

  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(event.request, {ignoreSearch: true});
      if (hit && !isData && !forceFresh) return hit;
      const network = fetch(event.request, {cache: 'no-cache'})
        .then(response => {
          if (response && response.ok) cache.put(event.request, response.clone());
          return response;
        })
        .catch(() => null);
      if (forceFresh) { const fresh = await network; if (fresh) return fresh; }
      if (hit) { event.waitUntil(network); return hit; }
      const fresh = await network;
      return fresh || cache.match('index.html');
    })
  );
});
