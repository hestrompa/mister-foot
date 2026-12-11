// Europeu e Mundial ao vivo: o mister orienta Portugal no banco, com os 23 da convocatória.
// As seleções entram no motor como clubes à parte (ids negativos) num mundo só para o torneio. As que não têm
// jogadores nos campeonatos do jogo ganham um plantel inventado, sempre igual para a mesma semente, com a força
// que o torneio lhes dá. Nada disto fica gravado no mundo: só os resultados ficam no torneio.
import { createRng } from './rng'
import { mistura } from './staff'
import { valorDe } from './mundo'
import { NOMES_LIGA } from './nomes-ligas'
import { NOMES_SELECOES } from './nomes-selecoes'
import { escalarAuto } from './motor'
import { escalarIA } from './tatica'
import { marcarPenaltis } from './taca'
import {
  SELECOES, jogoDePortugal, jogosDaRonda, nomeSelecao, prepararTorneio, torneioAtual, torneioDoVerao,
  type JogoComTorneios, type JogoTorneio, type Torneio,
} from './torneios'
import { epocaTerminada } from './epoca'
import type { EstadoJogo } from './motor'
import type { Escalacao, Partida } from './partida'
import type { Clube, Jogador, Mundo, Posicao } from './types'

const CODIGOS = Object.keys(SELECOES)

/** Cores (camisola, calções/pormenor) de cada seleção. */
const CORES: Record<string, [string, string]> = {
  PT: ['#b3122e', '#1d6b3a'], ES: ['#c8102e', '#f6c700'], FR: ['#1f3a93', '#ffffff'], DE: ['#ffffff', '#111111'],
  EN: ['#ffffff', '#1c2a5a'], IT: ['#1f6fd1', '#ffffff'], NL: ['#f36c21', '#ffffff'], BE: ['#c8102e', '#111111'],
  HR: ['#e8e8e8', '#d0102e'], DK: ['#c8102e', '#ffffff'], CH: ['#d52b1e', '#ffffff'], AT: ['#ed2939', '#ffffff'],
  PL: ['#ffffff', '#dc143c'], RS: ['#c6363c', '#0c4076'], TR: ['#e30a17', '#ffffff'], SC: ['#1c2a5a', '#ffffff'],
  BR: ['#f7d417', '#1a8b3c'], AR: ['#74acdf', '#ffffff'], UY: ['#5aaae0', '#111111'], MA: ['#c1272d', '#006233'],
  JP: ['#1b2f6b', '#ffffff'], US: ['#ffffff', '#1c2a5a'], MX: ['#006847', '#ffffff'], SN: ['#ffffff', '#00853f'],
}

const SIGLAS: Record<string, string> = {
  PT: 'POR', ES: 'ESP', FR: 'FRA', DE: 'ALE', EN: 'ING', IT: 'ITA', NL: 'PBX', BE: 'BEL', HR: 'CRO', DK: 'DIN', CH: 'SUI',
  AT: 'AUT', PL: 'POL', RS: 'SER', TR: 'TUR', SC: 'ESC', BR: 'BRA', AR: 'ARG', UY: 'URU', MA: 'MAR', JP: 'JAP', US: 'EUA',
  MX: 'MEX', SN: 'SEN',
}

/** Id de clube de uma seleção no mundo do torneio (negativo, nunca colide com clubes). */
export function idSelecao(cod: string): number {
  return -1 - Math.max(0, CODIGOS.indexOf(cod))
}

export function codigoDe(id: number): string | undefined {
  return id < 0 ? CODIGOS[-1 - id] : undefined
}

const PLANTEL_VIRTUAL: Record<Posicao, number> = { GR: 3, DEF: 8, MED: 7, AV: 5 }

/** Plantel inventado de uma seleção sem jogadores no mundo: titulares à volta da força dada, suplentes abaixo. */
function plantelVirtual(semente: number, t: Torneio, cod: string, forca: number): Jogador[] {
  const rng = createRng(mistura(semente, t.ano, CODIGOS.indexOf(cod) + 1, 0x5e1))
  const fonte = NOMES_SELECOES[cod] ?? NOMES_LIGA[cod] ?? NOMES_SELECOES.BR
  const base = -10000 - (CODIGOS.indexOf(cod) + 1) * 100
  const out: Jogador[] = []
  const curtos = new Set<string>()
  let k = 0
  for (const pos of ['GR', 'DEF', 'MED', 'AV'] as Posicao[]) {
    for (let i = 0; i < PLANTEL_VIRTUAL[pos]; i++) {
      const titular = (pos === 'GR' && i === 0) || (pos === 'DEF' && i < 4) || (pos === 'MED' && i < 4) || (pos === 'AV' && i < 2)
      const f = Math.max(30, Math.min(95, Math.round(forca + (titular ? 1 : -4) + rng.normal(0, 2.5))))
      const idade = rng.int(21, 33)
      let nome = '', curto = ''
      for (let tent = 0; tent < 12 && (!curto || curtos.has(curto)); tent++) {
        const p = rng.pick(fonte.nomes), u = rng.pick(fonte.apelidos)
        nome = `${p} ${u}`; curto = `${p[0]}. ${u}`
      }
      curtos.add(curto)
      out.push({
        id: base - k++, nome, curto, posicao: pos, idade, forca: f, potencial: f, nacionalidade: cod,
        salario: 0, valor: valorDe(f, idade), craque: false, contrato: 1, clubeId: idSelecao(cod),
      })
    }
  }
  return out
}

/** O mundo do jogo com as seleções do torneio como clubes (e os planteis inventados que faltam). */
export function mundoTorneio(jogo: JogoComTorneios, t: Torneio): Mundo {
  const { mundo } = jogo
  const clubes: Record<number, Clube> = {}
  const jogadores: Record<number, Jogador> = {}
  const forcas = t.forcas ?? {}
  for (const cod of new Set([...t.grupos.flat(), ...Object.keys(t.convocados)])) {
    const reais = (t.convocados[cod] ?? []).filter((id) => mundo.jogadores[id])
    let plantel = reais
    // Na seleção juntam-se jogadores de vários clubes: dois "J. Silva" no relato passam a nome completo.
    const vistos = new Map<string, number>()
    for (const id of reais) vistos.set(mundo.jogadores[id].curto, (vistos.get(mundo.jogadores[id].curto) ?? 0) + 1)
    // Cópias só para o torneio: o clube é a seleção (notas, fichas e substituições contam por clube).
    for (const id of reais) {
      const j = mundo.jogadores[id]
      jogadores[id] = { ...j, clubeId: idSelecao(cod), ...((vistos.get(j.curto) ?? 0) > 1 ? { curto: j.nome } : {}) }
    }
    if (reais.length < 16) {
      const v = plantelVirtual(mundo.semente, t, cod, forcas[cod] ?? 65)
      for (const j of v) jogadores[j.id] = j
      plantel = v.map((j) => j.id)
    }
    const id = idSelecao(cod)
    clubes[id] = {
      id, nome: nomeSelecao(cod), sigla: SIGLAS[cod] ?? cod, cidade: nomeSelecao(cod), cores: CORES[cod] ?? ['#444444', '#ffffff'],
      divisao: 0, nivel: 1, reputacao: 90, dinheiro: 0, estadio: { nome: `Estádio do ${t.tipo}`, lugares: 60000 }, bilhete: 0, plantel,
    }
  }
  return { ...mundo, clubes: { ...mundo.clubes, ...clubes }, jogadores: { ...mundo.jogadores, ...jogadores } }
}

/** Uma partida do torneio no motor (campo neutro; "casa" é só a primeira seleção do sorteio). */
export function partidaTorneio(t: Torneio, a: string, b: string): Partida {
  return {
    id: `T${t.ano}-${t.ronda ?? 0}-${a}-${b}`, competicao: 'selecoes', divisao: 0, jornada: 0,
    casaId: idSelecao(a), foraId: idSelecao(b), golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

/**
 * O torneio espera pelo mister: a época acabou, há torneio este verão, Portugal ainda está em prova e o mister
 * não pediu para simular. Prepara o sorteio se for preciso.
 */
export function torneioPorJogar(jogo: JogoComTorneios): Torneio | null {
  if (!epocaTerminada(jogo.epoca) || !torneioDoVerao(jogo.epoca.ano)) return null
  const t = torneioAtual(jogo)
  if (t?.jogado || t?.simular) return null
  const p = prepararTorneio(jogo)
  if (!p || p.jogado || p.simular || !jogoDePortugal(p)) return null
  return p
}

/** Onze de Portugal para o próximo jogo: o do mister se ainda servir, senão um novo. */
export function escalacaoPortugal(jogo: JogoComTorneios, t: Torneio, m: Mundo): Escalacao {
  const id = idSelecao('PT')
  const baixas = new Set(t.baixas ?? [])
  const plantel = new Set(m.clubes[id]?.plantel ?? [])
  const e = t.escalacao
  if (e && e.titulares.length === 11 && e.titulares.every((x) => plantel.has(x) && !baixas.has(x))) {
    return { ...e, suplentes: e.suplentes.filter((x) => plantel.has(x) && !baixas.has(x) && !e.titulares.includes(x)) }
  }
  const nova = escalarAuto(m, id, baixas, e?.formacao ?? jogo.escalacao?.formacao ?? '4-3-3')
  return { ...nova, postura: e?.postura ?? 'equilibrada' }
}

/** Escalação da IA de uma seleção. */
export function escalacaoSelecao(m: Mundo, cod: string, adv: string, emCasa: boolean): Escalacao {
  return escalarIA(m, idSelecao(cod), idSelecao(adv), emCasa, new Set())
}

/** Jogadores em campo no fim (sem expulsos, lesionados nem quem saiu), para os penáltis. */
function emCampo(e: EstadoJogo): [number[], number[]] {
  const fora = new Set(e.fora)
  return [e.escalacoes.casa.titulares.filter((id) => !fora.has(id)), e.escalacoes.fora.titulares.filter((id) => !fora.has(id))]
}

/**
 * Fecha um jogo jogado no motor: penáltis se for eliminatória empatada depois do prolongamento, e o jogo
 * para o torneio (marcadores só dos jogadores reais).
 */
export function fecharJogoVivo(m: Mundo, t: Torneio, e: EstadoJogo, eliminar: boolean): { partida: Partida; jogo: JogoTorneio } {
  const p: Partida = { ...e.partida, jogada: true }
  if (eliminar && p.golos[0] === p.golos[1] && !p.penaltis) {
    const ec = emCampo(e)
    const grDe = (ids: number[]) => ids.find((id) => m.jogadores[id]?.posicao === 'GR')
    const rng = createRng(mistura(m.semente, t.ano, t.ronda ?? 0, p.casaId, 0x9e7))
    const pen = marcarPenaltis(m, ec, [grDe(ec[0]), grDe(ec[1])], rng)
    p.penaltis = pen.golos
    p.serie = pen.serie
  }
  const c = codigoDe(p.casaId)!, f = codigoDe(p.foraId)!
  const marcadores = p.eventos.filter((ev) => ev.tipo === 'golo' && ev.jogadorId != null && ev.jogadorId >= 0).map((ev) => ev.jogadorId!)
  // No ecrã Portugal joga sempre "em casa" (campo neutro); no torneio fica a ordem do sorteio.
  const fx = jogosDaRonda(t).find(([, x, y]) => (x === c && y === f) || (x === f && y === c))
  const troca = !!fx && fx[1] === f
  const par = <T,>(v: [T, T]): [T, T] => (troca ? [v[1], v[0]] : [v[0], v[1]])
  return { partida: p, jogo: { fase: fx?.[0] ?? '', a: troca ? f : c, b: troca ? c : f, golos: par(p.golos), ...(p.penaltis ? { penaltis: par(p.penaltis) } : {}), marcadores } }
}

/** Quem falha o jogo seguinte de Portugal: expulsos e lesionados no jogo ao vivo. */
export function baixasDoJogo(e: EstadoJogo, lado: 'casa' | 'fora'): number[] {
  return e.partida.eventos.filter((ev) => ev.lado === lado && (ev.tipo === 'vermelho' || ev.tipo === 'lesao') && ev.jogadorId != null).map((ev) => ev.jogadorId!)
}
