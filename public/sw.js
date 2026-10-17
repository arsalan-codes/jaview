/* Jaview service worker — offline fallback + static caching.
 *
 * Policy (docs/pwa.md):
 *  - hashed build assets (/\_next/static, /uploads, media extensions):
 *    cache-first, capped LRU
 *  - navigations (HTML): network-first, offline fallback to cached page
 *    or /offline
 *  - NEVER cached: /api/*, /dashboard/*, /admin/*, auth pages, and any
 *    response with Cache-Control no-store/no-cache/private — the server
 *    marks personalized HTML and the worker must respect that (a logged-
 *    out device must not resurface someone's dashboard offline).
 *  - caches live under the `jaview-` prefix only; foreign same-origin
 *    caches are left untouched.
 *  - v5: refreshed splash artwork (compositor CSS transforms, guarded
 *    frame writes, tightened SVG filter regions).
 */
const VERSION = "v5";
const STATIC_CACHE = `jaview-static-${VERSION}`;
const RUNTIME_CACHE = `jaview-runtime-${VERSION}`;
const OFFLINE_URL = "/offline";
const RUNTIME_LIMIT = 60;

const STATIC_ASSETS = [OFFLINE_URL, "/emblem.png", "/icon-192.png", "/pwa-start.html"];

/** Paths whose HTML must always come from the network. */
function isPrivatePath(pathname) {
  return (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password")
  );
}

/** Respect the server's cache intent. */
function isCacheable(response) {
  if (!response || !response.ok) return false;
  const cc = response.headers.get("Cache-Control") ?? "";
  return !/no-store|no-cache|private/i.test(cc);
}

async function trimCache(cacheName) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= RUNTIME_LIMIT) return;
  // FIFO eviction keeps the most recently stored entries.
  await Promise.all(keys.slice(0, keys.length - RUNTIME_LIMIT).map((key) => cache.delete(key)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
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
            .filter((key) =>
            (key.startsWith("jaview-") || key.startsWith("malekano-")) &&
            key !== STATIC_CACHE &&
            key !== RUNTIME_CACHE,
          )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Only same-origin requests.
  if (url.origin !== self.location.origin) return;

  // Never touch API calls.
  if (url.pathname.startsWith("/api")) return;

  // Static assets + images: cache-first (hashed/immutable names).
  if (
    url.pathname.startsWith("/_next/static") ||
    url.pathname.startsWith("/uploads") ||
    /\.(?:svg|png|jpg|jpeg|webp|woff2?|css|js)$/.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (isCacheable(response)) {
              const clone = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => {
                cache.put(request, clone);
                trimCache(RUNTIME_CACHE);
              });
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Private/authenticated pages: network only, no offline bash.
  if (isPrivatePath(url.pathname)) {
    return;
  }

  // Public pages: network-first; offline → cached copy → /offline.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (isCacheable(response)) {
          const clone = response.clone();
          caches.open(RUNTIME_CACHE).then((cache) => {
            cache.put(request, clone);
            trimCache(RUNTIME_CACHE);
          });
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        return caches.match(OFFLINE_URL);
      }),
  );
});
