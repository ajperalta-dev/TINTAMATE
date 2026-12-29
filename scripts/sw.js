self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      for (let i = 0; i < FILES.length; i += 24)
        await cache.addAll(FILES.slice(i, i + 24))
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('tintamate-') && key !== CACHE)
          await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== location.origin) return
  const path = url.pathname === '/' ? '/index.html' : url.pathname
  event.respondWith(
    caches
      .open(CACHE)
      .then(async (cache) => (await cache.match(path)) || fetch(event.request)),
  )
})
