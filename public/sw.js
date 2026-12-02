// Service worker: guarda os ficheiros do jogo para funcionar sem rede (também logo depois da 1.ª visita).
const CACHE = 'mister-foot-v2'
const BASE = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './icon-192.png', './icon-512.png']

// Na instalação guarda a página e os ficheiros que ela pede (js e css com nome novo a cada versão).
async function guardarTudo() {
  const cache = await caches.open(CACHE)
  await cache.addAll(BASE)
  const html = await (await fetch('./index.html', { cache: 'no-store' })).text()
  const extra = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1])
  if (extra.length) await cache.addAll(extra)
}

self.addEventListener('install', (e) => {
  e.waitUntil(guardarTudo().catch(() => {}).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  // Rede primeiro (para receber versões novas), cache se estiver offline.
  e.respondWith(
    fetch(e.request)
      .then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((cache) => cache.put(e.request, c)) } return r })
      .catch(() => caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((r) => r || caches.match('./index.html')))
  )
})
