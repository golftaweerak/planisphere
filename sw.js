const CACHE_PREFIX = 'planisphere-';
const CACHE_NAME = `${CACHE_PREFIX}v62`;

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/tokens.css',
  './styles/main.css',
  './js/astronomy.js',
  './js/constellations.js',
  './js/sky-preview.js',
  './js/quiz.js',
  './js/glossary.js',
  './js/viewport.js',
  './share/tooltip.js',
  './js/math-render.js',
  './js/app.js',
  './assets/icon.svg',
  './share/aurora-shell.css',
  './share/aurora-sidebar.js',
  './share/canvas-labels.js',
  './share/math-core.js',
  './share/realworld/physics-solvers.js',
  './share/sim-bridge.js',
  './share/sims-catalog.js',
  './share/sim-gamification.js',
  './share/fonts/kanit-500-thai.woff2',
  './share/fonts/kanit-500-latin.woff2',
  './share/fonts/kanit-600-thai.woff2',
  './share/fonts/kanit-600-latin.woff2',
  './share/fonts/kanit-700-thai.woff2',
  './share/fonts/kanit-700-latin.woff2',
  './share/fonts/sarabun-400-thai.woff2',
  './share/fonts/sarabun-400-latin.woff2',
  './share/fonts/sarabun-500-thai.woff2',
  './share/fonts/sarabun-500-latin.woff2',
  './share/fonts/sarabun-600-thai.woff2',
  './share/fonts/sarabun-600-latin.woff2',
  './share/fonts/sarabun-700-thai.woff2',
  './share/fonts/sarabun-700-latin.woff2',
];

// Non-blocking deferred warm-cache for heavy constellation wheel & Milky Way textures (OfflineFirstLoad < 2000ms)
const DEFERRED_IMAGE_URLS = [
  './assets/star-map-1.webp',
  './assets/star-map-b-1.webp',
  './assets/scale-1.webp',
  './assets/star-map-2.webp',
  './assets/star-map-b-2.webp',
  './assets/scale-2.webp',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/milkyway-gaia.jpg',
];

function isCodeAsset(pathname) {
  return pathname.endsWith('/') || /\.(?:html|css|js|mjs|webmanifest)$/i.test(pathname);
}

function isCacheable(res) {
  return Boolean(res && res.status === 200 && (res.type === 'basic' || res.type === 'cors'));
}

function matchCurrentCache(req, opts) {
  return caches.open(CACHE_NAME).then((c) => c.match(req, opts));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        PRECACHE_URLS.map(async (u) => {
          const req = isCodeAsset(u) ? new Request(u, { cache: 'no-cache' }) : u;
          const res = await fetch(req);
          if (!isCacheable(res)) {
            throw new Error(`Failed to precache ${u}: ${res ? res.status : 'no response'}`);
          }
          await cache.put(u, res);
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            // ลบเฉพาะแคชเก่าของ planisphere เท่านั้น! ไม่ไปลบแคชของแล็บอื่นหรือเว็บคลัง
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
      .then(() => {
        setTimeout(() => {
          caches.open(CACHE_NAME).then((cache) => {
            Promise.allSettled(
              DEFERRED_IMAGE_URLS.map((u) =>
                cache.match(u, { ignoreSearch: true }).then((hit) =>
                  hit ? null : fetch(u).then((res) => (isCacheable(res) ? cache.put(u, res) : null)).catch(() => null)
                )
              )
            );
          }).catch(() => {});
        }, 3500);
      })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (isCacheable(response)) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy).catch(() => {}))
            );
          }
          return response;
        })
        .catch(() =>
          matchCurrentCache('./index.html', { ignoreSearch: true })
            .then((cached) => cached || Response.error())
        )
    );
    return;
  }

  if (isCodeAsset(url.pathname)) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (isCacheable(response)) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, copy).catch(() => {}))
            );
          }
          return response;
        })
        .catch(() =>
          matchCurrentCache(request, { ignoreSearch: true })
            .then((cached) => cached || Response.error())
        )
    );
    return;
  }

  event.respondWith(
    matchCurrentCache(request, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(request).then((response) => {
        if (isCacheable(response)) {
          const copy = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(url.pathname, copy).catch(() => {}))
          );
        }
        return response;
      }).catch(() => Response.error());
    })
  );
});
