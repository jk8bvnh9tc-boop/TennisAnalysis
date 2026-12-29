const base = new URL(self.registration.scope);
const cachePrefix = `mbs-sports-lab:${base.pathname}:`;
const cacheName = `${cachePrefix}82.5-test`;
const paths = [
  './', 'index.html', 'lab.css', 'lab.js', 'lab-theme.css', 'lab-theme.js', 'matchdna.html', 'reactiondna.html',
  'athletik/', 'athletik/index.html',
  'manifest.webmanifest?v=825', 'apple-touch-icon.png?v=825',
  'favicon-32x32.png?v=825', 'favicon.svg?v=825', 'icon-192.png?v=825',
  'icon-512.png?v=825', 'icon-512-maskable.png?v=825', 'match-hero.webp?v=825'
];
const freshPages = new Set(['./', 'index.html', 'matchdna.html', 'reactiondna.html', 'athletik/', 'athletik/index.html'].map(path => new URL(path, base).href));
const urls = new Set(paths.map(path => new URL(path, base).href));

self.addEventListener('install', event => {
  const files = [...urls].map(url => new Request(url, {cache: 'reload'}));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') url.search = '';
  if (!urls.has(url.href)) return;
  if (request.mode === 'navigate' && freshPages.has(url.href)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {cache: 'no-cache'});
        if (response.ok) {
          // Refresh the installed page after a successful online navigation.
          // A storage failure must never block the online response.
          try { const cache = await caches.open(cacheName); await cache.put(url.href, response.clone()); } catch {}
          return response;
        }
      } catch {
        // Fall back to the installed copy when offline.
      }
      const cache = await caches.open(cacheName);
      return await cache.match(url.href) || Response.error();
    })());
    return;
  }
  event.respondWith(caches.open(cacheName).then(async cache => {
    return await cache.match(url.href) || fetch(request);
  }));
});
