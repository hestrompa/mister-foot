// Voz do balneário ao intervalo: o mister escolhe o tom e cada jogador reage conforme a personalidade,
// a moral e o resultado ao intervalo. A reação mexe um pouco no rendimento de cada um na 2.ª parte
// (no máximo ±5%) e, quando corre mal, na moral. Sem conversa, o jogo segue igual.
import type { Mundo, Jogador } from './types'
import type { Lado } from './partida'
import type { EstadoJogo } from './motor'
import { createRng } from './rng'
import { personalidadeDe, NOME_PERSONALIDADE, type Personalidade } from './personalidade'
import { definirMoral, moralDe } from './balneario'
import { mistura } from './staff'

export type Tom = 'elogiar' | 'acalmar' | 'exigir' | 'abanar'
export const TONS: Tom[] = ['elogiar', 'acalmar', 'exigir', 'abanar']
export const NOME_TOM: Record<Tom, string> = { elogiar: 'Elogiar', acalmar: 'Acalmar', exigir: 'Exigir mais', abanar: 'Dar um abanão' }
export const DICA_TOM: Record<Tom, string> = {
  elogiar: 'Dar confiança. Rende com quem está em baixo e quando as coisas correm bem; os descontraídos podem adormecer.',
  acalmar: 'Baixar a tensão. Ajuda os temperamentais e quem tem a moral em baixo; pouco efeito nos outros.',
  exigir: 'Pedir mais, com calma e firmeza. Os profissionais, ambiciosos e líderes respondem; quem está em baixo pode afundar.',
  abanar: 'Gritar e bater com a porta. Pode acordar a equipa quando se perde, mas quem está em baixo, os leais e quem já ganha levam a mal.',
}

export interface Reacao { id: number; delta: number; texto: string }
export interface ResultadoConversa { tom: Tom; reacoes: Reacao[]; media: number; resumo: string }

/** Quanto pode mexer cada reação no rendimento (fração). */
const MAX = 0.05

/** Reação base de um traço a um tom: positivo bom, negativo mau (em %). */
const BASE: Record<Tom, Partial<Record<Personalidade | 'nenhum', number>>> = {
  elogiar: { nenhum: 1, leal: 2, profissional: 0.5, ambicioso: 0.5, temperamental: 1.5, lider: 1, descontraido: -1, frio: 0.5 },
  acalmar: { nenhum: 0.5, leal: 0.5, profissional: 0.5, ambicioso: -0.5, temperamental: 3, lider: 0.5, descontraido: 0, frio: 0 },
  exigir: { nenhum: 1, leal: 1, profissional: 3, ambicioso: 2.5, temperamental: 1, lider: 2.5, descontraido: 2, frio: 1 },
  abanar: { nenhum: 0.5, leal: -1.5, profissional: 1, ambicioso: 2.5, temperamental: 2, lider: 3, descontraido: 3, frio: 0 },
}

function reacao(j: Jogador, tom: Tom, dif: number, ruido: number): number {
  const p = personalidadeDe(j)
  let v = BASE[tom][p ?? 'nenhum'] ?? 0
  const m = moralDe(j)
  // A moral: quem está em baixo precisa de colo e leva a mal a pressão; quem está em cima aguenta tudo.
  if (m < 40) v += tom === 'elogiar' ? 2 : tom === 'acalmar' ? 1.5 : tom === 'exigir' ? -2 : -4
  else if (m > 70) v += tom === 'exigir' ? 0.5 : tom === 'abanar' ? 1 : 0
  // O resultado ao intervalo: gritar com quem ganha é injusto; elogiar quem perde não convence.
  if (dif > 0) v += tom === 'abanar' ? -3 : tom === 'elogiar' ? 1 : tom === 'exigir' ? -0.5 : 0
  else if (dif < 0) v += tom === 'elogiar' ? -1.5 : tom === 'abanar' ? (dif <= -2 ? 1.5 : 0.5) : tom === 'exigir' ? 1 : -0.5
  // Os temperamentais são imprevisíveis: o mesmo tom pode correr bem ou mal.
  const amp = p === 'temperamental' ? 3 : 1.2
  return Math.max(-MAX, Math.min(MAX, (v + ruido * amp) / 100))
}

function frase(j: Jogador, d: number, tom: Tom): string {
  const p = personalidadeDe(j)
  const quem = `${j.curto}${p ? ` (${NOME_PERSONALIDADE[p].toLowerCase()})` : ''}`
  if (d >= 0.03) return tom === 'abanar' || tom === 'exigir' ? `${quem} levantou-se e puxou pelos colegas.` : `${quem} saiu do balneário de cabeça levantada.`
  if (d >= 0.012) return `${quem} acenou: percebeu a mensagem.`
  if (d <= -0.03) return tom === 'abanar' ? `${quem} não gostou dos gritos e fechou-se.` : tom === 'elogiar' ? `${quem} relaxou de mais.` : `${quem} ficou de cabeça baixa.`
  if (d <= -0.012) return `${quem} encolheu os ombros.`
  return `${quem} ouviu, sem mais.`
}

/** Já houve conversa neste jogo (só uma por jogo, ao intervalo). */
export function conversaFeita(estado: EstadoJogo, lado: Lado): Tom | undefined {
  return (estado.conversa as { tons?: Partial<Record<Lado, Tom>> } | undefined)?.tons?.[lado]
}

/**
 * Faz a conversa ao intervalo com os jogadores em campo do lado `lado`. Guarda o fator de cada um no
 * estado do jogo (o motor aplica-o na 2.ª parte) e mexe na moral de quem reagiu muito mal.
 */
export function conversarIntervalo(mundo: Mundo, estado: EstadoJogo, lado: Lado, tom: Tom): ResultadoConversa {
  const c = (estado.conversa ??= { fator: {}, tons: {} }) as { fator: Record<number, number>; tons: Partial<Record<Lado, Tom>> }
  c.tons[lado] = tom
  const p = estado.partida
  const dif = lado === 'casa' ? p.golos[0] - p.golos[1] : p.golos[1] - p.golos[0]
  const rng = createRng(mistura(estado.rng, TONS.indexOf(tom) + 1, lado === 'casa' ? 3 : 5))
  const reacoes: Reacao[] = []
  for (const id of estado.escalacoes[lado].titulares) {
    if (estado.fora.includes(id)) continue
    const j = mundo.jogadores[id]
    if (!j) continue
    const d = reacao(j, tom, dif, rng.next() * 2 - 1)
    c.fator[id] = 1 + d
    if (d <= -0.03) definirMoral(j, moralDe(j) - 3)
    else if (d >= 0.03) definirMoral(j, moralDe(j) + 1)
    reacoes.push({ id, delta: d, texto: frase(j, d, tom) })
  }
  const media = reacoes.length ? reacoes.reduce((s, r) => s + r.delta, 0) / reacoes.length : 0
  const pc = (Math.round(media * 1000) / 10).toString().replace('.', ',')
  const resumo = media >= 0.02 ? `O balneário respondeu: a equipa volta com mais garra (${media > 0 ? '+' : ''}${pc}% de rendimento).`
    : media >= 0.005 ? `A mensagem passou, sem grandes estrilhos (${media > 0 ? '+' : ''}${pc}%).`
      : media > -0.005 ? 'A conversa não aqueceu nem arrefeceu ninguém.'
        : `A conversa caiu mal: há caras feias no balneário (${pc}%).`
  p.eventos.push({ minuto: estado.minuto, tipo: 'relato', lado, texto: `Conversa no balneário (${NOME_TOM[tom].toLowerCase()}): ${resumo}` })
  reacoes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  return { tom, reacoes, media, resumo }
}

/** Fator da conversa ao intervalo para um jogador (1 = sem efeito). O motor usa isto em cada minuto. */
export function fatorConversa(estado: EstadoJogo, id: number): number {
  return (estado.conversa as { fator?: Record<number, number> } | undefined)?.fator?.[id] ?? 1
}
