// Mede a dinâmica do jogo: rajadas de remates, cantos, recargas, faltas por quem defende.
// npx tsx testes/medir-dinamica.ts [jogos] [semente]
import { gerarMundo } from '../src/core/mundo'
import { avancarMinuto, escalarAuto, iniciarJogo, lancesDoMinuto } from '../src/core/motor'
import type { Partida } from '../src/core/partida'
const N = Number(process.argv[2] ?? 2000), BASE = Number(process.argv[3] ?? 5000)
const m = gerarMundo(11)
const NADA = new Set<number>()
const clubes = m.divisoes.flatMap((d) => d.clubes)
const esc = new Map(clubes.map((c) => [c, escalarAuto(m, c, NADA)]))
let porCima = 0, golos = 0, remates = 0, cantos = 0, amarelos = 0, casa = 0, emp = 0, j00 = 0, goleadas = 0, recargas = 0, recGolos = 0, minutos = 0
let remRem = 0, remAnt = 0 // remate num minuto dado remate nos 3 anteriores do mesmo lado
let rajadas = 0 // 3+ remates do mesmo lado em 5 minutos
let maxDom = 0 // maior período (min) só com remates de um lado
const origens: Record<string, number> = {}
for (let s = 0; s < N; s++) {
  const d = m.divisoes[s % m.divisoes.length].clubes
  const a = d[(s * 7) % d.length], b = d[(s * 7 + 1 + (s % (d.length - 1))) % d.length]
  if (a === b) continue
  const p: Partida = { id: `d${s}`, competicao: 'liga', divisao: 1, jornada: 1, casaId: a, foraId: b, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] } }
  const e = iniciarJogo(m, p, esc.get(a)!, esc.get(b)!, BASE + s)
  const hist: (string | null)[] = []
  while (!e.partida.jogada) {
    const evs = avancarMinuto(m, e)
    minutos++
    porCima += evs.filter((v) => v.tipo === 'relato' && v.texto.includes('está por cima')).length
    const lm = lancesDoMinuto(e)
    const ls = [...evs.filter((v) => (v.tipo === 'golo' || v.tipo === 'oportunidade') && v.lance).map((v) => ({ lado: v.lado, l: v.lance! })), ...(lm.remate ? [{ lado: lm.remate.lado, l: lm.remate.lance }] : [])]
    for (const r of ls) { origens[r.l.origem] = (origens[r.l.origem] ?? 0) + 1; if ((r.l as { recarga?: boolean }).recarga) { recargas++; if (ls.length && evs.some((v) => v.tipo === 'golo' && v.lance === r.l)) recGolos++ } }
    const lado = ls.length ? ls[0].lado : null
    const ant = hist.slice(-3)
    if (ant.includes('casa') || ant.includes('fora')) { remAnt++; if (lado && ant.includes(lado)) remRem++ }
    hist.push(lado)
    const w = hist.slice(-5)
    if (lado && w.filter((x) => x === lado).length === 3) rajadas++
  }
  const g = e.partida.golos
  golos += g[0] + g[1]; if (g[0] > g[1]) casa++; else if (g[0] === g[1]) emp++
  if (g[0] + g[1] === 0) j00++
  if (Math.abs(g[0] - g[1]) >= 3) goleadas++
  remates += e.partida.estat.remates[0] + e.partida.estat.remates[1]
  cantos += e.partida.estat.cantos[0] + e.partida.estat.cantos[1]
  amarelos += e.partida.estat.amarelos[0] + e.partida.estat.amarelos[1]

}
const pc = (v: number) => (100 * v / N).toFixed(1) + '%'
console.log(`golos/jogo ${(golos / N).toFixed(2)} casa ${pc(casa)} empate ${pc(emp)} 0-0 ${pc(j00)} dif>=3 ${pc(goleadas)}`)
console.log(`remates/jogo ${(remates / N).toFixed(1)} cantos/jogo ${(cantos / N).toFixed(1)} amarelos/jogo ${(amarelos / N).toFixed(2)} recargas/jogo ${(recargas / N).toFixed(2)} (golos ${(recGolos / N).toFixed(2)})`)
console.log(`origens/jogo ${Object.entries(origens).map(([k, v]) => `${k} ${(v / N).toFixed(2)}`).join(' ')}`)
console.log(`remate do mesmo lado depois de remate nos 3 min antes ${(100 * remRem / Math.max(1, remAnt)).toFixed(1)}%  rajadas (3 em 5 min)/jogo ${(rajadas / N).toFixed(2)}  'está por cima'/jogo ${(porCima / N).toFixed(2)}`)
