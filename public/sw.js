// Guarda la app completa para abrirla sin internet. La lista de archivos la llena vite.config.ts al compilar.
const FILES = [/*ARCHIVOS*/]; const BOX = 'cumbre-/*VERSION*/';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(BOX).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== BOX).map((x) => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.bin')) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('/', { ignoreVary: true }))); return; }
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then((r) => r ?? fetch(e.request)));
});
