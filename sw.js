/* SeraNot Service Worker — Çevrimdışı Öncelikli Uygulama Kabuğu */
const CACHE_NAME = 'seranot-v1.0.1';
const APP_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './js/calc.js',
  './js/storage.js',
  './js/app.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // Yalnızca HTML sayfa gezintilerinde çevrimdışı kabuğa düş; .js/.json/.png gibi dosyaları olduğu gibi sun.
    const isHtmlRoute = url.pathname === '/' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
    if (isHtmlRoute) {
      event.respondWith(
        caches.match('./index.html').then((cached) =>
          cached || fetch(req).catch(() => caches.match('./index.html'))
        )
      );
      return;
    }
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      });
    })
  );
});
