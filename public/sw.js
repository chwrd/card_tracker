const SHELL_CACHE = 'howcard-shell-v4';
const STATIC_CACHE = 'howcard-static-v4';
const MEDIA_CACHE = 'howcard-media-v4';
const API_CACHE = 'howcard-api-v4';
const ACTIVE_CACHES = new Set([SHELL_CACHE, STATIC_CACHE, MEDIA_CACHE, API_CACHE]);

const MAX_STATIC_ENTRIES = 250;
const MAX_MEDIA_ENTRIES = 350;
const API_TIMEOUT_MS = 3500;

const PRECACHE_ROUTES = [
  '/',
  '/cards',
  '/cards/browse',
  '/cards/changes',
  '/calendar',
  '/optimizer',
  '/transfer-partners',
  '/settings',
  '/about',
  '/support',
  '/landing',
];

const PRECACHE_STATIC = [
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

const MEDIA_PREFIXES = [
  '/cards/',
  '/airlines/',
  '/hotels/',
  '/rail/',
  '/issuers/',
];

const STATIC_EXACT_ASSETS = new Set(PRECACHE_STATIC);

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#090a0c" />
  <title>Offline — howcard</title>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0;
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: #090a0c;
      color: #f4f4f5;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 400px;
      border-radius: 16px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: #121418;
      padding: 24px;
      text-align: center;
    }
    h1 { margin: 0 0 8px; font-size: 18px; font-weight: 600; }
    p { margin: 0 0 20px; font-size: 14px; line-height: 1.5; color: #a1a1aa; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
    button, a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0 16px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 500;
      text-decoration: none;
      cursor: pointer;
    }
    button {
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: #181b21;
      color: #f4f4f5;
    }
    a {
      border: 1px solid transparent;
      background: #e4e4e7;
      color: #090a0c;
    }
  </style>
</head>
<body>
  <main class="card">
    <h1>You are offline</h1>
    <p>This page has not been cached for offline viewing yet. Reconnect to load it, or return to a cached view.</p>
    <div class="actions">
      <button type="button" onclick="window.location.reload()">Try Again</button>
      <a href="/">Go to Dashboard</a>
    </div>
  </main>
</body>
</html>`;

function isNextDevRequest(pathname) {
  return (
    pathname.startsWith('/_next/webpack-hmr') ||
    pathname.includes('__nextjs') ||
    pathname.includes('.hot-update.')
  );
}

function isCacheableResponse(response) {
  if (!response || !response.ok) return false;
  if (response.type !== 'basic' && response.type !== 'cors') return false;
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (cacheControl.includes('no-store')) return false;
  return true;
}

function isNextStaticAsset(pathname) {
  return pathname.startsWith('/_next/static/');
}

function isMediaAsset(pathname) {
  if (STATIC_EXACT_ASSETS.has(pathname)) return true;
  if (pathname.startsWith('/cards/')) return pathname.endsWith('.webp');
  return MEDIA_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isRscRequest(request, url) {
  return request.headers.get('RSC') === '1' || url.searchParams.has('_rsc');
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  for (let i = 0; i < excess; i += 1) {
    await cache.delete(keys[i]);
  }
}

async function precacheUrls(cacheName, urls) {
  const cache = await caches.open(cacheName);
  await Promise.allSettled(
    urls.map(async (url) => {
      try {
        const response = await fetch(new Request(url, { cache: 'reload' }));
        if (isCacheableResponse(response)) {
          await cache.put(url, response);
        }
      } catch {
        // Ignore individual precache failures so install still succeeds.
      }
    })
  );
}

async function handleStaticCacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      await cache.put(request, response.clone());
      await trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES);
    }
    return response;
  } catch {
    return Response.error();
  }
}

async function handleMediaStaleWhileRevalidate(request) {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then(async (response) => {
      if (isCacheableResponse(response)) {
        await cache.put(request, response.clone());
        await trimCache(MEDIA_CACHE, MAX_MEDIA_ENTRIES);
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  return networkResponse || Response.error();
}

async function handleApiNetworkFirst(request) {
  const cache = await caches.open(API_CACHE);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (isCacheableResponse(response)) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    clearTimeout(timeoutId);
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(
      JSON.stringify({ error: 'Offline', offline: true }),
      {
        status: 503,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}

async function handleRscNetworkFirst(request) {
  try {
    return await fetch(request);
  } catch {
    return Response.error();
  }
}

async function handleNavigationNetworkFirst(request, url) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = (await cache.match(request)) || (await cache.match(url.pathname));
    if (cached) return cached;
    return new Response(OFFLINE_HTML, {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      precacheUrls(SHELL_CACHE, PRECACHE_ROUTES),
      precacheUrls(MEDIA_CACHE, PRECACHE_STATIC),
    ])
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (isNextDevRequest(url.pathname)) return;

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(handleApiNetworkFirst(event.request));
    return;
  }

  if (isRscRequest(event.request, url)) {
    event.respondWith(handleRscNetworkFirst(event.request));
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(handleNavigationNetworkFirst(event.request, url));
    return;
  }

  if (isNextStaticAsset(url.pathname)) {
    event.respondWith(handleStaticCacheFirst(event.request));
    return;
  }

  if (isMediaAsset(url.pathname)) {
    event.respondWith(handleMediaStaleWhileRevalidate(event.request));
  }
});
