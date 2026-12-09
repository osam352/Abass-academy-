// Minimal service worker: caches only static assets and an offline fallback. Never caches pages with user data or API calls.
const CACHE = 'abass-static-v2';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/brand-logo.jpg', '/icon-192.png', '/icon-512.png', '/offline.html'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin && (u.pathname.startsWith('/_next/static/') || u.pathname.startsWith('/icon-'))) {
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then((x) => { const cp = x.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); return x; })));
  } else if (r.mode === 'navigate') {
    e.respondWith(fetch(r).catch(() => caches.match('/offline.html')));
  }
});
