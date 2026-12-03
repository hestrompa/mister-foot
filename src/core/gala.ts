// Gala da 1.ª volta: a meio do campeonato, os prémios da minha divisão (melhor jogador, melhor marcador,
// revelação, campeão de inverno) e o balanço da direção às metas intermédias, com bónus em dinheiro.
// Os prémios ganhos pelo meu clube mexem na moral, no valor dos jogadores, no dinheiro e na reputação.
import type { Jogador, Jogo } from './types'
import { epocaTerminada, tabela } from './epoca'
import { nomeDivisao } from './ligas'
import { estadoCarreira, type JogoComCarreira } from './direcao'
import { mudarMoral, mudarMoralJogador } from './balneario'
import { jogosComNota, mediaEpoca } from './notas'

export type TipoPremio = 'jogador' | 'marcador' | 'revelacao' | 'inverno' | 'treinador'
export interface PremioGala { tipo: TipoPremio; clubeId: number; jogadorId?: number; valor: number }
export type MetaIntermedia = 'superada' | 'cumprida' | 'perto' | 'longe'
export interface Gala {
  ano: number
  /** 'final': gala do fim da época (sem balanço da direção, que vem na avaliação da época). */
  momento?: 'volta' | 'final'
  jornada: number
  divisao: number
  premios: PremioGala[]
  meta: MetaIntermedia
  posicao: number
  alvo: number
  /** Dinheiro que a direção pagou de bónus (0 se nada). */
  bonus: number
  /** Dinheiro dos prémios individuais e coletivos ganhos pelo meu clube. */
  premiosDinheiro: number
}
export interface EstadoGala { galas: Gala[] }
export type JogoComGala = Jogo & { gala?: EstadoGala }

export const NOME_PREMIO_GALA: Record<TipoPremio, string> = {
  jogador: 'Melhor jogador da 1.ª volta',
  marcador: 'Melhor marcador da 1.ª volta',
  revelacao: 'Revelação da 1.ª volta',
  inverno: 'Campeão de inverno',
  treinador: 'Treinador da época',
}

export function nomePremio(g: Pick<Gala, 'momento'>, t: TipoPremio): string {
  return g.momento === 'final' ? NOME_PREMIO_GALA[t].replace('da 1.ª volta', 'da época') : NOME_PREMIO_GALA[t]
}

/** Valor de mercado ganho por um prémio individual. */
export const VALOR_PREMIO = 0.08

export function estadoGala(jogo: Jogo): EstadoGala {
  const j = jogo as JogoComGala
  j.gala ??= { galas: [] }
  return j.gala
}

export function jornadaGala(totalJornadas: number): number {
  return Math.ceil(totalJornadas / 2)
}

/** Massa salarial mensal do meu clube (escala do dinheiro dos prémios). */
function folhaMensal(jogo: Jogo): number {
  const c = jogo.mundo.clubes[jogo.clubeId]
  return c.plantel.reduce((s, id) => s + (jogo.mundo.jogadores[id]?.salario ?? 0), 0)
}

const arred = (v: number) => Math.round(v / 1000) * 1000

/** Gala desta época, se já houve. */
export function galaDaEpoca(jogo: Jogo, momento: 'volta' | 'final' = 'volta'): Gala | undefined {
  return (jogo as JogoComGala).gala?.galas.find((g) => g.ano === jogo.epoca.ano && (g.momento ?? 'volta') === momento)
}

type Candidato = Jogador

/** Melhor jogador, melhor marcador e revelação entre os jogadores das equipas dadas. */
function premiosJogadores(jogo: Jogo, clubes: number[], minJogos: number, minRev: number): PremioGala[] {
  const { mundo, epoca } = jogo
  const premios: PremioGala[] = []
  const candidatos: Candidato[] = clubes.flatMap((cid) => mundo.clubes[cid]?.plantel ?? []).map((id) => mundo.jogadores[id]).filter(Boolean)
  const porNota = (lista: Candidato[]) => lista
    .map((j) => ({ j, m: mediaEpoca(epoca, j.id) ?? 0, n: jogosComNota(epoca, j.id) }))
    .sort((a, b) => b.m - a.m || b.n - a.n || a.j.id - b.j.id)[0]
  const mj = porNota(candidatos.filter((j) => jogosComNota(epoca, j.id) >= minJogos))
  if (mj && mj.m > 0) premios.push({ tipo: 'jogador', clubeId: mj.j.clubeId, jogadorId: mj.j.id, valor: Math.round(mj.m * 10) / 10 })
  const mm = candidatos.map((j) => ({ j, g: epoca.marcadores[j.id] ?? 0 })).sort((a, b) => b.g - a.g || a.j.id - b.j.id)[0]
  if (mm && mm.g > 0) premios.push({ tipo: 'marcador', clubeId: mm.j.clubeId, jogadorId: mm.j.id, valor: mm.g })
  const rv = porNota(candidatos.filter((j) => j.idade <= 21 && jogosComNota(epoca, j.id) >= minRev && j.id !== mj?.j.id))
  if (rv && rv.m > 0) premios.push({ tipo: 'revelacao', clubeId: rv.j.clubeId, jogadorId: rv.j.id, valor: Math.round(rv.m * 10) / 10 })
  return premios
}

/** Prémios individuais do meu clube: moral e valor ao jogador, dinheiro ao clube. Devolve o dinheiro. */
function pagarPremiosJogadores(jogo: Jogo, g: Pick<Gala, 'momento'>, premios: PremioGala[], folha: number, fator: number): number {
  let d = 0
  for (const p of premios) {
    if (p.clubeId !== jogo.clubeId || p.jogadorId === undefined) continue
    const j = jogo.mundo.jogadores[p.jogadorId]
    mudarMoralJogador(jogo, p.jogadorId, 6, nomePremio(g, p.tipo).toLowerCase())
    j.valor = Math.round(j.valor * (1 + VALOR_PREMIO * fator))
    d += arred(folha * 0.1 * fator)
  }
  return d
}

/**
 * Gala do fim da época (uma vez, quando a época acaba; chamar antes de fecharEpoca): melhores da época
 * na minha divisão e treinador da época (o campeão). Idempotente.
 */
export function avancarGalaFinal(jogo: Jogo): Gala | undefined {
  const st = estadoGala(jogo)
  const { mundo, epoca } = jogo
  if (!epocaTerminada(epoca)) return undefined
  if (galaDaEpoca(jogo, 'final')) return undefined
  const car = estadoCarreira(jogo as JogoComCarreira)
  if (car.despedido) return undefined
  const div = mundo.clubes[jogo.clubeId].divisao
  const t = tabela(mundo, epoca, div)
  if (!t.length) return undefined
  const total = epoca.totalJornadas
  const g0 = { momento: 'final' as const }
  const premios = premiosJogadores(jogo, t.map((l) => l.clubeId), Math.max(3, Math.floor(total * 0.6)), Math.max(2, Math.floor(total * 0.4)))
  premios.push({ tipo: 'treinador', clubeId: t[0].clubeId, valor: t[0].pts })
  const folha = folhaMensal(jogo)
  let premiosDinheiro = pagarPremiosJogadores(jogo, g0, premios, folha, 1.5)
  if (t[0].clubeId === jogo.clubeId) {
    car.reputacao = Math.min(100, car.reputacao + 3)
    premiosDinheiro += arred(folha * 0.5)
  }
  mundo.clubes[jogo.clubeId].dinheiro += premiosDinheiro
  const pos = t.findIndex((l) => l.clubeId === jogo.clubeId) + 1
  const g: Gala = { ano: epoca.ano, momento: 'final', jornada: total, divisao: div, premios, meta: pos <= car.objetivos.alvo ? 'cumprida' : 'longe', posicao: pos, alvo: car.objetivos.alvo, bonus: 0, premiosDinheiro }
  st.galas.push(g)
  st.galas = st.galas.slice(-20)
  return g
}

/**
 * Faz a gala quando a 1.ª volta da minha divisão acaba (uma vez por época). Idempotente.
 * Devolve a gala nova, ou undefined.
 */
export function avancarGala(jogo: Jogo): Gala | undefined {
  const st = estadoGala(jogo)
  const { mundo, epoca } = jogo
  const jg = jornadaGala(epoca.totalJornadas)
  if (epoca.jornada - 1 < jg) return undefined
  // Só na jornada da gala ou logo a seguir (uma carreira antiga carregada a meio não recebe gala atrasada).
  if (epoca.jornada - 1 > jg + 1) return undefined
  if (galaDaEpoca(jogo)) return undefined
  const car = estadoCarreira(jogo as JogoComCarreira)
  if (car.despedido) return undefined
  const meu = mundo.clubes[jogo.clubeId]
  const div = meu.divisao
  const t = tabela(mundo, epoca, div)
  if (!t.length) return undefined
  const doDiv = t.map((l) => l.clubeId)
  const folha = folhaMensal(jogo)
  const premios: PremioGala[] = []

  premios.push(...premiosJogadores(jogo, doDiv, Math.max(3, Math.floor(jg * 0.6)), Math.max(2, Math.floor(jg * 0.4))))
  premios.push({ tipo: 'inverno', clubeId: t[0].clubeId, valor: t[0].pts })

  // Efeitos dos prémios do meu clube.
  let premiosDinheiro = pagarPremiosJogadores(jogo, {}, premios, folha, 1)
  if (t[0].clubeId === jogo.clubeId) {
    mudarMoral(jogo, jogo.clubeId, 3, 'campeões de inverno')
    car.reputacao = Math.min(100, car.reputacao + 2)
    premiosDinheiro += arred(folha * 0.3)
  }

  // Metas intermédias da direção.
  const pos = t.findIndex((l) => l.clubeId === jogo.clubeId) + 1
  const alvo = car.objetivos.alvo
  const meta: MetaIntermedia = pos <= alvo - 3 || (pos === 1 && alvo <= 2) ? 'superada' : pos <= alvo ? 'cumprida' : pos <= alvo + 3 ? 'perto' : 'longe'
  const bonus = meta === 'superada' ? arred(folha * 1.0) : meta === 'cumprida' ? arred(folha * 0.5) : 0
  const conf = { superada: 6, cumprida: 3, perto: 0, longe: -4 }[meta]
  car.confianca = Math.max(0, Math.min(100, car.confianca + conf))
  if (meta === 'superada' || meta === 'cumprida') mudarMoral(jogo, jogo.clubeId, meta === 'superada' ? 3 : 2, 'bónus da direção')
  const txt = {
    superada: 'Primeira volta acima do objetivo. A direção paga um bónus e está encantada.',
    cumprida: 'Objetivo cumprido à passagem da 1.ª volta. A direção paga um bónus ao grupo.',
    perto: 'À passagem da 1.ª volta estamos perto do objetivo. A direção quer mais na 2.ª volta.',
    longe: 'À passagem da 1.ª volta estamos longe do objetivo. A direção exige uma 2.ª volta diferente.',
  }[meta]
  car.mensagens.push({ ano: epoca.ano, jornada: epoca.jornada - 1, texto: txt })
  car.mensagens = car.mensagens.slice(-12)
  meu.dinheiro += bonus + premiosDinheiro

  const g: Gala = { ano: epoca.ano, jornada: jg, divisao: div, premios, meta, posicao: pos, alvo, bonus, premiosDinheiro }
  st.galas.push(g)
  st.galas = st.galas.slice(-20)
  return g
}

/** Linhas de notícia da gala (título e texto), do ponto de vista do meu clube. */
export function noticiasGala(jogo: Jogo, g: Gala): { meu: boolean; titulo: string; texto: string }[] {
  const { mundo } = jogo
  const out: { meu: boolean; titulo: string; texto: string }[] = []
  const nomeDiv = nomeDivisao(mundo, g.divisao)
  for (const p of g.premios) {
    const c = mundo.clubes[p.clubeId]
    const j = p.jogadorId !== undefined ? mundo.jogadores[p.jogadorId] : undefined
    const meu = p.clubeId === jogo.clubeId
    const quem = j ? `${j.nome} (${c?.nome ?? '?'})` : c?.nome ?? '?'
    const det = p.tipo === 'marcador' ? `${p.valor} golos` : p.tipo === 'inverno' || p.tipo === 'treinador' ? `${p.valor} pontos` : `nota média ${p.valor.toFixed(1)}`
    out.push({ meu, titulo: `${nomePremio(g, p.tipo)}: ${quem}`, texto: `${g.momento === 'final' ? 'Gala do fim da época' : 'Gala da 1.ª volta'}, ${nomeDiv}: ${det}.${meu ? (j ? ' Mais moral e mais valor de mercado, e um prémio em dinheiro para o clube.' : p.tipo === 'treinador' ? ' Reputação para o mister e prémio em dinheiro para o clube.' : ' Prémio em dinheiro, moral no balneário e reputação para o mister.') : ''}` })
  }
  if (g.momento === 'final') return out
  const eur = (v: number) => `${Math.round(v / 1000)} mil €`
  const titulo = { superada: 'Direção paga bónus: 1.ª volta acima do objetivo', cumprida: 'Direção paga bónus: objetivo cumprido a meio da época', perto: 'Direção quer mais na 2.ª volta', longe: 'Direção exige reação na 2.ª volta' }[g.meta]
  out.push({ meu: true, titulo, texto: `${g.posicao}.º lugar à passagem da 1.ª volta (objetivo: ${g.alvo}.º).${g.bonus ? ` Bónus de ${eur(g.bonus)}.` : ''}` })
  return out
}
