// Melhorias no estádio (além dos lugares): bares, loja do clube, camarotes e ecrãs. Cada uma tem 3 níveis,
// custa dinheiro já, paga-se a si mesma em cerca de 3 épocas e tem manutenção por jornada.
// Só o clube do mister as constrói (a IA fica como estava). Gravações antigas: sem melhorias = nível 0.
import { nivelDe } from './ligas'
import type { Clube } from './types'
import { BILHETE_NORMAL, RECEITA_FIXA } from './financas'
import { humorDe } from './adeptos'

export type TipoMelhoria = 'bares' | 'loja' | 'camarotes' | 'ecras'

export const NIVEL_MAX = 3

export const MELHORIAS: { tipo: TipoMelhoria; nome: string; efeito: string }[] = [
  { tipo: 'bares', nome: 'Bares e restauração', efeito: 'cada adepto gasta mais em dia de jogo' },
  { tipo: 'loja', nome: 'Loja do clube', efeito: 'camisolas e cachecóis: vende mais com os adeptos contentes' },
  { tipo: 'camarotes', nome: 'Camarotes', efeito: 'empresas pagam por jogo em casa, com o estádio cheio ou vazio' },
  { tipo: 'ecras', nome: 'Ecrãs e iluminação', efeito: 'mais público (+4% por nível) e patrocinador principal maior (+5% por nível)' },
]

export interface EstadoMelhorias {
  niveis: Partial<Record<TipoMelhoria, number>>
  /** Total já investido (para a manutenção). */
  investido: number
}

type EstadioComMelhorias = Clube['estadio'] & { melhorias?: EstadoMelhorias }

export function melhoriasDe(c: Clube): EstadoMelhorias | undefined {
  return (c.estadio as EstadioComMelhorias).melhorias
}

export function nivelMelhoria(c: Clube, tipo: TipoMelhoria): number {
  return melhoriasDe(c)?.niveis[tipo] ?? 0
}

/** Manutenção por jornada, em fração do investido (cerca de 10% por época). */
export const MANUTENCAO_MELHORIAS = 0.003

const bilhete = (c: Clube) => BILHETE_NORMAL[nivelDe(c) - 1] ?? 5
const fixa = (c: Clube) => RECEITA_FIXA[nivelDe(c) - 1] ?? 5_000
const lugaresBase = (c: Clube) => Math.max(1_000, c.estadio.base ?? c.estadio.lugares)

/** Custo de subir para o nível `nivel` (1 a 3). */
export function custoMelhoria(c: Clube, tipo: TipoMelhoria, nivel: number): number {
  const k = [0, 1, 1.4, 2][nivel] ?? 2
  let v: number
  switch (tipo) {
    case 'bares': v = 2.4 * lugaresBase(c) * bilhete(c) * k; break
    case 'loja': v = 1.8 * lugaresBase(c) * bilhete(c) * k; break
    case 'camarotes': v = 18 * fixa(c) * k; break
    case 'ecras': v = 10 * fixa(c) * k; break
  }
  return Math.max(10_000, Math.round(v / 10_000) * 10_000)
}

/** Porque é que não se pode fazer agora, ou null. */
export function motivoSemMelhoria(c: Clube, tipo: TipoMelhoria): string | null {
  const n = nivelMelhoria(c, tipo)
  if (n >= NIVEL_MAX) return 'Já está no nível máximo.'
  if (c.dinheiro < custoMelhoria(c, tipo, n + 1)) return 'Não há dinheiro em caixa para pagar.'
  return null
}

/** Paga e sobe um nível (pronto para o jogo seguinte). `apoio` é o que a direção paga (já descontado do custo). */
export function construirMelhoria(c: Clube, tipo: TipoMelhoria, apoio = 0): boolean {
  const n = nivelMelhoria(c, tipo)
  if (n >= NIVEL_MAX) return false
  const custo = custoMelhoria(c, tipo, n + 1)
  const paga = Math.max(0, custo - apoio)
  if (c.dinheiro < paga) return false
  c.dinheiro -= paga
  const e = c.estadio as EstadioComMelhorias
  const m = (e.melhorias ??= { niveis: {}, investido: 0 })
  m.niveis[tipo] = n + 1
  m.investido += custo
  return true
}

/** Público a mais pelos ecrãs (multiplicador da procura). */
export function fatorPublicoMelhorias(c: Clube): number {
  return 1 + 0.04 * nivelMelhoria(c, 'ecras')
}

/** Patrocinador principal a mais pelos ecrãs (multiplicador). */
export function fatorPatrocinioMelhorias(c: Clube): number {
  return 1 + 0.05 * nivelMelhoria(c, 'ecras')
}

/** Receita das melhorias num jogo em casa com `publico` adeptos. */
export function receitaMelhorias(c: Clube, publico: number): number {
  const m = melhoriasDe(c)
  if (!m) return 0
  const b = bilhete(c)
  const bares = publico * b * 0.1 * (m.niveis.bares ?? 0)
  const loja = publico * b * 0.06 * (m.niveis.loja ?? 0) * (0.6 + humorDe(c) / 100)
  const camarotes = fixa(c) * 0.35 * (m.niveis.camarotes ?? 0)
  return Math.round(bares + loja + camarotes)
}

export function manutencaoMelhorias(c: Clube): number {
  const m = melhoriasDe(c)
  return m ? Math.round(m.investido * MANUTENCAO_MELHORIAS) : 0
}

/** Estimativa do que um nível rende numa época (17 jogos em casa), para a UI. */
export function rendimentoNivel(c: Clube, tipo: TipoMelhoria, publicoMedio: number): number {
  const b = bilhete(c)
  switch (tipo) {
    case 'bares': return Math.round(17 * publicoMedio * b * 0.1)
    case 'loja': return Math.round(17 * publicoMedio * b * 0.06 * (0.6 + humorDe(c) / 100))
    case 'camarotes': return Math.round(17 * fixa(c) * 0.35)
    case 'ecras': return Math.round(17 * publicoMedio * 0.04 * c.bilhete)
  }
}
