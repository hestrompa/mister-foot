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

describe('penálti a favor: o mister escolhe quem bate', () => {
  it('o minuto pára no penálti, volta a ser jogado igual e quem bate é o escolhido', async () => {
    const { avancarComPenalti, escolherBatedorPenalti, batedorPenaltiAuto, penaltiDoMinuto } = await import('./motor')
    const m = gerarMundo(5)
    const [a, b] = m.divisoes[0].clubes
    let vistos = 0
    for (let s = 0; s < 60 && vistos < 3; s++) {
      const e = iniciarJogo(m, { ...partida(), id: `pen${s}`, casaId: a, foraId: b }, escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), 900 + s)
      let guarda = 0
      while (!e.partida.jogada && guarda++ < 200) {
        const minAntes = e.minuto
        const nEv = e.partida.eventos.length
        const golos = [...e.partida.golos]
        const r = avancarComPenalti(m, e, 'casa')
        if (!r.penalti) continue
        // Desfeito: nada mudou.
        expect(e.minuto).toBe(minAntes)
        expect(e.partida.eventos.length).toBe(nEv)
        expect(e.partida.golos).toEqual(golos)
        const auto = batedorPenaltiAuto(m, e, 'casa')
        const outro = e.escalacoes.casa.titulares.find((id) => id !== auto && m.jogadores[id].posicao !== 'GR')!
        escolherBatedorPenalti(e, outro)
        const r2 = avancarComPenalti(m, e, 'casa')
        expect(r2.penalti).toBe(false)
        expect(penaltiDoMinuto(e)).toBe('casa')
        const pen = r2.evs.find((ev) => ev.lance?.origem === 'penalti')
        // O penálti pode não dar evento (remate sem perigo nunca acontece num penálti: é sempre golo ou oportunidade).
        expect(pen?.jogadorId).toBe(outro)
        vistos++
      }
    }
    expect(vistos).toBeGreaterThan(0)
  })
})
