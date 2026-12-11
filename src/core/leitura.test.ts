// Leitura do jogo: o adjunto avisa o mister e os treinadores da IA ajustam a equipa ao que veem.
import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, definirAutoSub, escalarAuto, iniciarJogo } from './motor'
import { aplicarLeitura, lerJogo, textoAcao } from './leitura'
import type { Partida } from './partida'

function partida(i: number, a: number, b: number): Partida {
  return {
    id: `l${i}`, competicao: 'liga', divisao: 1, jornada: 1, casaId: a, foraId: b, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

describe('leitura do jogo', () => {
  const m = gerarMundo(11)
  const NADA = new Set<number>()
  const [a, b] = m.divisoes[0].clubes

  it('lê os contra-ataques sofridos e o meio-campo perdido, e o ajuste muda mesmo a equipa', () => {
    const e = iniciarJogo(m, partida(0, a, b), escalarAuto(m, a, NADA), escalarAuto(m, b, NADA), 5)
    expect(lerJogo(e, 'casa')).toEqual([])
    // 15 minutos com a bola no nosso meio-campo e 3 contra-ataques deles.
    const x = e as unknown as { janela: number[][]; meioCasa: number }
    x.janela = Array.from({ length: 15 }, (_, i) => [1, -40, i % 5 === 0 ? 1 : -1, i % 5 === 0 ? 1 : -1, -1, -1])
    x.meioCasa = 0.8
    e.minuto = 30
    const ls = lerJogo(e, 'casa')
    expect(ls.map((l) => l.id)).toEqual(['contras', 'meio'])
    expect(ls[0].acao).toEqual({ tipo: 'linha', valor: 'baixa' })
    expect(ls[1].acao).toEqual({ tipo: 'formacao', valor: '4-5-1' })
    expect(textoAcao(ls[1].acao!)).toBe('Mudar para 4-5-1')
    aplicarLeitura(m, e, 'casa', ls[0].acao!)
    expect(e.escalacoes.casa.plano?.linha).toBe('baixa')
    aplicarLeitura(m, e, 'casa', ls[1].acao!)
    expect(e.escalacoes.casa.formacao).toBe('4-5-1')
    // Do outro lado o jogo lê-se ao contrário: estão por cima.
    expect(lerJogo(e, 'fora').map((l) => l.id)).not.toContain('meio')
  })

  it('a IA ajusta no máximo duas vezes por jogo; o adjunto do mister avisa sem mexer na equipa', () => {
    let ajustesIA = 0, avisos = 0
    for (let s = 0; s < 60; s++) {
      const e = iniciarJogo(m, partida(s, a, b), escalarAuto(m, a, NADA), escalarAuto(m, b, NADA), 300 + s)
      definirAutoSub(e, 'casa', false)
      const plano0 = JSON.stringify(e.escalacoes.casa.plano ?? {}), f0 = e.escalacoes.casa.formacao
      let ultimoAviso = -99
      while (!e.partida.jogada) {
        for (const v of avancarMinuto(m, e)) {
          if (v.adjunto) {
            expect(v.lado).toBe('casa')
            expect(v.minuto - ultimoAviso).toBeGreaterThanOrEqual(10)
            ultimoAviso = v.minuto
            avisos++
          }
        }
      }
      const ia = e.partida.eventos.filter((v) => v.lado === 'fora' && v.texto.includes('lê o jogo')).length
      expect(ia).toBeLessThanOrEqual(2)
      expect(e.partida.eventos.some((v) => v.lado === 'casa' && v.texto.includes('lê o jogo'))).toBe(false)
      ajustesIA += ia
      // O adjunto só avisa: a equipa do mister fica como estava.
      expect(JSON.stringify(e.escalacoes.casa.plano ?? {})).toBe(plano0)
      expect(e.escalacoes.casa.formacao).toBe(f0)
    }
    expect(ajustesIA).toBeGreaterThan(5)
    expect(avisos).toBeGreaterThan(5)
  }, 30000)
})
