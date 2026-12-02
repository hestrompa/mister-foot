import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, epocaTerminada, novaEpoca, tabela } from './epoca'
import { escalarAuto } from './motor'
import { iniciarEpocaDirecao, avancarDirecao, estadoCarreira, type JogoComCarreira } from './direcao'
import { aceitarDesafio, avancarDesafios, estadoDesafios, motivoNaoAceitar } from './desafios'
import type { Jogo } from './types'

function jogoEm(semente: number, div: number): Jogo {
  const mundo = gerarMundo(semente)
  const id = mundo.divisoes[div].clubes[0]
  const epoca = novaEpoca(mundo, semente + 1)
  const jogo = { mundo, epoca, escalacao: escalarAuto(mundo, id, new Set()), treinador: 'T', clubeId: id, criado: '' } as Jogo
  iniciarEpocaDirecao(jogo as JogoComCarreira)
  return jogo
}

function epocaToda(jogo: Jogo) {
  let n = 0
  while (!epocaTerminada(jogo.epoca)) {
    concluirJornada(jogo.mundo, jogo.epoca, 900 + n++)
    avancarDirecao(jogo as JogoComCarreira)
    avancarDesafios(jogo)
  }
}

describe('desafios de carreira', () => {
  it('"do fundo à Europa" só num clube da 3.ª ou 4.ª; no máximo 3 ao mesmo tempo', () => {
    const grande = jogoEm(3, 0)
    expect(motivoNaoAceitar(grande, 'odisseia')).toBeTruthy()
    const pequeno = jogoEm(3, 3)
    expect(aceitarDesafio(pequeno, 'odisseia')).toBe(true)
    expect(aceitarDesafio(pequeno, 'odisseia')).toBe(false)
    expect(aceitarDesafio(pequeno, 'fiel')).toBe(true)
    expect(aceitarDesafio(pequeno, 'invicto')).toBe(true)
    expect(motivoNaoAceitar(pequeno, 'contas')).toMatch(/máximo/)
  })

  it('sair do clube faz cair os desafios desse clube', () => {
    const jogo = jogoEm(5, 3)
    aceitarDesafio(jogo, 'fiel')
    aceitarDesafio(jogo, 'elevador')
    jogo.clubeId = jogo.mundo.divisoes[3].clubes[5]
    avancarDesafios(jogo)
    const st = estadoDesafios(jogo)
    expect(st.ativos.map((d) => d.id)).toEqual(['elevador'])
    expect(st.perdidos.map((d) => d.id)).toEqual(['fiel'])
  })

  it('invencíveis e fortaleza: falha-se ao perder, cumpre-se no fim de uma época sem derrotas', () => {
    const jogo = jogoEm(8, 1)
    aceitarDesafio(jogo, 'invicto')
    aceitarDesafio(jogo, 'fortaleza')
    epocaToda(jogo)
    const st = estadoDesafios(jogo)
    const l = tabela(jogo.mundo, jogo.epoca, jogo.mundo.clubes[jogo.clubeId].divisao).find((x) => x.clubeId === jogo.clubeId)!
    const invicto = st.ativos.find((d) => d.id === 'invicto')
    if (l.d > 0) expect(invicto?.falhouEm).toBe(jogo.epoca.ano)
    else expect(st.feitos.some((f) => f.id === 'invicto')).toBe(true)
  })

  it('contas de ferro conta épocas com lucro e cumpre-se à terceira, com reputação', () => {
    const jogo = jogoEm(11, 2)
    aceitarDesafio(jogo, 'contas')
    const d = estadoDesafios(jogo).ativos[0]
    d.seguidas = 2
    const rep = estadoCarreira(jogo as JogoComCarreira).reputacao
    while (!epocaTerminada(jogo.epoca)) concluirJornada(jogo.mundo, jogo.epoca, 50 + jogo.epoca.jornada)
    jogo.mundo.clubes[jogo.clubeId].dinheiro = estadoDesafios(jogo).dinheiroInicio!.valor + 1000
    avancarDesafios(jogo)
    expect(estadoDesafios(jogo).feitos.map((f) => f.id)).toEqual(['contas'])
    expect(estadoCarreira(jogo as JogoComCarreira).reputacao).toBeGreaterThan(rep)
  })
})
