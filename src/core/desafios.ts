// Desafios de carreira: metas longas que o mister escolhe aceitar (até 3 ao mesmo tempo), com progresso
// à vista, notícia e reputação quando se cumprem. Uns são para a carreira toda (levar um clube do fundo
// à Europa, 10 épocas no mesmo clube), outros tentam-se época a época (sem perder, fortaleza em casa).
import type { Jogo } from './types'
import { epocaTerminada, tabela } from './epoca'
import { estadoCarreira, type JogoComCarreira } from './direcao'
import { estadoRecordes } from './recordes'
import type { JogoComTaca } from './taca'
import type { JogoComEuropa } from './europa'
import { nivelDe } from './ligas'
import { noticiaExtra } from './imprensa'

export type IdDesafio = 'odisseia' | 'fiel' | 'elevador' | 'invicto' | 'fortaleza' | 'dobradinha' | 'contas'

export interface DesafioAtivo {
  id: IdDesafio
  /** Época em que foi aceite. */
  desde: number
  /** Clube em que foi aceite. */
  clubeId: number
  /** Nível da divisão do clube ao aceitar. */
  nivel: number
  /** Jornada em que foi aceite (época inteira só se for antes da 2.ª). */
  jornada?: number
  /** Épocas seguidas já cumpridas (desafios de épocas seguidas). */
  seguidas?: number
  /** Época em que falhou a tentativa desta época (tenta-se outra vez na seguinte). */
  falhouEm?: number
}

export interface DesafioFeito { id: IdDesafio; ano: number; clube: string }

export interface EstadoDesafios {
  ativos: DesafioAtivo[]
  feitos: DesafioFeito[]
  /** Desafios que caíram por ter saído do clube (para mostrar uma vez). */
  perdidos: { id: IdDesafio; ano: number }[]
  /** Última época já fechada pelos desafios. */
  fechada?: number
  /** Dinheiro do meu clube no início de cada época (para "contas de ferro"). */
  dinheiroInicio?: { ano: number; clubeId: number; valor: number }
}

export type JogoComDesafios = Jogo & { desafios?: EstadoDesafios }

export interface Progresso { atual: number; alvo: number; texto: string }

export interface DefDesafio {
  id: IdDesafio
  nome: string
  texto: string
  /** Desafio preso ao clube onde foi aceite (cai se o mister sair). */
  doClube: boolean
  /** Pode aceitar agora? Devolve o motivo quando não. */
  podeAceitar?: (jogo: Jogo) => string | undefined
  progresso: (jogo: Jogo, d: DesafioAtivo) => Progresso
}

export const MAX_ATIVOS = 3
const REPUTACAO_PREMIO = 5

const meu = (j: Jogo) => j.mundo.clubes[j.clubeId]

function linhaMinha(jogo: Jogo) {
  return tabela(jogo.mundo, jogo.epoca, meu(jogo).divisao).find((l) => l.clubeId === jogo.clubeId)
}

/** Derrotas em casa do meu clube no campeonato desta época. */
function derrotasEmCasa(jogo: Jogo): { jogos: number; derrotas: number } {
  const c = meu(jogo)
  let jogos = 0, derrotas = 0
  for (const ronda of jogo.epoca.calendario[c.divisao - 1] ?? []) {
    for (const p of ronda) {
      if (!p.jogada || p.casaId !== c.id) continue
      jogos++
      if (p.golos[0] < p.golos[1]) derrotas++
    }
  }
  return { jogos, derrotas }
}

/** Aceite depois da 1.ª jornada desta época (a época atual não conta como inteira). */
function aMeio(jogo: Jogo, d: DesafioAtivo): boolean {
  return d.desde === jogo.epoca.ano && (d.jornada ?? 1) > 1
}

function naEuropa(jogo: Jogo, clubeId: number): boolean {
  return ((jogo as JogoComEuropa).europa?.comps ?? []).some((c) => c.clubes.includes(clubeId))
}

export const DESAFIOS: DefDesafio[] = [
  {
    id: 'odisseia', nome: 'Do fundo à Europa', doClube: true,
    texto: 'Pegar num clube da 3.ª ou 4.ª Divisão e levá-lo, sem sair, até uma prova europeia.',
    podeAceitar: (j) => (nivelDe(meu(j)) >= 3 ? undefined : 'Só num clube da 3.ª ou 4.ª Divisão.'),
    progresso: (j, d) => {
      const passos = d.nivel // subir até à 1.ª (nivel - 1 degraus) e entrar na Europa (+1)
      const subiu = d.nivel - nivelDe(meu(j))
      const eu = naEuropa(j, d.clubeId) ? 1 : 0
      return { atual: Math.max(0, subiu) + eu, alvo: passos, texto: eu ? 'Na Europa!' : `${nivelDe(meu(j))}.ª Divisão` }
    },
  },
  {
    id: 'fiel', nome: 'Uma vida, um clube', doClube: true,
    texto: 'Ficar 10 épocas seguidas no mesmo clube, sem ser despedido nem sair.',
    progresso: (j, d) => {
      const n = estadoCarreira(j as JogoComCarreira).historico.filter((e) => e.clubeId === d.clubeId && e.ano >= d.desde && e.posicao !== undefined).length
      return { atual: n, alvo: 10, texto: `${n} de 10 épocas` }
    },
  },
  {
    id: 'elevador', nome: 'Escada rolante', doClube: false,
    texto: 'Subir de divisão 3 épocas seguidas (pode ser em clubes diferentes).',
    progresso: (_j, d) => ({ atual: d.seguidas ?? 0, alvo: 3, texto: `${d.seguidas ?? 0} subida${d.seguidas === 1 ? '' : 's'} seguida${d.seguidas === 1 ? '' : 's'}` }),
  },
  {
    id: 'invicto', nome: 'Invencíveis', doClube: false,
    texto: 'Acabar uma época do campeonato sem uma única derrota.',
    progresso: (j, d) => {
      const l = linhaMinha(j)
      if (aMeio(j, d)) return { atual: 0, alvo: 1, texto: 'Aceite a meio da época: conta a partir da próxima.' }
      if (d.falhouEm === j.epoca.ano) return { atual: 0, alvo: 1, texto: `Já perdeu esta época (${l?.d ?? 0} derrota${l?.d === 1 ? '' : 's'}): fica para a próxima.` }
      return { atual: 0, alvo: 1, texto: `${l?.j ?? 0} jogos sem perder` }
    },
  },
  {
    id: 'fortaleza', nome: 'Fortaleza', doClube: false,
    texto: 'Uma época inteira sem perder em casa no campeonato.',
    progresso: (j, d) => {
      const c = derrotasEmCasa(j)
      if (aMeio(j, d)) return { atual: 0, alvo: 1, texto: 'Aceite a meio da época: conta a partir da próxima.' }
      if (d.falhouEm === j.epoca.ano) return { atual: 0, alvo: 1, texto: 'Já perdeu em casa esta época: fica para a próxima.' }
      return { atual: 0, alvo: 1, texto: `${c.jogos} jogos em casa sem perder` }
    },
  },
  {
    id: 'dobradinha', nome: 'Dobradinha', doClube: false,
    texto: 'Ser campeão e ganhar a Taça na mesma época.',
    progresso: (j, d) => {
      // O campeão e a taça ficam registados ao fechar a época: vale qualquer época desde que foi aceite.
      const camp = new Set(estadoRecordes(j).campeoes.filter((c) => c.meu && c.ano >= d.desde).map((c) => c.ano))
      const tacas = ((j as JogoComTaca).taca?.historico ?? []).filter((h) => h.ano >= d.desde && h.vencedorId === j.clubeId).map((h) => h.ano)
      if (tacas.some((a) => camp.has(a))) return { atual: 2, alvo: 2, texto: 'Campeão e Taça!' }
      const ano = j.epoca.ano
      const campeao = camp.has(ano)
      const taca = tacas.includes(ano)
      return { atual: (campeao ? 1 : 0) + (taca ? 1 : 0), alvo: 2, texto: `${taca ? 'Taça ganha' : 'Taça por ganhar'} · ${campeao ? 'campeão' : 'campeonato por ganhar'}` }
    },
  },
  {
    id: 'contas', nome: 'Contas de ferro', doClube: false,
    texto: 'Fechar 3 épocas seguidas com mais dinheiro em caixa do que no início.',
    progresso: (_j, d) => ({ atual: d.seguidas ?? 0, alvo: 3, texto: `${d.seguidas ?? 0} de 3 épocas com lucro` }),
  },
]

export function defDesafio(id: IdDesafio): DefDesafio {
  return DESAFIOS.find((d) => d.id === id)!
}

export function estadoDesafios(jogo: Jogo): EstadoDesafios {
  const j = jogo as JogoComDesafios
  j.desafios ??= { ativos: [], feitos: [], perdidos: [] }
  return j.desafios
}

/** Motivo para não poder aceitar (ou undefined se pode). */
export function motivoNaoAceitar(jogo: Jogo, id: IdDesafio): string | undefined {
  const st = estadoDesafios(jogo)
  if (st.ativos.some((d) => d.id === id)) return 'Já aceite.'
  if (st.ativos.length >= MAX_ATIVOS) return `No máximo ${MAX_ATIVOS} desafios ao mesmo tempo.`
  return defDesafio(id).podeAceitar?.(jogo)
}

export function aceitarDesafio(jogo: Jogo, id: IdDesafio): boolean {
  if (motivoNaoAceitar(jogo, id)) return false
  const st = estadoDesafios(jogo)
  st.ativos.push({ id, desde: jogo.epoca.ano, clubeId: jogo.clubeId, nivel: nivelDe(meu(jogo)), jornada: jogo.epoca.jornada })
  marcarInicio(jogo, st)
  return true
}

export function desistirDesafio(jogo: Jogo, id: IdDesafio): void {
  const st = estadoDesafios(jogo)
  st.ativos = st.ativos.filter((d) => d.id !== id)
}

function marcarInicio(jogo: Jogo, st: EstadoDesafios) {
  if (!st.dinheiroInicio || st.dinheiroInicio.ano !== jogo.epoca.ano || st.dinheiroInicio.clubeId !== jogo.clubeId) {
    st.dinheiroInicio = { ano: jogo.epoca.ano, clubeId: jogo.clubeId, valor: meu(jogo).dinheiro }
  }
}

function cumprir(jogo: Jogo, st: EstadoDesafios, d: DesafioAtivo) {
  const def = defDesafio(d.id)
  st.ativos = st.ativos.filter((x) => x !== d)
  st.feitos.push({ id: d.id, ano: jogo.epoca.ano, clube: meu(jogo).nome })
  const car = estadoCarreira(jogo as JogoComCarreira)
  car.reputacao = Math.min(100, car.reputacao + REPUTACAO_PREMIO)
  noticiaExtra(jogo, 'meu', `Desafio cumprido: ${def.nome}!`, `${def.texto} O mister ${jogo.treinador} conseguiu-o no ${meu(jogo).nome}. A reputação sobe e o nome fica na História.`)
}

/**
 * Chamar depois de cada jornada do campeonato (depois de avancarDirecao e antes de fechar a época).
 * Devolve os desafios cumpridos nesta chamada.
 */
export function avancarDesafios(jogo: Jogo): IdDesafio[] {
  const st = estadoDesafios(jogo)
  const feitos: IdDesafio[] = []
  marcarInicio(jogo, st)
  const ano = jogo.epoca.ano
  const fim = epocaTerminada(jogo.epoca) && st.fechada !== ano
  for (const d of [...st.ativos]) {
    const def = defDesafio(d.id)
    // Desafios do clube caem quando o mister sai dele.
    if (def.doClube && d.clubeId !== jogo.clubeId) {
      st.ativos = st.ativos.filter((x) => x !== d)
      st.perdidos.push({ id: d.id, ano })
      noticiaExtra(jogo, 'meu', `Desafio perdido: ${def.nome}`, 'Saíste do clube onde o aceitaste. Podes voltar a aceitá-lo no clube novo, separador Carreira.')
      continue
    }
    if (d.id === 'invicto' && d.falhouEm !== ano && (linhaMinha(jogo)?.d ?? 0) > 0) d.falhouEm = ano
    if (d.id === 'fortaleza' && d.falhouEm !== ano && derrotasEmCasa(jogo).derrotas > 0) d.falhouEm = ano
    if (fim) {
      // Só contam épocas inteiras: aceite numa época anterior ou antes da 2.ª jornada desta.
      const inteira = !aMeio(jogo, d)
      if ((d.id === 'invicto' || d.id === 'fortaleza') && d.falhouEm !== ano && inteira) { cumprir(jogo, st, d); feitos.push(d.id); continue }
      if (d.id === 'elevador') {
        const e = estadoCarreira(jogo as JogoComCarreira).historico.filter((x) => x.ano === ano).pop()
        d.seguidas = e?.subiu ? (d.seguidas ?? 0) + 1 : 0
      }
      if (d.id === 'contas') {
        const ini = st.dinheiroInicio
        const lucro = ini && ini.ano === ano && ini.clubeId === jogo.clubeId && meu(jogo).dinheiro > ini.valor
        d.seguidas = lucro ? (d.seguidas ?? 0) + 1 : 0
      }
    }
    const p = def.progresso(jogo, d)
    if (p.atual >= p.alvo) { cumprir(jogo, st, d); feitos.push(d.id) }
  }
  if (fim) st.fechada = ano
  return feitos
}
