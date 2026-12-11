// Sessão da semana: em que se gasta o tempo de treino entre jogos (físico, tática, bolas paradas ou
// recuperação). Cada sessão rende numa coisa e custa noutra, e o treino puxado traz risco de lesão.
// Só o clube do utilizador escolhe: os outros treinam normal (sem efeito), por isso o resto do mundo joga igual.
import type { Clube, Jogador, Mundo } from './types'
import { createRng } from './rng'
import { intensidadeDe, mistura, staffDe, type StaffClube } from './staff'
import { mexerPerfil } from './atributos'
import { definirFadiga, fadigaDe, riscoLesao, sortearLesao } from './lesoes'

export type Sessao = 'normal' | 'fisico' | 'tatica' | 'bolas' | 'recuperacao'
export const SESSOES: Sessao[] = ['normal', 'fisico', 'tatica', 'bolas', 'recuperacao']
export const NOME_SESSAO: Record<Sessao, string> = { normal: 'Normal', fisico: 'Físico', tatica: 'Tática', bolas: 'Bolas paradas', recuperacao: 'Recuperação' }
export const DICA_SESSAO: Record<Sessao, string> = {
  normal: 'Um pouco de tudo: sem bónus e sem riscos extra.',
  fisico: 'Corrida e ginásio: o Físico de todos sobe semana a semana e chegam mais frescos ao fim dos jogos, mas há mais lesões no treino.',
  tatica: 'Quadro e vídeo: a equipa conhece o plano de cor e o meio-campo rende mais (cerca de +3%). Evoluem um pouco menos.',
  bolas: 'Cantos e livres ensaiados: as bolas paradas a favor saem mais perigosas e as contra mais bem defendidas. Evoluem um pouco menos.',
  recuperacao: 'Gelo, massagens e treino leve: o cansaço desaparece depressa e quase não há lesões, mas quase ninguém evolui.',
}
/** Risco de lesão de cada sessão (texto curto para a UI). */
export const RISCO_SESSAO: Record<Sessao, string> = { normal: 'risco normal', fisico: 'risco alto', tatica: 'risco baixo', bolas: 'risco baixo', recuperacao: 'quase sem risco' }

/** Probabilidade extra, por jogador e por semana, de se lesionar no treino (antes do peso do cansaço). */
const P_LESAO: Record<Sessao, number> = { normal: 0, fisico: 0.009, tatica: 0, bolas: 0.001, recuperacao: 0 }
/** Treino forte soma risco a qualquer sessão (menos recuperação). */
const P_LESAO_FORTE = 0.003
/** Multiplicador da probabilidade de evoluir. */
export const FATOR_EVOLUCAO: Record<Sessao, number> = { normal: 1, fisico: 1, tatica: 0.9, bolas: 0.9, recuperacao: 0.4 }
/** Meio-campo com a sessão tática. */
export const MEIO_TATICA = 1.03
/** Qualidade das bolas paradas a favor e contra com a sessão de bolas paradas. */
export const BOLAS_FAVOR = 1.2
export const BOLAS_CONTRA = 0.88

type StaffComSessao = StaffClube & {
  sessao?: Sessao
  /** O que aconteceu na última semana de treino (para a UI). */
  ultimaSessao?: { sessao: Sessao; lesoes: { id: number; jogos: number; tipo: string }[]; fis: number }
}

export function sessaoDe(c: Clube | undefined): Sessao {
  return (c && (staffDe(c) as StaffComSessao | undefined)?.sessao) || 'normal'
}

export function mudarSessao(mundo: Mundo, clubeId: number, s: Sessao): void {
  const st = staffDe(mundo.clubes[clubeId]) as StaffComSessao | undefined
  if (!st) return
  if (s === 'normal') delete st.sessao
  else st.sessao = s
}

export function ultimaSessao(c: Clube | undefined): StaffComSessao['ultimaSessao'] {
  return c ? (staffDe(c) as StaffComSessao | undefined)?.ultimaSessao : undefined
}

/**
 * Semana de treino de um clube com sessão escolhida: lesões no treino, ganhos de físico e recuperação extra.
 * `baixa` regista uma lesão na época. Chamar depois da recuperação normal da semana.
 */
export function aplicarSessao(
  mundo: Mundo, clubeId: number, lesionados: ReadonlySet<number>, semente: number,
  baixa: (id: number, jogos: number, tipo: string) => void,
): void {
  const c = mundo.clubes[clubeId]
  const st = c && (staffDe(c) as StaffComSessao | undefined)
  if (!st) return
  const s = sessaoDe(c)
  const forte = intensidadeDe(c) === 'forte' && s !== 'recuperacao'
  if (s === 'normal' && !forte) { delete st.ultimaSessao; return }
  const rng = createRng(mistura(semente, clubeId, 0x5e55))
  const res: NonNullable<StaffComSessao['ultimaSessao']> = { sessao: s, lesoes: [], fis: 0 }
  for (const id of c.plantel) {
    const j = mundo.jogadores[id] as Jogador | undefined
    if (!j || lesionados.has(id)) continue
    const p = (P_LESAO[s] + (forte ? P_LESAO_FORTE : 0)) * riscoLesao(j)
    if (p > 0 && rng.chance(p)) {
      const l = sortearLesao(rng, j)
      // No treino as lesões são das leves e médias: até 4 jogos.
      const jogos = Math.min(4, l.jogos)
      baixa(id, jogos, l.tipo.id)
      res.lesoes.push({ id, jogos, tipo: l.tipo.id })
      continue
    }
    if (s === 'fisico') { mexerPerfil(j, { fis: 0.25 }); res.fis++ }
    if (s === 'recuperacao') definirFadiga(j, Math.round(fadigaDe(j) * 0.5))
  }
  st.ultimaSessao = res
}
