const CACHE = 'twogether-bubu-yier-v16-20261126';
const APP_ROOT = new URL('./', self.registration.scope);
const HOME = APP_ROOT.href;
const scoped = (value) => new URL(String(value || '').replace(/^\//, ''), APP_ROOT).href;
const CORE = [
  '',
  'manifest.webmanifest',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'avatars/yier.jpg',
  'avatars/bubu-v4.jpg',
  'demo/bubu-yier.jpg',
  'demo/sunset.jpg',
  'demo/city.jpg',
  'demo/flowers.jpg',
  'demo/coffee.jpg',
  'demo/sea.jpg'
].map(scoped);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || '有新的动态' }; }
  const title = payload.title || '拾光 · 有新的动态';
  const target = /^https?:/i.test(payload.url || '') ? payload.url : scoped(payload.url || '');
  const options = {
    body: payload.body || '对方更新了你们的小空间',
    icon: scoped('icon-192.png'),
    badge: scoped('icon-192.png'),
    tag: payload.tag || 'shiguang-update',
    renotify: true,
    data: { url: target || HOME }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || HOME;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find((client) => client.url.startsWith(self.registration.scope));
    if (existing) {
      await existing.focus();
      if ('navigate' in existing) await existing.navigate(target);
      return;
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/') || url.pathname.startsWith('/audio/') || url.pathname.startsWith('/socket.io/')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(new Request(event.request, { cache: 'no-store' }));
        const cache = await caches.open(CACHE);
        cache.put(HOME, response.clone());
        return response;
      } catch {
        return (await caches.match(HOME)) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      if (response.ok) caches.open(CACHE).then((cache) => cache.put(event.request, response.clone()));
      return response;
    })));
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(new Request(event.request, { cache: 'no-store' }));
      if (response.ok) caches.open(CACHE).then((cache) => cache.put(event.request, response.clone()));
      return response;
    } catch {
      return (await caches.match(event.request)) || Response.error();
    }
  })());
});
