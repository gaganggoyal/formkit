const cacheName = __CACHE_NAME__
const urls = __ASSET_URLS__
const assets = new Set(urls)

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(urls)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter(
            (name) =>
              name.startsWith('formkit-studio-v1-') && name !== cacheName,
          )
          .map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin)
    return
  const path = url.pathname.replace(/index\.html$/, '')
  const key = assets.has(path) ? path : path + '/'
  if (!assets.has(key)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      return (await cache.match(key)) || fetch(event.request)
    })(),
  )
})
