/* My Lapak PWA service worker v120-pwa1
   Aman: hanya app-shell + aset publik yang di-cache.
   TIDAK PERNAH cache: order/customer/bukti/lisensi/private/token,
   Firestore/Google API (cross-origin), /track.html, /version.json,
   request non-GET, dan URL ber-query (cfg/item/no/dll).
   Checkout tetap validasi server (Firestore) seperti sebelumnya. */
const CACHE = 'lapak-shell-v120-pwa1';
const PRECACHE = [
  '/offline.html',
  '/manifest.webmanifest',
  '/manifest-kasir.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png'
];
const SHELL_PATHS = ['/', '/index.html', '/kasir.html'];
const STATIC_PREFIXES = ['/icons/'];
const STATIC_FILES = ['/manifest.webmanifest', '/manifest-kasir.webmanifest', '/offline.html', '/driver-marker.png', '/website/my-lapak-logo.png', '/website/my-lapak-logo.jpg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function isStaticAsset(url) {
  return STATIC_FILES.includes(url.pathname) || STATIC_PREFIXES.some((p) => url.pathname.startsWith(p));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Firestore/API: network-only
  if (url.search) return; // ber-query: network-only (cfg/item/no/customer)
  if (url.pathname === '/version.json' || url.pathname === '/track.html' || url.pathname === '/sw.js') return;

  const isCatalogShell = /^\/k\/[A-Za-z0-9]+\/?$/.test(url.pathname);
  if (req.mode === 'navigate' && (SHELL_PATHS.includes(url.pathname) || isCatalogShell)) {
    const shellKey = url.pathname === '/kasir.html' ? '/kasir.html' : '/index.html';
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(shellKey, copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match(shellKey)) || (await cache.match('/offline.html'));
        })
    );
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        const network = fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }).catch(() => hit);
        return hit || network;
      })
    );
  }
  // Selain allowlist di atas: network-only (default browser).
});
