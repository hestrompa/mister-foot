// Leitura do jogo: o que se passou nos últimos minutos (território, contra-ataques, bolas roubadas,
// jogo pelo ar) e o ajuste que um treinador faria. O adjunto avisa o mister; os treinadores da IA
// leem o jogo da mesma maneira e mexem a sério na equipa (estilo, linha, formação, marcação).
// Não há números mágicos no resultado: o ajuste só muda o que o motor já usa (ver motor.ts).
import { mudarEstilo, mudarFaltaTatica, mudarFormacao, mudarLinha, mudarMarcacao, mudarPostura, type EstadoJogo } from './motor'
import { contagem } from './posicoes'
import { NOME_ESTILO, NOME_LINHA, NOME_MARCACAO, type Estilo, type LinhaDefensiva, type Marcacao } from './plano'
import type { EventoJogo, Formacao, Lado, Postura } from './partida'
import type { Mundo } from './types'

export type AcaoLeitura =
  | { tipo: 'estilo'; valor: Estilo }
  | { tipo: 'linha'; valor: LinhaDefensiva }
  | { tipo: 'formacao'; valor: Formacao }
  | { tipo: 'marcacao'; valor: Marcacao }
  | { tipo: 'faltaTatica' }
  | { tipo: 'postura'; valor: Postura }

export type IdLeitura = 'contras' | 'pressao' | 'meio' | 'ar' | 'bloco' | 'domina'

export interface Leitura {
  id: IdLeitura
  /** O que se vê no jogo (frase para o mister). */
  texto: string
  /** O ajuste sugerido (ausente = está bem assim). */
  acao?: AcaoLeitura
}

interface Extra {
  janela?: number[][]
  meioCasa?: number
  leituras?: Partial<Record<Lado, string[]>>
  autoSub?: Record<Lado, boolean>
}

/** Números da janela, do ponto de vista de `lado`. */
export function janelaDe(estado: EstadoJogo, lado: Lado) {
  const x = estado as unknown as Extra
  const jn = x.janela ?? []
  const li = lado === 'casa' ? 0 : 1, lo = 1 - li
  const n = jn.length
  let nosso = 0, deles = 0, remNos = 0, remDeles = 0, contraDeles = 0, recDeles = 0, recNos = 0, arDeles = 0
  for (const m of jn) {
    const t = li === 0 ? m[1] : -m[1]
    if (t < -15) nosso++
    else if (t > 15) deles++
    if (m[2] === li) remNos++
    else if (m[2] === lo) remDeles++
    if (m[3] === lo) contraDeles++
    if (m[4] === lo) recDeles++
    else if (m[4] === li) recNos++
    if (m[5] === lo) arDeles++
  }
  const meio = x.meioCasa == null ? 1 : li === 0 ? x.meioCasa : 1 / x.meioCasa
  return { n, noNossoMeio: n ? nosso / n : 0, noMeioDeles: n ? deles / n : 0, remNos, remDeles, contraDeles, recDeles, recNos, arDeles, meio }
}

/** Mais um médio, tirado à frente (ou atrás, se só houver um avançado). */
function maisUmMedio(f: Formacao): Formacao | undefined {
  const [d, m, a] = contagem(f)
  if (m >= 5) return undefined
  if (a >= 2) return `${d}-${m + 1}-${a - 1}` as Formacao
  if (d >= 4) return `${d - 1}-${m + 1}-${a}` as Formacao
  return undefined
}

/** O que o jogo mostra agora a quem joga do lado `lado`, por ordem de urgência. */
export function lerJogo(estado: EstadoJogo, lado: Lado): Leitura[] {
  const j = janelaDe(estado, lado)
  if (j.n < 10) return []
  const esc = estado.escalacoes[lado], outro = estado.escalacoes[lado === 'casa' ? 'fora' : 'casa']
  const pl = esc.plano ?? {}, plO = outro.plano ?? {}
  const pct = (v: number) => `${Math.round(100 * v)}%`
  const out: Leitura[] = []
  if (j.contraDeles >= 2) {
    const acao: AcaoLeitura | undefined = (pl.linha ?? 'media') !== 'baixa' ? { tipo: 'linha', valor: 'baixa' }
      : !pl.faltaTatica ? { tipo: 'faltaTatica' } : esc.postura === 'ofensiva' ? { tipo: 'postura', valor: 'equilibrada' } : undefined
    out.push({ id: 'contras', texto: `Os contra-ataques deles estão a fazer estragos: ${j.contraDeles} remates em contra-ataque nos últimos ${j.n} minutos.`, ...(acao ? { acao } : {}) })
  }
  if (j.recDeles >= 3 && plO.marcacao === 'pressao' && pl.estilo !== 'direto') {
    out.push({ id: 'pressao', texto: `A pressão alta deles rouba-nos a bola à saída: ${j.recDeles} bolas perdidas no nosso meio-campo.`, acao: { tipo: 'estilo', valor: 'direto' } })
  }
  if (j.noNossoMeio >= 0.5 && j.meio < 0.95) {
    const f = maisUmMedio(esc.formacao)
    const acao: AcaoLeitura | undefined = f ? { tipo: 'formacao', valor: f } : pl.estilo !== 'direto' ? { tipo: 'estilo', valor: 'direto' } : undefined
    out.push({ id: 'meio', texto: `Perdemos o meio-campo: a bola anda ${pct(j.noNossoMeio)} do tempo no nosso meio-campo.`, ...(acao ? { acao } : {}) })
  }
  if (j.arDeles >= 2 && (pl.marcacao ?? 'zona') !== 'zona') {
    out.push({ id: 'ar', texto: `Estão a ganhar tudo pelo ar: ${j.arDeles} remates de cabeça ou de cruzamento.`, acao: { tipo: 'marcacao', valor: 'zona' } })
  }
  if (j.noMeioDeles >= 0.55 && j.remNos <= 1 && (plO.estilo === 'contra' || plO.linha === 'baixa') && pl.estilo !== 'direto') {
    out.push({ id: 'bloco', texto: `Temos a bola no meio-campo deles (${pct(j.noMeioDeles)} do tempo), mas o bloco baixo fecha a área: ${j.remNos} ${j.remNos === 1 ? 'remate' : 'remates'}.`, acao: { tipo: 'estilo', valor: 'direto' } })
  }
  if (!out.length && j.noMeioDeles >= 0.5 && j.remNos >= 3) {
    out.push({ id: 'domina', texto: `Estamos por cima: a bola anda ${pct(j.noMeioDeles)} do tempo no meio-campo deles e já rematámos ${j.remNos} vezes.` })
  }
  return out
}

/** Nome curto do ajuste (para o botão). */
export function textoAcao(a: AcaoLeitura): string {
  switch (a.tipo) {
    case 'estilo': return `Estilo: ${NOME_ESTILO[a.valor]}`
    case 'linha': return `Linha ${NOME_LINHA[a.valor].toLowerCase()}`
    case 'formacao': return `Mudar para ${a.valor}`
    case 'marcacao': return `Marcação: ${NOME_MARCACAO[a.valor]}`
    case 'faltaTatica': return 'Cortar contra-ataques com falta'
    case 'postura': return `Postura ${a.valor}`
  }
}

/** Frase do relato quando um treinador faz o ajuste. */
const FRASE: Record<AcaoLeitura['tipo'], (a: AcaoLeitura) => string> = {
  estilo: (a) => (a as { valor: Estilo }).valor === 'direto' ? 'manda jogar mais direto, por cima do meio-campo' : `muda o estilo para ${NOME_ESTILO[(a as { valor: Estilo }).valor].toLowerCase()}`,
  linha: (a) => (a as { valor: LinhaDefensiva }).valor === 'baixa' ? 'baixa a linha para tirar o espaço nas costas' : 'sobe a linha',
  formacao: (a) => `reforça o meio-campo: passa a ${(a as { valor: Formacao }).valor}`,
  marcacao: () => 'passa a defender à zona para fechar a área',
  faltaTatica: () => 'manda cortar os contra-ataques com falta',
  postura: () => 'segura a equipa e deixa de arriscar',
}

/** Faz o ajuste (as funções do motor já deixam a mudança no relato). */
export function aplicarLeitura(mundo: Mundo, estado: EstadoJogo, lado: Lado, a: AcaoLeitura): void {
  switch (a.tipo) {
    case 'estilo': mudarEstilo(mundo, estado, lado, a.valor); break
    case 'linha': mudarLinha(estado, lado, a.valor); break
    case 'formacao': mudarFormacao(mundo, estado, lado, a.valor); break
    case 'marcacao': mudarMarcacao(estado, lado, a.valor); break
    case 'faltaTatica': mudarFaltaTatica(estado, lado, true); break
    case 'postura': mudarPostura(estado, lado, a.valor); break
  }
}

/** Minutos em que os treinadores da IA olham para o jogo. */
export const MINUTOS_LEITURA_IA = [22, 36, 55, 68]
/** Ajustes da IA por jogo (depois disso, só o resultado mexe). */
const MAX_AJUSTES_IA = 2
/** Avisos do adjunto: o primeiro aos 15', depois no máximo um a cada 10 minutos. */
const ADJ_PRIMEIRO = 15
const ADJ_INTERVALO = 10

/**
 * Leitura do minuto para cada lado (chamado pelo motor no fim de cada minuto, com um sorteio à parte).
 * Lado da IA: nos minutos de leitura faz o ajuste (às vezes não o vê). Lado do mister: o adjunto avisa.
 */
export function leiturasDoMinuto(mundo: Mundo, estado: EstadoJogo, sorte: () => number): EventoJogo[] {
  const x = estado as unknown as Extra
  const min = estado.minuto
  const p = estado.partida
  const evs: EventoJogo[] = []
  if (min >= 90 || p.jogada) return evs
  for (const lado of ['casa', 'fora'] as Lado[]) {
    const ia = x.autoSub?.[lado] ?? true
    const feitas = ((x.leituras ??= {})[lado] ??= [])
    const nome = mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? ''
    if (ia) {
      if (!MINUTOS_LEITURA_IA.includes(min) || feitas.length >= MAX_AJUSTES_IA) continue
      const l = lerJogo(estado, lado).find((v) => v.acao && !feitas.includes(v.id))
      // Nem todos os treinadores veem tudo (nem mexem logo).
      if (!l || sorte() > 0.7) continue
      feitas.push(l.id)
      const n0 = p.eventos.length
      aplicarLeitura(mundo, estado, lado, l.acao!)
      // As mudanças já foram para o relato; aqui junta-se o porquê.
      p.eventos.splice(n0)
      evs.push({ minuto: min, tipo: 'postura', lado, texto: `O treinador do ${nome} lê o jogo e ${FRASE[l.acao!.tipo](l.acao!)}.` })
    } else {
      if (min < ADJ_PRIMEIRO) continue
      const ult = feitas.length ? Number(feitas[feitas.length - 1].split('@')[1]) : -99
      if (min - ult < ADJ_INTERVALO) continue
      const l = lerJogo(estado, lado).find((v) => v.acao && !feitas.some((f) => f.startsWith(v.id + '@')))
      if (!l) continue
      feitas.push(`${l.id}@${min}`)
      evs.push({ minuto: min, tipo: 'relato', lado, adjunto: true, texto: `O adjunto avisa: ${l.texto} Sugere: ${textoAcao(l.acao!).toLowerCase()}.` })
    }
  }
  return evs
}
