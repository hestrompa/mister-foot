// Resumo de um jogo para partilhar: texto curto e os dados do cartão (a imagem desenha-se na UI).
import type { Mundo } from './types'
import type { Partida } from './partida'
import { condicoesDe, NOME_TEMPO } from './condicoes'

export interface DadosPartilha {
  titulo: string
  casa: { nome: string; sigla: string; cores: [string, string] }
  fora: { nome: string; sigla: string; cores: [string, string] }
  golos: [number, number]
  /** "23' R. Tavares (pen.)", por lado. */
  marcadores: [string[], string[]]
  estat: { nome: string; casa: string; fora: string }[]
  /** Melhor em campo, com a nota. */
  melhor?: string
  condicoes: string
  porque?: string
}

export function dadosPartilha(mundo: Mundo, p: Partida, titulo: string): DadosPartilha {
  const c = mundo.clubes[p.casaId], f = mundo.clubes[p.foraId]
  const marcadores: [string[], string[]] = [[], []]
  for (const e of p.eventos) {
    if (e.tipo !== 'golo') continue
    const j = e.jogadorId != null ? mundo.jogadores[e.jogadorId] : undefined
    marcadores[e.lado === 'casa' ? 0 : 1].push(`${e.minuto}' ${j?.curto ?? '?'}${e.lance?.origem === 'penalti' ? ' (pen.)' : ''}`)
  }
  const s = p.estat
  const estat = [
    { nome: 'Posse', casa: `${s.posse[0]}%`, fora: `${s.posse[1]}%` },
    { nome: 'Remates (à baliza)', casa: `${s.remates[0]} (${s.rematesBaliza[0]})`, fora: `${s.remates[1]} (${s.rematesBaliza[1]})` },
    { nome: 'Cantos', casa: String(s.cantos[0]), fora: String(s.cantos[1]) },
    { nome: 'Cartões', casa: `${s.amarelos[0]}A ${s.vermelhos[0]}V`, fora: `${s.amarelos[1]}A ${s.vermelhos[1]}V` },
  ]
  let melhor: string | undefined
  const notas = Object.entries(p.notas ?? {}).sort((a, b) => b[1] - a[1])
  if (notas.length) {
    const j = mundo.jogadores[Number(notas[0][0])]
    if (j) melhor = `${j.curto} (${mundo.clubes[j.clubeId]?.sigla ?? ''}) ${notas[0][1].toFixed(1).replace('.', ',')}`
  }
  const cd = condicoesDe(p, mundo)
  return {
    titulo,
    casa: { nome: c?.nome ?? '?', sigla: c?.sigla ?? '?', cores: c?.cores ?? ['#888', '#fff'] },
    fora: { nome: f?.nome ?? '?', sigla: f?.sigla ?? '?', cores: f?.cores ?? ['#888', '#fff'] },
    golos: [p.golos[0], p.golos[1]],
    marcadores,
    estat,
    melhor,
    condicoes: `${NOME_TEMPO[cd.tempo]}, ${cd.graus}° · Árbitro: ${cd.arbitro.nome}`,
    porque: p.porque,
  }
}

/** Texto curto para colar numa mensagem. */
export function textoPartilha(d: DadosPartilha): string {
  const linhas = [`⚽ ${d.titulo}`, `${d.casa.nome} ${d.golos[0]}-${d.golos[1]} ${d.fora.nome}`]
  if (d.marcadores[0].length) linhas.push(`${d.casa.sigla}: ${d.marcadores[0].join(', ')}`)
  if (d.marcadores[1].length) linhas.push(`${d.fora.sigla}: ${d.marcadores[1].join(', ')}`)
  linhas.push(d.estat.map((e) => `${e.nome} ${e.casa}-${e.fora}`).join(' · '))
  if (d.melhor) linhas.push(`Melhor em campo: ${d.melhor}`)
  if (d.porque) linhas.push(d.porque)
  linhas.push('Mister-foot · https://hestrompa.github.io/mister-foot/')
  return linhas.join('\n')
}
