// Hi Chinese 3.0 (New HSK 2) — Progressive Web App Service Worker (Isolated HSK 2 Cache)
const SHELL_CACHE = 'hi-chinese-hsk2-shell-v2.1';
const MEDIA_CACHE = 'hi-chinese-hsk2-media-v2.0';

const CORE_ASSETS = [
    './',
    './index.html',
    './manifest.webmanifest',
    './css/styles.css',
    './js/vendor/hanzi-writer.min.js',
    './js/data.js',
    './js/char-decomp.js',
    './js/hanzi-strokes.js',
    './js/audio-manifest.js',
    './js/audio-engine.js',
    './js/stroke-inspector.js',
    './js/app.js',
    './js/pwa.js',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/icon-maskable-512.png',
    './assets/fonts/LXGWWenKai-Subset.woff2'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys.map((k) => {
                    if (k.startsWith('hi-chinese-hsk2-') && k !== SHELL_CACHE && k !== MEDIA_CACHE) {
                        return caches.delete(k);
                    }
                })
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    const isMediaOrFont = url.pathname.includes('/assets/audio/') || url.pathname.includes('/assets/fonts/');

    if (isMediaOrFont) {
        event.respondWith(
            caches.match(req, { ignoreSearch: true }).then((cached) => {
                if (cached) return cached;
                return fetch(req).then((networkResp) => {
                    if (networkResp && networkResp.status === 200) {
                        const clone = networkResp.clone();
                        caches.open(MEDIA_CACHE).then((cache) => cache.put(req, clone));
                    }
                    return networkResp;
                });
            })
        );
        return;
    }

    event.respondWith(
        caches.match(req, { ignoreSearch: true }).then((cached) => {
            const fetchPromise = fetch(req).then((networkResp) => {
                if (networkResp && networkResp.status === 200) {
                    const clone = networkResp.clone();
                    caches.open(SHELL_CACHE).then((cache) => cache.put(req, clone));
                }
                return networkResp;
            }).catch(() => cached);

            return cached || fetchPromise;
        })
    );
});
