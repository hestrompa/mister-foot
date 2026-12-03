import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, epocaTerminada, novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { iniciarEpocaDirecao, estadoCarreira, avancarDirecao, ofertasValidas, type JogoComCarreira } from './direcao'
import { avancarImprensa, estadoImprensa } from './imprensa'
import { garantirRivais } from './rivalidades'
import { avancarEventos, estadoEventos, eventoPendente, momentos, resolverEvento, type Evento } from './eventos'
import { humorDe } from './adeptos'
import type { Jogo } from './types'

function jogoEm(semente: number, div = 2): Jogo {
  const mundo = gerarMundo(semente)
  garantirRivais(mundo)
  const id = mundo.divisoes[div].clubes[0]
  const epoca = novaEpoca(mundo, semente + 1)
  const jogo = { mundo, epoca, escalacao: escalarAuto(mundo, id, new Set()), treinador: 'T', clubeId: id, criado: '' } as Jogo
  iniciarEpocaDirecao(jogo as JogoComCarreira)
  return jogo
}

function epoca(jogo: Jogo, responder: (e: Evento) => number | null): Evento[] {
  const vistos: Evento[] = []
  let n = 0
  while (!epocaTerminada(jogo.epoca)) {
    concluirJornada(jogo.mundo, jogo.epoca, 7000 + n++)
    avancarDirecao(jogo as JogoComCarreira)
    avancarImprensa(jogo)
    const e = avancarEventos(jogo)
    if (e) {
      vistos.push(e)
      const r = responder(e)
      if (r !== null) resolverEvento(jogo, r)
    }
  }
  return vistos
}

describe('eventos da época', () => {
  it('cai um punhado de eventos por época, sem repetir tipo, e ficam na memória', () => {
    let total = 0
    for (const s of [3, 8, 21]) {
      const jogo = jogoEm(s)
      const vistos = epoca(jogo, () => 0)
      const tipos = vistos.map((e) => e.tipo)
      expect(new Set(tipos).size).toBe(tipos.length)
      expect(vistos.length).toBeLessThanOrEqual(6)
      expect(momentos(jogo).length).toBe(vistos.length)
      total += vistos.length
    }
    expect(total).toBeGreaterThanOrEqual(4)
  })

  it('é determinístico com a mesma semente', () => {
    const a = epoca(jogoEm(11), () => 1).map((e) => `${e.jornada}:${e.tipo}`)
    const b = epoca(jogoEm(11), () => 1).map((e) => `${e.jornada}:${e.tipo}`)
    expect(a).toEqual(b)
  })

  it('sem resposta, o prazo acaba e conta a opção padrão', () => {
    const jogo = jogoEm(5)
    const vistos = epoca(jogo, () => null)
    expect(vistos.length).toBeGreaterThan(0)
    const hist = estadoEventos(jogo).historico
    // Todos menos talvez o último (que pode ficar pendente no fim) foram resolvidos sozinhos.
    for (const e of hist) { expect(e.automatico).toBe(true); expect(e.resposta).toBe(e.padrao) }
    expect(hist.length + (eventoPendente(jogo) ? 1 : 0)).toBe(vistos.length)
  })

  it('a escolha mexe no dinheiro, adeptos, direção e sai notícia', () => {
    const jogo = jogoEm(9)
    const meu = jogo.mundo.clubes[jogo.clubeId]
    estadoEventos(jogo).pendente = {
      id: 1, ano: jogo.epoca.ano, jornada: 4, tipo: 'apostas', titulo: 'X', texto: '', padrao: 1,
      opcoes: [{ texto: 'Aceitar', dinheiro: 50_000, adeptos: -7, confianca: 3, manchete: 'Manchete teste' }],
    }
    const d0 = meu.dinheiro, h0 = humorDe(meu), c0 = estadoCarreira(jogo as JogoComCarreira).confianca
    expect(resolverEvento(jogo, 0)).toBe(true)
    expect(meu.dinheiro).toBe(d0 + 50_000)
    expect(humorDe(meu)).toBeLessThan(h0)
    expect(estadoCarreira(jogo as JogoComCarreira).confianca).toBe(c0 + 3)
    expect(estadoImprensa(jogo).noticias.some((n) => n.titulo === 'Manchete teste')).toBe(true)
    expect(eventoPendente(jogo)).toBeUndefined()
  })

  it('castigo afasta o jogador e ouvir a sondagem abre uma oferta real', () => {
    const jogo = jogoEm(13)
    jogo.epoca.jornada = 6
    const jid = jogo.mundo.clubes[jogo.clubeId].plantel[3]
    const outro = jogo.mundo.divisoes[1].clubes[0]
    estadoEventos(jogo).pendente = {
      id: 1, ano: jogo.epoca.ano, jornada: 6, tipo: 'noitada', titulo: 'N', texto: '', padrao: 0, jogadorId: jid, clubeId: outro,
      opcoes: [{ texto: 'Castigo', castigo: 1, oferta: true, manchete: 'm' }],
    }
    resolverEvento(jogo, 0)
    expect(jogo.epoca.indisponiveis[jid]).toEqual({ jogos: 1, motivo: 'castigo' })
    expect(ofertasValidas(jogo as JogoComCarreira).some((o) => o.clubeId === outro)).toBe(true)
  })

  it('lesão grave, renovação e jogador no banco aplicam os efeitos ao jogador', () => {
    const jogo = jogoEm(31)
    jogo.epoca.jornada = 10
    const st = estadoEventos(jogo)
    const meu = jogo.mundo.clubes[jogo.clubeId]
    const [a, b] = meu.plantel.map((id) => jogo.mundo.jogadores[id]).sort((x, y) => y.forca - x.forca)
    jogo.epoca.indisponiveis[a.id] = { jogos: 10, motivo: 'lesao', tipo: 'joelho' }
    st.pendente = { id: 1, ano: jogo.epoca.ano, jornada: 10, tipo: 'lesaoGrave', titulo: 'x', texto: 'x', jogadorId: a.id, padrao: 1,
      opcoes: [{ texto: 'Acelerar', tratamento: 5, fragil: 4, manchete: 'm' }] }
    expect(resolverEvento(jogo, 0)).toBe(true)
    expect(jogo.epoca.indisponiveis[a.id].jogos).toBe(5)
    expect((a as { fragil?: number }).fragil).toBe(4)
    const sal = b.salario
    b.contrato = 1
    st.pendente = { id: 2, ano: jogo.epoca.ano, jornada: 10, tipo: 'renovacao', titulo: 'x', texto: 'x', jogadorId: b.id, padrao: 1,
      opcoes: [{ texto: 'Renovar', renova: { anos: 3, aumento: 0.3 }, manchete: 'm' }] }
    resolverEvento(jogo, 0)
    expect(b.contrato).toBe(3)
    expect(b.salario).toBe(Math.round(sal * 1.3))
  })
})
