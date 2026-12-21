const CACHE_NAME = 'fmind-shell-v35';
const APP_PATH = './app.html';

const CORE_ASSETS = [
  './index.html',
  './app.html',
  './auth.html',
  './cgu.html',
  './politique-confidentialite.html',
  './Suivi%20_%20habitudes%20et%20activit%C3%A9s.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/config.js',
  './js/i18n.js',
  './js/utils.js',
  './js/schema.js',
  './js/storage.js',
  './js/pomodoro.js',
  './js/neon-sync.js',
  './js/ui-feedback.js',
  './js/sw-update.js',
  './js/main.js',
  './js/auth.js',
  './js/landing.js',
  './js/legal.js',
  './js/redirect.js',
  './js/views/components.js',
  './js/views/today.js',
  './js/views/habits.js',
  './js/views/pomodoro.js',
  './js/views/stats.js',
  './js/views/settings.js',
  './js/views/insights.js',
  './icon.svg',
  './fmind-logo.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS.map(path => new URL(path, self.registration.scope)));
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter(name => (name.startsWith('suivi-shell-') || name.startsWith('fmind-shell-')) && name !== CACHE_NAME)
        .map(name => caches.delete(name))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cached = await caches.match(request, { ignoreSearch: true });
        return cached || caches.match(new URL(APP_PATH, self.registration.scope));
      }
    })());
    return;
  }

  // Stale-While-Revalidate for same-origin static assets
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    const networkPromise = fetch(request)
      .then(response => {
        if (response.ok) {
          void cache.put(request, response.clone());
        }
        return response;
      })
      .catch(() => null);

    if (cached) {
      event.waitUntil(networkPromise);
      return cached;
    }
    const fresh = await networkPromise;
    return fresh || new Response('Offline', { status: 503, statusText: 'Offline' });
  })());
});
