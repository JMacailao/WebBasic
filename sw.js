/* WebBasic service worker: keeps the app working offline.
   Bump VERSION whenever app files change so users get the new version. */
const VERSION = 'webbasic-v1.1.0';
const FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/app.css',
  'vendor/jszip.min.js',
  'js/util.js',
  'js/controls.js',
  'js/runtime.js',
  'js/generate.js',
  'js/store.js',
  'js/github.js',
  'js/sync.js',
  'js/editor.js',
  'js/panels.js',
  'js/layout.js',
  'js/screens.js',
  'js/app.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/* App files: cache first, refreshed in the background. Everything else (GitHub API, CDNs): network. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
