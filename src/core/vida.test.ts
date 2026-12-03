// Mede a vida do jogo: minutos vazios, variedade de sequências, golos tardios, reviravoltas,
// e garante que o resultado médio não muda (golos, vitórias em casa, empates).
// `VER=1 npx vitest run src/core/vida.test.ts --silent=false` imprime os números.
import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, escalarAuto, iniciarJogo, lancesDoMinuto, posseDoMinuto } from './motor'
import { criarAmbiente, emCampoDe, fimEmCampo } from './repeticao'
import type { Partida } from './partida'

const VER = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.VER
const BASE = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SEMENTE ?? 5000)

function partidaNova(casaId: number, foraId: number, n: number): Partida {
  return {
    id: `v-${casaId}-${foraId}-${n}`, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId,
    golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

export interface Medida {
  jogos: number
  golos: number
  casa: number
  empate: number
  fora: number
  tardios: number
  reviravoltas: number
  mudouDepois80: number
  vazios: number
  minutos: number
  ngramas: number
  maiorVazioMedio: number
  vermelhos: number
  difMedia: number
}

/** Joga N jogos entre pares de clubes reais (forças variadas) e mede tudo. */
export function medir(N: number): Medida {
  const m = gerarMundo(11)
  const clubes = m.divisoes.flatMap((d) => d.clubes)
  const NADA = new Set<number>()
  const esc = new Map(clubes.map((c) => [c, escalarAuto(m, c, NADA)]))
  const r: Medida = { jogos: N, golos: 0, casa: 0, empate: 0, fora: 0, tardios: 0, reviravoltas: 0, mudouDepois80: 0, vazios: 0, minutos: 0, ngramas: 0, maiorVazioMedio: 0, vermelhos: 0, difMedia: 0 }
  const grams = new Set<string>()
  for (let s = 0; s < N; s++) {
    // Pares da mesma divisão (como na liga).
    const d = m.divisoes[s % m.divisoes.length].clubes
    const a = d[(s * 7) % d.length], b = d[(s * 7 + 1 + (s % (d.length - 1))) % d.length]
    if (a === b) continue
    const e = iniciarJogo(m, partidaNova(a, b, s), esc.get(a)!, esc.get(b)!, BASE + s)
    let seq = ''
    let ia80: [number, number] = [0, 0]
    let perdeu: [boolean, boolean] = [false, false]
    while (!e.partida.jogada) {
      const evs = avancarMinuto(m, e)
      const lm = lancesDoMinuto(e) as Record<string, unknown>
      let c = '.'
      if (evs.some((v) => v.tipo === 'golo')) c = 'G'
      else if (evs.some((v) => v.tipo === 'oportunidade')) c = 'O'
      else if (evs.some((v) => v.tipo === 'vermelho' || v.tipo === 'lesao')) c = 'V'
      else if (lm.remate) c = 'R'
      else if (lm.perigo) c = 'P' + String((lm.perigo as { tipo: string }).tipo)[0]
      else if (lm.canto) c = 'C'
      else if (evs.some((v) => v.tipo === 'amarelo')) c = 'A'
      seq += c.length > 1 ? c[1].toLowerCase() : c
      const g = e.partida.golos
      if (g[0] < g[1]) perdeu[0] = true
      if (g[1] < g[0]) perdeu[1] = true
      if (e.minuto === 80) ia80 = [g[0], g[1]]
      r.minutos++
      if (c === '.') r.vazios++
    }
    const g = e.partida.golos
    r.golos += g[0] + g[1]
    r.difMedia += g[0] - g[1]
    if (g[0] > g[1]) r.casa++
    else if (g[0] < g[1]) r.fora++
    else r.empate++
    r.tardios += e.partida.eventos.filter((v) => v.tipo === 'golo' && v.minuto > 80).length
    r.vermelhos += e.partida.estat.vermelhos[0] + e.partida.estat.vermelhos[1]
    const res = (x: number, y: number) => Math.sign(x - y)
    if (res(ia80[0], ia80[1]) !== res(g[0], g[1])) r.mudouDepois80++
    if ((perdeu[0] && g[0] >= g[1]) || (perdeu[1] && g[1] >= g[0])) r.reviravoltas++
    for (let i = 0; i + 6 <= seq.length; i++) grams.add(seq.slice(i, i + 6))
    r.maiorVazioMedio += Math.max(...seq.split(/[^.]/).map((x) => x.length))
  }
  r.ngramas = grams.size
  r.maiorVazioMedio /= N
  return r
}

export function texto(r: Medida): string {
  const N = r.jogos
  const pc = (v: number) => `${((100 * v) / N).toFixed(1)}%`
  return [
    `golos/jogo ${(r.golos / N).toFixed(2)}  dif casa ${(r.difMedia / N).toFixed(2)}  casa ${pc(r.casa)} empate ${pc(r.empate)} fora ${pc(r.fora)}`,
    `golos depois dos 80' ${((100 * r.tardios) / r.golos).toFixed(1)}% dos golos  resultado mudou depois dos 80' ${pc(r.mudouDepois80)}  reviravoltas ${pc(r.reviravoltas)}  vermelhos/jogo ${(r.vermelhos / N).toFixed(2)}`,
    `minutos vazios ${((100 * r.vazios) / r.minutos).toFixed(1)}%  maior vazio médio ${r.maiorVazioMedio.toFixed(1)} min  sequências distintas de 6 minutos ${r.ngramas}`,
  ].join('\n')
}

describe('vida do jogo', () => {
  it('mede minutos vazios, variedade e drama sem mexer no resultado médio', () => {
    const r = medir(VER ? 3000 : 600)
    if (VER) console.log('VIDA\n' + texto(r))
    const N = r.jogos
    expect(r.golos / N).toBeGreaterThan(2.0)
    expect(r.golos / N).toBeLessThan(3.4)
    expect(r.casa).toBeGreaterThan(r.fora)
  })
})

describe('variedade do campo 2D ao vivo', () => {
  it('jogadas de perigo e cantos ensaiados dão mais sequências diferentes', () => {
    const m = gerarMundo(11)
    const [a, b] = m.divisoes[0].clubes
    const NADA = new Set<number>()
    const ea = escalarAuto(m, a, NADA), eb = escalarAuto(m, b, NADA)
    ea.plano = { ...(ea.plano ?? {}), canto: 'curto' }
    eb.plano = { ...(eb.plano ?? {}), canto: 'area' }
    const contar = (comPerigo: boolean) => {
      const assin = new Set<string>()
      for (let s = 0; s < (VER ? 30 : 6); s++) {
        const e = iniciarJogo(m, partidaNova(a, b, s), ea, eb, 777 + s)
        let ant: ReturnType<typeof criarAmbiente> | undefined
        while (!e.partida.jogada) {
          avancarMinuto(m, e)
          const posse = posseDoMinuto(e)!
          const lm = lancesDoMinuto(e)
          const extra = comPerigo ? lm : { ...(lm.remate ? { remate: lm.remate } : {}), ...(lm.canto ? { canto: lm.canto } : {}) }
          const c = criarAmbiente({ emCampo: emCampoDe(m, e), posse, minuto: e.minuto, ...extra, posturas: { casa: e.escalacoes.casa.postura, fora: e.escalacoes.fora.postura }, antes: ant ? { ...fimEmCampo(ant), posse: ant.atacante } : undefined, semente: 31 * e.minuto + s })
          assin.add([...new Set(c.acoes.map((x) => x.tipo))].sort().join('+') + '/' + c.origem)
          ant = c
        }
      }
      return assin.size
    }
    const antes = contar(false), depois = contar(true)
    if (VER) console.log(`2D: tipos de minuto diferentes ${antes} -> ${depois}`)
    expect(depois).toBeGreaterThan(antes * 1.5)
  })
})
