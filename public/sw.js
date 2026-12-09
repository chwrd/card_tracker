const CACHE_NAME = 'howcard-v2';

const STALE_WHILE_REVALIDATE_PREFIXES = [
  '/_next/static/',
  '/cards/',
  '/airlines/',
  '/hotels/',
  '/rail/',
  '/issuers/',
];

const STALE_WHILE_REVALIDATE_EXACT = new Set([
  '/api/catalog-snapshot',
  '/api/transfer-database',
  '/787fav.png',
  '/icon-512.png',
  '/icon-192.png',
  '/apple-touch-icon.png',
]);

function isNextDevRequest(pathname) {
  return (
    pathname.startsWith('/_next/webpack-hmr') ||
    pathname.includes('__nextjs') ||
    pathname.includes('.hot-update.')
  );
}

function isStaleWhileRevalidateAsset(pathname) {
  if (STALE_WHILE_REVALIDATE_EXACT.has(pathname)) {
    return true;
  }
  if (pathname.startsWith('/cards/')) {
    return pathname.endsWith('.webp');
  }
  return STALE_WHILE_REVALIDATE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function staleWhileRevalidate(event) {
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      const networkPromise = fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            cache.put(event.request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      const networkResponse = await networkPromise;
      return networkResponse || Response.error();
    })
  );
}

function networkFirstWithFallback(event, fallbackToRoot) {
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(event.request);
        if (cached) return cached;
        if (fallbackToRoot) {
          const root = await cache.match('/');
          if (root) return root;
        }
        return Response.error();
      })
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(['/']).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (isNextDevRequest(url.pathname)) return;

  if (event.request.mode === 'navigate') {
    networkFirstWithFallback(event, true);
    return;
  }

  if (isStaleWhileRevalidateAsset(url.pathname)) {
    staleWhileRevalidate(event);
    return;
  }

  networkFirstWithFallback(event, false);
});
