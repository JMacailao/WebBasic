/* WebBasic service worker: keeps the app working offline.
   Bump VERSION whenever app files change so users get the new version. */
const VERSION = 'webbasic-v3.3.0';
const RUN = 'webbasic-run'; /* files for Run in a browser tab, written by js/run.js */
const FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/app.css',
  'vendor/jszip.min.js',
  'vendor/codemirror/codemirror.css',
  'vendor/codemirror/show-hint.css',
  'vendor/codemirror/codemirror.js',
  'vendor/codemirror/mode-xml.js',
  'vendor/codemirror/mode-javascript.js',
  'vendor/codemirror/mode-css.js',
  'vendor/codemirror/mode-htmlmixed.js',
  'vendor/codemirror/mode-clike.js',
  'vendor/codemirror/mode-php.js',
  'vendor/codemirror/mode-sql.js',
  'vendor/codemirror/show-hint.js',
  'vendor/codemirror/closebrackets.js',
  'vendor/codemirror/matchbrackets.js',
  'vendor/codemirror/active-line.js',
  'vendor/codemirror/comment.js',
  'webbasic.config.js',
  'js/util.js',
  'js/controls.js',
  'js/htmltags.js',
  'js/layoutmodel.js',
  'js/runtime.js',
  'js/generate.js',
  'js/store.js',
  'js/github.js',
  'js/sync.js',
  'js/editor.js',
  'js/panels.js',
  'js/layout.js',
  'js/codeeditor.js',
  'js/wizard.js',
  'js/run.js',
  'js/touch.js',
  'js/report.js',
  'js/reports.js',
  'js/templates.js',
  'js/pagetemplates.js',
  'js/checker.js',
  'js/coleditor.js',
  'js/qr.js',
  'vendor/qrcode.js',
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
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== RUN).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

/* App files: newest version first (so updates show at once), the saved copy when offline. Everything else (GitHub API, CDNs): network. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const runBase = new URL('run/', self.registration.scope).pathname;
  if (url.pathname.startsWith(runBase)) { e.respondWith(runFile(url, runBase)); return; }
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || Response.error()))
  );
});

/* Run in a browser tab: serve the project's generated files from the run cache */
async function runFile(url, runBase) {
  if (url.pathname === runBase + '__ping') return new Response('webbasic-run', { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
  const cache = await caches.open(RUN);
  let path = url.origin + url.pathname;
  if (path.endsWith('/')) path += 'index.html';
  const hit = await cache.match(path) || await cache.match(path + '.html');
  if (hit) return hit;
  return new Response('<!DOCTYPE html><meta charset="utf-8"><title>Not found</title><body style="font:14px Segoe UI,sans-serif;padding:24px"><h1 style="font-size:18px">Not found</h1><p>This file is not in your project. Press <b>Run</b> in WebBasic again.</p></body>',
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
