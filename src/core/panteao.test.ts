import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { iniciarEpocaDirecao, type JogoComCarreira } from './direcao'
import { garantirRivais } from './rivalidades'
import { avancarPanteao, camisolasDe, gloriasHistoricas, idolosDoClube, numeroDe, podeRetirar, regressos, retirarCamisola } from './panteao'
import { estadoEventos, resolverEvento } from './eventos'
import { humorDe } from './adeptos'
import { membro } from './staff'
import type { Jogo } from './types'

function jogoEm(semente: number): Jogo {
  const mundo = gerarMundo(semente)
  garantirRivais(mundo)
  const id = mundo.divisoes[0].clubes[0]
  const epoca = novaEpoca(mundo, semente + 1)
  const jogo = { mundo, epoca, escalacao: escalarAuto(mundo, id, new Set()), treinador: 'T', clubeId: id, criado: '' } as Jogo
  iniciarEpocaDirecao(jogo as JogoComCarreira)
  return jogo
}

describe('panteão do clube', () => {
  it('cada clube tem 2 a 4 glórias históricas, sempre as mesmas para a mesma semente', () => {
    const a = gerarMundo(4), b = gerarMundo(4)
    for (const id of a.divisoes[0].clubes.slice(0, 6)) {
      const g = gloriasHistoricas(a, id)
      expect(g.length).toBeGreaterThanOrEqual(2)
      expect(g.length).toBeLessThanOrEqual(4)
      expect(g).toEqual(gloriasHistoricas(b, id))
      for (const i of g) { expect(i.ate).toBeLessThan(2027); expect(i.jogos).toBeGreaterThanOrEqual(150) }
    }
  })

  it('retirar a camisola: número da posição, adeptos contentes, uma por época', () => {
    const jogo = jogoEm(7)
    const meu = jogo.mundo.clubes[jogo.clubeId]
    const [i1, i2] = idolosDoClube(jogo.mundo, meu.id)
    const n1 = numeroDe(meu, i1)
    const h0 = humorDe(meu)
    expect(retirarCamisola(jogo, i1.chave).ok).toBe(true)
    expect(camisolasDe(meu)).toEqual([{ chave: i1.chave, nome: i1.nome, numero: n1, ano: jogo.epoca.ano }])
    expect(humorDe(meu)).toBeGreaterThan(h0)
    expect(podeRetirar(jogo, i1).ok).toBe(false)
    expect(retirarCamisola(jogo, i2.chave).ok).toBe(false)
    jogo.epoca.ano++
    expect(retirarCamisola(jogo, i2.chave).ok).toBe(true)
    expect(new Set(camisolasDe(meu).map((c) => c.numero)).size).toBe(2)
  })

  it('uma vez por época, lendas voltam como treinadores a clubes da IA', () => {
    const jogo = jogoEm(9)
    jogo.epoca.jornada = 5
    const n = avancarPanteao(jogo)
    expect(n).toBeGreaterThan(0)
    expect(avancarPanteao(jogo)).toBe(0)
    const r = regressos(jogo.mundo)
    expect(r.length).toBeGreaterThan(0)
    for (const x of r) expect(x.clubeId).not.toBe(jogo.clubeId)
  })

  it('a lenda do meu clube pode voltar como adjunto', () => {
    const jogo = jogoEm(12)
    const meu = jogo.mundo.clubes[jogo.clubeId]
    meu.dinheiro = 10_000_000
    const i = idolosDoClube(jogo.mundo, meu.id)[0]
    estadoEventos(jogo).pendente = {
      id: 3, ano: jogo.epoca.ano, jornada: 6, tipo: 'lenda', titulo: 't', texto: '', padrao: 1, lenda: { chave: i.chave, nome: i.nome },
      opcoes: [{ texto: 'Contratar', adjunto: 4, adeptos: 5, manchete: 'm' }],
    }
    resolverEvento(jogo, 0)
    expect(membro(meu, 'adjunto')?.nome).toBe(i.nome)
    expect(membro(meu, 'adjunto')?.nivel).toBe(4)
    expect(regressos(jogo.mundo).some((r) => r.chave === i.chave && r.funcao === 'adjunto')).toBe(true)
  })
})
