const cacheName = __CACHE_NAME__
const assets = new Set(__ASSET_URLS__)
const core = __CORE_URLS__

// The core files are cached on install. Other files of the build are cached
// the first time they load.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(core)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter(
            (name) =>
              name.startsWith('photosizekb-v1-') && name !== cacheName,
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
      const cached = await cache.match(key)
      if (cached) return cached
      try {
        const response = await fetch(event.request)
        if (response.ok) event.waitUntil(cache.put(key, response.clone()))
        return response
      } catch (error) {
        // Offline, the app shell renders any route of the site.
        const shell =
          event.request.mode === 'navigate' && (await cache.match('/'))
        if (shell) return shell
        throw error
      }
    })(),
  )
})
