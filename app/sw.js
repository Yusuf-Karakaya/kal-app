// Service worker: çevrimdışı önbellek + bildirim tıklama
const CACHE = 'kal-v31';
// Fotoğraf tanıma dosyaları büyük ve değişmez: ilk kullanımda inip sürümler arasında kalır
const VENDOR = 'kal-vendor-2';
const ASSETS = ['./', './index.html', './style.css', './core.js', './scan.js', './quick.js', './day.js', './hold.js', './goal.js', './fs.js', './move.js', './app.js', './manifest.json', './icon.svg', './icon-192.png', './badge-96.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== VENDOR).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const own = url.origin === self.location.origin;
  // Barkod sorgusu ve Claude istekleri önbelleğe girmez
  if (!own && !/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
  if (own && url.pathname.includes('/vendor/')) {
    e.respondWith(caches.open(VENDOR).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const action = e.action; // 'water250' gibi
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        client.postMessage({ type: 'notification-action', action });
        if ('focus' in client) return client.focus();
      }
      const url = action ? './index.html?action=' + encodeURIComponent(action) : './index.html';
      return self.clients.openWindow(url);
    })
  );
});
