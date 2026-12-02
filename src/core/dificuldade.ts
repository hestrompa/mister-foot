// Dificuldade da carreira: mexe no dinheiro do clube no arranque e na paciência da direção.
// Não mexe no motor: os resultados continuam a sair da força, da forma e da tática.
import type { Jogo } from './types'

export type Dificuldade = 'facil' | 'normal' | 'dificil'

export const DIFICULDADES: { id: Dificuldade; nome: string; texto: string }[] = [
  { id: 'facil', nome: 'Fácil', texto: 'Mais dinheiro no arranque e uma direção paciente.' },
  { id: 'normal', nome: 'Normal', texto: 'O jogo como foi pensado.' },
  { id: 'dificil', nome: 'Difícil', texto: 'Cofre curto e uma direção que não perdoa.' },
]

interface Parametros {
  /** Multiplica o dinheiro do teu clube quando a carreira começa. */
  dinheiro: number
  /** Multiplica as quedas de confiança da direção a cada jogo. */
  quedas: number
  /** Multiplica as subidas de confiança. */
  subidas: number
  /** No fim da época, abaixo desta confiança (com objetivo falhado) és despedido. */
  limiarFim: number
  /** A meio da época, abaixo disto és despedido. */
  limiarDespedir: number
}

const PARAMS: Record<Dificuldade, Parametros> = {
  facil: { dinheiro: 1.6, quedas: 0.6, subidas: 1.15, limiarFim: 25, limiarDespedir: 10 },
  normal: { dinheiro: 1, quedas: 1, subidas: 1, limiarFim: 35, limiarDespedir: 15 },
  dificil: { dinheiro: 0.6, quedas: 1.3, subidas: 0.85, limiarFim: 45, limiarDespedir: 22 },
}

export function dificuldadeDe(jogo: Pick<Jogo, 'dificuldade'>): Dificuldade {
  return jogo.dificuldade && jogo.dificuldade in PARAMS ? jogo.dificuldade : 'normal'
}

export function parametros(jogo: Pick<Jogo, 'dificuldade'>): Parametros {
  return PARAMS[dificuldadeDe(jogo)]
}

export function nomeDificuldade(jogo: Pick<Jogo, 'dificuldade'>): string {
  return DIFICULDADES.find((d) => d.id === dificuldadeDe(jogo))!.nome
}

/** Aplica a dificuldade a uma carreira nova (só uma vez, antes da 1.ª época). */
export function aplicarDificuldade(jogo: Jogo): void {
  const c = jogo.mundo.clubes[jogo.clubeId]
  const p = parametros(jogo)
  if (c && p.dinheiro !== 1) c.dinheiro = Math.round((c.dinheiro * p.dinheiro) / 1000) * 1000
}
