// The Diet Store Jind — service worker.
// Navigations: network-first so prices/stock/pages are never stale.
// Hashed build assets (/assets/*): cache-first (filename changes per build).
// Same-origin images: stale-while-revalidate for instant repeat views.
// Never touches Supabase/Razorpay/fonts or other cross-origin requests.
const CACHE = "diet-store-v3";
const SHELL = ["/", "/manifest.webmanifest", "/admin-manifest.webmanifest", "/admin-app.html", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isHashedAsset = url.pathname.startsWith("/assets/");
  const isImage = /\.(?:png|jpe?g|webp|gif|svg|ico)$/i.test(url.pathname);

  if (isHashedAsset || isImage) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        // Hashed assets never change: serve cache, no revalidation needed.
        // Images may be replaced under the same name: serve cached instantly
        // and refresh in the background for the next view.
        if (cached) {
          if (!isHashedAsset) event.waitUntil(network.catch(() => undefined));
          return cached;
        }
        return network;
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && request.mode === "navigate") {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          const shell = await caches.match("/");
          if (shell) return shell;
        }
        throw new Error("offline and not cached");
      })
  );
});
