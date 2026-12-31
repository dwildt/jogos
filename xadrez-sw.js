const CACHE = 'xadrez-v1';
const ASSETS = [
  'xadrez.html',
  'xadrez.webmanifest',
  'xadrez/icon.svg',
  'xadrez/icon-192.png',
  'xadrez/icon-512.png',
  'xadrez/icon-maskable-512.png',
  'xadrez/apple-touch-icon.png',
].map(p => new URL(p, self.location.href).href);

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('xadrez-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !ASSETS.includes(req.url)) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || Response.error()))
  );
});
