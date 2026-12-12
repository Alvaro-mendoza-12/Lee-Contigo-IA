// LeeContigo service worker.
// It caches only public, versioned assets and the offline page. Pages and API
// answers are never stored: devices are often shared at home and at school,
// and reading data belongs to one adult or one reader.
const VERSION = "v1";
const STATIC_CACHE = "leecontigo-static-" + VERSION;
// A plain HTML page: a Next.js page would try to route to the failed URL.
const OFFLINE_URL = "/offline.html";
const LUMA = "/characters/luma/poster-v3.webp";
const MAX_ASSETS = 160;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, LUMA, "/icons/icono-192.png"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("leecontigo-") && key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function isPublicAsset(url) {
  return ["/_next/static/", "/images/", "/characters/", "/icons/"].some(
    (prefix) => url.pathname.startsWith(prefix),
  );
}

// Old build chunks pile up across releases: keep the newest entries only.
async function trim(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS)))
    await cache.delete(key);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Pages always come from the network; without connection, a friendly page.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((page) => page || Response.error()),
      ),
    );
    return;
  }

  if (!isPublicAsset(url)) return;
  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type === "basic") {
        await cache.put(request, response.clone());
        event.waitUntil(trim(cache));
      }
      return response;
    }),
  );
});
