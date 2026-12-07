const CACHE_NAME = "fgb-cockpit-v2.5";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./admin.html",
  "./style.css",
  "./dati.js",
  "./firebase-config.js",
  "./firebase-sync.js",
  "./hud-fx.js",
  "./manifest.json"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-First: prende sempre la versione nuova da GitHub se c'è internet
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((networkRes) => {
        const copy = networkRes.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return networkRes;
      })
      .catch(() => caches.match(event.request))
  );
});
