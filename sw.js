/* ============================================================================
   FUORI GIRI BIKERS · SERVICE WORKER (v23.1-20261209)
   Gestione cache offline/PWA pulita con priorità network per API e dati
   ============================================================================ */

const CACHE_NAME = 'fgb-cockpit-v23-1-20261209';

const CORE_ASSETS = [
  './',
  './index.html',
  './admin.html',
  './style.css?v=23.1',
  './dati.js?v=23.1',
  './app.js?v=23.1',
  './admin.js?v=23.1',
  './manifest.json',
  './manifest-admin.json',
  './logo-fgb.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Le chiamate API al Cloudflare Worker passano sempre dalla rete
  if (url.hostname.includes('workers.dev')) {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(
            JSON.stringify({ ok: false, error: 'Connessione assente' }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' }
            }
          )
      )
    );
    return;
  }

  // Solo risorse dello stesso dominio
  if (url.origin !== self.location.origin) return;

  // Navigazione HTML: Network-First con fallback alla cache
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Asset statici (CSS, JS, immagini, manifest): Stale-While-Revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
