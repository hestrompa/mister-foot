// Grandes torneios de seleções: Europeu (verões de anos múltiplos de 4) e Mundial (dois anos depois).
// Convocatória de 23 anunciada perto do fim da época, torneio de 16 seleções no fim da época (4 grupos, quartos,
// meias e final), com marcadores dos jogadores do mundo. Os convocados do meu clube ganham moral e valor, mas
// começam a época seguinte mais cansados (e às vezes lesionados). Determinístico.
import { createRng, type Rng } from './rng'
import { mistura } from './staff'
import { anotar, mudarMoralJogador } from './balneario'
import { definirFadiga, fadigaDe, sortearLesao } from './lesoes'
import { escolherConvocados, estadoSelecao, type JogoComSelecao } from './selecao'
import type { Jogador, Posicao } from './types'
import type { Escalacao } from './partida'

export type TipoTorneio = 'Europeu' | 'Mundial'

/** Seleções e o peso de cada uma (0 a 1). Os códigos com jogadores no mundo usam os jogadores reais. */
export const SELECOES: Record<string, { nome: string; peso: number }> = {
  PT: { nome: 'Portugal', peso: 0.88 }, ES: { nome: 'Espanha', peso: 0.93 }, FR: { nome: 'França', peso: 0.95 },
  DE: { nome: 'Alemanha', peso: 0.88 }, EN: { nome: 'Inglaterra', peso: 0.9 }, IT: { nome: 'Itália', peso: 0.86 },
  NL: { nome: 'Países Baixos', peso: 0.82 }, BE: { nome: 'Bélgica', peso: 0.78 }, HR: { nome: 'Croácia', peso: 0.78 },
  DK: { nome: 'Dinamarca', peso: 0.72 }, CH: { nome: 'Suíça', peso: 0.7 }, AT: { nome: 'Áustria', peso: 0.68 },
  PL: { nome: 'Polónia', peso: 0.64 }, RS: { nome: 'Sérvia', peso: 0.64 }, TR: { nome: 'Turquia', peso: 0.67 },
  SC: { nome: 'Escócia', peso: 0.58 }, BR: { nome: 'Brasil', peso: 0.95 }, AR: { nome: 'Argentina', peso: 0.95 },
  UY: { nome: 'Uruguai', peso: 0.76 }, MA: { nome: 'Marrocos', peso: 0.75 }, JP: { nome: 'Japão', peso: 0.7 },
  US: { nome: 'Estados Unidos', peso: 0.68 }, MX: { nome: 'México', peso: 0.68 }, SN: { nome: 'Senegal', peso: 0.7 },
}

const PARTICIPANTES: Record<TipoTorneio, string[]> = {
  Europeu: ['PT', 'ES', 'FR', 'DE', 'EN', 'IT', 'NL', 'BE', 'HR', 'DK', 'CH', 'AT', 'PL', 'RS', 'TR', 'SC'],
  Mundial: ['PT', 'BR', 'AR', 'FR', 'ES', 'DE', 'EN', 'IT', 'NL', 'UY', 'HR', 'MA', 'JP', 'US', 'MX', 'SN'],
}

const VAGAS: Record<Posicao, number> = { GR: 3, DEF: 8, MED: 7, AV: 5 }

export interface JogoTorneio {
  fase: string
  a: string
  b: string
  golos: [number, number]
  penaltis?: [number, number]
  /** Ids dos marcadores (só jogadores do mundo). */
  marcadores: number[]
}

export interface Torneio {
  tipo: TipoTorneio
  /** Ano do verão (época 2027/28 -> 2028). */
  ano: number
  /** Época (epoca.ano) em que foi jogado. */
  epoca: number
  /** Convocados de Portugal e dos outros países com jogadores no mundo. */
  convocados: Record<string, number[]>
  grupos: string[][]
  jogos: JogoTorneio[]
  /** Até onde chegou cada seleção (texto). */
  fase: Record<string, string>
  campeao?: string
  /** Melhor marcador e melhor jogador (ids). */
  goleador?: { id: number; golos: number }
  melhor?: number
  jogado: boolean
  /** Regresso dos convocados (cansaço e lesões) já aplicado na época seguinte. */
  regresso?: boolean
  /** Ronda seguinte (0 a 6) depois do sorteio; o estado do gerador e as forças, para continuar entre gravações. */
  ronda?: number
  rng?: number
  forcas?: Record<string, number>
  /** Portugal com o mister no banco: o onze escolhido e quem falha o próximo jogo (expulsos e lesionados). */
  escalacao?: Escalacao
  baixas?: number[]
  /** O mister preferiu simular o resto do torneio. */
  simular?: boolean
}

export type JogoComTorneios = JogoComSelecao & { torneios?: Torneio[] }

/** Torneio no verão a seguir à época `ano` (que acaba em ano+1), ou null. */
export function torneioDoVerao(anoEpoca: number): TipoTorneio | null {
  const v = anoEpoca + 1
  return v % 4 === 0 ? 'Europeu' : v % 4 === 2 ? 'Mundial' : null
}

export function nomeSelecao(cod: string): string {
  return SELECOES[cod]?.nome ?? cod
}

/** Jornada em que sai a convocatória (4 antes do fim). */
export function jornadaConvocatoria(total: number): number {
  return Math.max(1, total - 4)
}

function torneios(jogo: JogoComTorneios): Torneio[] {
  jogo.torneios ??= []
  return jogo.torneios
}

/** O torneio desta época (convocado ou jogado), se houver. */
export function torneioAtual(jogo: JogoComTorneios): Torneio | undefined {
  return torneios(jogo).find((t) => t.epoca === jogo.epoca.ano)
}

export function ultimoTorneio(jogo: JogoComTorneios): Torneio | undefined {
  const l = torneios(jogo)
  return l[l.length - 1]
}

/** Quantos jogadores de cada nacionalidade há no mundo (com clube). */
function contarNacionalidades(jogo: JogoComTorneios): Record<string, number> {
  const n: Record<string, number> = {}
  for (const j of Object.values(jogo.mundo.jogadores)) if (j.clubeId && jogo.mundo.clubes[j.clubeId]) n[j.nacionalidade] = (n[j.nacionalidade] ?? 0) + 1
  return n
}

function convocar(jogo: JogoComTorneios, t: Torneio) {
  const n = contarNacionalidades(jogo)
  t.convocados = {}
  for (const cod of PARTICIPANTES[t.tipo]) {
    if (cod !== 'PT' && (n[cod] ?? 0) < 30) continue
    t.convocados[cod] = escolherConvocados(jogo, cod, VAGAS)
  }
}

/**
 * Chamar depois de cada jornada (idempotente): na jornada da convocatória de um ano de torneio, anuncia os 23.
 * Devolve o torneio quando acabou de convocar.
 */
export function avancarTorneio(jogo: JogoComTorneios): Torneio | null {
  const tipo = torneioDoVerao(jogo.epoca.ano)
  if (!tipo || torneioAtual(jogo)) return null
  if (jogo.epoca.jornada - 1 < jornadaConvocatoria(jogo.epoca.totalJornadas)) return null
  const t: Torneio = { tipo, ano: jogo.epoca.ano + 1, epoca: jogo.epoca.ano, convocados: {}, grupos: [], jogos: [], fase: {}, jogado: false }
  convocar(jogo, t)
  torneios(jogo).push(t)
  if (torneios(jogo).length > 8) torneios(jogo).splice(0, torneios(jogo).length - 8)
  // Moral: os meus convocados ficam felizes; os portugueses do meu plantel que ficaram à porta, nem por isso.
  const { mundo } = jogo
  const todos = new Set(Object.values(t.convocados).flat())
  const pt = t.convocados.PT ?? []
  const fora = new Set(escolherConvocados(jogo, 'PT', { GR: 4, DEF: 10, MED: 9, AV: 7 }).filter((id) => !pt.includes(id)))
  for (const id of mundo.clubes[jogo.clubeId].plantel) {
    const j = mundo.jogadores[id]
    if (!j) continue
    if (todos.has(id)) mudarMoralJogador(jogo, id, 8, `${j.curto} foi convocado para o ${tipo} pela seleção ${j.nacionalidade === 'PT' ? 'de Portugal' : `de ${nomeSelecao(j.nacionalidade)}`}!`)
    else if (fora.has(id)) mudarMoralJogador(jogo, id, -5, `${j.curto} ficou à porta da convocatória para o ${tipo}.`)
  }
  return t
}

/** Força de uma seleção: o onze dos convocados (se houver jogadores no mundo), ou o peso relativo à força de Portugal. */
function forcas(jogo: JogoComTorneios, t: Torneio): Record<string, number> {
  const { mundo } = jogo
  const onze = (ids: number[]) => {
    const js = ids.map((id) => mundo.jogadores[id]).filter(Boolean) as Jogador[]
    const por = (p: Posicao, k: number) => js.filter((j) => j.posicao === p).sort((a, b) => b.forca - a.forca).slice(0, k)
    const o = [...por('GR', 1), ...por('DEF', 4), ...por('MED', 4), ...por('AV', 2)]
    return o.length ? o.reduce((s, j) => s + j.forca, 0) / o.length : 60
  }
  const pt = onze(t.convocados.PT ?? [])
  // Referência: a força de Portugal em jogadores do mundo corresponde ao peso de Portugal na tabela.
  const escala = (cod: string) => pt + ((SELECOES[cod]?.peso ?? 0.6) - SELECOES.PT.peso) * 30
  const out: Record<string, number> = {}
  for (const cod of PARTICIPANTES[t.tipo]) {
    const ids = t.convocados[cod]
    // Seleções com jogadores no mundo: metade real, metade pela tabela (os campeonatos não têm todos os craques).
    out[cod] = cod === 'PT' ? pt : ids?.length ? (onze(ids) + escala(cod)) / 2 : escala(cod)
  }
  return out
}

function poisson(rng: Rng, l: number): number {
  const L = Math.exp(-l)
  let k = 0, p = 1
  do { k++; p *= rng.next() } while (p > L && k < 12)
  return k - 1
}

function marcador(jogo: JogoComTorneios, ids: number[] | undefined, rng: Rng): number | undefined {
  if (!ids?.length) return undefined
  const js = ids.map((id) => jogo.mundo.jogadores[id]).filter((j) => j && j.posicao !== 'GR') as Jogador[]
  const peso = (j: Jogador) => ({ AV: 3, MED: 1.4, DEF: 0.45, GR: 0 })[j.posicao] * Math.pow(j.forca / 70, 3)
  let r = rng.next() * js.reduce((s, j) => s + peso(j), 0)
  for (const j of js) if ((r -= peso(j)) <= 0) return j.id
  return js[js.length - 1]?.id
}

function jogar(jogo: JogoComTorneios, t: Torneio, f: Record<string, number>, rng: Rng, fase: string, a: string, b: string, eliminar: boolean): JogoTorneio {
  const l = (x: number, y: number) => Math.min(3.2, 1.25 * Math.pow((x + 1) / (y + 1), 4))
  const golos: [number, number] = [poisson(rng, l(f[a], f[b])), poisson(rng, l(f[b], f[a]))]
  const marcadores: number[] = []
  for (let k = 0; k < golos[0]; k++) { const m = marcador(jogo, t.convocados[a], rng); if (m !== undefined) marcadores.push(m) }
  for (let k = 0; k < golos[1]; k++) { const m = marcador(jogo, t.convocados[b], rng); if (m !== undefined) marcadores.push(m) }
  const out: JogoTorneio = { fase, a, b, golos, marcadores }
  if (eliminar && golos[0] === golos[1]) {
    // Penáltis: quase moeda ao ar, com um pouco de vantagem para a mais forte.
    const pa = rng.chance(0.5 + Math.max(-0.1, Math.min(0.1, (f[a] - f[b]) / 40)))
    out.penaltis = pa ? [rng.int(4, 5), rng.int(2, 3)] : [rng.int(2, 3), rng.int(4, 5)]
  }
  t.jogos.push(out)
  return out
}

function vencedor(x: JogoTorneio): string {
  if (x.golos[0] !== x.golos[1]) return x.golos[0] > x.golos[1] ? x.a : x.b
  return (x.penaltis?.[0] ?? 0) > (x.penaltis?.[1] ?? 0) ? x.a : x.b
}

/** Classificação de um grupo: [seleção, pontos, diferença, marcados]. */
export function tabelaGrupo(t: Torneio, g: number): [string, number, number, number][] {
  const fase = `Grupo ${'ABCD'[g]}`
  const l = new Map(t.grupos[g].map((c) => [c, [c, 0, 0, 0] as [string, number, number, number]]))
  for (const x of t.jogos.filter((y) => y.fase === fase)) {
    const [ga, gb] = x.golos
    const a = l.get(x.a)!, b = l.get(x.b)!
    a[2] += ga - gb; a[3] += ga; b[2] += gb - ga; b[3] += gb
    if (ga > gb) a[1] += 3; else if (gb > ga) b[1] += 3; else { a[1]++; b[1]++ }
  }
  return [...l.values()].sort((x, y) => y[1] - x[1] || y[2] - x[2] || y[3] - x[3] || x[0].localeCompare(y[0]))
}

/** Rondas do torneio: 3 jornadas de grupos, quartos, meias e final. */
export const RONDAS_TORNEIO = ['1.ª jornada', '2.ª jornada', '3.ª jornada', 'Quartos de final', 'Meias-finais', 'Final'] as const
const PARES_GRUPO: [number, number][] = [[0, 1], [2, 3], [0, 2], [3, 1], [3, 0], [1, 2]]

/** Sorteio e forças (idempotente). Os lesionados no fim da época dão lugar ao seguinte da lista. */
export function prepararTorneio(jogo: JogoComTorneios): Torneio | null {
  const tipo = torneioDoVerao(jogo.epoca.ano)
  if (!tipo) return null
  let t = torneioAtual(jogo)
  if (!t) {
    t = { tipo, ano: jogo.epoca.ano + 1, epoca: jogo.epoca.ano, convocados: {}, grupos: [], jogos: [], fase: {}, jogado: false }
    convocar(jogo, t)
    torneios(jogo).push(t)
  }
  if (t.jogado || t.grupos.length) return t
  const { mundo } = jogo
  for (const cod of Object.keys(t.convocados)) {
    if (t.convocados[cod].some((id) => jogo.epoca.indisponiveis[id]?.motivo === 'lesao' || !mundo.jogadores[id]?.clubeId)) {
      t.convocados[cod] = escolherConvocados(jogo, cod, VAGAS)
    }
  }
  const rng = createRng(mistura(mundo.semente, t.ano, 0x70e0))
  const f = forcas(jogo, t)
  // Sorteio: 4 potes pela força.
  const ord = PARTICIPANTES[tipo].slice().sort((a, b) => f[b] - f[a] || a.localeCompare(b))
  const potes = [0, 1, 2, 3].map((p) => rng.shuffle(ord.slice(p * 4, p * 4 + 4)))
  t.grupos = [0, 1, 2, 3].map((g) => potes.map((p) => p[g]))
  t.forcas = f
  t.ronda = 0
  t.rng = rng.state()
  return t
}

/** Os jogos [fase, a, b] da ronda atual (vazio quando o torneio acabou). */
export function jogosDaRonda(t: Torneio): [string, string, string][] {
  const r = t.ronda ?? 0
  if (r < 3) return t.grupos.flatMap((gr, g) => PARES_GRUPO.slice(r * 2, r * 2 + 2).map(([i, k]) => [`Grupo ${'ABCD'[g]}`, gr[i], gr[k]] as [string, string, string]))
  if (r === 3) {
    const tabs = t.grupos.map((_, g) => tabelaGrupo(t, g))
    // Quartos: 1.º A x 2.º B, 1.º C x 2.º D, 1.º B x 2.º A, 1.º D x 2.º C.
    return [[tabs[0][0][0], tabs[1][1][0]], [tabs[2][0][0], tabs[3][1][0]], [tabs[1][0][0], tabs[0][1][0]], [tabs[3][0][0], tabs[2][1][0]]]
      .map(([a, b]) => ['Quartos de final', a, b])
  }
  const anterior = r === 4 ? 'Quartos de final' : r === 5 ? 'Meias-finais' : ''
  const v = t.jogos.filter((x) => x.fase === anterior).map(vencedor)
  if (r === 4) return [['Meias-finais', v[0], v[1]], ['Meias-finais', v[2], v[3]]]
  if (r === 5) return [['Final', v[0], v[1]]]
  return []
}

/** Portugal ainda joga nesta ronda. */
export function jogoDePortugal(t: Torneio): [string, string, string] | undefined {
  return t.jogado ? undefined : jogosDaRonda(t).find(([, a, b]) => a === 'PT' || b === 'PT')
}

/**
 * Joga a ronda atual. Os jogos `vivos` (jogados ao vivo, com o mesmo a/b) entram como vieram; os outros simulam-se.
 * Atualiza até onde chegou cada seleção. Devolve os jogos da ronda.
 */
export function jogarRondaTorneio(jogo: JogoComTorneios, vivos: JogoTorneio[] = []): JogoTorneio[] {
  const t = torneioAtual(jogo)
  if (!t || t.jogado || !t.grupos.length) return []
  const r = t.ronda ?? 0
  const lista = jogosDaRonda(t)
  if (!lista.length) return []
  const f = t.forcas ?? forcas(jogo, t)
  const rng = createRng(t.rng ?? mistura(jogo.mundo.semente, t.ano, 0x70e0))
  const out: JogoTorneio[] = []
  for (const [fase, a, b] of lista) {
    const v = vivos.find((x) => x.a === a && x.b === b)
    if (v) { const x = { ...v, fase }; t.jogos.push(x); out.push(x) } else out.push(jogar(jogo, t, f, rng, fase, a, b, r >= 3))
  }
  if (r === 2) for (const g of t.grupos.keys()) for (const [cod] of tabelaGrupo(t, g).slice(2)) t.fase[cod] = 'fase de grupos'
  if (r >= 3) {
    const nome = r === 3 ? 'quartos de final' : r === 4 ? 'meias-finais' : 'final'
    for (const x of out) { const v = vencedor(x); t.fase[v === x.a ? x.b : x.a] = nome }
    if (r === 5) { t.campeao = vencedor(out[0]); t.fase[t.campeao] = 'campeão' }
  }
  t.ronda = r + 1
  t.rng = rng.state()
  return out
}

/**
 * Joga o torneio no fim da época (antes de fecharEpoca: os planteis e lesões ainda são os da época).
 * Continua de onde ficou (rondas jogadas ao vivo). Devolve notícias (título e texto) ou nada se não houver torneio.
 */
export function jogarTorneio(jogo: JogoComTorneios): { titulo: string; texto: string }[] {
  const t = prepararTorneio(jogo)
  if (!t || t.jogado) return []
  let guarda = 0
  while ((t.ronda ?? 0) < RONDAS_TORNEIO.length && guarda++ < 10) jogarRondaTorneio(jogo)
  return fecharTorneio(jogo, t)
}

/** Fim do torneio: melhor marcador, melhor jogador, efeitos nos jogadores e notícias. */
function fecharTorneio(jogo: JogoComTorneios, t: Torneio): { titulo: string; texto: string }[] {
  const { mundo } = jogo
  t.jogado = true
  const final = t.jogos.find((x) => x.fase === 'Final')!
  t.campeao ??= vencedor(final)

  // Marcadores e melhor jogador (golos, depois a força, de quem chegou mais longe).
  const golos = new Map<number, number>()
  for (const x of t.jogos) for (const id of x.marcadores) if (mundo.jogadores[id]) golos.set(id, (golos.get(id) ?? 0) + 1)
  const ordem = [...golos.entries()].sort((a, b) => b[1] - a[1] || (mundo.jogadores[b[0]]?.forca ?? 0) - (mundo.jogadores[a[0]]?.forca ?? 0) || a[0] - b[0])
  if (ordem.length) t.goleador = { id: ordem[0][0], golos: ordem[0][1] }
  const campeoes = t.convocados[t.campeao] ?? []
  const mvp = campeoes.map((id) => mundo.jogadores[id]).filter(Boolean).sort((a, b) => (golos.get(b.id) ?? 0) * 3 + b.forca - ((golos.get(a.id) ?? 0) * 3 + a.forca) || a.id - b.id)[0]
  t.melhor = mvp?.id

  // Efeitos nos jogadores: moral, valor das figuras e uma nota no balneário para os meus.
  const fases = ['fase de grupos', 'quartos de final', 'meias-finais', 'final', 'campeão']
  for (const [cod, ids] of Object.entries(t.convocados)) {
    const longe = fases.indexOf(t.fase[cod] ?? 'fase de grupos')
    for (const id of ids) {
      const j = mundo.jogadores[id]
      if (!j) continue
      const g = golos.get(id) ?? 0
      if (id === t.melhor || id === t.goleador?.id) j.valor = Math.round(j.valor * 1.25)
      else if (g >= 2 || longe >= 3) j.valor = Math.round(j.valor * 1.1)
      if (j.clubeId === jogo.clubeId) {
        const sel = cod === 'PT' ? 'Portugal' : nomeSelecao(cod)
        const txt = t.fase[cod] === 'campeão' ? `${j.curto} é campeão ${t.tipo === 'Mundial' ? 'do mundo' : 'da Europa'} com ${sel}!` : `${j.curto} voltou do ${t.tipo} (${sel} saiu nos ${t.fase[cod] ?? 'grupos'})${g ? ` com ${g} golo${g > 1 ? 's' : ''}` : ''}.`
        mudarMoralJogador(jogo, id, t.fase[cod] === 'campeão' ? 15 : longe >= 2 ? 6 : 2, txt)
      }
    }
  }
  if (estadoSelecao(jogo)) { for (const id of t.convocados.PT ?? []) estadoSelecao(jogo).internacional[id] = (estadoSelecao(jogo).internacional[id] ?? 0) + t.jogos.filter((x) => x.a === 'PT' || x.b === 'PT').length }

  const out: { titulo: string; texto: string }[] = []
  const nomeT = `${t.tipo} ${t.ano}`
  const pt = t.fase.PT
  out.push({
    titulo: t.campeao === 'PT' ? `Portugal é campeão ${t.tipo === 'Mundial' ? 'do mundo' : 'da Europa'}!` : `${nomeT}: ${nomeSelecao(t.campeao)} é campeã`,
    texto: `${nomeSelecao(t.campeao)} venceu a final contra ${nomeSelecao(t.campeao === final.a ? final.b : final.a)} (${final.golos[0]}-${final.golos[1]}${final.penaltis ? `, ${final.penaltis[0]}-${final.penaltis[1]} nos penáltis` : ''}). ${pt && pt !== 'campeão' ? `Portugal ficou pelos ${pt}.` : ''}${t.goleador ? ` Melhor marcador: ${mundo.jogadores[t.goleador.id]?.nome ?? '?'} (${t.goleador.golos} golos).` : ''}`,
  })
  const meus = Object.values(t.convocados).flat().filter((id) => mundo.jogadores[id]?.clubeId === jogo.clubeId)
  if (meus.length) {
    const comGolos = meus.filter((id) => golos.get(id)).map((id) => `${mundo.jogadores[id].curto} (${golos.get(id)})`)
    out.push({ titulo: `${meus.length} jogador${meus.length > 1 ? 'es' : ''} do clube no ${nomeT}`, texto: `${comGolos.length ? `Marcaram: ${comGolos.join(', ')}. ` : ''}Voltam com a moral em alta, mas vão começar a pré-época mais cansados.` })
  }
  if (t.melhor && mundo.jogadores[t.melhor]?.clubeId === jogo.clubeId) anotar(jogo, `${mundo.jogadores[t.melhor].curto} foi o melhor jogador do ${nomeT}!`, 'bom', t.melhor)
  return out
}

/** Começo da época seguinte: quem foi ao torneio chega cansado e alguns chegam lesionados (chamar depois de novaEpoca). */
export function regressoTorneio(jogo: JogoComTorneios): void {
  const t = ultimoTorneio(jogo)
  if (!t || !t.jogado || t.regresso || t.epoca !== jogo.epoca.ano - 1) return
  t.regresso = true
  const rng = createRng(mistura(jogo.mundo.semente, t.ano, 0x70e1))
  const fases = ['fase de grupos', 'quartos de final', 'meias-finais', 'final', 'campeão']
  for (const [cod, ids] of Object.entries(t.convocados)) {
    const longe = Math.max(0, fases.indexOf(t.fase[cod] ?? 'fase de grupos'))
    for (const id of ids) {
      const j = jogo.mundo.jogadores[id]
      if (!j || !j.clubeId) continue
      definirFadiga(j, Math.max(fadigaDe(j), 20 + longe * 6))
      if (rng.chance(0.04)) {
        const les = sortearLesao(rng, j)
        jogo.epoca.indisponiveis[id] = { jogos: les.jogos, motivo: 'lesao', tipo: les.tipo.id, total: les.jogos }
        if (j.clubeId === jogo.clubeId) anotar(jogo, `${j.curto} volta do ${t.tipo} lesionado: ${les.tipo.nome.toLowerCase()} (${les.jogos} ${les.jogos === 1 ? 'jogo' : 'jogos'}).`, 'mau', id)
      }
    }
  }
}
