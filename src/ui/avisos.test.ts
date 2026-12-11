import { describe, expect, it } from 'vitest'
import { gerarMundo } from '../core/mundo'
import { novaEpoca } from '../core/epoca'
import type { Jogo } from '../core/types'
import { lembreteDe, textoAvisoVivo } from './avisos'

describe('avisos', () => {
  it('textos do jogo ao vivo dizem o resultado e o que espera por ti', () => {
    const p = { casa: 'Vilarinho', fora: 'Mister FC', golos: [1, 2] as [number, number], minuto: 63 }
    expect(textoAvisoVivo('golo', p).titulo).toBe('Golo! Vilarinho 1-2 Mister FC')
    expect(textoAvisoVivo('fim', p).titulo).toBe('Fim do jogo: Vilarinho 1-2 Mister FC')
    expect(textoAvisoVivo('intervalo', p).texto).toMatch(/2\.ª parte/)
    expect(textoAvisoVivo('penalti', p).titulo).toContain("63'")
  })

  it('o lembrete diz o próximo jogo e o estado do mercado', () => {
    const mundo = gerarMundo(9)
    const clubeId = mundo.divisoes[3].clubes[0]
    const jogo = { mundo, epoca: novaEpoca(mundo, 1), treinador: 'Hugo', clubeId, criado: '' } as unknown as Jogo
    const l = lembreteDe(jogo)
    expect(l.titulo).toContain('Mister Hugo')
    expect(l.texto).toMatch(/^Jornada 1: (recebes|visitas) o .+\. Janela de verão aberta/)
  })
})
