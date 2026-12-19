const cacheName = 'dead-sea-app-v1';
const scopeUrl = new URL(self.registration.scope);
const homepage = new URL('./', scopeUrl).href;
const appAssets = [
  './', 'pwa.js', 'manifest.webmanifest',
  'media/app-icon-192.png', 'media/app-icon-512.png',
  'media/asmaa-hero-portrait.webp', 'media/dead-sea-map-hero.webp',
  'media/dead-sea-expedition.webp', 'media/dead-sea-ein-feshkha.webp',
  'media/dead-sea-word-backpack.webp', 'media/dead-sea-speaking.webp',
  'media/dead-sea-reading.webp', 'media/tasneem-nesma-palestinian.webp',
  'media/tasneem-speech-sprite.webp', 'media/nesma-speech-sprite.webp',
  'media/dead-sea-full-lesson.webp', 'media/present-perfect.webp',
  'media/english-for-palestine-6b-dead-sea-pages-2-4.pdf',
].map(path => new URL(path, scopeUrl).href);
const cacheableAssets = new Set(appAssets);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(appAssets.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('dead-sea-app-') && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== scopeUrl.origin || !url.pathname.startsWith(scopeUrl.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(request);
        if (response.ok && [scopeUrl.pathname, new URL('index.html', scopeUrl).pathname].includes(url.pathname)) {
          await cache.put(homepage, response.clone());
        }
        return response;
      } catch {
        return (await cache.match(homepage)) || Response.error();
      }
    })());
    return;
  }

  if (cacheableAssets.has(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(request)) || fetch(request);
    })());
  }
});
