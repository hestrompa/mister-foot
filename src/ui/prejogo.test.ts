import { describe, expect, it } from 'vitest'
import { gerarMundo } from '../core/mundo'
import { novaEpoca } from '../core/epoca'
import { escalarAuto } from '../core/motor'
import type { Jogo } from '../core/types'
import { repararEscalacao, validarEscalacao } from './PreJogo'

describe('repararEscalacao', () => {
  it('um defesa ficou na baliza e o GR voltou: o GR volta para a baliza e o botão de jogar não fica preso', () => {
    const mundo = gerarMundo(112)
    const clubeId = mundo.divisoes[0].clubes[0]
    const jogo = { mundo, epoca: novaEpoca(mundo, 1), clubeId, treinador: 'T' } as Jogo
    const esc = escalarAuto(mundo, clubeId, new Set())
    const plantel = mundo.clubes[clubeId].plantel
    const def = plantel.find((id) => mundo.jogadores[id].posicao === 'DEF' && !esc.titulares.includes(id))!
    const gr = esc.titulares[0]
    // Como depois de uma lesão do GR: um defesa do banco foi para a baliza.
    const mal = { ...esc, titulares: [def, ...esc.titulares.slice(1)], suplentes: esc.suplentes.filter((id) => id !== def) }
    expect(validarEscalacao(jogo, mal, new Set())).toBe('O guarda-redes tem de estar na baliza.')
    const rep = repararEscalacao(jogo, mal, new Set())!
    expect(validarEscalacao(jogo, rep, new Set())).toBeNull()
    expect(mundo.jogadores[rep.titulares[0]].posicao).toBe('GR')
    expect(rep.titulares.slice(1)).toEqual(mal.titulares.slice(1))
    expect(rep.suplentes).toContain(def)
    // O GR titular habitual (o mais forte) é o escolhido.
    expect(rep.titulares[0]).toBe(gr)
  })
})

describe('repararEscalacao com buracos no onze', () => {
  it('só 10 titulares (um saiu do clube): escala de novo um onze válido', () => {
    const mundo = gerarMundo(113)
    const clubeId = mundo.divisoes[0].clubes[0]
    const jogo = { mundo, epoca: novaEpoca(mundo, 1), clubeId, treinador: 'T' } as Jogo
    const esc = escalarAuto(mundo, clubeId, new Set())
    const mal = { ...esc, titulares: esc.titulares.filter((_, i) => i !== 5), suplentes: [] }
    expect(validarEscalacao(jogo, mal, new Set())).toBe('O onze tem de ter 11 jogadores.')
    const rep = repararEscalacao(jogo, mal, new Set())!
    expect(validarEscalacao(jogo, rep, new Set())).toBeNull()
  })
})
