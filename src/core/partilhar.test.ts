import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { escalarAuto, simularJogo } from './motor'
import { dadosPartilha, textoPartilha } from './partilhar'
import type { Partida } from './partida'

describe('partilhar o resumo de um jogo', () => {
  it('texto com resultado, marcadores, estatísticas e o link', () => {
    const m = gerarMundo(4)
    const [a, b] = m.divisoes[0].clubes
    const nada = new Set<number>()
    let p: Partida = {
      id: 'L1-D1-J3-x', competicao: 'liga', divisao: 1, jornada: 3, casaId: a, foraId: b, golos: [0, 0], eventos: [], jogada: false,
      estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
    }
    for (let s = 1; p.golos[0] + p.golos[1] === 0; s++) p = simularJogo(m, { ...p, jogada: false }, escalarAuto(m, a, nada), escalarAuto(m, b, nada), s)
    const d = dadosPartilha(m, p, '1.ª Divisão · Jornada 3')
    expect(d.marcadores[0].length).toBe(p.golos[0])
    expect(d.marcadores[1].length).toBe(p.golos[1])
    const t = textoPartilha(d)
    expect(t).toContain(`${m.clubes[a].nome} ${p.golos[0]}-${p.golos[1]} ${m.clubes[b].nome}`)
    expect(t).toContain('Posse')
    expect(t).toMatch(/hestrompa\.github\.io\/mister-foot/)
    expect(d.melhor).toBeTruthy()
  })
})
