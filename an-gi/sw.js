// Đổi số phiên bản mỗi khi sửa index.html.
const CACHE = 'an-gi-v1';
const SHELL = ['./', './index.html', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('an-gi-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fresh(request, key) {
  const response = await fetch(request);
  if (response.ok && response.type === 'basic' && !response.redirected) await (await caches.open(CACHE)).put(key, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const key = request.mode === 'navigate' ? './index.html' : request;
  event.respondWith((async () => {
    const network = fresh(request, key);
    event.waitUntil(network.catch(() => undefined));
    const cached = await (await caches.open(CACHE)).match(key);
    if (!cached) return network;
    // Ưu tiên bản mới tối đa 3 giây, mất mạng thì dùng bản đã lưu.
    return Promise.race([network.catch(() => cached), new Promise((done) => setTimeout(() => done(cached), 3000))]);
  })());
});
