import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { avancarDirecao, estadoCarreira, iniciarEpocaDirecao, type JogoComCarreira } from './direcao'
import { aplicarDificuldade, type Dificuldade } from './dificuldade'
import type { Jogo } from './types'

function carreira(dif: Dificuldade) {
  const mundo = gerarMundo(321)
  const clubeId = mundo.divisoes[3].clubes[5]
  const jogo = { mundo, treinador: 'T', clubeId, criado: '', dificuldade: dif, epoca: novaEpoca(mundo, 9), escalacao: escalarAuto(mundo, clubeId, new Set()) } as Jogo
  const antes = mundo.clubes[clubeId].dinheiro
  aplicarDificuldade(jogo)
  const depois = mundo.clubes[clubeId].dinheiro
  iniciarEpocaDirecao(jogo as JogoComCarreira)
  const conf: number[] = []
  for (let n = 0; n < 14; n++) {
    concluirJornada(mundo, jogo.epoca, 500 + n)
    avancarDirecao(jogo as JogoComCarreira)
    conf.push(estadoCarreira(jogo as JogoComCarreira).confianca)
  }
  return { antes, depois, conf }
}

describe('dificuldade', () => {
  it('mexe no dinheiro do arranque e na paciência da direção, não nos resultados', () => {
    const f = carreira('facil'), n = carreira('normal'), d = carreira('dificil')
    expect(n.depois).toBe(n.antes)
    expect(f.depois).toBeGreaterThan(n.depois * 1.5)
    expect(d.depois).toBeLessThan(n.depois * 0.7)
    // Os mesmos jogos, a direção reage de maneira diferente.
    const minimo = (c: number[]) => Math.min(...c)
    expect(minimo(f.conf)).toBeGreaterThanOrEqual(minimo(n.conf))
    expect(minimo(n.conf)).toBeGreaterThanOrEqual(minimo(d.conf))
    console.log('confiança mínima fácil/normal/difícil:', minimo(f.conf), minimo(n.conf), minimo(d.conf))
  })

  it('carreiras antigas (sem dificuldade) jogam como normal', () => {
    const mundo = gerarMundo(5)
    const id = mundo.divisoes[0].clubes[0]
    const jogo = { mundo, clubeId: id } as Jogo
    const antes = mundo.clubes[id].dinheiro
    aplicarDificuldade(jogo)
    expect(mundo.clubes[id].dinheiro).toBe(antes)
  })
})
