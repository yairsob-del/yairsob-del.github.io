// Raise VERSION with every release, and the same number after the file names in index.html and install.html.
const VERSION = 'pause-25';

// Without the code nothing is installed, and whatever worked before keeps working.
self.addEventListener('install', event => event.waitUntil((async () => {
  const saved = await (await caches.open('unlock')).match('key');
  if (!saved) throw new Error('locked');
  // GitHub serves old copies for up to ten minutes after a release. A new address skips them, or they would be kept for good.
  const file = await fetch(`app.bin?${VERSION}`, { cache: 'reload' });
  if (!file.ok) throw new Error(file.status);
  const data = await file.arrayBuffer(), key = await crypto.subtle.importKey('raw', await saved.arrayBuffer(), 'AES-GCM', false, ['decrypt']);
  const app = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12))));
  if (app.version !== VERSION) throw new Error('mixed releases');
  const cache = await caches.open(VERSION);
  await Promise.all(Object.entries(app.files).map(([path, [type, body]]) =>
    cache.put(path, new Response(Uint8Array.from(atob(body), c => c.charCodeAt(0)), { headers: { 'Content-Type': type } }))));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  // Other sites under the same github.io address share this cache storage, so only touch our own.
  const old = (await caches.keys()).filter(key => key.startsWith('pause-') && key !== VERSION);
  await Promise.all(old.map(key => caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    return await cache.match(event.request, { ignoreSearch: true }) || fetch(event.request);
  })());
});