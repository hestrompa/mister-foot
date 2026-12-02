import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, definirAutoSub, escalarAuto, iniciarJogo, mudarOrdem, ordemIA, type Ordem } from './motor'
import type { Partida } from './partida'
import type { Mundo } from './types'

function partida(id: string, casaId: number, foraId: number): Partida {
  return {
    id, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

/** n jogos com a casa a dar a ordem desde o minuto `desde`; soma remates de cada lado, amarelos da casa e minutos jogados. */
function jogar(m: Mundo, n: number, ordem: Ordem | null, desde = 0) {
  const [a, b] = m.divisoes[0].clubes
  const out = { rem: [0, 0], amarelos: 0, minutos: 0 }
  for (let i = 0; i < n; i++) {
    const nada = new Set<number>()
    const e = iniciarJogo(m, partida(`o${i}`, a, b), escalarAuto(m, a, nada), escalarAuto(m, b, nada), 500 + i)
    e.condicoes = undefined
    definirAutoSub(e, 'casa', false)
    definirAutoSub(e, 'fora', false)
    while (!e.partida.jogada) {
      if (e.minuto === desde && ordem) mudarOrdem(m, e, 'casa', ordem)
      avancarMinuto(m, e)
    }
    out.rem[0] += e.partida.estat.remates[0]
    out.rem[1] += e.partida.estat.remates[1]
    out.amarelos += e.partida.estat.amarelos[0]
    out.minutos += e.minuto
  }
  return out
}

describe('ordens rápidas ao vivo', () => {
  it('queimar tempo: menos remates nos dois lados, mais amarelos e mais descontos', () => {
    const m = gerarMundo(9)
    const base = jogar(m, 200, null)
    const q = jogar(m, 200, 'queimar')
    expect(q.rem[0]).toBeLessThan(base.rem[0] * 0.85)
    expect(q.rem[1]).toBeLessThan(base.rem[1] * 0.95)
    expect(q.amarelos).toBeGreaterThan(base.amarelos * 1.3)
    expect(q.minutos).toBeGreaterThan(base.minutos)
  })

  it('tudo ao ataque: mais remates meus, e o adversário também remata mais (contra-ataques)', () => {
    const m = gerarMundo(9)
    const base = jogar(m, 200, null)
    const ab = jogar(m, 200, 'abafar')
    expect(ab.rem[0]).toBeGreaterThan(base.rem[0] * 1.08)
    expect(ab.rem[1]).toBeGreaterThan(base.rem[1])
  })

  it('a IA queima tempo a ganhar no fim e abafa a perder por um', () => {
    expect(ordemIA(85, 1, undefined)).toBe('queimar')
    expect(ordemIA(60, 1, undefined)).toBeUndefined()
    expect(ordemIA(88, -1, undefined)).toBe('abafar')
    expect(ordemIA(88, 0, 'abafar')).toBeNull()
  })
})
