// Service worker: guarda la app para que funcione sin conexión.
// La página se pide primero a la red (para tener siempre la última versión) y, sin red, sale de la caché.
// El resto (código, texturas, modelos) sale de la caché y se actualiza por detrás.
const CACHE = 'planificador-v4';

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      await c.addAll(['./', './manifest.webmanifest', './icon-192.png']);
      // el código y los estilos que pide la página (cambian de nombre en cada versión)
      const html = await (await fetch('./index.html', { cache: 'no-cache' })).text();
      await c.put('./index.html', new Response(html, { headers: { 'Content-Type': 'text/html' } }));
      const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await c.addAll(assets);
      await self.skipWaiting();
    })(),
  );
});

// la página manda lo que ya ha cargado (antes de que hubiera service worker) para guardarlo
self.addEventListener('message', (e) => {
  const urls = (e.data && e.data.cache) || [];
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        Promise.all(
          urls
            .filter((u) => new URL(u).origin === self.location.origin)
            .map((u) =>
              c.match(u, { ignoreVary: true }).then((hit) => hit || c.add(u).catch(() => {})),
            ),
        ),
      ),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // de las cachés viejas se pasa a la nueva lo que no cambia de nombre (texturas, modelos);
      // el código de /assets/ lleva otro nombre en cada versión y ya se ha bajado nuevo
      const now = await caches.open(CACHE);
      for (const k of await caches.keys()) {
        if (k === CACHE) continue;
        const old = await caches.open(k);
        for (const req of await old.keys()) {
          if (new URL(req.url).pathname.includes('/assets/')) continue;
          if (await now.match(req, { ignoreVary: true })) continue;
          const res = await old.match(req);
          if (res) await now.put(req, res);
        }
        await caches.delete(k);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreVary: true })),
    );
    return;
  }
  e.respondWith(
    caches.open(CACHE).then((c) =>
      c.match(req, { ignoreVary: true }).then((hit) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok) c.put(req, res.clone());
            return res;
          })
          .catch(() => hit);
        return hit || net;
      }),
    ),
  );
});
