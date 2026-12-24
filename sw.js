// Đổi số phiên bản mỗi khi sửa index.html để máy đã cài nhận bản mới chắc chắn.
const CACHE = 'thu-chi-v12';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icons/heo-180.png',
  './icons/heo-192.png',
  './icons/heo-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('thu-chi-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function fetchAndCache(request, cacheKey) {
  // Luôn hỏi lại máy chủ, không dùng bản trình duyệt nhớ tạm, để mở app là thấy bản mới
  const response = await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' });
  if (response.ok && response.type === 'basic' && !response.redirected) {
    const cache = await caches.open(CACHE);
    await cache.put(cacheKey, response.clone());
  }
  return response;
}

// Trang chính: ưu tiên mạng tối đa 3 giây, quá thời gian hoặc mất mạng thì dùng bản đã lưu.
async function openPage(event) {
  const network = fetchAndCache(event.request, './index.html');
  event.waitUntil(network.catch(() => undefined));
  const cached = await caches.match('./index.html');
  if (!cached) return network;
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), 3000));
  return Promise.race([network.catch(() => cached), timeout]);
}

// Icon, manifest: trả bản đã lưu ngay, đồng thời cập nhật ngầm.
async function openAsset(event) {
  const cached = await caches.match(event.request);
  const network = fetchAndCache(event.request, event.request);
  if (!cached) return network;
  event.waitUntil(network.catch(() => undefined));
  return cached;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Không can thiệp vào API: khác tên miền, không phải GET, hoặc /api/.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;
  // App "Hôm nay ăn gì" có service worker riêng.
  if (url.pathname.includes('/an-gi/')) return;
  event.respondWith(request.mode === 'navigate' ? openPage(event) : openAsset(event));
});
