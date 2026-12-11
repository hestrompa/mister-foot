// Nevoeiro de informação: de jogadores de outros clubes só se conhece uma estimativa (um intervalo).
// O intervalo aperta com um olheiro melhor, com os jogos contra nós e com as observações pedidas no mercado.
// Cada olheiro tem um viés (otimista, pessimista, apaixonado por jovens, ou sério): o intervalo
// contém sempre o valor verdadeiro, mas puxa para o lado do viés. O próprio plantel vê-se sempre claro.
import type { Jogo, Jogador } from './types'
import type { Lado, Partida } from './partida'
import { createRng } from './rng'
import { membro, mistura, nivelDe } from './staff'

export type Vies = 'serio' | 'otimista' | 'pessimista' | 'jovens'

export const NOME_VIES: Record<Vies, string> = { serio: 'rigoroso', otimista: 'otimista', pessimista: 'desconfiado', jovens: 'encantado com os jovens' }
export const DICA_VIES: Record<Vies, string> = {
  serio: 'As estimativas dele caem à volta do valor certo.',
  otimista: 'Tende a ver os jogadores um pouco melhores do que são: conta com a parte de baixo do intervalo.',
  pessimista: 'Tende a ver os jogadores um pouco piores do que são: há boas surpresas na parte de cima do intervalo.',
  jovens: 'Sobrevaloriza os jovens (até 21 anos) e desvaloriza os veteranos (30 ou mais).',
}

export interface EstadoNevoeiro {
  /** Observações de cada jogador (jogos contra nós e relatórios pedidos). */
  obs: Record<number, number>
  /** Relatórios pedidos nesta jornada (há um máximo por jornada). */
  pedidos?: { epoca: number; jornada: number; n: number }
}

export type JogoComNevoeiro = Jogo & { nevoeiro?: EstadoNevoeiro }

/** Conhecimento base por nível do olheiro (0 = sem olheiro). */
const BASE = [0.12, 0.3, 0.42, 0.52, 0.62, 0.72]
/** Quanto vale cada observação (até 4 contam). */
const POR_OBS = 0.12
const MAX_OBS = 4
/** Largura do intervalo de força com conhecimento zero. */
const LARGURA_MAX = 22

export function estadoNevoeiro(jogo: JogoComNevoeiro): EstadoNevoeiro {
  return (jogo.nevoeiro ??= { obs: {} })
}

/** O viés do olheiro do meu clube (sem olheiro, a estimativa é só larga). */
export function viesOlheiro(jogo: Jogo): Vies {
  const o = membro(jogo.mundo.clubes[jogo.clubeId], 'olheiro')
  if (!o) return 'serio'
  const vs: Vies[] = ['serio', 'otimista', 'pessimista', 'jovens']
  return vs[mistura(o.id, 4241) % vs.length]
}

/** Jogador que vejo claramente: do meu clube ou emprestado a mim. */
export function vejoClaro(jogo: Jogo, j: Jogador): boolean {
  return j.clubeId === jogo.clubeId || j.cedido?.deId === jogo.clubeId
}

/** Quanto sei de um jogador: 1 = tudo; perto de 0 = quase nada. */
export function conhecimento(jogo: JogoComNevoeiro, j: Jogador): number {
  if (vejoClaro(jogo, j)) return 1
  const n = nivelDe(jogo.mundo.clubes[jogo.clubeId], 'olheiro')
  const obs = Math.min(MAX_OBS, jogo.nevoeiro?.obs[j.id] ?? 0)
  const meu = jogo.mundo.clubes[jogo.clubeId]
  const dele = jogo.mundo.clubes[j.clubeId]
  // Os craques e os da minha divisão aparecem na televisão: sabe-se mais deles.
  const fama = (j.craque ? 0.1 : 0) + (dele && meu && dele.divisao === meu.divisao && (dele.pais ?? 'PT') === (meu.pais ?? 'PT') ? 0.08 : 0)
  return Math.min(1, (BASE[n] ?? BASE[5]) + POR_OBS * obs + fama)
}

export interface Faixa {
  /** Valor verdadeiro só quando `exato`. */
  min: number
  max: number
  /** Centro da estimativa (para ordenar listas sem revelar o valor certo). */
  centro: number
  exato: boolean
}

function desvio(jogo: Jogo, j: Jogador): number {
  switch (viesOlheiro(jogo)) {
    case 'otimista': return 0.55
    case 'pessimista': return -0.55
    case 'jovens': return j.idade <= 21 ? 0.6 : j.idade >= 30 ? -0.5 : 0
    default: return 0
  }
}

/**
 * Estimativa de um valor do jogador (força ou atributo `chave`) vista pelo meu clube.
 * Estável: o mesmo jogador com o mesmo conhecimento dá sempre o mesmo intervalo.
 */
export function faixa(jogo: JogoComNevoeiro, j: Jogador, valor: number, chave = 'forca'): Faixa {
  const k = conhecimento(jogo, j)
  const w = Math.round(LARGURA_MAX * (1 - k))
  if (w <= 1) return { min: valor, max: valor, centro: valor, exato: true }
  const o = membro(jogo.mundo.clubes[jogo.clubeId], 'olheiro')
  let h = 7
  for (let i = 0; i < chave.length; i++) h = (h * 31 + chave.charCodeAt(i)) >>> 0
  const r = createRng(mistura(jogo.mundo.semente, j.id, h, o?.id ?? 0, w))
  const ruido = (r.next() * 2 - 1) * 0.35
  const centro = valor + (desvio(jogo, j) + ruido) * w * 0.45
  let min = Math.round(centro - w / 2)
  // O valor verdadeiro fica sempre dentro do intervalo.
  if (min > valor) min = valor
  if (min + w < valor) min = valor - w
  min = Math.max(1, min)
  const max = Math.min(99, min + w)
  return { min, max, centro: (min + max) / 2, exato: false }
}

/** Texto curto de uma faixa: "64" ou "60–68". */
export function textoFaixa(f: Faixa): string {
  return f.exato || f.min === f.max ? String(f.min) : `${f.min}–${f.max}`
}

/** Valor para ordenar listas: o verdadeiro para quem vejo claro, o centro da estimativa para os outros. */
export function forcaParaOrdenar(jogo: JogoComNevoeiro, j: Jogador): number {
  return faixa(jogo, j, j.forca).centro
}

/** Os jogadores que jogaram contra nós ficam mais conhecidos (os que entraram em campo). */
export function verAdversarios(jogo: JogoComNevoeiro, ids: Iterable<number>): void {
  const st = estadoNevoeiro(jogo)
  for (const id of ids) {
    const j = jogo.mundo.jogadores[id]
    if (!j || vejoClaro(jogo, j)) continue
    st.obs[id] = Math.min(MAX_OBS, (st.obs[id] ?? 0) + 1)
  }
}

/** Depois de um jogo meu: quem jogou do outro lado (onze inicial e quem entrou) fica mais conhecido. */
export function verJogo(jogo: JogoComNevoeiro, p: Partida, meuLado: Lado): void {
  const adv = meuLado === 'casa' ? 1 : 0
  const ids = new Set<number>(p.onzes?.[adv]?.titulares ?? [])
  for (const e of p.eventos) if (e.tipo === 'substituicao' && e.lado !== meuLado && e.outroId != null) ids.add(e.outroId)
  verAdversarios(jogo, ids)
}

/** Relatórios que o olheiro faz por jornada: 1 sem olheiro (o adjunto vai ver), mais 1 por nível. */
export function relatoriosPorJornada(jogo: Jogo): number {
  return 1 + nivelDe(jogo.mundo.clubes[jogo.clubeId], 'olheiro')
}

export function relatoriosRestantes(jogo: JogoComNevoeiro): number {
  const st = jogo.nevoeiro?.pedidos
  const usados = st && st.epoca === jogo.mundo.epoca && st.jornada === jogo.epoca.jornada ? st.n : 0
  return Math.max(0, relatoriosPorJornada(jogo) - usados)
}

/** Mandar observar um jogador: +2 observações. Devolve uma mensagem. */
export function pedirRelatorio(jogo: JogoComNevoeiro, id: number): { ok: boolean; texto: string } {
  const j = jogo.mundo.jogadores[id]
  if (!j || vejoClaro(jogo, j)) return { ok: false, texto: 'Esse jogador já o conheces bem.' }
  if (relatoriosRestantes(jogo) <= 0) return { ok: false, texto: 'O olheiro já não tem tempo esta jornada. Volta na próxima.' }
  const st = estadoNevoeiro(jogo)
  if ((st.obs[id] ?? 0) >= MAX_OBS) return { ok: false, texto: 'O olheiro já viu tudo o que havia para ver deste jogador.' }
  const p = st.pedidos && st.pedidos.epoca === jogo.mundo.epoca && st.pedidos.jornada === jogo.epoca.jornada ? st.pedidos : { epoca: jogo.mundo.epoca, jornada: jogo.epoca.jornada, n: 0 }
  p.n++
  st.pedidos = p
  st.obs[id] = Math.min(MAX_OBS, (st.obs[id] ?? 0) + 2)
  return { ok: true, texto: `O olheiro foi ver ${j.curto}: a estimativa ficou mais apertada.` }
}

/** Limpa observações de jogadores que já não existem (fim de época). */
export function limparNevoeiro(jogo: JogoComNevoeiro): void {
  const st = jogo.nevoeiro
  if (!st) return
  for (const k of Object.keys(st.obs)) if (!jogo.mundo.jogadores[+k]) delete st.obs[+k]
}
