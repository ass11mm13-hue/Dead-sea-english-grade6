const cacheName = 'dead-sea-app-v12';
const mediaCacheName = 'dead-sea-lesson-media-v1';
const scopeUrl = new URL(self.registration.scope);
const homepage = new URL('./', scopeUrl).href;
const appAssets = [
  './', 'pwa.js', 'manifest.webmanifest', 'workshop-viewer.js?v=3', 'workshop-viewer.css',
  'media/app-icon-192.png', 'media/app-icon-512.png',
  'media/asmaa-hero-portrait.webp', 'media/dead-sea-map-hero.webp',
  'media/dead-sea-expedition.webp', 'media/dead-sea-ein-feshkha.webp',
  'media/dead-sea-word-backpack.webp', 'media/dead-sea-speaking.webp',
  'media/dead-sea-reading.webp', 'media/tasneem-nesma-palestinian.webp',
  'media/tasneem-speech-sprite.webp', 'media/nesma-speech-sprite.webp',
  'media/dead-sea-full-lesson.webp', 'media/present-perfect.webp',
  'media/english-for-palestine-6b-dead-sea-pages-2-4.pdf',
  ...[1, 2, 3, 4, 5].map(slide => `media/workshop-slides/slide-${slide}.webp${slide === 4 ? '?v=2' : ''}`),
].map(path => new URL(path, scopeUrl).href);
const cacheableAssets = new Set(appAssets);
const lessonMedia = [
  'media/dead-sea-intro-asmaa-mansour-elevenlabs.mp4',
  'media/tasneem-nesma-ar.mp4?v=voices',
  'media/present-perfect.mp4', 'media/present-perfect.ar.vtt', 'media/present-perfect.en.vtt',
  'media/dead-sea-full-lesson.mp4', 'media/dead-sea-full-lesson.ar.vtt', 'media/dead-sea-full-lesson.en.vtt',
].map(path => new URL(path, scopeUrl).href);
const lessonMediaUrls = new Set(lessonMedia);
let mediaDownload;

self.addEventListener('message', event => {
  const reply = event.ports[0];
  const action = event.data?.type;
  if (!reply || !['offline-status', 'offline-download'].includes(action)) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(mediaCacheName);
      if (action === 'offline-download') {
        mediaDownload ??= cache.addAll(lessonMedia).finally(() => { mediaDownload = null; });
        await mediaDownload;
      }
      const urls = new Set((await cache.keys()).map(request => request.url));
      reply.postMessage({ ready: lessonMedia.every(url => urls.has(url)) });
    } catch {
      reply.postMessage({ error: true });
    }
  })());
});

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
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scopeUrl.origin || !url.pathname.startsWith(scopeUrl.pathname)) return;

  if (lessonMediaUrls.has(url.href) || (url.href !== homepage && cacheableAssets.has(url.href))) {
    event.respondWith((async () => {
      const cache = await caches.open(lessonMediaUrls.has(url.href) ? mediaCacheName : cacheName);
      const saved = await cache.match(request);
      if (!saved) return fetch(request);
      const range = request.headers.get('range');
      return range ? partialResponse(saved, range) : saved;
    })());
    return;
  }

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
  }
});

async function partialResponse(response, range) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range);
  if (!match || (!match[1] && !match[2])) return response;

  const file = await response.blob();
  const last = file.size - 1;
  const start = match[1] ? Number(match[1]) : Math.max(0, file.size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(last, Number(match[2])) : last;
  if (start > last || end < start) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${file.size}` } });
  }

  return new Response(file.slice(start, end + 1, file.type), {
    status: 206,
    headers: {
      'Content-Type': file.type,
      'Content-Range': `bytes ${start}-${end}/${file.size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}
