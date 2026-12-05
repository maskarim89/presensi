/* Service Worker Presensi Yasafi — dibuat otomatis oleh build.mjs */
const VERSION = '1b0e60cf';
const SHELL = 'shell-' + VERSION;
const RUNTIME = 'runtime-v1';
const PRECACHE = ["/","/assets/app.f473a752.css","/assets/app.4a98a6f0.js","/manifest.webmanifest","/offline.html","/icons/icon-192.png","/icons/icon-512.png","/icons/apple-touch-icon.png"];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function swr(req, cacheName, cacheKey) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(cacheKey || req);
  const net = fetch(req).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(cacheKey || req, res.clone());
    return res;
  }).catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // KEAMANAN: jangan pernah menyentuh Supabase / API / data & autentikasi — selalu langsung ke jaringan.
  if (url.origin !== location.origin && !CDN_HOSTS.includes(url.hostname)) return;

  // Halaman (navigasi): tampil instan dari cache, diperbarui di latar belakang.
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const res = await swr(new Request('/'), SHELL, '/');
      if (res && res.type !== 'error') return res;
      return (await caches.match('/offline.html')) || Response.error();
    })());
    return;
  }

  // Aset ber-hash: cache-first (tidak pernah berubah).
  if (url.origin === location.origin && url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) caches.open(SHELL).then((c) => c.put(req, res.clone()));
      return res;
    })));
    return;
  }

  // Library CDN, font, ikon, manifest: stale-while-revalidate.
  e.respondWith(swr(req, RUNTIME));
});

self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
