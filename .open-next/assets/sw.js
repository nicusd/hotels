const CACHE_NAME = 'riviera-belvedere-shell-v1'
const SHELL_ASSETS = ['/offline.html', '/hotel-app-icon-192.png', '/hotel-app-icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search) return

  const isGuestHome = request.mode === 'navigate' && url.pathname === '/'
  const isStaticAsset = url.pathname.startsWith('/_next/static/') || ['/manifest.webmanifest', '/hotel-app-icon-192.png', '/hotel-app-icon-512.png'].includes(url.pathname)
  if (!isGuestHome && !isStaticAsset) return

  event.respondWith(fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone()
      void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
    }
    return response
  }).catch(async () => {
    const cached = await caches.match(request)
    if (cached) return cached
    if (isGuestHome) return (await caches.match('/offline.html')) || Response.error()
    return Response.error()
  }))
})
