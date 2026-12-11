import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, escalarAuto, iniciarJogo, type EstadoJogo } from './motor'
import { analisarJogo } from './analise'
import type { Escalacao, Partida } from './partida'
import type { Jogador, Mundo } from './types'

function partidaNova(casaId: number, foraId: number, i: number): Partida {
  return {
    id: `a-${i}`, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

function mundoIgual(f: number): { m: Mundo; a: number; b: number } {
  const m = gerarMundo(11)
  const [a, b] = m.divisoes[0].clubes
  for (const id of [...m.clubes[a].plantel, ...m.clubes[b].plantel]) (m.jogadores[id] as Jogador).forca = f
  return { m, a, b }
}

function jogar(m: Mundo, p: Partida, casa: Escalacao, fora: Escalacao, s: number): EstadoJogo {
  const e = iniciarJogo(m, p, casa, fora, s)
  for (let i = 0; i < 200 && !e.partida.jogada; i++) avancarMinuto(m, e)
  return e
}

describe('análise pós-jogo', () => {
  it('explica um meio-campo batido e sugere algo concreto', () => {
    const { m, a, b } = mundoIgual(60)
    let vistos = 0
    for (let i = 0; i < 12; i++) {
      const fraco = escalarAuto(m, a, new Set(), '4-2-4')
      const forte = escalarAuto(m, b, new Set(), '4-5-1')
      const e = jogar(m, partidaNova(a, b, i), fraco, forte, 500 + i)
      const an = analisarJogo(m, e, 'casa')!
      expect(an).not.toBeNull()
      expect(an.numeros.posse[0] + an.numeros.posse[1]).toBe(100)
      expect(an.causas.length).toBeGreaterThan(0)
      expect(an.causas.length).toBeLessThanOrEqual(3)
      if (an.causas.some((c) => c.tipo === 'meio' && !c.bom)) {
        vistos++
        expect(an.sugestao?.texto ?? '').not.toBe('')
      }
    }
    expect(vistos).toBeGreaterThan(3)
  })

  it('castiga a linha alta quando os golos vêm nas costas e propõe a linha média', () => {
    const { m, a, b } = mundoIgual(60)
    let visto = false
    for (let i = 0; i < 40 && !visto; i++) {
      const eu = escalarAuto(m, a, new Set())
      eu.plano = { linha: 'alta' }
      const eles = escalarAuto(m, b, new Set())
      eles.plano = { estilo: 'contra' }
      const e = jogar(m, partidaNova(a, b, i), eu, eles, 900 + i)
      const an = analisarJogo(m, e, 'casa')!
      const linha = an.causas.find((c) => c.tipo === 'linha')
      if (linha && an.resultado === 'D') {
        visto = true
        expect(an.sugestao?.aplicar?.(eu.plano).linha).toBe('media')
      }
    }
    expect(visto).toBe(true)
  })

  it('vê o jogo do lado de fora e ordena as causas pelo resultado', () => {
    const { m, a, b } = mundoIgual(60)
    const e = jogar(m, partidaNova(a, b, 1), escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), 77)
    const casa = analisarJogo(m, e, 'casa')!, fora = analisarJogo(m, e, 'fora')!
    expect(casa.numeros.posse).toEqual([fora.numeros.posse[1], fora.numeros.posse[0]])
    expect(casa.numeros.xg).toEqual([fora.numeros.xg[1], fora.numeros.xg[0]])
    if (casa.resultado === 'V') expect(fora.resultado).toBe('D')
    const titulo = { V: 'Porque ganhámos?', E: 'Porque empatámos?', D: 'Porque perdemos?' }
    expect(casa.titulo).toBe(titulo[casa.resultado])
  })

  it('jogos sem números (gravações antigas) não têm análise', () => {
    const { m, a, b } = mundoIgual(60)
    const e = iniciarJogo(m, partidaNova(a, b, 2), escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), 3)
    expect(analisarJogo(m, e, 'casa')).toBeNull()
  })
})
