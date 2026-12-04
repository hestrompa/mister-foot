import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, escalarAuto, iniciarJogo } from './motor'
import { ARBITROS, condicoesDe, efeitosDe, type Condicoes } from './condicoes'
import type { Partida } from './partida'
import type { Mundo } from './types'

function partida(id: string, casaId: number, foraId: number, jornada = 1): Partida {
  return {
    id, competicao: 'liga', divisao: 1, jornada, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

/** Joga n jogos com as condições dadas e soma cartões, penáltis e golos por lado. */
function jogar(m: Mundo, n: number, c: Condicoes | undefined) {
  const [a, b] = m.divisoes[0].clubes
  const out = { amarelos: [0, 0], penaltis: [0, 0], golos: 0, longe: 0 }
  for (let i = 0; i < n; i++) {
    const nada = new Set<number>()
    const e = iniciarJogo(m, partida(`c${i}`, a, b), escalarAuto(m, a, nada), escalarAuto(m, b, nada), 1000 + i)
    e.condicoes = c
    while (!e.partida.jogada) avancarMinuto(m, e)
    out.amarelos[0] += e.partida.estat.amarelos[0]
    out.amarelos[1] += e.partida.estat.amarelos[1]
    out.golos += e.partida.golos[0] + e.partida.golos[1]
    for (const ev of e.partida.eventos) {
      if (ev.lance?.origem === 'penalti') out.penaltis[ev.lado === 'casa' ? 0 : 1]++
      if (ev.tipo === 'golo' && ev.lance?.origem === 'longe') out.longe++
    }
  }
  return out
}

const arb = (perfil: Condicoes['arbitro']['perfil']): Condicoes => ({ arbitro: { nome: 'X', perfil }, tempo: 'sol', relvado: 'bom', graus: 18 })

describe('condições do jogo (árbitro e tempo)', () => {
  it('o mesmo jogo tem sempre o mesmo árbitro e o mesmo tempo', () => {
    const m = gerarMundo(3)
    const [a, b] = m.divisoes[0].clubes
    expect(condicoesDe(partida('L1-D1-J5-1-2', a, b, 5), m)).toEqual(condicoesDe(partida('L1-D1-J5-1-2', a, b, 5), m))
  })

  it('há variedade: todos os árbitros apitam e o tempo muda com a época', () => {
    const m = gerarMundo(3)
    const [a, b] = m.divisoes[0].clubes
    const arbs = new Set<string>()
    const inverno: Record<string, number> = {}, verao: Record<string, number> = {}
    for (let i = 0; i < 800; i++) {
      const ci = condicoesDe(partida(`L${i}-D1-J17-${a}-${b}`, a, b, 17), m)
      const cv = condicoesDe(partida(`L${i}-D1-J1-${a}-${b}`, a, b, 1), m)
      arbs.add(ci.arbitro.nome)
      inverno[ci.tempo] = (inverno[ci.tempo] ?? 0) + 1
      verao[cv.tempo] = (verao[cv.tempo] ?? 0) + 1
    }
    expect(arbs.size).toBe(ARBITROS.length)
    const chuva = (t: Record<string, number>) => (t.chuva ?? 0) + (t.temporal ?? 0)
    expect(chuva(inverno)).toBeGreaterThan(chuva(verao) * 2)
    expect(verao.calor ?? 0).toBeGreaterThan(inverno.calor ?? 0)
    // A maior parte dos jogos é com tempo normal.
    expect((verao.sol ?? 0) + (verao.nublado ?? 0)).toBeGreaterThan(400)
  })

  it('sem condições o motor é neutro', () => {
    expect(efeitosDe(undefined).cartoes).toEqual([1, 1])
  })

  it('o árbitro rigoroso mostra mais cartões do que o permissivo; o caseiro ajuda a casa', () => {
    const m = gerarMundo(5)
    const rig = jogar(m, 150, arb('rigoroso'))
    const per = jogar(m, 150, arb('permissivo'))
    const cas = jogar(m, 150, arb('caseiro'))
    const tot = (o: { amarelos: number[] }) => o.amarelos[0] + o.amarelos[1]
    expect(tot(rig)).toBeGreaterThan(tot(per) * 1.5)
    expect(cas.amarelos[1]).toBeGreaterThan(cas.amarelos[0] * 1.2)
  })

  it('o relvado encharcado dá mais golos de longe', () => {
    const m = gerarMundo(5)
    const molhado: Condicoes = { ...arb('equilibrado'), tempo: 'temporal', relvado: 'encharcado' }
    // 700 jogos: são poucos golos de longe por jogo e 250 jogos davam um empate por acaso.
    const seco = jogar(m, 700, arb('equilibrado'))
    const chuva = jogar(m, 700, molhado)
    expect(chuva.longe).toBeGreaterThan(seco.longe)
  })
})
