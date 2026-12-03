import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, escalarAuto, iniciarJogo, mudarOrdem } from './motor'
import type { Partida } from './partida'
import { efeitoDecisao, registarDecisao } from './decisoes'

function partida(): Partida {
  return {
    id: 'd1', competicao: 'liga', divisao: 1, jornada: 1, casaId: 0, foraId: 0, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

describe('feedback das decisões ao vivo', () => {
  it('sem decisões não há feedback; logo a seguir é cedo; depois conta só o que veio depois', () => {
    const m = gerarMundo(3)
    const [a, b] = m.divisoes[0].clubes
    const p = { ...partida(), casaId: a, foraId: b }
    const e = iniciarJogo(m, p, escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), 77)
    expect(efeitoDecisao(e, 'casa')).toBeNull()
    while (e.minuto < 60) avancarMinuto(m, e)
    const remAntes = [...e.partida.estat.remates]
    mudarOrdem(m, e, 'casa', 'abafar')
    registarDecisao(e, 'casa', 'Tudo ao ataque')
    registarDecisao(e, 'casa', 'Tudo ao ataque')
    registarDecisao(e, 'casa', 'Ofensiva')
    expect(efeitoDecisao(e, 'casa')!.texto).toBe('Tudo ao ataque + Ofensiva')
    expect(efeitoDecisao(e, 'casa')!.cedo).toBe(true)
    expect(efeitoDecisao(e, 'fora')).toBeNull()
    while (e.minuto < 80) avancarMinuto(m, e)
    const ef = efeitoDecisao(e, 'casa')!
    expect(ef.cedo).toBe(false)
    expect(ef.remates[0]).toBe(e.partida.estat.remates[0] - remAntes[0])
    expect(ef.remates[1]).toBe(e.partida.estat.remates[1] - remAntes[1])
    expect(ef.posse).toBeGreaterThanOrEqual(0)
    expect(ef.posse).toBeLessThanOrEqual(100)
    expect(ef.frase).toMatch(/^Desde Tudo ao ataque \+ Ofensiva \(60'\): remates/)
    // Sobrevive a gravar/carregar (JSON).
    const copia = JSON.parse(JSON.stringify(e))
    expect(efeitoDecisao(copia, 'casa')!.frase).toBe(ef.frase)
  })

  it('uma decisão logo no 1.º minuto não é julgada pelo único remate que houve antes', () => {
    const m = gerarMundo(3)
    const [a, b] = m.divisoes[0].clubes
    const p = { ...partida(), casaId: a, foraId: b }
    const e = iniciarJogo(m, p, escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), 77)
    e.minuto = 1
    e.partida.estat.remates = [1, 0]
    registarDecisao(e, 'casa', 'Ofensiva')
    e.minuto = 13
    e.partida.estat.remates = [3, 2]
    e.partida.golos = [1, 0]
    expect(efeitoDecisao(e, 'casa')!.veredito).not.toBe('pior')
  })
})
