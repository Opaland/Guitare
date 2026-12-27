/* Service worker de Do Ré Mi Couleurs — généré au build (vite.config.ts). */
/* global self, caches, fetch, Request, Response, URL */
const CACHE = 'doremi-__VERSION__'
const FICHIERS = '__FICHIERS__'

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      // Sans le cache HTTP : GitHub Pages garde index.html 10 minutes, et l'ancien
      // demanderait des fichiers qui n'existent plus (page blanche après une mise à jour).
      .then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c.startsWith('doremi-') && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  e.respondWith(
    caches.match(request, { ignoreSearch: true, ignoreVary: true }).then(
      (enCache) =>
        enCache ||
        fetch(request).catch(() => (request.mode === 'navigate' ? caches.match('./') : Response.error())),
    ),
  )
})
