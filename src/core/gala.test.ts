import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, epocaTerminada, novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { iniciarEpocaDirecao, estadoCarreira, avancarDirecao, type JogoComCarreira } from './direcao'
import { avancarImprensa, conferenciaPendente, estadoImprensa, gerarConferencia, polemicasEpoca, responderConferencia } from './imprensa'
import { garantirRivais } from './rivalidades'
import { avancarGala, avancarGalaFinal, estadoGala, galaDaEpoca, jornadaGala, noticiasGala } from './gala'
import type { Jogo } from './types'

function jogoEm(semente: number, div = 2): Jogo {
  const mundo = gerarMundo(semente)
  garantirRivais(mundo)
  const id = mundo.divisoes[div].clubes[0]
  const epoca = novaEpoca(mundo, semente + 1)
  const jogo = { mundo, epoca, escalacao: escalarAuto(mundo, id, new Set()), treinador: 'T', clubeId: id, criado: '' } as Jogo
  iniciarEpocaDirecao(jogo as JogoComCarreira)
  avancarImprensa(jogo)
  return jogo
}

function jogar(jogo: Jogo, ate: number, n0 = 0) {
  let n = n0
  while (!epocaTerminada(jogo.epoca) && jogo.epoca.jornada <= ate) {
    concluirJornada(jogo.mundo, jogo.epoca, 5000 + n++)
    avancarDirecao(jogo as JogoComCarreira)
    avancarImprensa(jogo)
    avancarGala(jogo)
  }
}

describe('gala da 1.ª volta', () => {
  it('uma gala por época, na jornada certa, com prémios e balanço da direção', () => {
    const jogo = jogoEm(21)
    const jg = jornadaGala(jogo.epoca.totalJornadas)
    jogar(jogo, jg - 1)
    expect(galaDaEpoca(jogo)).toBeUndefined()
    concluirJornada(jogo.mundo, jogo.epoca, 9999)
    avancarDirecao(jogo as JogoComCarreira)
    const dinheiro = jogo.mundo.clubes[jogo.clubeId].dinheiro
    const g = avancarGala(jogo)
    expect(g).toBeDefined()
    expect(avancarGala(jogo)).toBeUndefined()
    expect(g!.jornada).toBe(jg)
    const tipos = g!.premios.map((p) => p.tipo)
    expect(tipos).toContain('jogador')
    expect(tipos).toContain('marcador')
    expect(tipos).toContain('inverno')
    // Todos os premiados são da minha divisão.
    const div = jogo.mundo.clubes[jogo.clubeId].divisao
    for (const p of g!.premios) expect(jogo.mundo.clubes[p.clubeId].divisao).toBe(div)
    expect(jogo.mundo.clubes[jogo.clubeId].dinheiro).toBe(dinheiro + g!.bonus + g!.premiosDinheiro)
    if (g!.meta === 'superada' || g!.meta === 'cumprida') expect(g!.bonus).toBeGreaterThan(0)
    else expect(g!.bonus).toBe(0)
    expect(noticiasGala(jogo, g!).length).toBe(g!.premios.length + 1)
    jogar(jogo, 99, 200)
    expect(estadoGala(jogo).galas.length).toBe(1)
  })

  it('gala do fim da época: uma vez, só quando a época acaba, com treinador da época', () => {
    const jogo = jogoEm(23)
    jogar(jogo, jogo.epoca.totalJornadas - 1)
    expect(avancarGalaFinal(jogo)).toBeUndefined()
    jogar(jogo, 99, 300)
    const dinheiro = jogo.mundo.clubes[jogo.clubeId].dinheiro
    const g = avancarGalaFinal(jogo)
    expect(g?.momento).toBe('final')
    expect(avancarGalaFinal(jogo)).toBeUndefined()
    expect(g!.premios.map((p) => p.tipo)).toContain('treinador')
    expect(jogo.mundo.clubes[jogo.clubeId].dinheiro).toBe(dinheiro + g!.premiosDinheiro)
    expect(galaDaEpoca(jogo)?.momento ?? 'volta').toBe('volta')
    expect(noticiasGala(jogo, g!).length).toBe(g!.premios.length)
  })

  it('carreira antiga carregada já na 2.ª volta não recebe gala atrasada', () => {
    const jogo = jogoEm(22)
    const jg = jornadaGala(jogo.epoca.totalJornadas)
    let n = 0
    while (jogo.epoca.jornada <= jg + 3) concluirJornada(jogo.mundo, jogo.epoca, 7000 + n++)
    delete (jogo as { gala?: unknown }).gala
    expect(avancarGala(jogo)).toBeUndefined()
  })
})

describe('conferências de imprensa com risco', () => {
  it('com a confiança baixa aparece o ultimato; atacar a direção despede logo', () => {
    let achou = false
    for (let s = 30; s < 60 && !achou; s++) {
      const jogo = jogoEm(s)
      jogar(jogo, 5)
      const car = estadoCarreira(jogo as JogoComCarreira)
      car.confianca = 25
      const c = gerarConferencia(jogo)
      if (c?.tema !== 'ultimato') continue
      achou = true
      estadoImprensa(jogo).conferencia = c
      const i = c.opcoes.findIndex((o) => o.rutura)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(responderConferencia(jogo, i)).toBe(true)
      expect(car.despedido).toBeDefined()
      expect(estadoImprensa(jogo).noticias.some((n) => n.tipo === 'direcao' && n.titulo.includes('despede'))).toBe(true)
    }
    expect(achou).toBe(true)
  })

  it('a resposta prudente ao ultimato não despede', () => {
    for (let s = 30; s < 60; s++) {
      const jogo = jogoEm(s)
      jogar(jogo, 5)
      const car = estadoCarreira(jogo as JogoComCarreira)
      car.confianca = 25
      const c = gerarConferencia(jogo)
      if (c?.tema !== 'ultimato') continue
      estadoImprensa(jogo).conferencia = c
      responderConferencia(jogo, 1)
      expect(car.despedido).toBeUndefined()
      expect(car.confianca).toBeGreaterThan(25)
      return
    }
    throw new Error('sem ultimato')
  })

  it('polémicas acumulam e a direção reage à 3.ª', () => {
    const jogo = jogoEm(40)
    const car = estadoCarreira(jogo as JogoComCarreira)
    car.confianca = 80
    const st = estadoImprensa(jogo)
    const pol = { ano: jogo.epoca.ano, jornada: jogo.epoca.jornada, tema: 'balneario' as const, pergunta: '?', opcoes: [{ texto: 'x', moral: 0, confianca: -2, polemica: true, manchete: 'Polémica' }] }
    for (let k = 1; k <= 3; k++) {
      st.conferencia = { ...pol, opcoes: [...pol.opcoes] }
      responderConferencia(jogo, 0)
      expect(polemicasEpoca(jogo)).toBe(k)
    }
    // 3 × (−2) + aviso (−3)
    expect(car.confianca).toBe(80 - 6 - 3)
    expect(st.noticias.some((n) => n.titulo.includes('incomodada'))).toBe(true)
    expect(conferenciaPendente(jogo)).toBeUndefined()
    // Assumir a culpa tira confiança mas não é polémica.
    st.conferencia = { ...pol, opcoes: [{ texto: 'y', moral: 4, confianca: -2, manchete: 'Assume' }] }
    responderConferencia(jogo, 0)
    expect(polemicasEpoca(jogo)).toBe(3)
  })
})
