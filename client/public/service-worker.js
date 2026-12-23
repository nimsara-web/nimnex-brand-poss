// NIMNEX BRAND POS — Service Worker v2
// ✅ Has fetch handler (required for Android Chrome PWA install)
// ✅ Caches static assets + offline fallback

const CACHE_NAME = 'nimnex-pos-v2';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// ===== INSTALL =====
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(STATIC_ASSETS).catch((err) => {
          console.warn('[SW] Some assets failed to cache:', err);
          // Continue install even if some assets fail
          return Promise.resolve();
        });
      })
      .then(() => self.skipWaiting())
  );
});

// ===== ACTIVATE =====
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => {
              console.log('[SW] Deleting old cache:', key);
              return caches.delete(key);
            })
        )
      )
      .then(() => self.clients.claim())
  );
});

// ===== FETCH (REQUIRED for PWA install prompt) =====
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) {
    return;
  }

  // API requests — network only, no cache
  if (url.pathname.startsWith('/api')) {
    event.respondWith(
      fetch(request)
        .then((res) => res)
        .catch(() =>
          new Response(
            JSON.stringify({ message: 'You are offline', error: 'offline' }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            }
          )
        )
    );
    return;
  }

  // Only cache GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Network-first strategy (get fresh data, fall back to cache)
  event.respondWith(
    fetch(request)
      .then((response) => {
        // Cache successful responses
        if (response && response.status === 200 && response.type === 'basic') {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone).catch(() => {});
          });
        }
        return response;
      })
      .catch(() => {
        // Offline — try cache
        return caches.match(request).then((cached) => {
          if (cached) return cached;

          // HTML navigation fallback to index.html (SPA routing)
          if (request.mode === 'navigate') {
            return caches.match('/index.html');
          }

          // Last resort
          return new Response('Offline', {
            status: 503,
            statusText: 'Offline',
            headers: { 'Content-Type': 'text/plain' },
          });
        });
      })
  );
});

// ===== MESSAGE (from client) =====
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

console.log('[SW] NIMNEX BRAND POS Service Worker loaded');
