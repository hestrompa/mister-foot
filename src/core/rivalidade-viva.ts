// Rivalidades vivas do meu clube: cada rival tem uma "temperatura" que sobe com jogos apertados, vermelhos, eliminações,
// goleadas e transferências entre os dois, e arrefece no verão. Clubes que não eram rivais acumulam tensão (luta pelo
// título, eliminações, jogos quentes) e podem tornar-se rivais novos, que passam a contar como dérbi em todo o jogo.
import type { Clube, Jogo } from './types'
import { rivaisDe, rivalidade, type ClubeComRivais } from './rivalidades'
import type { FichaJogo, JogoComFichas } from './fichas'
import { estadoMercado, type JogoComMercado } from './mercado'
import { mudarHumor } from './adeptos'
import { epocaTerminada, tabela } from './epoca'

export interface Encontro {
  ano: number
  competicao: FichaJogo['competicao']
  ronda: string
  /** Golos do meu clube e do rival. */
  m: number
  s: number
  casa: boolean
  penaltis?: [number, number]
  vermelhos: number
}

export interface RivalVivo {
  calor: number
  encontros: Encontro[]
  /** Rival novo: porque nasceu e em que época. */
  motivo?: string
  desde?: number
}

export interface EstadoRivais {
  ano: number
  rivais: Record<number, RivalVivo>
  /** Tensão com clubes que ainda não são rivais, com o motivo mais forte. */
  tensao: Record<number, { v: number; motivo: string }>
  /** Fichas já vistas nesta época. */
  vistos: string[]
  /** Transferências já vistas (as notícias do mercado passam de uma época para a outra). */
  vistosT?: string[]
  /** Época cujo fim já foi contado (luta pelo título, descida). */
  fimContado?: number
}

export type JogoComRivais = Jogo & { rivaisVivos?: EstadoRivais }

/** Tensão a partir da qual nasce uma rivalidade nova; no máximo 2 rivais novos ao mesmo tempo. */
export const LIMIAR_RIVAL = 45
const MAX_NOVOS = 2
const MAX_ENCONTROS = 12

const ep = (ano: number) => `${ano}/${String(ano + 1).slice(2)}`

/** Temperatura de base (para onde arrefece no verão). */
function calorBase(jogo: Jogo, id: number): number {
  const r = rivalidade(jogo.mundo.clubes[jogo.clubeId], jogo.mundo.clubes[id])
  return r?.tipo === 'classico' ? 60 : r?.tipo === 'derbi' ? 35 : 30
}

export function estadoRivais(jogo: JogoComRivais): EstadoRivais {
  if (!jogo.rivaisVivos) {
    // As transferências que já lá estão não contam (gravações antigas).
    const vistosT = ((jogo as JogoComMercado).mercado?.noticias ?? []).map((n) => `${n.jornada}-${n.jogadorId}-${n.deId}-${n.paraId}`)
    jogo.rivaisVivos = { ano: jogo.epoca.ano, rivais: {}, tensao: {}, vistos: [], vistosT }
  }
  const st = jogo.rivaisVivos
  // Época nova: o calor volta um pouco para a base e a tensão cai para metade.
  if (st.ano !== jogo.epoca.ano) {
    st.ano = jogo.epoca.ano
    st.vistos = []
    for (const [k, r] of Object.entries(st.rivais)) {
      const b = calorBase(jogo, Number(k))
      r.calor = Math.round(b + (r.calor - b) * 0.7)
    }
    for (const [k, t] of Object.entries(st.tensao)) {
      t.v = Math.round(t.v * 0.5)
      if (t.v < 5) delete st.tensao[Number(k)]
    }
  }
  // Rivais de base (clássico e dérbis), sempre presentes.
  for (const { clube } of rivaisDe(jogo.mundo, jogo.clubeId)) {
    st.rivais[clube.id] ??= { calor: calorBase(jogo, clube.id), encontros: [] }
  }
  return st
}

/** Rival novo dos dois lados (conta como rivalidade em todo o jogo: público, adeptos, imprensa). */
function tornarRival(jogo: Jogo, a: Clube, b: Clube) {
  for (const [x, y] of [[a, b], [b, a]] as const) {
    const c = x as ClubeComRivais
    if (!(c.rivaisNovos ?? []).includes(y.id)) c.rivaisNovos = [...(c.rivaisNovos ?? []), y.id]
  }
  void jogo
}

export interface NoticiaRival { titulo: string; texto: string }

function somarTensao(st: EstadoRivais, id: number, v: number, motivo: string) {
  const t = (st.tensao[id] ??= { v: 0, motivo })
  // O motivo que fica é o do acontecimento mais forte.
  if (v >= 10 || t.v === 0) t.motivo = motivo
  t.v += v
}

/** Avança as rivalidades com os jogos e transferências novos. Devolve notícias para a Imprensa. */
export function avancarRivais(jogo: JogoComRivais): NoticiaRival[] {
  const st = estadoRivais(jogo)
  const { mundo } = jogo
  const meu = mundo.clubes[jogo.clubeId]
  const out: NoticiaRival[] = []
  const visto = (k: string) => {
    if (st.vistos.includes(k)) return true
    st.vistos.push(k)
    if (st.vistos.length > 300) st.vistos.splice(0, st.vistos.length - 300)
    return false
  }

  // 1. Jogos novos do meu clube (campeonato, taça, Europa).
  for (const f of (jogo as JogoComFichas).fichas ?? []) {
    if (f.ano !== jogo.epoca.ano || visto(f.id)) continue
    const casa = f.casa.id === jogo.clubeId
    if (!casa && f.fora.id !== jogo.clubeId) continue
    const advId = casa ? f.fora.id : f.casa.id
    const [m, s] = casa ? f.golos : [f.golos[1], f.golos[0]]
    const vermelhos = (f.estat?.vermelhos?.[0] ?? 0) + (f.estat?.vermelhos?.[1] ?? 0)
    const eliminatoria = f.competicao === 'taca' || (f.competicao === 'europa' && !/grupos/i.test(f.ronda))
    const e: Encontro = { ano: f.ano, competicao: f.competicao, ronda: f.ronda, m, s, casa, vermelhos, ...(f.penaltis ? { penaltis: casa ? f.penaltis : [f.penaltis[1], f.penaltis[0]] } : {}) }
    const r = st.rivais[advId]
    if (r) {
      r.encontros.push(e)
      if (r.encontros.length > MAX_ENCONTROS) r.encontros.splice(0, r.encontros.length - MAX_ENCONTROS)
      let d = 5
      if (Math.abs(m - s) <= 1) d += 4
      if (vermelhos) d += 4 * Math.min(2, vermelhos)
      if (eliminatoria) d += 10
      if (Math.abs(m - s) >= 3) d += 6
      r.calor = Math.min(100, r.calor + d)
      continue
    }
    if (mundo.clubes[advId] === undefined) continue
    // Ainda não é rival: acumula tensão.
    const nome = mundo.clubes[advId].nome
    if (eliminatoria) somarTensao(st, advId, 14, `a eliminatória ${f.competicao === 'taca' ? 'da Taça' : 'europeia'} de ${ep(f.ano)} (${f.ronda})`)
    if (vermelhos >= 2) somarTensao(st, advId, 8, `o jogo escaldante de ${ep(f.ano)}, com ${vermelhos} expulsões`)
    else if (vermelhos) somarTensao(st, advId, 4, `os cartões vermelhos de ${ep(f.ano)}`)
    if (Math.abs(m - s) >= 3) somarTensao(st, advId, 6, m > s ? `a goleada de ${m}-${s} em ${ep(f.ano)}, que o ${nome} não esquece` : `a goleada de ${s}-${m} sofrida em ${ep(f.ano)}`)
    if (f.competicao === 'liga' && Math.abs(m - s) <= 1) somarTensao(st, advId, 3, `os jogos sempre apertados com o ${nome}`)
  }

  // 2. Fim de época: luta pelo título (ou para não descer) com o mesmo clube.
  if (epocaTerminada(jogo.epoca) && st.fimContado !== jogo.epoca.ano) {
    st.fimContado = jogo.epoca.ano
    const t = tabela(mundo, jogo.epoca, meu.divisao)
    const i = t.findIndex((l) => l.clubeId === jogo.clubeId)
    if (i >= 0 && i <= 2) {
      for (const [k, l] of t.slice(0, 3).entries()) {
        if (l.clubeId === jogo.clubeId || Math.abs(l.pts - t[i].pts) > 6) continue
        if (st.rivais[l.clubeId]) { st.rivais[l.clubeId].calor = Math.min(100, st.rivais[l.clubeId].calor + 12); continue }
        somarTensao(st, l.clubeId, k === 0 || i === 0 ? 28 : 18, `a luta pelo título de ${ep(jogo.epoca.ano)}`)
      }
    }
    if (i >= t.length - 5) {
      for (const l of t.slice(t.length - 5)) {
        if (l.clubeId === jogo.clubeId || st.rivais[l.clubeId]) continue
        somarTensao(st, l.clubeId, 10, `a luta para não descer em ${ep(jogo.epoca.ano)}`)
      }
    }
  }

  // 3. Transferências entre mim e um rival.
  const merc = estadoMercado(jogo as JogoComMercado)
  for (const n of merc.noticias) {
    if (n.tipo && n.tipo !== 'clausula' && n.tipo !== 'opcao') continue
    const chave = `${n.jornada}-${n.jogadorId}-${n.deId}-${n.paraId}`
    if (!n.valor || (st.vistosT ??= []).includes(chave)) continue
    st.vistosT.push(chave)
    if (st.vistosT.length > 100) st.vistosT.splice(0, st.vistosT.length - 100)
    const j = mundo.jogadores[n.jogadorId]
    if (n.deId === jogo.clubeId && st.rivais[n.paraId]) {
      const c = mundo.clubes[n.paraId]
      st.rivais[n.paraId].calor = Math.min(100, st.rivais[n.paraId].calor + 15)
      mudarHumor(meu, -8)
      out.push({ titulo: `Traição! ${j?.nome ?? 'Um jogador'} vai para o ${c.nome}`, texto: `Os adeptos não perdoam a venda ao rival: o humor das bancadas caiu e a rivalidade aqueceu.` })
    } else if (n.paraId === jogo.clubeId && st.rivais[n.deId]) {
      const c = mundo.clubes[n.deId]
      st.rivais[n.deId].calor = Math.min(100, st.rivais[n.deId].calor + 10)
      mudarHumor(meu, 4)
      out.push({ titulo: `Golpe no rival: ${j?.nome ?? 'um jogador'} troca o ${c.nome} pelo ${meu.nome}`, texto: `Os adeptos adoram ir buscar um jogador ao rival. Do outro lado, ninguém gostou.` })
    }
  }

  // 4. Tensão que passa do limiar: nasce uma rivalidade.
  const novos = Object.values(st.rivais).filter((r) => r.motivo).length
  const cand = Object.entries(st.tensao).map(([k, t]) => ({ id: Number(k), ...t })).filter((t) => t.v >= LIMIAR_RIVAL && mundo.clubes[t.id])
    .sort((a, b) => b.v - a.v || a.id - b.id)
  for (const t of cand.slice(0, Math.max(0, MAX_NOVOS - novos))) {
    const c = mundo.clubes[t.id]
    tornarRival(jogo, meu, c)
    st.rivais[t.id] = { calor: 55, encontros: [], motivo: t.motivo, desde: jogo.epoca.ano }
    delete st.tensao[t.id]
    out.push({ titulo: `Nasceu uma rivalidade: ${meu.nome} e ${c.nome}`, texto: `Tudo começou com ${t.motivo}. A partir de agora, cada jogo com o ${c.nome} enche o estádio e pesa como um dérbi.` })
  }
  return out
}

/** Os meus rivais vivos, do mais quente para o mais frio. */
export function rivaisVivos(jogo: JogoComRivais): { clube: Clube; r: RivalVivo }[] {
  const st = estadoRivais(jogo)
  return Object.entries(st.rivais)
    .map(([k, r]) => ({ clube: jogo.mundo.clubes[Number(k)], r }))
    .filter((x) => x.clube)
    .sort((a, b) => b.r.calor - a.r.calor || a.clube.id - b.clube.id)
}

/** Nome da temperatura de uma rivalidade. */
export function nomeCalor(calor: number): string {
  return calor >= 85 ? 'Ódio de estimação' : calor >= 70 ? 'Escaldante' : calor >= 50 ? 'Quente' : calor >= 35 ? 'Morna' : 'Fria'
}

/** Resumo do historial de encontros guardados: maior vitória e maior derrota. */
export function extremos(r: RivalVivo): { vitoria?: Encontro; derrota?: Encontro } {
  let vitoria: Encontro | undefined, derrota: Encontro | undefined
  for (const e of r.encontros) {
    if (e.m > e.s && (!vitoria || e.m - e.s > vitoria.m - vitoria.s)) vitoria = e
    if (e.s > e.m && (!derrota || e.s - e.m > derrota.s - derrota.m)) derrota = e
  }
  return { vitoria, derrota }
}

/** Tensão atual com quem ainda não é rival (para a História). */
export function tensoes(jogo: JogoComRivais): { clube: Clube; v: number; motivo: string }[] {
  const st = estadoRivais(jogo)
  return Object.entries(st.tensao).map(([k, t]) => ({ clube: jogo.mundo.clubes[Number(k)], ...t }))
    .filter((x) => x.clube && x.v >= 15).sort((a, b) => b.v - a.v).slice(0, 5)
}
