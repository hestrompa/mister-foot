// Panteão de cada clube: as glórias históricas (de antes do jogo começar, sempre as mesmas para a mesma
// semente), as lendas que a carreira for criando, as camisolas retiradas e as lendas que voltam ao
// clube como treinadores (IA) ou adjuntos (o meu clube, por um acontecimento da época).
import type { Clube, Jogo, Mundo, Posicao } from './types'
import { createRng } from './rng'
import { nomeDaTerra } from './mundo'
import { lendasDoClube, lendas } from './carreira-jogador'
import { mudarHumor } from './adeptos'
import { mudarMoral } from './balneario'
import { noticiaExtra } from './imprensa'
import { paisDe } from './ligas'

export interface Idolo {
  /** 'h<clube>-<i>' para as glórias históricas, 'l<id>' para as lendas da carreira. */
  chave: string
  nome: string
  posicao: Posicao
  nacionalidade: string
  de: number
  ate: number
  jogos: number
  golos: number
  historico: boolean
}

export interface CamisolaRetirada { chave: string; nome: string; numero: number; ano: number }

export interface Regresso {
  ano: number
  clubeId: number
  chave: string
  nome: string
  funcao: 'treinador' | 'adjunto'
}

export type ClubeComPanteao = Clube & { camisolas?: CamisolaRetirada[]; treinadorLenda?: { chave: string; nome: string; desde: number } }
export type MundoComPanteao = Mundo & { regressos?: Regresso[]; panteaoAno?: number }

function semente(...xs: number[]): number {
  let h = 0x7f4a7c15
  for (const x of xs) h = Math.imul(h ^ (x >>> 0), 0x9e3779b1) ^ (h >>> 16)
  return (h >>> 0) || 1
}

/** Ano em que o mundo começou (as glórias históricas jogaram antes dele). */
const INICIO = 2027

/** Glórias históricas de um clube: 2 a 4, mais nos clubes de mais reputação. Sem gravar nada. */
export function gloriasHistoricas(mundo: Mundo, clubeId: number): Idolo[] {
  const c = mundo.clubes[clubeId]
  if (!c) return []
  const rng = createRng(semente(mundo.semente, clubeId, 0x91))
  const n = 2 + (c.reputacao >= 60 ? 1 : 0) + (c.reputacao >= 80 ? 1 : 0)
  const posicoes: Posicao[] = rng.shuffle(['GR', 'DEF', 'DEF', 'MED', 'MED', 'AV', 'AV'] as Posicao[])
  const out: Idolo[] = []
  for (let i = 0; i < n; i++) {
    const pos = posicoes[i]
    const nome = nomeDaTerra(rng, paisDe(c))
    const ate = INICIO - rng.int(3, 45)
    const epocas = rng.int(9, 17)
    const jogos = Math.round(epocas * rng.int(22, 31))
    const media = pos === 'AV' ? 0.45 : pos === 'MED' ? 0.15 : pos === 'DEF' ? 0.04 : 0
    out.push({ chave: `h${clubeId}-${i}`, nome: nome.nome, posicao: pos, nacionalidade: nome.nacionalidade, de: ate - epocas + 1, ate, jogos, golos: Math.round(jogos * media * (0.7 + rng.next() * 0.6)), historico: true })
  }
  return out.sort((a, b) => a.de - b.de)
}

/** Ídolos do clube: glórias históricas e lendas da carreira (por jogos no clube). */
export function idolosDoClube(mundo: Mundo, clubeId: number): Idolo[] {
  const atuais: Idolo[] = lendasDoClube(mundo, clubeId).map(({ lenda: l, jogos, golos }) => ({
    chave: `l${l.id}`, nome: l.nome, posicao: l.posicao, nacionalidade: l.nacionalidade, de: l.de, ate: l.ate, jogos, golos, historico: false,
  }))
  return [...gloriasHistoricas(mundo, clubeId), ...atuais]
}

export function camisolasDe(c: Clube | undefined): CamisolaRetirada[] {
  return (c as ClubeComPanteao | undefined)?.camisolas ?? []
}

/** Número da camisola de um ídolo: o clássico da posição que ainda esteja livre no clube. */
export function numeroDe(c: Clube, idolo: Pick<Idolo, 'posicao' | 'chave'>): number {
  const ja = camisolasDe(c).find((x) => x.chave === idolo.chave)
  if (ja) return ja.numero
  const usados = new Set(camisolasDe(c).map((x) => x.numero))
  const pref: Record<Posicao, number[]> = { GR: [1, 12, 13], DEF: [4, 3, 2, 5, 6, 14], MED: [10, 8, 6, 7, 16], AV: [9, 11, 7, 10, 19] }
  for (const n of pref[idolo.posicao]) if (!usados.has(n)) return n
  let n = 20
  while (usados.has(n)) n++
  return n
}

/** Jogos mínimos no clube para retirar a camisola. */
export const JOGOS_CAMISOLA = 100

export function podeRetirar(jogo: Jogo, idolo: Idolo): { ok: boolean; motivo?: string } {
  const c = jogo.mundo.clubes[jogo.clubeId]
  if (camisolasDe(c).some((x) => x.chave === idolo.chave)) return { ok: false, motivo: 'Já retirada.' }
  if (idolo.jogos < JOGOS_CAMISOLA) return { ok: false, motivo: `Precisa de ${JOGOS_CAMISOLA} jogos no clube.` }
  if (camisolasDe(c).some((x) => x.ano === jogo.epoca.ano)) return { ok: false, motivo: 'Uma homenagem por época.' }
  return { ok: true }
}

/** Retira a camisola de um ídolo do meu clube: festa no estádio, adeptos e balneário contentes. */
export function retirarCamisola(jogo: Jogo, chave: string): { ok: boolean; texto: string } {
  const c = jogo.mundo.clubes[jogo.clubeId] as ClubeComPanteao
  const idolo = idolosDoClube(jogo.mundo, c.id).find((i) => i.chave === chave)
  if (!idolo) return { ok: false, texto: 'Esse jogador não é um ídolo do clube.' }
  const pode = podeRetirar(jogo, idolo)
  if (!pode.ok) return { ok: false, texto: pode.motivo ?? '' }
  const numero = numeroDe(c, idolo)
  c.camisolas = [...camisolasDe(c), { chave, nome: idolo.nome, numero, ano: jogo.epoca.ano }]
  mudarHumor(c, 8)
  mudarMoral(jogo, c.id, 2, `A camisola n.º ${numero} de ${idolo.nome} foi retirada`)
  noticiaExtra(jogo, 'meu', `${c.nome} retira a camisola n.º ${numero} de ${idolo.nome}`, `Homenagem emocionante antes do jogo em casa: ${idolo.jogos} jogos e ${idolo.golos} golos com esta camisola. Ninguém a volta a vestir.`)
  return { ok: true, texto: `A camisola n.º ${numero} de ${idolo.nome} foi retirada.` }
}

export function regressos(mundo: Mundo): Regresso[] {
  return (mundo as MundoComPanteao).regressos ?? []
}

/** Regista o regresso de uma lenda (para a História). */
export function registarRegresso(mundo: Mundo, r: Regresso): void {
  const m = mundo as MundoComPanteao
  m.regressos = [...regressos(mundo), r].slice(-40)
}

/**
 * Uma vez por época (a partir da 5.ª jornada): nos clubes da IA do meu país, algumas lendas voltam como
 * treinadores e alguns clubes retiram a camisola de uma glória. Devolve quantas notícias deu.
 */
export function avancarPanteao(jogo: Jogo): number {
  const { mundo, epoca } = jogo
  const m = mundo as MundoComPanteao
  if (epoca.jornada < 5 || m.panteaoAno === epoca.ano) return 0
  m.panteaoAno = epoca.ano
  const rng = createRng(semente(mundo.semente, epoca.ano, 0x5a))
  const meuPais = paisDe(mundo.clubes[jogo.clubeId])
  const ia = Object.values(mundo.clubes).filter((c) => c.id !== jogo.clubeId && paisDe(c) === meuPais) as ClubeComPanteao[]
  let n = 0
  // Lendas que voltam como treinadores: primeiro as da carreira (reformadas há pelo menos uma época), depois as históricas.
  const usadas = new Set(regressos(mundo).map((r) => r.chave))
  const voltas = rng.int(1, 2)
  for (let k = 0; k < voltas; k++) {
    const cands: { c: ClubeComPanteao; i: Idolo }[] = []
    for (const l of lendas(mundo)) {
      if (l.ate > epoca.ano - 2 || usadas.has(`l${l.id}`)) continue
      const casa = mundo.clubes[l.clubes[0]?.[0]] as ClubeComPanteao | undefined
      if (casa && casa.id !== jogo.clubeId && paisDe(casa) === meuPais && !casa.treinadorLenda) {
        cands.push({ c: casa, i: { chave: `l${l.id}`, nome: l.nome, posicao: l.posicao, nacionalidade: l.nacionalidade, de: l.de, ate: l.ate, jogos: l.clubes[0][2], golos: l.clubes[0][3], historico: false } })
      }
    }
    if (!cands.length) {
      const c = rng.pick(ia.filter((x) => !x.treinadorLenda))
      const i = c && gloriasHistoricas(mundo, c.id).find((g) => !usadas.has(g.chave) && g.ate >= INICIO - 25)
      if (c && i) cands.push({ c, i })
    }
    const esc = cands.length ? rng.pick(cands) : undefined
    if (!esc) continue
    usadas.add(esc.i.chave)
    esc.c.treinadorLenda = { chave: esc.i.chave, nome: esc.i.nome, desde: epoca.ano }
    mudarHumor(esc.c, 6)
    registarRegresso(mundo, { ano: epoca.ano, clubeId: esc.c.id, chave: esc.i.chave, nome: esc.i.nome, funcao: 'treinador' })
    noticiaExtra(jogo, 'liga', `${esc.i.nome} regressa ao ${esc.c.nome}, agora como treinador`, `A antiga glória (${esc.i.jogos} jogos e ${esc.i.golos} golos pelo clube) volta a casa. Os adeptos encheram o treino de apresentação.`)
    n++
  }
  // Um clube da IA retira a camisola de uma glória.
  if (rng.chance(0.6) && ia.length) {
    const c = rng.pick(ia)
    const i = idolosDoClube(mundo, c.id).find((g) => g.jogos >= JOGOS_CAMISOLA && !camisolasDe(c).some((x) => x.chave === g.chave))
    if (i) {
      const numero = numeroDe(c, i)
      c.camisolas = [...camisolasDe(c), { chave: i.chave, nome: i.nome, numero, ano: epoca.ano }]
      mudarHumor(c, 4)
      noticiaExtra(jogo, 'liga', `${c.nome} retira a camisola n.º ${numero} de ${i.nome}`, `Homenagem a ${i.nome} (${i.de} a ${i.ate}), uma das glórias do clube.`)
      n++
    }
  }
  return n
}
