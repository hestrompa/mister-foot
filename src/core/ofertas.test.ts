import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, epocaTerminada, novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { avancarDirecao, estadoCarreira, iniciarEpocaDirecao, JANELAS_OFERTAS, ofertasValidas, type JogoComCarreira } from './direcao'
import type { Jogo } from './types'

function jogoEm(semente: number): JogoComCarreira {
  const mundo = gerarMundo(semente)
  const id = mundo.divisoes[2].clubes[0]
  const epoca = novaEpoca(mundo, semente + 1)
  const jogo = { mundo, epoca, escalacao: escalarAuto(mundo, id, new Set()), treinador: 'T', clubeId: id, criado: '' } as Jogo as JogoComCarreira
  iniciarEpocaDirecao(jogo)
  return jogo
}

describe('ofertas de outros clubes', () => {
  it('um treinador com bom nome recebe ofertas nas janelas da época (10, 17, 24), válidas 3 jornadas', () => {
    let comOferta = 0
    for (const s of [1, 2, 3, 4, 5, 6]) {
      const jogo = jogoEm(s)
      const st = estadoCarreira(jogo)
      st.reputacao = 80
      const vistas = new Set<number>()
      let n = 0
      while (jogo.epoca.jornada <= 26) {
        concluirJornada(jogo.mundo, jogo.epoca, 300 + n++)
        st.confianca = 90
        avancarDirecao(jogo)
        for (const o of ofertasValidas(jogo)) {
          vistas.add(o.clubeId)
          expect(JANELAS_OFERTAS.map((j) => j + 3)).toContain(o.ate)
        }
      }
      if (vistas.size) comOferta++
    }
    expect(comOferta).toBeGreaterThanOrEqual(4)
  })

  it('sem confiança da direção não há ofertas a meio da época', () => {
    const jogo = jogoEm(9)
    const st = estadoCarreira(jogo)
    st.reputacao = 80
    let n = 0
    while (jogo.epoca.jornada <= 26 && !epocaTerminada(jogo.epoca)) {
      concluirJornada(jogo.mundo, jogo.epoca, 600 + n++)
      st.confianca = 40
      avancarDirecao(jogo)
    }
    expect(ofertasValidas(jogo).length).toBe(0)
  })
})
