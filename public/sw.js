// Service worker: guarda o jogo para funcionar sem rede (também logo depois da 1.ª visita).
// - Página: rede primeiro, mas se a rede não responder em 4 s (rede fraca) abre a cópia guardada.
// - Ficheiros em assets/ (nome muda a cada versão): cache primeiro.
// - Cada versão nova guarda a página, os js/css e as letras (woff2) que o css pede, e apaga os antigos.
const CACHE = 'mister-foot-v3'
const BASE = ['./manifest.webmanifest', './favicon.svg', './icon-192.png', './icon-512.png']
const ESPERA_REDE = 4000

async function ficheirosDa(html) {
  const lista = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1])
  for (const css of lista.filter((f) => f.endsWith('.css'))) {
    try {
      const t = await (await fetch(css)).text()
      for (const m of t.matchAll(/url\(\.\/([^)]+)\)/g)) lista.push('./assets/' + m[1])
    } catch { /* fica para a próxima */ }
  }
  return [...new Set(lista)]
}

async function guardarTudo() {
  const cache = await caches.open(CACHE)
  await cache.addAll(BASE)
  const r = await fetch('./index.html', { cache: 'no-store' })
  if (!r.ok) return
  const html = await r.clone().text()
  await cache.addAll(await ficheirosDa(html))
  await cache.put('./index.html', r.clone())
  await cache.put('./', r)
}

// Apaga caches de versões antigas do service worker e js/css que a página atual já não usa.
async function limpar() {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k)
  const cache = await caches.open(CACHE)
  const idx = await cache.match('./index.html')
  if (!idx) return
  const usados = new Set((await ficheirosDa(await idx.text())).map((f) => new URL(f, self.registration.scope).href))
  for (const req of await cache.keys()) if (req.url.includes('/assets/') && !usados.has(req.url)) await cache.delete(req)
}

self.addEventListener('install', (e) => {
  e.waitUntil(guardarTudo().catch(() => {}).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(limpar().catch(() => {}).then(() => self.clients.claim()))
})

function guardar(req, r) {
  if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then((cache) => cache.put(req, c)) }
  return r
}

function daCache(req) {
  return caches.match(req, { ignoreSearch: true, ignoreVary: true })
}

async function pagina(req) {
  const rede = fetch(req).then((r) => guardar(req, r))
  rede.catch(() => {})
  const tempo = new Promise((ok) => setTimeout(ok, ESPERA_REDE))
  try {
    const r = await Promise.race([rede, tempo.then(() => null)])
    if (r) return r
  } catch { /* sem rede */ }
  const c = (await daCache(req)) || (await caches.match('./index.html'))
  return c || rede
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  if (req.mode === 'navigate') { e.respondWith(pagina(req)); return }
  if (url.pathname.includes('/assets/')) {
    e.respondWith(daCache(req).then((c) => c || fetch(req).then((r) => guardar(req, r))))
    return
  }
  // O resto: rede primeiro (para receber versões novas), cache se estiver sem rede.
  e.respondWith(fetch(req).then((r) => guardar(req, r)).catch(() => daCache(req).then((r) => r || caches.match('./index.html'))))
})

// Tocar numa notificação abre (ou traz para a frente) o jogo.
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.startsWith(self.registration.scope))
    return c ? c.focus() : self.clients.openWindow('./')
  }))
})

// Lembrete diário (Chrome/Edge com a app instalada): só se o jogo não foi aberto nas últimas 20 h.
self.addEventListener('periodicsync', (e) => {
  if (e.tag !== 'lembrete') return
  e.waitUntil((async () => {
    const r = await (await caches.open('mister-foot-lembrete')).match('lembrete.json')
    if (!r) return
    const l = await r.json()
    if (Date.now() - Date.parse(l.gravado) < 20 * 60 * 60 * 1000) return
    const cs = await self.clients.matchAll({ type: 'window' })
    if (cs.some((c) => c.visibilityState === 'visible')) return
    await self.registration.showNotification(l.titulo, { body: l.texto, tag: 'lembrete', icon: './icon-192.png', badge: './icon-192.png' })
  })())
})
