const CACHE_NAME = 'suivi-shell-v26';
const APP_PATH = './Suivi%20_%20habitudes%20et%20activit%C3%A9s.html';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([
      new URL('./index.html', self.registration.scope),
      new URL(APP_PATH, self.registration.scope),
      new URL('./manifest.webmanifest', self.registration.scope),
      new URL('./icon.svg', self.registration.scope),
      new URL('./fmind-logo.png', self.registration.scope),
      new URL('./icon-192.png', self.registration.scope),
      new URL('./icon-512.png', self.registration.scope),
      new URL('./apple-touch-icon.png', self.registration.scope),
      new URL('./landing/press-start-2p.ttf', self.registration.scope),
      new URL('./landing/vt323.ttf', self.registration.scope),
      new URL('./landing/app-today.png', self.registration.scope),
      new URL('./landing/app-habits.png', self.registration.scope),
      new URL('./landing/app-pomodoro.png', self.registration.scope),
      new URL('./landing/app-stats.png', self.registration.scope),
      new URL('./landing/app-pc.png', self.registration.scope),
      new URL('./landing/app-tablet.png', self.registration.scope),
      new URL('./auth.html', self.registration.scope),
      new URL('./vendor/supabase.js', self.registration.scope)
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('suivi-shell-') && name !== CACHE_NAME).map(name => caches.delete(name)));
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
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
        return response;
      } catch {
        const cached = await caches.match(request);
        return cached || caches.match(new URL(APP_PATH, self.registration.scope));
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
