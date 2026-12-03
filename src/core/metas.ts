// Metas, sequências e recompensas: o "só mais uma jornada".
// - Meta da jornada (vencer, não perder, não sofrer, marcar 2...) escolhida pela força do adversário.
// - Meta do mês (pontos em 4 jornadas).
// - Sequências (vitórias, invencibilidade, jogos sem sofrer) com prémios nos marcos.
// - Experiência do mister (XP) e níveis com títulos; cada conquista nova vale XP e um prémio.
// - Resumo "o que ganhaste" de cada jornada e balanço da época.
// Tudo determinístico (sem sorte) e criado a pedido, para funcionar em carreiras já gravadas.
import type { Jogo } from './types'
import type { Partida } from './partida'
import { forcaClube } from './mundo'
import { nivelDe } from './ligas'
import { RECEITA_FIXA } from './financas'
import { pontosEsperados, estadoCarreira, type JogoComCarreira } from './direcao'
import { estadoConquistas, CONQUISTAS } from './conquistas'
import { mudarMoral } from './balneario'
import { noticiaExtra } from './imprensa'

export type TipoMeta = 'vencer' | 'naoPerder' | 'semSofrer' | 'marcar2' | 'vencer2'

export interface MetaJornada {
  ano: number
  jornada: number
  adversarioId: number
  emCasa: boolean
  tipo: TipoMeta
  xp: number
  dinheiro: number
}

export interface MetaMes {
  ano: number
  /** Primeira jornada do bloco de 4. */
  de: number
  ate: number
  alvo: number
  pontos: number
  xp: number
  dinheiro: number
}

export interface LinhaGanho { texto: string; xp: number; dinheiro: number; tipo: 'jogo' | 'meta' | 'mes' | 'serie' | 'conquista' | 'nivel' }

export interface ResumoJornada {
  ano: number
  jornada: number
  resultado: string
  linhas: LinhaGanho[]
  xp: number
  dinheiro: number
  subiuNivel?: number
  visto: boolean
}

export interface EpocaMetas { ano: number; xp: number; dinheiro: number; metasOk: number; metasTotal: number; mesesOk: number; mesesTotal: number; melhorSerieV: number; melhorInv: number; melhorLimpas: number }

export interface EstadoMetas {
  xp: number
  /** "ano:jornada" da última jornada processada (evita contar duas vezes). */
  feito: string
  meta?: MetaJornada
  mes?: MetaMes
  series: { v: number; inv: number; limpas: number }
  /** Marcos já premiados na sequência atual (ex.: "v5"); limpa quando a série acaba. */
  marcos: string[]
  conquistasPagas: Record<string, true>
  ultimo?: ResumoJornada
  epoca?: EpocaMetas
  /** Cartas ganhas: treino (+1 de força a um jogador, uma vez por época cada) e folga (+moral do plantel). */
  cartas?: { treino: number; folga: number }
  /** jogadorId -> época em que recebeu uma carta de treino. */
  treinados?: Record<number, number>
  /** Última carta usada (mensagem até à jornada seguinte). */
  avisoCarta?: string
}

export type JogoComMetas = Jogo & { metas?: EstadoMetas }

// --- Níveis -------------------------------------------------------------------------------------

export const TITULOS = [
  'Estagiário', 'Mister de bairro', 'Treinador da terra', 'Promessa do banco', 'Treinador respeitado',
  'Estratega', 'Mestre tático', 'Senhor do balneário', 'Lenda do banco', 'Imortal',
]

/** XP total necessário para chegar ao nível n (nível 1 = 0). Cada nível custa mais 150 que o anterior. */
export function xpParaNivel(n: number): number {
  const k = n - 1
  return 150 * k * (k + 1) / 2 + 150 * k
}

export function nivelMister(xp: number): { nivel: number; titulo: string; atual: number; proximo: number; pct: number } {
  let n = 1
  while (xpParaNivel(n + 1) <= xp) n++
  const base = xpParaNivel(n)
  const prox = xpParaNivel(n + 1)
  const titulo = TITULOS[Math.min(TITULOS.length - 1, Math.floor((n - 1) / 3))] + (n > 3 * TITULOS.length ? '' : ` ${['I', 'II', 'III'][(n - 1) % 3]}`)
  return { nivel: n, titulo, atual: xp - base, proximo: prox - base, pct: Math.round((100 * (xp - base)) / (prox - base)) }
}

// --- Estado -------------------------------------------------------------------------------------

export function estadoMetas(jogo: Jogo): EstadoMetas {
  const j = jogo as JogoComMetas
  if (!j.metas) {
    // Carreira antiga: as conquistas já feitas dão XP (sem dinheiro) e não voltam a pagar.
    const cq = estadoConquistas(jogo)
    const pagas: Record<string, true> = {}
    let xp = 0
    for (const id of Object.keys(cq.feitas)) { pagas[id] = true; xp += xpConquista(id) }
    j.metas = { xp, feito: '', series: { v: 0, inv: 0, limpas: 0 }, marcos: [], conquistasPagas: pagas }
  }
  return j.metas
}

function escala(jogo: Jogo): number {
  return RECEITA_FIXA[nivelDe(jogo.mundo.clubes[jogo.clubeId]) - 1] ?? 5_000
}

const arred = (v: number) => Math.max(500, Math.round(v / 500) * 500)

const GRANDES = new Set(['titulo', 'titulo1', 'europaTitulo', 'taca', 'serie10', 'vitorias100', 'subidas3', 'milhoes20'])
export function xpConquista(id: string): number {
  return GRANDES.has(id) ? 300 : 100
}

// --- Metas --------------------------------------------------------------------------------------

export const TEXTO_META: Record<TipoMeta, string> = {
  vencer: 'Ganhar o jogo',
  naoPerder: 'Não perder',
  semSofrer: 'Não sofrer golos',
  marcar2: 'Marcar 2 ou mais golos',
  vencer2: 'Ganhar por 2 ou mais golos',
}

/** Partida da liga do meu clube numa jornada. */
export function minhaPartida(jogo: Jogo, jornada: number): Partida | undefined {
  const c = jogo.mundo.clubes[jogo.clubeId]
  const ps = jogo.epoca.calendario[c.divisao - 1]?.[jornada - 1] ?? []
  return ps.find((p) => p.casaId === jogo.clubeId || p.foraId === jogo.clubeId)
}

/** Meta para o próximo jogo do campeonato, pela diferença de força (mais difícil = mais prémio). */
export function criarMeta(jogo: Jogo, jornada: number): MetaJornada | undefined {
  const p = minhaPartida(jogo, jornada)
  if (!p) return undefined
  const emCasa = p.casaId === jogo.clubeId
  const adv = emCasa ? p.foraId : p.casaId
  const esp = pontosEsperados(forcaClube(jogo.mundo, jogo.clubeId), forcaClube(jogo.mundo, adv), emCasa)
  // Favorito claro: ganhar por 2; favorito: ganhar; equilibrado: alterna ganhar/não sofrer/marcar 2; azarão: não perder.
  let tipo: TipoMeta
  if (esp >= 2.0) tipo = 'vencer2'
  else if (esp >= 1.6) tipo = 'vencer'
  else if (esp >= 1.15) tipo = (['vencer', 'semSofrer', 'marcar2'] as const)[jornada % 3]
  else tipo = jornada % 2 ? 'naoPerder' : 'semSofrer'
  const dificuldade = { vencer2: 1.2, vencer: 3 - esp, semSofrer: 1.6, marcar2: 1.4, naoPerder: 2.6 - esp }[tipo]
  const f = Math.max(0.8, Math.min(2.2, dificuldade))
  return { ano: jogo.epoca.ano, jornada, adversarioId: adv, emCasa, tipo, xp: Math.round(25 * f), dinheiro: arred(escala(jogo) * 0.25 * f) }
}

export function metaCumprida(tipo: TipoMeta, gm: number, gs: number): boolean {
  switch (tipo) {
    case 'vencer': return gm > gs
    case 'naoPerder': return gm >= gs
    case 'semSofrer': return gs === 0
    case 'marcar2': return gm >= 2
    case 'vencer2': return gm - gs >= 2
  }
}

function criarMes(jogo: Jogo, de: number): MetaMes | undefined {
  const total = jogo.epoca.totalJornadas
  if (de > total) return undefined
  const ate = Math.min(total, de + 3)
  let esp = 0
  for (let j = de; j <= ate; j++) {
    const p = minhaPartida(jogo, j)
    if (!p) continue
    const emCasa = p.casaId === jogo.clubeId
    esp += pontosEsperados(forcaClube(jogo.mundo, jogo.clubeId), forcaClube(jogo.mundo, emCasa ? p.foraId : p.casaId), emCasa)
  }
  // Um pouco acima do esperado, para puxar.
  const alvo = Math.max(2, Math.min(3 * (ate - de + 1), Math.round(esp + 1)))
  return { ano: jogo.epoca.ano, de, ate, alvo, pontos: 0, xp: 60 + 10 * alvo, dinheiro: arred(escala(jogo) * (0.6 + alvo / 10)) }
}

// --- Sequências ---------------------------------------------------------------------------------

const MARCOS: { serie: 'v' | 'inv' | 'limpas'; n: number; nome: string; fator: number }[] = [
  { serie: 'v', n: 3, nome: '3 vitórias seguidas', fator: 0.4 },
  { serie: 'v', n: 5, nome: '5 vitórias seguidas', fator: 0.8 },
  { serie: 'v', n: 8, nome: '8 vitórias seguidas', fator: 1.5 },
  { serie: 'v', n: 12, nome: '12 vitórias seguidas', fator: 2.5 },
  { serie: 'inv', n: 6, nome: '6 jogos sem perder', fator: 0.5 },
  { serie: 'inv', n: 10, nome: '10 jogos sem perder', fator: 1 },
  { serie: 'inv', n: 15, nome: '15 jogos sem perder', fator: 2 },
  { serie: 'limpas', n: 3, nome: '3 jogos sem sofrer', fator: 0.5 },
  { serie: 'limpas', n: 5, nome: '5 jogos sem sofrer', fator: 1.2 },
]

/** Próximo marco de cada série (para mostrar "falta 1 para..."). */
export function proximosMarcos(st: EstadoMetas): { nome: string; falta: number }[] {
  const out: { nome: string; falta: number }[] = []
  for (const s of ['v', 'inv', 'limpas'] as const) {
    const m = MARCOS.find((m) => m.serie === s && st.series[s] < m.n)
    if (m && st.series[s] > 0) out.push({ nome: m.nome, falta: m.n - st.series[s] })
  }
  return out
}

// --- Avanço -------------------------------------------------------------------------------------

function novaEpocaMetas(ano: number): EpocaMetas {
  return { ano, xp: 0, dinheiro: 0, metasOk: 0, metasTotal: 0, mesesOk: 0, mesesTotal: 0, melhorSerieV: 0, melhorInv: 0, melhorLimpas: 0 }
}

/**
 * Processa a última jornada jogada do campeonato (chamar depois de verificarConquistas).
 * Idempotente: a mesma jornada não conta duas vezes. Prepara a meta do próximo jogo.
 */
export function avancarMetas(jogo: Jogo): ResumoJornada | undefined {
  const st = estadoMetas(jogo)
  const { epoca, mundo } = jogo
  const meu = mundo.clubes[jogo.clubeId]
  const jornada = epoca.jornada - 1
  const chave = `${epoca.ano}:${jornada}`
  let resumo: ResumoJornada | undefined
  const p = jornada >= 1 ? minhaPartida(jogo, jornada) : undefined
  if (p?.jogada && st.feito !== chave) {
    st.feito = chave
    st.avisoCarta = undefined
    if (!st.epoca || st.epoca.ano !== epoca.ano) st.epoca = novaEpocaMetas(epoca.ano)
    const ep = st.epoca
    const emCasa = p.casaId === jogo.clubeId
    const [gm, gs] = emCasa ? p.golos : [p.golos[1], p.golos[0]]
    const adv = mundo.clubes[emCasa ? p.foraId : p.casaId]
    const linhas: LinhaGanho[] = []
    const res = gm > gs ? 'Vitória' : gm === gs ? 'Empate' : 'Derrota'
    linhas.push({ tipo: 'jogo', texto: `${res} ${gm}-${gs} ${emCasa ? 'com o' : 'no'} ${adv?.nome ?? '?'}`, xp: (gm > gs ? 30 : gm === gs ? 12 : 4) + Math.min(3, gm) * 3 + (gs === 0 ? 8 : 0), dinheiro: 0 })

    // Meta da jornada.
    const meta = st.meta && st.meta.ano === epoca.ano && st.meta.jornada === jornada ? st.meta : undefined
    if (meta) {
      ep.metasTotal++
      if (metaCumprida(meta.tipo, gm, gs)) {
        ep.metasOk++
        linhas.push({ tipo: 'meta', texto: `Meta cumprida: ${TEXTO_META[meta.tipo].toLowerCase()}`, xp: meta.xp, dinheiro: meta.dinheiro })
      } else linhas.push({ tipo: 'meta', texto: `Meta falhada: ${TEXTO_META[meta.tipo].toLowerCase()}`, xp: 0, dinheiro: 0 })
    }

    // Meta do mês.
    if (!st.mes || st.mes.ano !== epoca.ano || jornada < st.mes.de || jornada > st.mes.ate) st.mes = criarMes(jogo, jornada)
    const mes = st.mes
    if (mes) {
      mes.pontos += gm > gs ? 3 : gm === gs ? 1 : 0
      if (jornada === mes.ate) {
        ep.mesesTotal++
        if (mes.pontos >= mes.alvo) {
          ep.mesesOk++
          darCarta(st, 'folga')
          linhas.push({ tipo: 'mes', texto: `Meta do mês: ${mes.pontos} pontos (alvo ${mes.alvo}) + carta de folga`, xp: mes.xp, dinheiro: mes.dinheiro })
          mudarMoral(jogo, jogo.clubeId, 2, 'Meta do mês cumprida')
        } else linhas.push({ tipo: 'mes', texto: `Meta do mês falhada: ${mes.pontos} de ${mes.alvo} pontos`, xp: 0, dinheiro: 0 })
        st.mes = criarMes(jogo, mes.ate + 1)
      }
    }

    // Sequências.
    const s = st.series
    s.v = gm > gs ? s.v + 1 : 0
    s.inv = gm >= gs ? s.inv + 1 : 0
    s.limpas = gs === 0 ? s.limpas + 1 : 0
    st.marcos = st.marcos.filter((k) => s[k.replace(/\d+$/, '') as 'v' | 'inv' | 'limpas'] >= Number(k.match(/\d+$/)?.[0] ?? 0))
    ep.melhorSerieV = Math.max(ep.melhorSerieV, s.v)
    ep.melhorInv = Math.max(ep.melhorInv, s.inv)
    ep.melhorLimpas = Math.max(ep.melhorLimpas, s.limpas)
    for (const m of MARCOS) {
      const k = `${m.serie}${m.n}`
      if (s[m.serie] >= m.n && !st.marcos.includes(k)) {
        st.marcos.push(k)
        if (m.fator >= 1.5) darCarta(st, 'treino')
        linhas.push({ tipo: 'serie', texto: `Prémio de série: ${m.nome}${m.fator >= 1.5 ? ' + carta de treino' : ''}`, xp: Math.round(40 * m.fator), dinheiro: arred(escala(jogo) * m.fator) })
        mudarMoral(jogo, jogo.clubeId, m.fator >= 1 ? 3 : 1, m.nome)
        if (m.fator >= 1) noticiaExtra(jogo, 'meu', `${meu.nome}: ${m.nome}!`, 'A equipa está embalada e a direção pagou um prémio ao plantel.')
      }
    }

    // Conquistas novas pagam (uma vez).
    const cq = estadoConquistas(jogo)
    for (const id of Object.keys(cq.feitas)) {
      if (st.conquistasPagas[id]) continue
      st.conquistasPagas[id] = true
      const c = CONQUISTAS.find((x) => x.id === id)
      const grande = GRANDES.has(id)
      linhas.push({ tipo: 'conquista', texto: `Conquista: ${c?.nome ?? id}`, xp: xpConquista(id), dinheiro: arred(escala(jogo) * (grande ? 2 : 0.8)) })
    }

    const xp = linhas.reduce((a, l) => a + l.xp, 0)
    const dinheiro = linhas.reduce((a, l) => a + l.dinheiro, 0)
    const antes = nivelMister(st.xp).nivel
    st.xp += xp
    meu.dinheiro += dinheiro
    ep.xp += xp
    ep.dinheiro += dinheiro
    const depois = nivelMister(st.xp)
    resumo = { ano: epoca.ano, jornada, resultado: `${gm}-${gs}`, linhas, xp, dinheiro, visto: false }
    if (depois.nivel > antes) {
      resumo.subiuNivel = depois.nivel
      // Cada nível dá um pouco de reputação ao mister (pesa nas propostas de clubes).
      const car = estadoCarreira(jogo as JogoComCarreira)
      car.reputacao = Math.min(100, car.reputacao + 1)
      darCarta(st, 'treino')
      linhas.push({ tipo: 'nivel', texto: `Subiste ao nível ${depois.nivel}: ${depois.titulo} (+1 reputação, carta de treino)`, xp: 0, dinheiro: 0 })
      noticiaExtra(jogo, 'meu', `Mister ${jogo.treinador} sobe ao nível ${depois.nivel}`, `Agora é ${depois.titulo}. A reputação no meio do futebol cresce.`)
    }
    st.ultimo = resumo
  }
  // Meta do próximo jogo (também no arranque da época, ou em carreiras gravadas a meio).
  if (epoca.jornada <= epoca.totalJornadas && (!st.meta || st.meta.ano !== epoca.ano || st.meta.jornada !== epoca.jornada)) {
    st.meta = criarMeta(jogo, epoca.jornada)
  }
  if (epoca.jornada <= epoca.totalJornadas && (!st.mes || st.mes.ano !== epoca.ano || epoca.jornada > st.mes.ate)) {
    st.mes = criarMes(jogo, epoca.jornada)
  }
  return resumo
}

/** Meta da jornada atual (cria-a se faltar). */
export function metaAtual(jogo: Jogo): MetaJornada | undefined {
  const st = estadoMetas(jogo)
  const { epoca } = jogo
  if (epoca.jornada > epoca.totalJornadas) return undefined
  if (!st.meta || st.meta.ano !== epoca.ano || st.meta.jornada !== epoca.jornada) st.meta = criarMeta(jogo, epoca.jornada)
  if (!st.mes || st.mes.ano !== epoca.ano || epoca.jornada > st.mes.ate || epoca.jornada < st.mes.de) st.mes = criarMes(jogo, epoca.jornada)
  return st.meta
}

// --- Cartas -------------------------------------------------------------------------------------

function darCarta(st: EstadoMetas, tipo: 'treino' | 'folga') {
  st.cartas ??= { treino: 0, folga: 0 }
  st.cartas[tipo]++
}

/** Jogadores do meu plantel que podem receber uma carta de treino agora. */
export function podeTreinar(jogo: Jogo): number[] {
  const st = estadoMetas(jogo)
  return Object.values(jogo.mundo.jogadores)
    .filter((j) => j.clubeId === jogo.clubeId && !j.cedido && j.forca < Math.min(99, j.potencial) && st.treinados?.[j.id] !== jogo.epoca.ano)
    .sort((a, b) => (b.potencial - b.forca) - (a.potencial - a.forca) || b.forca - a.forca)
    .map((j) => j.id)
}

/** Sessão de treino individual: +1 de força (até ao potencial), uma vez por época por jogador. */
export function usarCartaTreino(jogo: Jogo, jogadorId: number): string | null {
  const st = estadoMetas(jogo)
  if (!st.cartas?.treino) return 'Não tens cartas de treino.'
  if (!podeTreinar(jogo).includes(jogadorId)) return 'Este jogador não pode receber a carta agora.'
  const j = jogo.mundo.jogadores[jogadorId]
  j.forca += 1
  st.cartas.treino--
  ;(st.treinados ??= {})[jogadorId] = jogo.epoca.ano
  st.avisoCarta = `${j.curto} treinou à parte: força ${j.forca}.`
  return null
}

/** Folga ao plantel: a moral sobe. */
export function usarCartaFolga(jogo: Jogo): string | null {
  const st = estadoMetas(jogo)
  if (!st.cartas?.folga) return 'Não tens cartas de folga.'
  st.cartas.folga--
  mudarMoral(jogo, jogo.clubeId, 5, 'Folga dada pelo mister')
  st.avisoCarta = 'Dia de folga: o plantel agradece e a moral sobe.'
  return null
}
