const cacheName = 'krik-shell-v1';
self.addEventListener('install', (e)=>e.waitUntil((async ()=>{
    const cache = await caches.open(cacheName);
    const page = await fetch('/', {
      cache: 'reload'
    });
    const html = await page.clone().text();
    const assets = [
      ...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)
    ].map((m)=>m[1]);
    await cache.put('/', page);
    await cache.addAll([
      ...assets,
      '/ground.svg',
      '/icon.svg',
      '/manifest.webmanifest',
      '/192.png',
      '/512.png'
    ]);
    await self.skipWaiting();
  })()));
self.addEventListener('activate', (e)=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e)=>{
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  e.respondWith((async ()=>{
    const cache = await caches.open(cacheName);
    const key = e.request.mode === 'navigate' ? '/' : e.request;
    try {
      const response = await fetch(e.request);
      if (response.ok) await cache.put(key, response.clone());
      return response;
    } catch  {
      return await cache.match(key) || Response.error();
    }
  })());
});
self.addEventListener('push', (e)=>{
  const { body, seq } = e.data.json();
  e.waitUntil(self.registration.showNotification('Wicket! · Krikbuzz Live', {
    body,
    tag: 'wicket-' + seq,
    icon: '/192.png'
  }));
});
self.addEventListener('notificationclick', (e)=>{
  e.notification.close();
  e.waitUntil(self.clients.openWindow('/match'));
});
