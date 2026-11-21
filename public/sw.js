// PayLater PWA Service Worker - Offline Cache & Fallback
const CACHE_NAME = 'paylater-cache-v2';
const PRECACHE_URLS = ['/', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch((err) => {
        console.warn('Pre-cache asset warning:', err);
      })
  );
  self.skipWaiting();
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

function isCacheable(response) {
  return response && response.ok && (response.type === 'basic' || response.type === 'cors');
}

async function putInCache(request, response) {
  if (!isCacheable(response)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  } catch {
    // Ignore cache write failures (quota, opaque responses, etc.)
  }
}

// Navigation requests are network-first so a new deploy is picked up
// immediately; the cached shell is only used when the network fails.
async function handleNavigation(request) {
  try {
    const networkResponse = await fetch(request);
    await putInCache('/', networkResponse.clone());
    await putInCache(request, networkResponse.clone());
    return networkResponse;
  } catch {
    const cached = (await caches.match(request)) || (await caches.match('/'));
    if (cached) return cached;
    throw new Error('Offline and no cached shell available');
  }
}

// Static assets: stale-while-revalidate. Hashed Next.js chunks are immutable,
// so serving the cached copy first is safe and fast.
async function handleAsset(request) {
  const cached = await caches.match(request);
  const networkPromise = fetch(request)
    .then(async (response) => {
      await putInCache(request, response);
      return response;
    })
    .catch(() => undefined);

  if (cached) return cached;

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  throw new Error('Asset unavailable offline');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // API routes are never cached (sync/auth must always hit the network).
  if (url.pathname.startsWith('/api/')) return;

  // Third-party requests (Google Fonts, avatars) stay network-only.
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(handleNavigation(request));
    return;
  }

  event.respondWith(handleAsset(request));
});
