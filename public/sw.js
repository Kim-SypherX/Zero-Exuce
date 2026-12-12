const CACHE_NAME = 'zero-excuse-v10';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/images/coach/coach-hero.jpg',
  '/images/coach/coach-seated.jpg',
  '/images/coach/coach-polo.jpg',
  '/images/coach/coach-tee.jpg',
  '/images/coach/coach-outdoor.jpg',
  '/images/shop/pack-duo-whey-creatine.jpg',
  '/images/shop/whey-proteine.jpg',
  '/images/shop/creatine-micronisee.jpg',
  '/images/focus/coach-abs-1.jpg',
  '/images/focus/coach-abs-2.jpg',
  '/images/focus/coach-arm-1.jpg',
  '/images/focus/coach-arm-3.jpg',
  '/images/focus/coach-bench-press.jpg',
  '/images/focus/coach-bicep-curl.jpg',
  '/images/focus/coach-chest-1.jpg',
  '/images/focus/coach-double-biceps.jpg',
  '/images/focus/coach-leg-1.jpg',
  '/images/focus/coach-shoulder-3.jpg',
  '/images/focus/focus-bicep-arm.jpg',
  '/images/focus/focus-squat.jpg',
  '/images/focus/focus-lunge.jpg',
  '/images/focus/focus-curl.jpg',
  '/images/focus/focus-bench.jpg',
  '/images/focus/focus-pushup.jpg',
  '/images/focus/focus-abs-bar.jpg',
  '/images/focus/focus-back.jpg',
  '/images/focus/real-abs-core.jpg',
  '/images/focus/real-arms-flex.jpg',
  '/images/focus/real-chest-seated.jpg',
  '/images/focus/real-arms-tee.jpg',
  '/images/focus/real-legs-outdoor.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML page navigations (ensures / and /coach always get fresh Vercel deploys)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone));
          }
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Stale-while-revalidate for static assets & images
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
