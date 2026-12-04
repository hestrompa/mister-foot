// Orçamento da direção para a época: verba para transferências e teto da massa salarial, com consequências
// na confiança se o mister passar dos limites, e pedidos à direção (mais verba, mais salários, apoio às obras,
// mais tempo). Guardado em jogo.orcamento; gravações antigas criam-no quando é preciso.
import { nivelDe } from './ligas'
import { createRng } from './rng'
import type { Jogo } from './types'
import type { Avaliacao, Objetivos } from './direcao'
import { fixasEpoca } from './inicio-epoca'

export type TipoPedido = 'verba' | 'salarios' | 'obras' | 'tempo'

export interface RespostaPedido { jornada: number; aceite: boolean; texto: string }

export interface Orcamento {
  ano: number
  clubeId: number
  /** Verba para transferências (compras e comissões); metade do que se vende volta para a verba. */
  verba: number
  /** Massa salarial mensal máxima do plantel. */
  tetoSalarial: number
  /** Massa salarial no arranque (para a UI). */
  massaInicio: number
  gasto: number
  vendas: number
  pedidos: Partial<Record<TipoPedido, RespostaPedido>>
  /** Dinheiro que a direção paga na próxima obra ou melhoria do estádio. */
  apoioObras?: number
  /** Jornada até à qual a direção prometeu não despedir (pedido de tempo). */
  tempoAte?: number
  avisoVerba?: boolean
  avisoSalarios?: boolean
  /** Fechado na avaliação do fim da época. */
  cumprido?: boolean
}

export type JogoComOrcamento = Jogo & { orcamento?: Orcamento }

/** Verba da época seguinte conforme a avaliação da época que acabou. */
export const FATOR_AVALIACAO: Record<Avaliacao, number> = { superado: 1.4, cumprido: 1.15, quase: 1, falhado: 0.75 }

const arred = (v: number) => (Math.abs(v) >= 100_000 ? Math.round(v / 10_000) * 10_000 : Math.round(v / 1_000) * 1_000)

export function massaSalarial(jogo: Jogo, clubeId = jogo.clubeId): number {
  return jogo.mundo.clubes[clubeId].plantel.reduce((s, id) => s + (jogo.mundo.jogadores[id]?.salario ?? 0), 0)
}

/** Orçamento novo para o clube atual (chamar quando os objetivos são marcados). */
export function novoOrcamento(jogo: Jogo, o: Objetivos, anterior?: Avaliacao): Orcamento {
  const c = jogo.mundo.clubes[jogo.clubeId]
  const F = fixasEpoca(nivelDe(c))
  const d = o.dinheiroInicio
  // Pode gastar 70% do que a direção deixa ir abaixo do dinheiro de início, e há sempre uma pequena verba.
  const folga = d > 0 ? Math.max(0, d - o.dinheiroMin) * 0.7 : 0
  const verba = arred((folga + F * 0.05) * (anterior ? FATOR_AVALIACAO[anterior] : 1))
  const massa = massaSalarial(jogo)
  const tetoSalarial = arred(massa * (anterior === 'superado' ? 1.15 : anterior === 'falhado' ? 1.03 : 1.08) + 2_000)
  return { ano: jogo.epoca.ano, clubeId: jogo.clubeId, verba, tetoSalarial, massaInicio: massa, gasto: 0, vendas: 0, pedidos: {} }
}

/** Orçamento atual (cria um se faltar ou se for de outra época ou outro clube). */
export function orcamentoDe(jogo: Jogo): Orcamento {
  const j = jogo as JogoComOrcamento
  const o = (jogo as Jogo & { carreira?: { objetivos: Objetivos } }).carreira?.objetivos
  if (!j.orcamento || j.orcamento.ano !== jogo.epoca.ano || j.orcamento.clubeId !== jogo.clubeId) {
    const obj: Objetivos = o ?? { divisao: 0, tipo: 'meio', alvo: 12, esperado: 9, dinheiroMin: 0, dinheiroInicio: jogo.mundo.clubes[jogo.clubeId].dinheiro }
    j.orcamento = novoOrcamento(jogo, obj)
  }
  return j.orcamento
}

/** Verba que ainda sobra (pode ser negativa). */
export function verbaLivre(o: Orcamento): number {
  return o.verba + Math.round(o.vendas * 0.5) - o.gasto
}

/** Regista uma transferência que envolve o clube do mister (chamado em mercado.transferir). */
export function registarTransferencia(jogo: Jogo, deId: number, paraId: number, custo: number, recebido: number): void {
  if (deId !== jogo.clubeId && paraId !== jogo.clubeId) return
  const o = orcamentoDe(jogo)
  if (paraId === jogo.clubeId) o.gasto += custo
  if (deId === jogo.clubeId) o.vendas += recebido
}

/**
 * Uma jornada da direção: devolve o ajuste à confiança e as mensagens novas. Passar a verba ou o teto salarial
 * pesa um pouco em cada jornada (e dá um aviso na primeira vez).
 */
export function orcamentoJornada(jogo: Jogo): { delta: number; mensagens: string[] } {
  const o = orcamentoDe(jogo)
  const msgs: string[] = []
  let delta = 0
  const livre = verbaLivre(o)
  if (livre < 0) {
    delta -= livre < -o.verba * 0.5 ? 1 : 0.5
    if (!o.avisoVerba) { o.avisoVerba = true; msgs.push('A direção não gostou: gastaste mais em transferências do que a verba da época. Vende alguém ou explica-te.') }
  }
  const massa = massaSalarial(jogo)
  if (massa > o.tetoSalarial) {
    delta -= massa > o.tetoSalarial * 1.15 ? 1 : 0.5
    if (!o.avisoSalarios) { o.avisoSalarios = true; msgs.push('A massa salarial passou o teto que a direção aprovou. Enquanto não baixar, a paciência vai-se gastando.') }
  }
  return { delta, mensagens: msgs }
}

/** Avaliação do orçamento no fim da época: true se respeitou a verba e o teto salarial. */
export function fecharOrcamento(jogo: Jogo): boolean {
  const o = orcamentoDe(jogo)
  o.cumprido = verbaLivre(o) >= 0 && massaSalarial(jogo) <= o.tetoSalarial
  return o.cumprido
}

export const NOME_PEDIDO: Record<TipoPedido, string> = {
  verba: 'Mais verba para reforços',
  salarios: 'Subir o teto salarial',
  obras: 'Apoio às obras do estádio',
  tempo: 'Pedir mais tempo',
}

export const DESCRICAO_PEDIDO: Record<TipoPedido, string> = {
  verba: 'A direção põe dinheiro no clube e aumenta a verba de transferências.',
  salarios: 'Mais 15% no teto da massa salarial, para renovar ou contratar.',
  obras: 'A direção paga metade da próxima obra ou melhoria do estádio.',
  tempo: 'Quando o lugar está em risco: a direção promete não te despedir nas 5 jornadas seguintes.',
}

/** Porque é que não se pode fazer este pedido agora, ou null. */
export function motivoSemPedido(jogo: Jogo, tipo: TipoPedido, confianca: number): string | null {
  const o = orcamentoDe(jogo)
  if (o.pedidos[tipo]) return 'Já pediste isto esta época.'
  if (jogo.epoca.jornada > jogo.epoca.totalJornadas) return 'A época já acabou.'
  if (tipo === 'tempo') {
    if (confianca >= 35) return 'Só se pede quando a confiança está abaixo de 35.'
    if (jogo.epoca.jornada < 6) return 'Ainda é cedo: a direção dá tempo nas primeiras jornadas.'
  } else if (confianca < 40) return 'Com a confiança abaixo de 40, a direção nem ouve pedidos de dinheiro.'
  return null
}

function sementePedido(jogo: Jogo, tipo: TipoPedido): number {
  let h = 0x2545f491 ^ jogo.mundo.semente
  for (const x of [jogo.epoca.ano, jogo.epoca.jornada, jogo.clubeId, ['verba', 'salarios', 'obras', 'tempo'].indexOf(tipo)]) h = Math.imul(h ^ (x >>> 0), 0x9e3779b1) ^ (h >>> 15)
  return (h >>> 0) || 1
}

/** Probabilidade de a direção aceitar (para a UI e para o pedido). */
export function chancePedido(jogo: Jogo, tipo: TipoPedido, confianca: number): number {
  const c = jogo.mundo.clubes[jogo.clubeId]
  const F = fixasEpoca(nivelDe(c))
  // Um clube com folga na caixa diz que sim mais vezes; endividado, quase nunca.
  const caixa = c.dinheiro > F ? 0.15 : c.dinheiro > 0 ? 0 : -0.25
  let p: number
  switch (tipo) {
    case 'verba': p = (confianca - 45) / 45 + caixa; break
    case 'salarios': p = (confianca - 40) / 45 + caixa; break
    case 'obras': p = (confianca - 50) / 40 + caixa; break
    case 'tempo': p = 0.35 + (confianca - 15) / 40; break
  }
  return Math.max(0.05, Math.min(0.95, p))
}

/**
 * Faz o pedido. Devolve a resposta e o ajuste à confiança (uma recusa custa um pouco: a direção não gosta de
 * ser incomodada). Determinístico: o mesmo pedido na mesma jornada tem a mesma resposta.
 */
export function fazerPedido(jogo: Jogo, tipo: TipoPedido, confianca: number): { resposta: RespostaPedido; delta: number } | null {
  if (motivoSemPedido(jogo, tipo, confianca)) return null
  const o = orcamentoDe(jogo)
  const c = jogo.mundo.clubes[jogo.clubeId]
  const F = fixasEpoca(nivelDe(c))
  const aceite = createRng(sementePedido(jogo, tipo)).next() < chancePedido(jogo, tipo, confianca)
  let texto: string
  let delta = aceite ? 0 : -3
  if (aceite) {
    switch (tipo) {
      case 'verba': {
        const v = arred(F * 0.12)
        c.dinheiro += v
        o.verba += v
        texto = `A direção aceitou: entram ${v.toLocaleString('pt-PT')} € para reforços.`
        break
      }
      case 'salarios':
        o.tetoSalarial = arred(o.tetoSalarial * 1.15)
        texto = `A direção aceitou: o teto salarial sobe para ${o.tetoSalarial.toLocaleString('pt-PT')} € por mês.`
        break
      case 'obras':
        o.apoioObras = arred(F * 0.25)
        texto = `A direção aceitou: paga metade da próxima obra ou melhoria do estádio (até ${o.apoioObras.toLocaleString('pt-PT')} €).`
        break
      case 'tempo':
        o.tempoAte = jogo.epoca.jornada + 4
        delta = 4
        texto = 'A direção dá-te mais 5 jornadas. Depois disso, só os resultados falam.'
        break
    }
  } else {
    texto = tipo === 'tempo'
      ? 'A direção recusou: "os resultados não dão margem para promessas".'
      : 'A direção recusou o pedido e ficou com a ideia de que pedes demais.'
  }
  const resposta = { jornada: jogo.epoca.jornada, aceite, texto }
  o.pedidos[tipo] = resposta
  return { resposta, delta }
}

/** A direção prometeu tempo e a promessa ainda vale nesta jornada? */
export function protegidoPelaDirecao(jogo: Jogo, jornada: number): boolean {
  const o = (jogo as JogoComOrcamento).orcamento
  return !!o && o.ano === jogo.epoca.ano && o.clubeId === jogo.clubeId && !!o.tempoAte && jornada <= o.tempoAte
}

/** Usa o apoio da direção para pagar parte de uma obra de `custo`: devolve quanto a direção paga. */
export function usarApoioObras(jogo: Jogo, custo: number): number {
  const o = orcamentoDe(jogo)
  const v = Math.min(o.apoioObras ?? 0, Math.round(custo / 2))
  if (v > 0) o.apoioObras = 0
  return v
}
