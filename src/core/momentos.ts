// Melhores momentos de um jogo: que repetições entram no resumo e por que ordem.
import type { CenaRepeticao } from './repeticao'

/** Peso de cada lance para o resumo: golos primeiro, depois expulsões, bolas no poste e defesas. */
function peso(c: CenaRepeticao): number {
  if (c.incidente) return c.incidente.tipo === 'vermelho' ? 80 : 0
  if (c.desfecho === 'golo') return 100
  if (c.desfecho === 'poste') return 60
  if (c.desfecho === 'defesa') return 50
  return 40
}

/**
 * Escolhe os melhores momentos: todos os golos e expulsões, e as melhores ocasiões até `max`.
 * Devolve-os pela ordem do jogo. Repetições do mesmo minuto e jogador contam uma vez.
 */
export function melhoresMomentos(cenas: CenaRepeticao[], max = 8): CenaRepeticao[] {
  const vistos = new Set<string>()
  const unicas = cenas.filter((c) => {
    if (c.ambiente || peso(c) <= 0) return false
    const k = `${c.minuto}-${c.incidente ? 'i' + c.incidente.jogadorId : c.rematadorId}-${c.desfecho}`
    if (vistos.has(k)) return false
    vistos.add(k)
    return true
  })
  const obrigatorias = unicas.filter((c) => peso(c) >= 80)
  const resto = unicas.filter((c) => peso(c) < 80).sort((a, b) => peso(b) - peso(a) || b.minuto - a.minuto)
  const escolha = [...obrigatorias, ...resto.slice(0, Math.max(0, max - obrigatorias.length))]
  return escolha.sort((a, b) => a.minuto - b.minuto || unicas.indexOf(a) - unicas.indexOf(b))
}

/** Rótulo curto do botão de cada momento. */
export function rotuloMomento(c: CenaRepeticao, nome: (id: number) => string): string {
  if (c.incidente) return `Expulsão ${c.minuto}' · ${nome(c.incidente.jogadorId)}`
  const t = c.desfecho === 'golo' ? 'Golo' : c.desfecho === 'poste' ? 'Ao poste' : 'Ocasião'
  return `${t} ${c.minuto}' · ${nome(c.rematadorId)}`
}
