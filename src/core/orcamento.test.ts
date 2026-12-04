import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { avancarDirecao, estadoCarreira, iniciarEpocaDirecao, pedirDirecao, type JogoComCarreira } from './direcao'
import { chancePedido, massaSalarial, motivoSemPedido, orcamentoDe, registarTransferencia, usarApoioObras, verbaLivre, type JogoComOrcamento } from './orcamento'
import { construirMelhoria, custoMelhoria, motivoSemMelhoria, nivelMelhoria, receitaMelhorias } from './estadio-melhorias'
import { aplicarFinancas } from './financas'
import { pagarInicioEpoca, type EpocaComInicio } from './inicio-epoca'
import { contratoPatrocinioDe, patrocinioLongo, podeEscolherPatrocinio, FATOR_LONGO, CORTE_DESCIDA } from './patrocinio'
import type { Jogo } from './types'

function jogoEm(semente: number, div = 0): JogoComCarreira & JogoComOrcamento {
  const mundo = gerarMundo(semente)
  const id = mundo.divisoes[div].clubes[2]
  const epoca = novaEpoca(mundo, semente + 1)
  const jogo = { mundo, epoca, escalacao: escalarAuto(mundo, id, new Set()), treinador: 'T', clubeId: id, criado: '' } as Jogo as JogoComCarreira & JogoComOrcamento
  pagarInicioEpoca(mundo, epoca, [])
  iniciarEpocaDirecao(jogo)
  return jogo
}

describe('orçamento da direção', () => {
  it('cria verba e teto salarial no início da época, também em gravações antigas', () => {
    const jogo = jogoEm(3)
    const o = orcamentoDe(jogo)
    expect(o.verba).toBeGreaterThan(0)
    expect(o.tetoSalarial).toBeGreaterThan(massaSalarial(jogo))
    // Gravação antiga: sem orçamento, cria-se quando é preciso.
    delete jogo.orcamento
    expect(orcamentoDe(jogo).verba).toBe(o.verba)
  })

  it('gastar acima da verba e passar o teto salarial tira confiança e deixa aviso', () => {
    const a = jogoEm(5)
    const b = jogoEm(5)
    const o = orcamentoDe(b)
    registarTransferencia(b, 999_999, b.clubeId, o.verba * 3, 0)
    expect(verbaLivre(o)).toBeLessThan(0)
    for (const id of b.mundo.clubes[b.clubeId].plantel) b.mundo.jogadores[id].salario *= 2
    for (let n = 0; n < 4; n++) {
      // Mesmos resultados nos dois jogos: só o orçamento muda.
      concluirJornada(a.mundo, a.epoca, 700 + n); avancarDirecao(a)
      concluirJornada(b.mundo, b.epoca, 700 + n); avancarDirecao(b)
    }
    expect(estadoCarreira(b).confianca).toBeLessThan(estadoCarreira(a).confianca - 4)
    expect(estadoCarreira(b).mensagens.some((m) => m.texto.includes('teto'))).toBe(true)
    expect(estadoCarreira(b).mensagens.some((m) => m.texto.includes('verba'))).toBe(true)
  })

  it('vender devolve metade à verba', () => {
    const jogo = jogoEm(7)
    const o = orcamentoDe(jogo)
    const antes = verbaLivre(o)
    registarTransferencia(jogo, jogo.clubeId, 12345, 0, 1_000_000)
    expect(verbaLivre(o) - antes).toBe(500_000)
  })

  it('pedidos: uma vez por época, determinísticos; confiança baixa não deixa pedir dinheiro', () => {
    const jogo = jogoEm(9)
    const st = estadoCarreira(jogo)
    st.confianca = 30
    expect(motivoSemPedido(jogo, 'verba', st.confianca)).toBeTruthy()
    st.confianca = 90
    const clone = JSON.parse(JSON.stringify(jogo)) as typeof jogo
    const r1 = pedirDirecao(jogo, 'verba')
    const r2 = pedirDirecao(clone, 'verba')
    expect(r1).toBeTruthy()
    expect(r1!.aceite).toBe(r2!.aceite)
    expect(pedirDirecao(jogo, 'verba')).toBeNull()
    expect(chancePedido(jogo, 'verba', 90)).toBeGreaterThan(chancePedido(jogo, 'verba', 50))
  })

  it('pedir tempo aceite impede o despedimento nas jornadas seguintes', () => {
    // Procura uma semente em que a direção aceita.
    for (let s = 1; s < 40; s++) {
      const jogo = jogoEm(s, 3)
      for (let n = 0; n < 7; n++) { concluirJornada(jogo.mundo, jogo.epoca, 100 + n); avancarDirecao(jogo) }
      const st = estadoCarreira(jogo)
      if (st.despedido) continue
      st.confianca = 20
      const r = pedirDirecao(jogo, 'tempo')
      if (!r?.aceite) continue
      st.confianca = 0
      for (const id of jogo.mundo.clubes[jogo.clubeId].plantel) jogo.mundo.jogadores[id].forca = 1
      for (let n = 0; n < 4; n++) { concluirJornada(jogo.mundo, jogo.epoca, 200 + n); avancarDirecao(jogo) }
      expect(estadoCarreira(jogo).despedido).toBeFalsy()
      for (let n = 0; n < 3; n++) { concluirJornada(jogo.mundo, jogo.epoca, 300 + n); avancarDirecao(jogo) }
      expect(estadoCarreira(jogo).despedido).toBeTruthy()
      return
    }
    throw new Error('nenhuma semente aceitou o pedido de tempo')
  })

  it('apoio às obras paga metade uma vez', () => {
    const jogo = jogoEm(11)
    orcamentoDe(jogo).apoioObras = 300_000
    expect(usarApoioObras(jogo, 200_000)).toBe(100_000)
    expect(usarApoioObras(jogo, 200_000)).toBe(0)
  })
})

describe('melhorias do estádio', () => {
  it('custam dinheiro, sobem de nível e rendem em casa', () => {
    const jogo = jogoEm(13)
    const c = jogo.mundo.clubes[jogo.clubeId]
    c.dinheiro = 50_000_000
    expect(receitaMelhorias(c, 10_000)).toBe(0)
    const custo = custoMelhoria(c, 'bares', 1)
    expect(construirMelhoria(c, 'bares')).toBe(true)
    expect(c.dinheiro).toBe(50_000_000 - custo)
    expect(nivelMelhoria(c, 'bares')).toBe(1)
    expect(custoMelhoria(c, 'bares', 2)).toBeGreaterThan(custo)
    expect(receitaMelhorias(c, 10_000)).toBeGreaterThan(0)
    construirMelhoria(c, 'bares'); construirMelhoria(c, 'bares')
    expect(motivoSemMelhoria(c, 'bares')).toMatch(/máximo/)
    // Paga-se em menos de 5 épocas com meia casa.
    const rende = receitaMelhorias(c, c.estadio.lugares * 0.5) / 3 * 17
    expect(rende * 5).toBeGreaterThan(custo)
  })

  it('entram no balanço da jornada (receita em casa, manutenção sempre)', () => {
    const jogo = jogoEm(15)
    const c = jogo.mundo.clubes[jogo.clubeId]
    c.dinheiro = 50_000_000
    construirMelhoria(c, 'camarotes')
    const p = jogo.epoca.calendario[c.divisao - 1].flat().find((x) => x.casaId === c.id)!
    const b = aplicarFinancas(jogo.mundo, [p], [])
    expect(b[c.id].melhorias).toBeGreaterThan(0)
    const q = jogo.epoca.calendario[c.divisao - 1].flat().find((x) => x.foraId === c.id)!
    const b2 = aplicarFinancas(jogo.mundo, [q], [])
    expect(b2[c.id].melhorias).toBeLessThan(0)
  })
})

describe('patrocínio de 3 épocas', () => {
  it('paga mais 15%, mantém o valor e corta na descida', () => {
    const jogo = jogoEm(17, 1)
    const ep = jogo.epoca as EpocaComInicio
    const base = ep.inicio![jogo.clubeId].patrocinio
    expect(podeEscolherPatrocinio(jogo)).toBe(true)
    expect(patrocinioLongo(jogo)).toBe(true)
    expect(podeEscolherPatrocinio(jogo)).toBe(false)
    const k = contratoPatrocinioDe(jogo.mundo.clubes[jogo.clubeId])!
    expect(k.valor).toBe(Math.round((base * FATOR_LONGO) / 1000) * 1000)
    // Época seguinte, mesma divisão: paga o valor do contrato.
    const ep2 = novaEpoca(jogo.mundo, 99) as EpocaComInicio
    ep2.ano = jogo.epoca.ano + 1
    pagarInicioEpoca(jogo.mundo, ep2, [])
    expect(ep2.inicio![jogo.clubeId].patrocinio).toBe(k.valor)
    // Desce de divisão: corta.
    const c = jogo.mundo.clubes[jogo.clubeId]
    const de = jogo.mundo.divisoes.find((d) => d.numero === c.divisao)!
    const para = jogo.mundo.divisoes.find((d) => d.numero === c.divisao + 1)!
    de.clubes = de.clubes.filter((x) => x !== c.id); para.clubes.push(c.id); c.divisao += 1
    const ep3 = novaEpoca(jogo.mundo, 100) as EpocaComInicio
    ep3.ano = jogo.epoca.ano + 2
    pagarInicioEpoca(jogo.mundo, ep3, [])
    expect(ep3.inicio![jogo.clubeId].patrocinio).toBe(Math.round((k.valor * CORTE_DESCIDA) / 1000) * 1000)
    // Acaba ao fim de 3 épocas.
    const ep4 = novaEpoca(jogo.mundo, 101) as EpocaComInicio
    ep4.ano = jogo.epoca.ano + 3
    pagarInicioEpoca(jogo.mundo, ep4, [])
    expect(contratoPatrocinioDe(c)).toBeUndefined()
  })
})
