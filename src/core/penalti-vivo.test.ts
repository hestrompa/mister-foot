import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarComPenalti, avancarMinuto, escalarAuto, escolherBatedorPenalti, iniciarJogo } from './motor'
import type { Partida } from './partida'

const terminou = (e: { partida: Partida }) => e.partida.jogada

function partida(casaId: number, foraId: number, id: string): Partida {
  return {
    id, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

describe('penálti ao vivo', () => {
  it('o minuto repetido dá o mesmo penálti, batido por quem o mister escolheu, e o jogo acaba sem erros', () => {
    const m = gerarMundo(5)
    const cl = m.divisoes[0].clubes
    let penaltis = 0
    for (let k = 0; k < 60 && penaltis < 6; k++) {
      const a = cl[k % cl.length], b = cl[(k + 3) % cl.length]
      const e = iniciarJogo(m, partida(a, b, `p${k}`), escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), 1000 + k)
      const ref = iniciarJogo(m, partida(a, b, `p${k}`), escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), 1000 + k)
      let guarda = 0
      while (!terminou(e) && guarda++ < 200) {
        const r = avancarComPenalti(m, e, 'casa')
        if (r.penalti) {
          penaltis++
          // Escolhe o pior rematador de campo (não o automático) e repete o minuto.
          const ids = e.escalacoes.casa.titulares.filter((id) => !e.fora.includes(id) && m.jogadores[id].posicao !== 'GR')
          const esc = ids[ids.length - 1]
          escolherBatedorPenalti(e, esc)
          const r2 = avancarComPenalti(m, e, 'casa')
          expect(r2.penalti).toBe(false)
          const quem = e.partida.eventos.filter((ev) => ev.minuto === e.minuto && ev.lado === 'casa' && (ev.tipo === 'golo' || ev.tipo === 'oportunidade' || (ev.tipo === 'var' && !!ev.lance)))
          expect(quem.map((ev) => ev.jogadorId)).toContain(esc)
        }
        if (!terminou(ref)) avancarMinuto(m, ref)
      }
      expect(terminou(e)).toBe(true)
      expect(Number.isNaN(e.partida.golos[0] + e.partida.golos[1])).toBe(false)
    }
    expect(penaltis).toBeGreaterThan(0)
  }, 180_000)
})
