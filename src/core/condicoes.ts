// Condições de cada jogo: o árbitro (com o seu perfil) e o tempo (com o estado do relvado).
// Tudo sai do id da partida, sem mexer no gerador do jogo: o mesmo jogo tem sempre o mesmo
// árbitro e o mesmo tempo, e os jogos antigos continuam iguais (sem condições = neutro).
import { createRng } from './rng'
import type { Mundo } from './types'
import type { Partida } from './partida'

export type PerfilArbitro = 'equilibrado' | 'rigoroso' | 'permissivo' | 'caseiro' | 'penaltis' | 'polemico'

export interface Arbitro {
  nome: string
  perfil: PerfilArbitro
}

export type Tempo = 'sol' | 'nublado' | 'chuva' | 'temporal' | 'vento' | 'calor' | 'neve' | 'nevoeiro'
export type Relvado = 'bom' | 'pesado' | 'encharcado' | 'seco' | 'gelado'

export interface Condicoes {
  arbitro: Arbitro
  tempo: Tempo
  relvado: Relvado
  /** Temperatura em graus. */
  graus: number
  /**
   * Para onde sopra o vento (só com tempo de vento): 1 = para a baliza que a casa ataca na 1.ª parte,
   * -1 = para a outra. Quem joga com o vento nas costas troca ao intervalo. Gravações antigas não têm: tira-se do id.
   */
  vento?: 1 | -1
}

/** Efeitos no motor. 1 = sem efeito. */
export interface EfeitosCondicoes {
  /** Faltas para cartão, por lado (casa, fora). */
  cartoes: [number, number]
  /** Penáltis a favor, por lado. */
  penaltis: [number, number]
  /** Jogadas que chegam ao remate. */
  remate: number
  /** Golos em remates de longe e livres diretos (bola molhada, vento). */
  longe: number
  /** Golos de cabeça em cruzamentos e cantos. */
  cabeca: number
  /** Expoente do físico contra a técnica (relvado pesado favorece quem é forte). */
  fisico: number
  /** Cansaço durante o jogo. */
  cansaco: number
  /** Lesões. */
  lesoes: number
  /** Erros dos guarda-redes (só para a nota). */
  erroGR: number
  /** Faltas assinaladas: quem apita tudo corta o jogo (menos remates), quem deixa jogar dá a vantagem. */
  faltas: number
  /** Passe certo: relvado pesado, encharcado ou gelado estraga o jogo de passe curto; o seco ajuda. */
  passe: number
  /** Ritmo das corridas no 2D (relvado pesado prende as pernas). */
  ritmo: number
}

export const NEUTRO: EfeitosCondicoes = { cartoes: [1, 1], penaltis: [1, 1], remate: 1, longe: 1, cabeca: 1, fisico: 0, cansaco: 1, lesoes: 1, erroGR: 1, faltas: 1, passe: 1, ritmo: 1 }

/** Árbitros do mundo: sempre os mesmos, cada um com a sua fama. */
export const ARBITROS: readonly Arbitro[] = [
  { nome: 'Rui Faustino', perfil: 'rigoroso' },
  { nome: 'Nuno Abrantes', perfil: 'equilibrado' },
  { nome: 'Carlos Medeiros', perfil: 'permissivo' },
  { nome: 'Hélder Vasques', perfil: 'caseiro' },
  { nome: 'Paulo Seixas', perfil: 'penaltis' },
  { nome: 'Tiago Lobão', perfil: 'equilibrado' },
  { nome: 'Joaquim Brás', perfil: 'rigoroso' },
  { nome: 'Fábio Nogueira', perfil: 'equilibrado' },
  { nome: 'Sérgio Amaral', perfil: 'permissivo' },
  { nome: 'Vítor Quaresma', perfil: 'caseiro' },
  { nome: 'André Pestana', perfil: 'equilibrado' },
  { nome: 'Luís Gameiro', perfil: 'penaltis' },
  { nome: 'Miguel Carvoeiro', perfil: 'rigoroso' },
  { nome: 'Bruno Esteves', perfil: 'equilibrado' },
  { nome: 'Ricardo Tomé', perfil: 'permissivo' },
  { nome: 'Daniel Arruda', perfil: 'equilibrado' },
  { nome: 'Gonçalo Sardinha', perfil: 'polemico' },
  { nome: 'Rogério Calado', perfil: 'polemico' },
]

export const FAMA_ARBITRO: Record<PerfilArbitro, string> = {
  equilibrado: 'equilibrado, deixa jogar e não inventa',
  rigoroso: 'apita tudo: muitas faltas e muitos cartões',
  permissivo: 'deixa jogar: dá a lei da vantagem e guarda os cartões',
  caseiro: 'caseiro, costuma ajudar a equipa da casa',
  penaltis: 'atento à área, marca muitos penáltis',
  polemico: 'polémico: erra muito, o VAR (e os bancos) têm trabalho',
}

/** Nome curto do perfil (para a linha do jogo e a antevisão). */
export const NOME_PERFIL: Record<PerfilArbitro, string> = {
  equilibrado: 'Equilibrado', rigoroso: 'Apita tudo', permissivo: 'Deixa jogar', caseiro: 'Caseiro', penaltis: 'Vê penáltis', polemico: 'Polémico',
}

export const NOME_TEMPO: Record<Tempo, string> = {
  sol: 'Sol', nublado: 'Nublado', chuva: 'Chuva', temporal: 'Chuva forte', vento: 'Vento forte',
  calor: 'Calor', neve: 'Neve', nevoeiro: 'Nevoeiro',
}

export const NOME_RELVADO: Record<Relvado, string> = {
  bom: 'relvado em bom estado', pesado: 'relvado pesado', encharcado: 'relvado encharcado',
  seco: 'relvado seco e rápido', gelado: 'relvado gelado',
}

/** Como as condições mexem no jogo, em linguagem de treinador. */
export function dicaCondicoes(c: Condicoes): string[] {
  const out: string[] = []
  if (c.relvado === 'pesado' || c.relvado === 'encharcado') out.push('Relvado pesado: o físico pesa mais do que a técnica e cansa mais.')
  if (c.relvado === 'encharcado') out.push('Bola molhada: o passe curto sai mal (o jogo direto sofre menos) e os remates de longe enganam os guarda-redes.')
  else if (c.relvado === 'pesado') out.push('A bola prende na relva: jogar em posse rende menos.')
  if (c.tempo === 'vento') out.push('Vento: quem o tem nas costas remata de longe com perigo; contra o vento, cruzamentos e remates morrem. Trocam ao intervalo.')
  if (c.tempo === 'calor') out.push(`Calor${c.graus >= 30 ? ' (com pausas para beber água)' : ''}: os jogadores cansam-se mais depressa, pressionar custa caro e as substituições valem ouro.`)
  if (c.relvado === 'gelado') out.push('Relvado gelado: mais lesões e menos jogadas bem feitas.')
  if (c.relvado === 'seco') out.push('Relvado rápido: a bola corre, a técnica conta mais.')
  if (c.tempo === 'nevoeiro') out.push('Nevoeiro: difícil ver de longe, menos remates de fora da área.')
  if (c.arbitro.perfil === 'rigoroso') out.push('Árbitro rigoroso: cuidado com a pressão alta e a marcação homem a homem.')
  if (c.arbitro.perfil === 'permissivo') out.push('Árbitro permissivo: dá para pressionar sem tantos cartões.')
  if (c.arbitro.perfil === 'caseiro') out.push('Árbitro caseiro: a equipa da casa leva menos cartões e ganha mais penáltis.')
  if (c.arbitro.perfil === 'penaltis') out.push('Árbitro atento à área: entrar na área compensa.')
  if (c.arbitro.perfil === 'polemico') out.push('Árbitro polémico: guarda os pedidos de revisão para os lances que contam.')
  if (c.arbitro.perfil === 'rigoroso') out.push('Apita tudo: muitas paragens, o jogo parte-se e há menos remates.')
  if (c.arbitro.perfil === 'permissivo') out.push('Deixa jogar: mais vantagem e mais jogo corrido, mas as pernas sofrem.')
  return out
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Mês do jogo (0 = janeiro): a liga começa em agosto e acaba em maio. */
export function mesDoJogo(p: Partida, totalJornadas = 34): number {
  // Europeu e Mundial: junho.
  if (p.competicao === 'selecoes') return 5
  if (p.jornada > 0) return (7 + Math.floor(((p.jornada - 1) * 10) / Math.max(1, totalJornadas))) % 12
  // Taça e Europa: do outono à primavera.
  return [9, 10, 11, 0, 1, 2, 3][hash(p.id + 'm') % 7]
}

/** Clima de cada país: chuva (multiplica), calor e neve (probabilidade no verão / inverno), graus a mais. */
const CLIMA: Record<string, { chuva: number; calor: number; neve: number; graus: number }> = {
  PT: { chuva: 1, calor: 0.3, neve: 0.015, graus: 0 },
  ES: { chuva: 0.6, calor: 0.45, neve: 0.02, graus: 4 },
  EN: { chuva: 1.5, calor: 0.08, neve: 0.06, graus: -3 },
  IT: { chuva: 0.8, calor: 0.4, neve: 0.03, graus: 3 },
  DE: { chuva: 1.25, calor: 0.12, neve: 0.12, graus: -4 },
  FR: { chuva: 1.15, calor: 0.22, neve: 0.04, graus: -1 },
}

/** Árbitro e tempo de um jogo. `mundo` dá o país (o clima muda). */
export function condicoesDe(p: Partida, mundo?: Mundo, totalJornadas = 34): Condicoes {
  const rng = createRng(hash(p.id) || 1)
  const arbitro = ARBITROS[rng.int(0, ARBITROS.length - 1)]
  const mes = mesDoJogo(p, totalJornadas)
  const pais = mundo?.clubes[p.casaId]?.pais ?? 'PT'
  const inverno = mes === 11 || mes <= 1
  const meia = mes === 10 || mes === 2 || mes === 3
  const verao = mes >= 5 && mes <= 8
  // Probabilidade de chuva e calor: Inglaterra chove mais, Espanha aquece mais.
  const cl = CLIMA[pais] ?? CLIMA.PT
  const pChuva = (inverno ? 0.38 : meia ? 0.28 : verao ? 0.08 : 0.18) * cl.chuva
  const pCalor = verao ? cl.calor : 0
  const pNeve = inverno ? cl.neve : 0
  const r = rng.next()
  let tempo: Tempo
  if (r < pNeve) tempo = 'neve'
  else if (r < pNeve + pChuva) tempo = rng.chance(0.3) ? 'temporal' : 'chuva'
  else if (r < pNeve + pChuva + pCalor) tempo = 'calor'
  else if (r < pNeve + pChuva + pCalor + 0.07) tempo = 'vento'
  else if (r < pNeve + pChuva + pCalor + 0.07 + (inverno || meia ? 0.04 : 0)) tempo = 'nevoeiro'
  else tempo = rng.chance(verao ? 0.8 : 0.5) ? 'sol' : 'nublado'
  const base = inverno ? 8 : meia ? 14 : verao ? 26 : 19
  const graus = Math.round(base + cl.graus + rng.int(-4, 4)
    + (tempo === 'calor' ? 8 : tempo === 'neve' ? -9 : tempo === 'temporal' || tempo === 'chuva' ? -2 : 0))
  // Relvados das divisões de baixo estragam-se mais depressa.
  const nivel = mundo?.clubes[p.casaId]?.nivel ?? mundo?.clubes[p.casaId]?.divisao ?? 1
  const mau = rng.chance(0.06 * nivel)
  let relvado: Relvado
  if (tempo === 'temporal') relvado = 'encharcado'
  else if (tempo === 'chuva') relvado = mau ? 'encharcado' : 'pesado'
  else if (tempo === 'neve' || (inverno && graus <= 1)) relvado = 'gelado'
  else if (tempo === 'calor' || (verao && tempo === 'sol' && !mau)) relvado = 'seco'
  else relvado = mau && inverno ? 'pesado' : 'bom'
  // Sorteado no fim para não mudar o tempo dos jogos que já existiam.
  const vento: 1 | -1 = rng.chance(0.5) ? 1 : -1
  return { arbitro, tempo, relvado, graus, ...(tempo === 'vento' ? { vento } : {}) }
}

/** Para onde sopra o vento (1 ou -1) num jogo de vento; 0 sem vento. Gravações antigas: recalculado do id. */
export function direcaoVento(c: Condicoes | undefined, p?: Partida): 1 | -1 | 0 {
  if (!c || c.tempo !== 'vento') return 0
  if (c.vento) return c.vento
  return p ? (condicoesDe(p).vento ?? 1) : 1
}

/**
 * Lado com o vento nas costas numa parte do jogo (0 = 1.ª parte, 1 = 2.ª; o prolongamento repete).
 * A casa ataca para a baliza "1" na 1.ª parte; ao intervalo trocam de campo.
 */
export function ladoComVento(dir: 1 | -1 | 0, parte: number): 'casa' | 'fora' | undefined {
  if (!dir) return undefined
  const casaComVento = (dir === 1) === (parte % 2 === 0)
  return casaComVento ? 'casa' : 'fora'
}

/** Vento a favor ou contra: remates de longe e bolas pelo ar de quem ataca. */
export const VENTO_FAVOR = { longe: 1.3, cabeca: 1.08 }
export const VENTO_CONTRA = { longe: 0.6, cabeca: 0.8 }

/** Efeitos das condições no motor (sem condições: neutro). */
export function efeitosDe(c: Condicoes | undefined): EfeitosCondicoes {
  if (!c) return NEUTRO
  const e: EfeitosCondicoes = { ...NEUTRO, cartoes: [1, 1], penaltis: [1, 1] }
  switch (c.arbitro.perfil) {
    case 'rigoroso': e.cartoes = [1.4, 1.4]; e.penaltis = [1.1, 1.1]; e.faltas = 1.3; e.remate = 0.97; break
    case 'permissivo': e.cartoes = [0.65, 0.65]; e.penaltis = [0.8, 0.8]; e.faltas = 0.72; e.remate = 1.03; e.lesoes = 1.15; break
    case 'polemico': e.cartoes = [1.15, 1.15]; e.faltas = 1.1; break
    case 'caseiro': e.cartoes = [0.8, 1.3]; e.penaltis = [1.4, 0.7]; break
    case 'penaltis': e.penaltis = [1.6, 1.6]; break
  }
  switch (c.relvado) {
    case 'pesado': e.fisico = 0.4; e.remate *= 0.96; e.cansaco = 1.25; e.passe = 0.93; e.ritmo = 0.93; break
    case 'encharcado': e.fisico = 0.7; e.remate *= 0.92; e.cansaco = 1.4; e.longe = 1.35; e.erroGR = 2; e.passe = 0.84; e.ritmo = 0.86; e.lesoes *= 1.15; break
    case 'seco': e.fisico = -0.25; e.remate *= 1.03; e.passe = 1.015; e.ritmo = 1.03; break
    case 'gelado': e.remate *= 0.94; e.lesoes *= 1.5; e.erroGR = 1.5; e.passe = 0.92; e.ritmo = 0.92; break
  }
  // Vento: o efeito nos remates de longe depende de quem o tem nas costas (ver ladoComVento); aqui só o passe.
  if (c.tempo === 'vento') e.passe *= 0.95
  if (c.tempo === 'calor') { e.cansaco *= 1.5; e.lesoes *= 1.15; e.ritmo *= 0.97 }
  if (c.tempo === 'nevoeiro') e.longe *= 0.85
  if (c.tempo === 'neve') e.ritmo *= 0.95
  return e
}
