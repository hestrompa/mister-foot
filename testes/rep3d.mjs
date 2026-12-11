// Repetição 3D: confirma que o 3D mostra exatamente a mesma jogada que o 2D.
// Precisa de `npx vite --port 5174` a correr. Para várias jogadas: espera pelo 3D, depois, em muitos
// instantes, compara as posições dos 22 jogadores e da bola no 3D com as do desenho 2D no mesmo t.
// OUT=pasta guarda capturas. Termina com "Tudo bem." ou com o erro.
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const OUT = process.env.OUT
const URL = process.env.URL ?? 'http://localhost:5174/testes/rep3d/'
const CASOS = (process.env.CASOS ?? 'jogada:golo:3,contra:defesa:5,canto:golo:7,penalti:golo:9,livre:poste:4,longe:fora:2').split(',')
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const pag = await nav.newPage({ viewport: { width: Number(process.env.LARG ?? 900), height: Number(process.env.ALT ?? 760) } })
const erros = []
pag.on('pageerror', (e) => erros.push(String(e)))
pag.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })
await pag.addInitScript(() => { try { localStorage.setItem('mister-foot-3d', '1') } catch {} })
let pior = 0, amostras = 0
for (const caso of CASOS) {
  const [origem, desfecho, s, lado = 'casa', min = '33'] = caso.split(':')
  const t0 = Date.now()
  await pag.goto(`${URL}?origem=${origem}&desfecho=${desfecho}&s=${s}&lado=${lado}&min=${min}&vel=${process.env.VEL ?? 1}`)
  await pag.waitForSelector('[data-testid="rep-3d"][data-estado="pronto"]', { timeout: 60000 })
  const carga = Date.now() - t0
  const fotos = []
  for (let k = 0; k < Number(process.env.N ?? 40); k++) {
    const r = await pag.evaluate(() => {
      const a = window.__rep2d, b = window.__rep3d
      if (!a || !b || a.t !== b.t) return null
      const L = 105, Lg = 68
      const m = (x, y) => (a.espelhar ? [L - x, Lg - y] : [x, y])
      let d = 0
      a.jogadores.forEach((p, i) => { const [x, y] = m(p[0], p[1]); d = Math.max(d, Math.hypot(x - b.jogadores[i][0], y - b.jogadores[i][1])) })
      const [bx, by] = m(a.bola[0], a.bola[1])
      d = Math.max(d, Math.hypot(bx - b.bola[0], by - b.bola[1]), Math.abs(a.bola[2] - b.bola[2]))
      return { t: b.t, d, fps: b.fps, n: b.jogadores.length }
    })
    if (r) {
      amostras++
      pior = Math.max(pior, r.d)
      if (r.n !== 22) throw new Error(`${caso}: 3D tem ${r.n} jogadores`)
      const marcas = (process.env.FOTOS ?? '1,3,5').split(',').map(Number)
      if (OUT && fotos.length < marcas.length && r.t > marcas[fotos.length]) { await pag.locator('.rep-tela').screenshot({ path: `${OUT}/${origem}-${desfecho}-${fotos.length}.png` }); fotos.push(r.t) }
    }
    await pag.waitForTimeout(150)
  }
  const fps = await pag.evaluate(() => window.__rep3d?.fps)
  console.log(`${caso}: carga ${carga} ms, ${fps} fps (software), diferença máxima ${pior.toFixed(4)} m`)
}
await nav.close()
if (!amostras) { console.log('Sem amostras (o 2D e o 3D nunca no mesmo instante?)'); process.exit(1) }
if (pior > 0.01) { console.log(`Diferença 2D/3D de ${pior} m`); process.exit(1) }
if (erros.length) { console.log('Erros:', erros.slice(0, 5)); process.exit(1) }
console.log(`Tudo bem. ${amostras} instantes comparados, diferença máxima ${pior.toFixed(4)} m.`)
