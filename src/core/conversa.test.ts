import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, escalarAuto, iniciarJogo, type EstadoJogo } from './motor'
import { conversaFeita, conversarIntervalo, fatorConversa } from './conversa'
import { definirPersonalidade, type Personalidade } from './personalidade'
import { definirMoral, moralDe } from './balneario'
import type { Partida } from './partida'
import type { Mundo } from './types'

function partida(casaId: number, foraId: number, i: number): Partida {
  return {
    id: `c-${i}`, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

function aoIntervalo(m: Mundo, s: number): EstadoJogo {
  const [a, b] = m.divisoes[0].clubes
  const e = iniciarJogo(m, partida(a, b, s), escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), s)
  while (e.minuto < 45) avancarMinuto(m, e)
  return e
}

function todos(m: Mundo, e: EstadoJogo, p: Personalidade | undefined, moral = 60) {
  for (const id of e.escalacoes.casa.titulares) { definirPersonalidade(m.jogadores[id], p); definirMoral(m.jogadores[id], moral) }
}

describe('conversa ao intervalo', () => {
  it('cada traço reage ao seu tom: profissionais respondem a exigir, leais levam a mal o abanão', () => {
    const m = gerarMundo(21)
    const e1 = aoIntervalo(m, 5)
    todos(m, e1, 'profissional')
    e1.partida.golos = [0, 1]
    const exigir = conversarIntervalo(m, e1, 'casa', 'exigir')
    expect(exigir.media).toBeGreaterThan(0.015)

    const e2 = aoIntervalo(m, 6)
    todos(m, e2, 'leal')
    e2.partida.golos = [1, 0]
    const abanar = conversarIntervalo(m, e2, 'casa', 'abanar')
    expect(abanar.media).toBeLessThan(-0.02)
    // Quem reagiu muito mal perde moral.
    expect(e2.escalacoes.casa.titulares.some((id) => moralDe(m.jogadores[id]) < 60)).toBe(true)
  })

  it('a moral em baixo pede elogio, não pressão', () => {
    const m = gerarMundo(21)
    const e1 = aoIntervalo(m, 7); todos(m, e1, undefined, 25)
    const e2 = aoIntervalo(m, 7); todos(m, e2, undefined, 25)
    expect(conversarIntervalo(m, e1, 'casa', 'elogiar').media).toBeGreaterThan(conversarIntervalo(m, e2, 'casa', 'abanar').media + 0.03)
  })

  it('só uma conversa por jogo e só para quem está em campo; o fator fica entre 0,95 e 1,05', () => {
    const m = gerarMundo(21)
    const e = aoIntervalo(m, 8)
    expect(conversaFeita(e, 'casa')).toBeUndefined()
    const r = conversarIntervalo(m, e, 'casa', 'acalmar')
    expect(conversaFeita(e, 'casa')).toBe('acalmar')
    expect(conversaFeita(e, 'fora')).toBeUndefined()
    expect(r.reacoes.length).toBe(11)
    for (const id of e.escalacoes.casa.titulares) {
      expect(fatorConversa(e, id)).toBeGreaterThanOrEqual(0.95)
      expect(fatorConversa(e, id)).toBeLessThanOrEqual(1.05)
    }
    for (const id of e.escalacoes.fora.titulares) expect(fatorConversa(e, id)).toBe(1)
  })

  it('o motor usa a reação na 2.ª parte: com garra marca-se mais do que de cabeça baixa', () => {
    const m = gerarMundo(21)
    let bons = 0, maus = 0
    for (let s = 0; s < 60; s++) {
      for (const k of [1.05, 0.95]) {
        const e = aoIntervalo(m, 100 + s)
        const antes = e.partida.golos[0]
        e.conversa = { fator: Object.fromEntries(e.escalacoes.casa.titulares.map((id) => [id, k])), tons: {} }
        while (!e.partida.jogada) avancarMinuto(m, e)
        if (k > 1) bons += e.partida.golos[0] - antes
        else maus += e.partida.golos[0] - antes
      }
    }
    expect(bons).toBeGreaterThan(maus)
  })
})
