/* Offline shell. Bump CACHE on every deploy so clients pick up new files. */
const CACHE = 'calorie-tracker-v13';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // Only this app's old caches: /break/ keeps its own on the same origin.
      .then(keys => Promise.all(keys.filter(k => k.startsWith('calorie-tracker-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Network-first so a deploy shows up immediately, falling back to cache offline. */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Never cache sync traffic — a replayed stale document has no business
  // being merged back in.
  if (url.pathname.startsWith('/api/')) return;
  // The break notebook has its own service worker and offline cache.
  if (url.pathname.startsWith('/break/')) return;
  // The Android app download is large and only fetched once; keep it out of the offline cache.
  if (url.pathname.endsWith('.apk')) return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
