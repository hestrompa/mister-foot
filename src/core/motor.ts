// Motor de jogo minuto a minuto. Estatístico (sem física de bola), ao estilo dos clássicos:
// o meio-campo decide a posse e quantas jogadas cada equipa tem; ataque contra defesa decide
// a qualidade das oportunidades; rematador contra guarda-redes decide a defesa.
import { leiturasDoMinuto } from './leitura'
import { createRng, type Rng } from './rng'
import { doNome, paraNome } from './artigos'
import type { Jogador, Mundo, Posicao } from './types'
import { contagem, desvioDoLugar, larguraRelativa, moverJogador, papelNaFormacao, textoMovimento, type Ponto } from './posicoes'
import type { Escalacao, EstatJogo, EventoJogo, Formacao, Lado, Lance, Partida, Postura } from './partida'
import { fatorMoral } from './balneario'
import { BOLAS_CONTRA, BOLAS_FAVOR, MEIO_TATICA, sessaoDe } from './sessao'
import { fadigaDe, fatorFisico, riscoLesao, sortearLesao } from './lesoes'
import { fatorFaltaPers, personalidadeDe } from './personalidade'
import { atributo, fatores, notaNaPosicao, type FatoresMotor } from './atributos'
import { fatorForaDaPosicao } from './polivalencia'
import { EFEITO_INSTRUCAO, fatorMarcado, NOME_ESTILO, TEXTO_ESTILO, type Estilo, type Instrucao, type LinhaDefensiva, type Marcacao, type PlanoJogo } from './plano'
import { condicoesDe, direcaoVento, efeitosDe, ladoComVento, NOME_RELVADO, VENTO_CONTRA, VENTO_FAVOR, type Condicoes } from './condicoes'
import { calcularNotas, contarCartao, contarDesarme, contarPerda, contarRemate, descontarGolo, novaConta, type ContaJogo, type Contas } from './notas'
import { fatorErro, pedidosIniciais, revisavelPor, sortearRevisao, temVar, textoGoloAnulado, textoGoloValidado, verificacaoVisivel, type Revisao } from './var'

/** Estado interno de um jogo a decorrer. Serializável (sem funções). */
export interface EstadoJogo {
  partida: Partida
  minuto: number
  escalacoes: Record<Lado, Escalacao>
  /** Substituições feitas por lado (máximo 5). */
  subs: Record<Lado, number>
  /** Jogadores expulsos ou lesionados que saíram (não podem voltar). */
  fora: number[]
  /** Estado do gerador de números, para continuar de forma determinística. */
  rng: number
  [extra: string]: unknown
}

/** Campos internos extra guardados em EstadoJogo. */
interface Extra {
  /** Lados em que o motor substitui sozinho os lesionados (equipas da IA). A UI põe false no lado do jogador. */
  autoSub: Record<Lado, boolean>
  expulsos: number[]
  /** Lesionados no jogo (também estão em `fora`); podem ser substituídos. */
  lesionados: number[]
  amarelosJogo: Record<number, number>
  /** Titulares iniciais (para o cansaço). */
  iniciais: number[]
  /** Soma das quotas de posse da casa por minuto. */
  posseAcum: number
  /** Último minuto do jogo (90 + descontos), decidido ao minuto 90. */
  fimMinuto: number
  /** Quem teve a bola no último minuto jogado (para o campo 2D ao vivo). */
  posseMinuto?: Lado
  /** Remate sem perigo do último minuto e canto sem remate (só para o 2D encenar; não decide nada). */
  remateMinuto?: { lado: Lado; lance: Lance }
  cantoMinuto?: Lado
  /** Contas de cada jogador para a nota (ver notas.ts). Gravações antigas não têm: começam vazias. */
  contas?: Contas
  /** Gerador próprio da nota (desarmes, perdas, erros): não mexe no gerador do jogo. */
  rngNota?: number
  /** Árbitro e tempo (jogos gravados antes não têm: neutro). */
  condicoes?: Condicoes
  /** Ordem rápida de cada lado: queimar tempo ou tudo ao ataque (abafar). */
  ordem?: Partial<Record<Lado, Ordem>>
  /** Minutos de tempo queimado (o árbitro dá mais descontos). */
  queimados?: number
  /** Lado a quem o árbitro deu penálti neste minuto (para o mister escolher quem bate). */
  penaltiMinuto?: Lado
  /** Quem bate o próximo penálti, escolhido no momento (passa à frente do batedor do plano). Gasta-se no penálti. */
  batedorPenalti?: number
  /** Perigo sem remate do último minuto (corte, fora de jogo, pressão...): só relato e 2D, não decide nada. */
  perigoMinuto?: Perigo
  /** Esquema do canto do último minuto (para o 2D encenar a jogada ensaiada). */
  cantoEsquema?: Lance['esquema']
  /** Equipa que acabou de sofrer e carrega à procura da resposta, até ao minuto `ate`. */
  reacao?: { lado: Lado; ate: number }
  /** Energia (0 a 100) de cada jogador que já entrou em campo. Gravações antigas não têm: começa cheia. */
  energia?: Record<number, number>
  /** Quem já foi dado como esgotado no relato (uma vez por jogador). */
  esgotados?: { id: number; lado: Lado }[]
  /** Trocas da IA por cansaço, por lado (casa, fora). */
  trocasCansaco?: [number, number]
  /** Passes acumulados (casa, fora), com frações: dependem da posse, do estilo e do passe. */
  passesAcum?: [number, number]
  /** Bolas longas que acabaram em cabeceamento (jogo direto), por lado. */
  cabecas?: [number, number]
  /**
   * Ímpeto do jogo (-1 a 1, positivo = casa por cima). Cada remate e cada canto puxam quem os fez para cima
   * e o ímpeto esquece-se depressa: o jogo tem períodos de domínio que nascem dos próprios lances.
   */
  impeto?: number
  /** Canto ganho no minuto anterior, por bater (é batido no minuto seguinte). */
  cantoPendente?: Lado
  /** Lado que o relato já deu como estando por cima (para não repetir). */
  porCima?: Lado
  /** Recargas (bola que sobra de uma defesa ou do poste), por lado. */
  recargas?: [number, number]
  /** Livre ganho perto da área no minuto anterior, por bater: frontal (remate direto ou cruzamento) ou lateral (cruzamento). */
  livrePendente?: { lado: Lado; zona: 'frontal' | 'lateral'; faltosoId: number; sofreuId: number; corredor: -1 | 0 | 1 }
  /** Jogo com VAR (jogos gravados antes não têm: sem VAR). */
  var?: boolean
  /** Gerador do VAR e dos pedidos de revisão: à parte do jogo. */
  rngVar?: number
  /** Pedidos de revisão que cada treinador ainda tem (casa, fora). */
  pedidos?: [number, number]
  /** Penálti dado depois de um pedido de revisão: bate-se no minuto seguinte. */
  penaltiPendente?: Lado
  /** Faltas assinaladas com frações (casa, fora): jogos gravados antes desta versão (já não se usa). */
  faltasAcum?: [number, number]
  /** Revisões do VAR e pedidos (cada uma dá desconto). */
  revisoes?: number
  /** Território: onde está a bola (-1 junto à baliza da casa, 1 junto à baliza de fora). */
  terreno?: number
  /** A bola está parada (pontapé de baliza ou saída depois de um remate): o próximo minuto não é transição. */
  terrenoParado?: boolean
  /** Últimos minutos: [quem atacou, terreno x100 (casa), remate, contra-ataque, bola roubada alta, remate pelo ar] (lado 0/1, -1 = nada). */
  janela?: number[][]
  /** Duelo do meio-campo no último minuto (força do meio da casa / da de fora). */
  meioCasa?: number
  /** Leituras do jogo já feitas por lado (o adjunto não repete; a IA muda no máximo duas vezes). */
  leituras?: Partial<Record<Lado, string[]>>
  /** Até onde chegou a bola no último minuto (como `terreno`), para o 2D. */
  terrenoVisto?: number
  /** Minutos com a bola no meio-campo de fora, no da casa, e no meio. */
  terrenoMin?: [number, number, number]
  /** Números para a análise pós-jogo ("Porque perdemos?"): só se observam, não decidem nada. Ver analise.ts. */
  analise?: AcumAnalise
}

/**
 * Acumulados do jogo para a análise pós-jogo, por parte (0 = 1.ª, 1 = 2.ª e prolongamento) e lado (0 casa, 1 fora).
 * Lidos por analise.ts. Não usam o gerador: o jogo é igual com ou sem eles.
 */
export interface AcumAnalise {
  /** Minutos jogados por parte. */
  min: [number, number]
  /** Soma da quota de posse da casa por parte. */
  posse: [number, number]
  /** Soma por minuto da força de meio-campo, ataque e defesa (casa, fora). */
  meio: [number, number]
  ataque: [number, number]
  defesa: [number, number]
  /** Golos esperados (soma das probabilidades de golo de cada remate): [casa 1.ª, fora 1.ª, casa 2.ª, fora 2.ª]. */
  xg: [number, number, number, number]
  /** Soma da energia média de quem está em campo a partir do minuto 61 (casa, fora) e quantos minutos. */
  energia: [number, number]
  nEnergia: number
}

/** Jogada de perigo que não acaba em remate. Gerada à parte (não mexe no gerador do jogo nem no resultado). */
export interface Perigo {
  lado: Lado
  tipo: 'corte' | 'desarme' | 'foradejogo' | 'gr' | 'pressao' | 'livre' | 'falta'
  atacanteId: number
  defensorId?: number
  /** Batedor do livre (bola parada ensaiada). */
  batedorId?: number
  esquema?: Lance['esquema']
  corredor: -1 | 0 | 1
  texto: string
}

/** Ordens rápidas a meio do jogo. */
export type Ordem = 'queimar' | 'abafar'


export const MAX_SUBS = 5
const LADOS: Lado[] = ['casa', 'fora']
/** Probabilidade base de uma jogada de ataque acabar em remate, por minuto. */
const TAXA_REMATE = 0.307
/** Probabilidade base de golo por remate numa jogada equilibrada. */
// (0.116 antes do VAR: ~4% dos golos eram irregulares e agora o VAR ou os pedidos de revisão anulam-nos.)
const CONVERSAO = 0.1205
/** Ímpeto: quanto fica de um minuto para o outro, o ruído por minuto, e o empurrão de cada remate e canto. */
const DECAI_IMPETO = 0.86
const RUIDO_IMPETO = 0.22
const IMPULSO_REMATE = 0.13
const IMPULSO_CANTO = 0.08
const PESO_IMPETO_POSSE = 0.45
const PESO_IMPETO_REMATE = 0.3
/** Cantos que dão remate (ajustado pelo físico na área). */
const P_CANTO_REMATE = 0.38
/** Bola que sobra de uma defesa / do poste, a defesa que chega antes, e a recarga. */
const P_SOBRA_DEFESA = 0.16
const P_SOBRA_POSTE = 0.4
const P_ALIVIO_RECARGA = 0.35
const CONVERSAO_RECARGA = 0.3
/** Faltas por equipa e por minuto (antes da marcação e de quem corre atrás da bola), e o que cada uma dá. */
const P_FALTA = 0.125
const P_CARTAO_FALTA = 0.13
const P_VERMELHO_FALTA = 0.0025
/** Falta de quem defende: à entrada da área (livre frontal) ou junto à área, de lado (livre para cruzar). */
const P_LIVRE_FRONTAL = 0.15
const P_LIVRE_LATERAL = 0.11
/** Livre cruzado que chega a uma cabeça; livre direto que bate na barreira (dividido pelo remate do batedor). */
const P_LIVRE_CABECA = 0.42
const P_BARREIRA = 0.3
/** Penálti: amarelo / vermelho para quem o faz (anula uma ocasião clara). */
const P_AMARELO_PENALTI = 0.3
const P_VERMELHO_PENALTI = 0.03
/** Falta tática a cortar um contra-ataque: sem ordem e com ordem do mister; amarelo quase sempre. */
const P_FALTA_TATICA = 0.1
const P_FALTA_TATICA_ORDEM = 0.3
const P_AMARELO_TATICA = 0.85
/** Passe nas costas numa jogada corrida (no contra-ataque é sempre). */
const P_PASSE_COSTAS = 0.3
/**
 * Linha defensiva de quem defende: contra-ataques e bolas nas costas sofridos, armadilha do fora de jogo,
 * quanto vale a bola nas costas que passa, remates de fora sofridos, livres perto da área, penáltis e meio-campo.
 */
export const LINHA: Record<LinhaDefensiva, { costas: number; foraJogo: number; isolado: number; longe: number; perigo: number; pen: number; meio: number }> = {
  alta: { costas: 1.3, foraJogo: 0.26, isolado: 1.3, longe: 0.9, perigo: 0.85, pen: 0.9, meio: 1.02 },
  media: { costas: 1, foraJogo: 0.12, isolado: 1, longe: 1, perigo: 1, pen: 1, meio: 1 },
  baixa: { costas: 0.55, foraJogo: 0.04, isolado: 0.85, longe: 1.2, perigo: 1.2, pen: 1.1, meio: 0.98 },
}
/** Território: quanto cada estilo leva a bola para a frente num minuto (antes do duelo do meio-campo). */
const AVANCO_ESTILO: Record<Estilo | 'misto', number> = { misto: 0.34, posse: 0.3, direto: 0.4, contra: 0.3 }
/** Peso do terreno no ritmo de remates (a bola no último terço remata muito mais do que no meio-campo). */
const PESO_TERRENO = 0.9
/** Bola recuperada alta: remata-se mais (por cada unidade de terreno). */
const RECUP_ALTA = 0.3
/** Contra-ataques: transição com a equipa do outro partida; sem transição (ataque organizado), muito menos. */
const TRANS_CONTRA = 2
const CONTRA_SEM_TRANSICAO = 0.6
/** O ataque que morre sem remate recua um pouco antes de a bola mudar de dono (ou de ser reciclada). */
const RECICLA = 0.75
/** Minutos que a leitura do jogo olha para trás. */
export const JANELA = 15
const linhaDe = (pl?: PlanoJogo) => LINHA[pl?.linha ?? 'media']
/** Sessão de treino da semana do clube de um lado (só o clube do utilizador tem; os outros 'normal'). */
const sessaoClube = (mundo: Mundo, p: Partida, l: Lado) => sessaoDe(mundo.clubes[l === 'casa' ? p.casaId : p.foraId])
const RELATO_POR_CIMA = [
  'encosta o adversário lá atrás.',
  'a bola anda sempre perto da área deles.',
  'ganha as segundas bolas e carrega.',
  'cantos e remates seguidos, o golo pode estar perto.',
  'o adversário não consegue sair a jogar.',
]

function ex(e: EstadoJogo): Extra {
  return e as unknown as Extra
}

function idx(l: Lado): 0 | 1 {
  return l === 'casa' ? 0 : 1
}

function outro(l: Lado): Lado {
  return l === 'casa' ? 'fora' : 'casa'
}

/** Amarelos que o VAR passa a vermelho; pedidos de penálti sem nada (por minuto sem remate). */
const P_AMARELO_ERA_VERMELHO = 0.012
const P_PEDIDO_FALSO = 0.011

function fatorErroVar(x: Extra, caso: Parameters<typeof fatorErro>[1], aFavorCasa: boolean): number {
  return fatorErro(x.condicoes?.arbitro.perfil, caso, aFavorCasa)
}

/** Ids em campo agora (titulares que não saíram). */
function idsEmCampo(estado: EstadoJogo, lado: Lado): number[] {
  return estado.escalacoes[lado].titulares.filter((id) => !estado.fora.includes(id))
}

/** Tira do marcador um golo já contado (VAR ou pedido de revisão): o evento passa a 'var'. */
function desfazerGolo(estado: EstadoJogo, ev: EventoJogo): void {
  const p = estado.partida, x = ex(estado), ia = idx(ev.lado)
  p.golos[ia] = Math.max(0, p.golos[ia] - 1)
  const cs = x.contas ?? {}
  for (const id of idsEmCampo(estado, ev.lado)) if (cs[id]) cs[id].gf = Math.max(0, cs[id].gf - 1)
  for (const id of idsEmCampo(estado, outro(ev.lado))) if (cs[id]) cs[id].gc = Math.max(0, cs[id].gc - 1)
  if (ev.lance) descontarGolo(cs, ev.lance)
  if (x.reacao?.lado === outro(ev.lado)) x.reacao = undefined
  ev.tipo = 'var'
}

/** Pedidos de revisão que um treinador ainda tem neste jogo. */
export function pedidosRestantes(estado: EstadoJogo, lado: Lado): number {
  const x = ex(estado)
  return x.pedidos ? x.pedidos[idx(lado)] : pedidosIniciais(!!x.var)
}

/** O jogo tem VAR? */
export function jogoComVar(estado: EstadoJogo): boolean {
  return !!ex(estado).var
}

/** Lances que este lado pode mandar rever agora (golos sofridos, vermelhos seus e penáltis pedidos, nos últimos minutos). */
export function lancesParaRever(estado: EstadoJogo, lado: Lado): EventoJogo[] {
  const p = estado.partida
  if (p.jogada || pedidosRestantes(estado, lado) <= 0) return []
  return p.eventos.filter((ev) => revisavelPor(ev, lado, estado.minuto)
    && !(ev.rev?.caso === 'pedido' && p.eventos.some((v) => v.tipo === 'golo' && v.lado === lado && v.minuto === ev.minuto)))
}

/** O treinador pede revisão de um lance: o árbitro vê as imagens. Devolve o anúncio (já no relato) ou null. */
export function pedirRevisao(mundo: Mundo, estado: EstadoJogo, lado: Lado, ev: EventoJogo): EventoJogo | null {
  if (!lancesParaRever(estado, lado).includes(ev)) return null
  const a = aplicarRevisao(mundo, estado, ev, lado)
  estado.partida.eventos.push(a)
  return a
}

function aplicarRevisao(mundo: Mundo, estado: EstadoJogo, ev: EventoJogo, lado: Lado): EventoJogo {
  const x = ex(estado), p = estado.partida, r = ev.rev!
  const il = idx(lado)
  const ini = pedidosIniciais(!!x.var)
  const ped = (x.pedidos ??= [ini, ini])
  r.quem = 'pedido'
  r.pediu = lado
  r.mudou = r.erro
  x.revisoes = (x.revisoes ?? 0) + 1
  // Pedido certo não se gasta; errado, gasta-se.
  if (!r.erro) ped[il] = Math.max(0, ped[il] - 1)
  const nome = mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? ''
  const curto = (id?: number) => (id != null ? mundo.jogadores[id]?.curto ?? '' : '')
  let texto = `O treinador ${doNome(nome)} pede revisão e o árbitro vai ver as imagens. `
  if (!r.erro) {
    const resta = ped[il]
    texto += `${r.caso === 'pedido' ? 'Não há penálti' : r.caso === 'vermelho' ? 'O vermelho mantém-se' : 'O golo conta'}: decisão mantida. ${resta ? `Fica com ${resta} pedido${resta > 1 ? 's' : ''}.` : 'Já não tem pedidos.'}`
  } else if (r.caso === 'golo' || r.caso === 'penalti') {
    desfazerGolo(estado, ev)
    ev.texto = `${ev.texto} Anulado depois do pedido de revisão.`
    texto += textoGoloAnulado(r, curto(ev.jogadorId), ev.lado === 'casa')
  } else if (r.caso === 'vermelho') {
    const id = ev.jogadorId!
    estado.fora = estado.fora.filter((f) => f !== id)
    x.expulsos = x.expulsos.filter((f) => f !== id)
    x.amarelosJogo[id] = 1
    const ie = idx(ev.lado)
    p.estat.vermelhos[ie] = Math.max(0, p.estat.vermelhos[ie] - 1)
    p.estat.amarelos[ie]++
    const k = x.contas?.[id]
    if (k) { k.vm = Math.max(0, k.vm - 1); k.am++; k.p += 1.7 }
    ev.tipo = 'amarelo'
    ev.texto = `Amarelo para ${curto(id)} (o vermelho foi revisto e passou a amarelo).`
    texto += `Afinal é só amarelo: ${curto(id)} volta ao jogo!`
  } else {
    x.penaltiPendente = ev.lado
    texto += `As imagens mostram falta sobre ${curto(ev.jogadorId) || 'o avançado'} dentro da área: penálti!`
  }
  return { minuto: estado.minuto, tipo: 'var', lado, texto, ...(p.prolongamento ? { prol: true as const } : {}) }
}

/** Posição do lugar `i` na formação (0 = GR, depois DEF, MED, AV). */
export function posicaoDoLugar(formacao: Formacao, i: number): Posicao {
  return papelNaFormacao(formacao, i)
}

/**
 * Força efetiva de um jogador num lugar: fora da posição vale cerca de 70%, conforme os atributos
 * que essa posição pede (um lateral com bom passe safa-se melhor a médio).
 */
export function forcaNoLugar(j: Jogador, pos: Posicao): number {
  if (j.posicao === pos) return j.forca
  if (pos === 'GR' || j.posicao === 'GR') return j.forca * 0.45
  // Quem aprendeu a posição no treino individual perde menos (ver core/polivalencia.ts).
  return Math.min(j.forca, notaNaPosicao(j, pos)) * fatorForaDaPosicao(j, pos)
}

/** Escolhe a melhor escalação automática para um clube, ignorando indisponíveis. */
export function escalarAuto(mundo: Mundo, clubeId: number, indisponiveis: ReadonlySet<number>, formacao: Escalacao['formacao'] = '4-4-2'): Escalacao {
  const clube = mundo.clubes[clubeId]
  // Quem está cansado perde o lugar para um colega fresco de força parecida (rotação natural).
  const disp = clube.plantel
    .filter((id) => !indisponiveis.has(id) && mundo.jogadores[id])
    .map((id) => mundo.jogadores[id])
    .sort((a, b) => b.forca * fatorFisico(b) - a.forca * fatorFisico(a) || a.id - b.id)
  const usados = new Set<number>()
  const [d, m, a] = contagem(formacao)
  const lugares: Posicao[] = ['GR', ...Array<Posicao>(d).fill('DEF'), ...Array<Posicao>(m).fill('MED'), ...Array<Posicao>(a).fill('AV')]
  const titulares: number[] = []
  // Primeiro os de posição natural, depois preencher buracos com o melhor que render nesse lugar.
  const escolha: (number | undefined)[] = lugares.map(() => undefined)
  lugares.forEach((pos, i) => {
    const j = disp.find((p) => !usados.has(p.id) && p.posicao === pos)
    if (j) { escolha[i] = j.id; usados.add(j.id) }
  })
  lugares.forEach((pos, i) => {
    if (escolha[i] !== undefined) return
    let melhor: Jogador | undefined
    // Um guarda-redes só joga fora da baliza se não houver mais ninguém.
    const soGR = pos !== 'GR' && !disp.some((p) => !usados.has(p.id) && p.posicao !== 'GR')
    for (const p of disp) {
      if (usados.has(p.id) || (pos !== 'GR' && p.posicao === 'GR' && !soGR)) continue
      if (!melhor || forcaNoLugar(p, pos) * fatorFisico(p) > forcaNoLugar(melhor, pos) * fatorFisico(melhor)) melhor = p
    }
    if (melhor) { escolha[i] = melhor.id; usados.add(melhor.id) }
  })
  for (const id of escolha) if (id !== undefined) titulares.push(id)
  const resto = disp.filter((p) => !usados.has(p.id))
  const suplentes: number[] = []
  const gr = resto.find((p) => p.posicao === 'GR')
  if (gr) suplentes.push(gr.id)
  for (const p of resto) {
    if (suplentes.length >= 9) break
    if (!suplentes.includes(p.id)) suplentes.push(p.id)
  }
  return { formacao, postura: 'equilibrada', titulares, suplentes }
}

function estatVazia(): EstatJogo {
  return { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] }
}

/** Prepara um jogo para ser jogado minuto a minuto. */
export function iniciarJogo(mundo: Mundo, partida: Partida, casa: Escalacao, fora: Escalacao, semente: number): EstadoJogo {
  const copia = (e: Escalacao): Escalacao => ({ ...e, titulares: e.titulares.slice(), suplentes: e.suplentes.slice(), ...(e.posicoes ? { posicoes: e.posicoes.map((p) => [p[0], p[1]] as [number, number]) } : {}) })
  const extra: Extra = {
    autoSub: { casa: true, fora: true },
    expulsos: [],
    lesionados: [],
    amarelosJogo: {},
    iniciais: [...casa.titulares, ...fora.titulares],
    posseAcum: 0,
    fimMinuto: 90,
    contas: {},
    rngNota: ((semente ^ 0x5bd1e995) >>> 0) || 1,
    condicoes: condicoesDe(partida, mundo),
    var: temVar(partida, mundo),
    rngVar: ((semente ^ 0x1b873593) >>> 0) || 1,
  }
  return {
    partida: { ...partida, golos: [0, 0], eventos: [], estat: estatVazia(), jogada: false, porque: undefined, onzes: [copia(casa), copia(fora)] },
    minuto: 0,
    escalacoes: { casa: copia(casa), fora: copia(fora) },
    subs: { casa: 0, fora: 0 },
    fora: [],
    rng: createRng(semente).state(),
    ...extra,
  }
}

/** Liga ou desliga as substituições automáticas de lesionados num lado (desligar no lado do jogador). */
export function definirAutoSub(estado: EstadoJogo, lado: Lado, ligado: boolean): void {
  ex(estado).autoSub[lado] = ligado
}

interface EmCampo {
  j: Jogador
  pos: Posicao
  ef: number
  /** Atributos face à força (1 = igual à força). */
  f: FatoresMotor
  /** Instrução individual do plano de jogo. */
  inst?: Instrucao
  /** Quem o marca de perto (marcação individual do adversário). */
  marcador?: Jogador
  /** Arrastado no campo tático: -1 bem recuado, 1 bem adiantado face à posição base (0 ou ausente = base). */
  alt?: number
  /** y no campo (0 a 68), só quando o treinador mexeu nas posições. */
  y?: number
}

/** Altura e y do lugar `i`, só se a escalação tiver posições à medida (sem elas, o motor joga como sempre). */
function extraPosicao(esc: Escalacao, i: number): { alt?: number; y?: number } {
  if (!esc.posicoes || i === 0) return {}
  const { altura } = desvioDoLugar(esc, i)
  const y = esc.posicoes[i]?.[1]
  return { ...(altura ? { alt: altura } : {}), ...(Number.isFinite(y) ? { y } : {}) }
}

/** Quem do lado `lado` está a marcar de perto e a quem (o marcador tem de estar em campo). */
function marcacaoIndividual(estado: EstadoJogo, lado: Lado): { marcador: number; alvo: number } | null {
  const esc = estado.escalacoes[lado]
  const pl = esc.plano
  if (!pl?.alvo || !pl.instrucoes) return null
  const marcador = esc.titulares.find((id) => pl.instrucoes![id] === 'marcar' && !estado.fora.includes(id))
  return marcador != null ? { marcador, alvo: pl.alvo } : null
}

/** Desgaste por minuto (energia de 0 a 100): quem corre mais no meio cansa mais, o guarda-redes quase nada. */
const DESGASTE = 0.8
const DESGASTE_POS: Record<Posicao, number> = { GR: 0.3, DEF: 0.85, MED: 1.12, AV: 1 }
/** Abaixo disto o jogador começa a perder rendimento. */
export const ENERGIA_CANSADO = 60
/** Abaixo disto está esgotado (o relato avisa, a IA tira-o). */
export const ENERGIA_ESGOTADO = 40

/** Rendimento conforme a energia: inteiro até 60, depois cai até 72% de quem está de rastos. */
export function fatorEnergia(e: number): number {
  return e >= ENERGIA_CANSADO ? 1 : Math.max(0.72, 1 - (ENERGIA_CANSADO - e) * 0.006)
}

/** Energia com que um jogador entra em campo: o cansaço das últimas semanas tira-lhe um bocado. */
export function energiaInicial(j: Jogador): number {
  return clamp(100 - Math.max(0, fadigaDe(j) - 20) * 0.4, 60, 100)
}

function energiaDe(estado: EstadoJogo, j: Jogador): number {
  return ex(estado).energia?.[j.id] ?? energiaInicial(j)
}

/** Energia (0 a 100) de quem está em campo e no banco, para a UI e o 2D. */
export function energiasDoJogo(mundo: Mundo, estado: EstadoJogo): Record<number, number> {
  const out: Record<number, number> = {}
  for (const l of LADOS) {
    const esc = estado.escalacoes[l]
    for (const id of [...esc.titulares, ...esc.suplentes]) {
      const j = mundo.jogadores[id]
      if (j) out[id] = Math.round(energiaDe(estado, j))
    }
  }
  return out
}

/** Quanto mais do que o normal uma equipa se desgasta: pressão alta, tudo ao ataque, correr atrás de quem tem a bola, calor e relvado pesado. */
function ritmoDesgaste(estado: EstadoJogo, lado: Lado): number {
  const esc = estado.escalacoes[lado]
  const efc = efeitosDe(ex(estado).condicoes)
  // Correr atrás da bola de quem joga em posse cansa; esperar atrás em bloco baixo poupa as pernas.
  const estAdv = estado.escalacoes[outro(lado)].plano?.estilo
  // (A energia conta mais do que o antigo cansaço dos titulares: estes pesos são mais suaves.)
  const kEstilo = (estAdv === 'posse' ? 1.06 : 1) * (esc.plano?.estilo === 'contra' ? 0.93 : 1)
  return (esc.plano?.marcacao === 'pressao' ? 1.3 : 1) * efc.cansaco * (ex(estado).ordem?.[lado] === 'abafar' ? 1.4 : 1) * kEstilo
}

/** Gasta a energia de um minuto a quem está em campo (o físico aguenta mais; quem está de rastos poupa-se). */
function gastarEnergia(mundo: Mundo, estado: EstadoJogo): void {
  const x = ex(estado)
  const en = (x.energia ??= {})
  for (const l of LADOS) {
    const k = Math.pow(ritmoDesgaste(estado, l), 0.8)
    const esc = estado.escalacoes[l]
    esc.titulares.forEach((id, i) => {
      if (estado.fora.includes(id)) return
      const j = mundo.jogadores[id]
      if (!j) return
      const e = en[id] ?? energiaInicial(j)
      const pos = posicaoDoLugar(esc.formacao, i)
      const gasto = DESGASTE * DESGASTE_POS[pos] * k * (2 - fatores(j).fis) * (0.45 + 0.55 * e / 100)
      en[id] = Math.round(Math.max(0, e - gasto) * 100) / 100
    })
  }
}

/** Recupera energia (intervalo, pausa para beber água) a quem está em campo. */
function recuperarEnergia(mundo: Mundo, estado: EstadoJogo, quanto: number): void {
  const en = (ex(estado).energia ??= {})
  for (const l of LADOS) {
    for (const id of estado.escalacoes[l].titulares) {
      const j = mundo.jogadores[id]
      if (!j || estado.fora.includes(id)) continue
      en[id] = Math.min(100, (en[id] ?? energiaInicial(j)) + quanto)
    }
  }
}

function emCampo(mundo: Mundo, estado: EstadoJogo, lado: Lado): EmCampo[] {
  const esc = estado.escalacoes[lado]
  const out: EmCampo[] = []
  // Cansaço: cada um rende conforme a energia que lhe resta (quem entra vem fresco).
  const efc = efeitosDe(ex(estado).condicoes)
  const mi = marcacaoIndividual(estado, lado === 'casa' ? 'fora' : 'casa')
  esc.titulares.forEach((id, i) => {
    if (estado.fora.includes(id)) return
    const j = mundo.jogadores[id]
    if (!j) return
    const pos = posicaoDoLugar(esc.formacao, i)
    // Moral e cansaço acumulado das últimas semanas mexem pouco, mas mexem.
    const f = fatores(j)
    let ef = forcaNoLugar(j, pos) * fatorEnergia(energiaDe(estado, j)) * fatorMoral(j) * fatorFisico(j)
    // Conversa ao intervalo (conversa.ts): cada um volta com mais ou menos garra. Sem conversa, 1.
    ef *= (estado.conversa as { fator?: Record<number, number> } | undefined)?.fator?.[id] ?? 1
    // Relvado pesado: quem é forte fisicamente rende mais do que quem vive da técnica (e o contrário num relvado rápido).
    if (efc.fisico && pos !== 'GR') ef *= Math.pow(f.fis / f.pas, 0.35 * efc.fisico)
    // Marcado de perto: rende menos, conforme a qualidade do marcador.
    const marcador = mi && mi.alvo === id ? mundo.jogadores[mi.marcador] : undefined
    if (marcador) ef *= fatorMarcado(marcador, j)
    const inst = esc.plano?.instrucoes?.[id]
    out.push({ j, pos, f, ef, ...(inst ? { inst } : {}), ...(marcador ? { marcador } : {}), ...extraPosicao(esc, i) })
  })
  return out
}

export interface Setores {
  gr: number
  meio: number
  ataque: number
  defesa: number
}

/** Posições arrastadas: fração da força que passa de um setor para o outro num desvio inteiro, peso da perda e meio-campo perdido por um médio fora da linha. */
export const POS_TROCA = 0.3
export const POS_PERDA = 0.75
export const POS_MEIO = 0.12

function somarSetores(campo: EmCampo[], emCasa: boolean, post: Postura, plano?: PlanoJogo, largura = 1): Setores {
  // Cada setor soma a força efetiva, puxada um pouco pelo atributo que esse setor pede:
  // passe no meio-campo, remate e velocidade no ataque, defesa atrás, reflexos na baliza.
  // Num plantel normal os fatores dão 1 em média: o perfil decide quem é bom em quê, não a força total.
  const vazio = (): Record<Posicao, number> => ({ GR: 0, DEF: 0, MED: 0, AV: 0 })
  const m = vazio(), a = vazio(), d = vazio()
  let g = 0, ataqueExtra = 0, defesaExtra = 0, meioExtra = 0
  for (const c of campo) {
    const f = c.f
    if (c.pos === 'GR') { g += c.ef * f.gr50; continue }
    m[c.pos] += c.ef * (c.pos === 'MED' ? f.pas35 : f.pas15) * (c.inst === 'marcar' ? 0.8 : 1)
    a[c.pos] += c.ef * (c.pos === 'AV' ? f.rem25vel15 : c.pos === 'MED' ? f.rem20 : 1)
    d[c.pos] += c.ef * (c.pos === 'DEF' ? f.def35 : c.pos === 'MED' ? f.def20 : 1)
    // Instruções individuais trocam um bocado de defesa por ataque (ou o contrário): o que se ganha
    // depende do remate (e velocidade) do jogador, o que se perde da defesa dele. Ninguém ganha de graça.
    if (c.inst) {
      const e = EFEITO_INSTRUCAO[c.inst]
      // Subir: ganha com remate e velocidade, perde o que corria atrás (físico e velocidade).
      // Ficar atrás: ganha com a defesa, perde o que dava à saída de bola (passe e velocidade).
      // Um avançado a subir (ou um central a ficar atrás) já está onde a instrução o manda: muda pouco.
      const k = (c.inst === 'subir' && c.pos === 'AV') || (c.inst === 'segurar' && c.pos === 'DEF') ? 0.4 : 1
      if (c.inst === 'subir') { ataqueExtra += k * c.ef * e.ataque * Math.sqrt(f.rem * f.vel); defesaExtra += k * c.ef * e.defesa * Math.sqrt(f.fis * f.vel) }
      else if (c.inst === 'segurar') { ataqueExtra += k * c.ef * e.ataque * Math.sqrt(f.pas * f.vel); defesaExtra += k * c.ef * e.defesa * f.def }
      else ataqueExtra += c.ef * e.ataque * f.rem
    }
    // Posição arrastada no campo tático: a mesma troca das instruções, na medida do desvio.
    // Mais adiantado ganha com remate e velocidade e deixa de correr atrás; mais recuado defende com
    // a defesa que tem e sai menos a jogar. Um avançado que recua (falso 9) ajuda o meio-campo mas
    // defende pouco; um defesa que sobe dá saída de bola; um médio fora da linha do meio dá-lhe menos.
    if (c.alt) {
      // A perda pesa 3/4 do ganho: o golo cresce mais depressa do que a proporção ataque/defesa,
      // e assim uma troca igual dos dois lados fica perto de soma zero.
      const s = c.alt, mag = Math.abs(s), t = POS_TROCA * mag * c.ef
      if (s > 0) {
        const k = c.pos === 'AV' ? 0.4 : c.pos === 'DEF' ? 0.7 : 1
        ataqueExtra += k * t * Math.sqrt(f.rem * f.vel)
        defesaExtra -= POS_PERDA * k * t * Math.sqrt(f.fis * f.vel)
      } else {
        const k = c.pos === 'DEF' ? 0.4 : c.pos === 'AV' ? 0.35 : 1
        ataqueExtra -= POS_PERDA * t * Math.sqrt(f.pas * f.vel) * (c.pos === 'AV' ? 1.2 : 1)
        defesaExtra += k * t * f.def
      }
      if (c.pos === 'AV' && s < 0) meioExtra += 0.8 * t * f.pas
      else if (c.pos === 'DEF' && s > 0) meioExtra += 0.35 * t * f.pas
      else if (c.pos === 'MED') meioExtra -= POS_MEIO * t * f.pas35
    }
  }
  // Marcação: a pressão alta ganha bola conforme a velocidade e o físico, mas joga com a linha subida;
  // a individual rende o que os defesas valem a defender (a velocidade dos avançados conta no jogo).
  let fMeio = 1, fDef = 1
  const mc = plano?.marcacao
  if (mc === 'pressao') {
    const campoJ = campo.filter((c) => c.pos !== 'GR')
    const pf = campoJ.length ? campoJ.reduce((s, c) => s + (c.f.fis + c.f.vel) / 2, 0) / campoJ.length : 1
    fMeio = 1.04 + 0.9 * (pf - 1)
    fDef = 0.985
  } else if (mc === 'homem') {
    const defs = campo.filter((c) => c.pos === 'DEF')
    const df = defs.length ? defs.reduce((s, c) => s + c.f.def, 0) / defs.length : 1
    fDef = 1.02 * (1 + 0.8 * (df - 1))
  }
  // Estilo: o contra-ataque defende junto, atrás (a posse de bola de cada estilo conta no minuto a minuto).
  if (plano?.estilo === 'contra') fDef *= 1.08
  const a0 = a.AV + 0.35 * a.MED + 0.1 * a.DEF
  const d0 = d.DEF + 0.35 * d.MED + 0.1 * d.AV
  const casa = emCasa ? 1.04 : 1
  const fa = (post === 'ofensiva' ? 1.12 : post === 'defensiva' ? 0.88 : 1) * (1 + 0.06 * (largura - 1))
  const fd = post === 'ofensiva' ? 0.88 : post === 'defensiva' ? 1.12 : 1
  return {
    gr: (g || 20) * casa,
    // Uma equipa mais junta ganha meio-campo; uma mais aberta estica a defesa deles (mais ataque).
    meio: Math.max(1, m.MED + 0.25 * (m.DEF + m.AV) + meioExtra) * casa * fMeio * (1 + 0.06 * (1 - largura)),
    ataque: Math.max(1, a0 + ataqueExtra) * casa * fa,
    // As trocas contam em proporção a cada setor (o ataque soma menos do que a defesa).
    defesa: Math.max(1, d0 + defesaExtra * (d0 / Math.max(1, a0))) * casa * fd * fDef,
  }
}

/** Passe médio (face à força) de quem constrói: defesas e médios. */
function passeConstrucao(campo: EmCampo[]): number {
  const l = campo.filter((c) => c.pos === 'DEF' || c.pos === 'MED')
  return l.length ? l.reduce((s, c) => s + c.f.pas, 0) / l.length : 1
}

/** Velocidade média (face à força) de um grupo de jogadores em campo. */
function velMedia(campo: EmCampo[], pos: Posicao): number {
  const l = campo.filter((c) => c.pos === pos)
  return l.length ? l.reduce((s, c) => s + c.f.vel, 0) / l.length : 1
}

function setores(_mundo: Mundo, estado: EstadoJogo, lado: Lado, campo: EmCampo[]): Setores {
  const esc = estado.escalacoes[lado]
  const fora = new Set(estado.fora)
  return somarSetores(campo, lado === 'casa', esc.postura, esc.plano, larguraRelativa(esc, (i) => !fora.has(esc.titulares[i])))
}

/** Força de cada setor de uma escalação antes do jogo (para a antevisão). */
export function forcaSetores(mundo: Mundo, esc: Escalacao, emCasa: boolean): Setores {
  const campo: EmCampo[] = []
  esc.titulares.forEach((id, i) => {
    const j = mundo.jogadores[id]
    if (!j) return
    const pos = posicaoDoLugar(esc.formacao, i)
    const inst = esc.plano?.instrucoes?.[id]
    campo.push({ j, pos, f: fatores(j), ef: forcaNoLugar(j, pos), ...(inst ? { inst } : {}), ...extraPosicao(esc, i) })
  })
  return somarSetores(campo, emCasa, esc.postura, esc.plano, larguraRelativa(esc))
}

/** Gerador mínimo (mulberry32, como o rng.ts) para a nota: barato de criar a cada minuto. */
function rngLeve(seed: number): Rng & { state(): number } {
  let s = seed >>> 0
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return { next, chance: (p: number) => next() < p, int: (a: number, b: number) => a + Math.floor(next() * (b - a + 1)), pick: <T>(l: readonly T[]) => l[Math.floor(next() * l.length)], state: () => s } as Rng
}

function pesado<T>(rng: Rng, itens: T[], peso: (t: T) => number): T | undefined {
  let total = 0
  for (const it of itens) total += Math.max(0, peso(it))
  if (total <= 0) return itens.length ? rng.pick(itens) : undefined
  let r = rng.next() * total
  for (const it of itens) {
    r -= Math.max(0, peso(it))
    if (r <= 0) return it
  }
  return itens[itens.length - 1]
}

const PESO_REMATE: Record<Posicao, number> = { GR: 0, DEF: 0.5, MED: 1.6, AV: 4 }
const PESO_PASSE: Record<Posicao, number> = { GR: 0.05, DEF: 0.8, MED: 3, AV: 1.5 }
const PESO_FALTA: Record<Posicao, number> = { GR: 0.2, DEF: 3, MED: 2, AV: 1 }
const PESO_CABECA: Record<Posicao, number> = { GR: 0, DEF: 2, MED: 1, AV: 2.6 }
const PESO_DESARME: Record<Posicao, number> = { GR: 0, DEF: 3, MED: 2, AV: 0.6 }
const PESO_PERDA: Record<Posicao, number> = { GR: 0.1, DEF: 0.6, MED: 1.2, AV: 1.5 }

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v))
}

function textoGolo(l: Lance, rem: string, pas?: string): string {
  switch (l.origem) {
    case 'contra': return `Golo! Contra-ataque rápido e ${rem} finaliza.`
    case 'canto':
      if (l.esquema === 'curto') return pas ? `Golo! Canto curto, ${pas} combina e ${rem} finaliza.` : `Golo! Canto curto bem trabalhado e ${rem} finaliza.`
      if (l.esquema === 'entrada') return `Golo! Canto atrasado e ${rem} remata da entrada da área.`
      return l.esquema === 'area' && pas ? `Golo! ${pas} cruza para o segundo poste e ${rem} cabeceia.` : `Golo! ${rem} de cabeça na sequência de um canto.`
    case 'livre':
      if (l.esquema === 'cruzar') return pas ? `Golo! Livre cruzado por ${pas} e ${rem} cabeceia.` : `Golo! Livre cruzado e ${rem} cabeceia.`
      return `Golo de livre! ${rem} põe a bola no ângulo.`
    case 'penalti': return `Golo! ${rem} não falha o penálti.`
    case 'longe': return `Golaço! ${rem} de fora da área.`
    default:
      if (l.estilo === 'direto') return pas ? `Golo! Bola longa de ${pas} e ${rem} ganha de cabeça.` : `Golo! Bola despejada para a área e ${rem} cabeceia.`
      if (l.estilo === 'posse') return pas ? `Golo! Jogada de paciência, ${pas} encontra o espaço e ${rem} finaliza.` : `Golo! Troca de bola paciente e ${rem} finaliza.`
      return pas ? `Golo! ${rem} remata cruzado após passe de ${pas}.` : `Golo! ${rem} remata cruzado.`
  }
}

function textoOportunidade(l: Lance, rem: string, gr?: string): string {
  if (l.desfecho === 'poste') return `Ao poste! ${rem} esteve muito perto.`
  if (l.desfecho === 'defesa') return gr ? `Grande defesa de ${gr} a remate de ${rem}.` : `Remate de ${rem} defendido.`
  return l.origem === 'penalti' ? `Penálti falhado! ${rem} atira para fora.` : `${rem} isolado, mas atira ao lado.`
}

function textoRecarga(l: Lance, rem: string, primeiro: string, gr?: string): string {
  const ini = l.recarga?.desfecho === 'poste' ? `${primeiro} acerta no poste` : `${gr ?? 'O guarda-redes'} defende o remate de ${primeiro} para a frente`
  if (l.desfecho === 'golo') return `${ini} e ${rem} faz a recarga para golo!`
  if (l.desfecho === 'defesa') return `${ini}, ${rem} recarga e ${gr ?? 'o guarda-redes'} volta a defender!`
  return `${ini} e ${rem} falha a recarga!`
}

/** Pondera o ímpeto: devolve o do lado `l` (positivo = está por cima). */
function impetoDe(x: Extra, l: Lado): number {
  return (x.impeto ?? 0) * (l === 'casa' ? 1 : -1)
}

function retirarLesionadoAuto(mundo: Mundo, estado: EstadoJogo, lado: Lado, saiId: number): EventoJogo | null {
  const esc = estado.escalacoes[lado]
  if (estado.subs[lado] >= MAX_SUBS) return null
  const i = esc.titulares.indexOf(saiId)
  if (i < 0) return null
  const pos = posicaoDoLugar(esc.formacao, i)
  const cands = esc.suplentes.filter((id) => !estado.fora.includes(id) && mundo.jogadores[id])
  if (!cands.length) return null
  let melhor = cands[0]
  for (const id of cands) {
    if (forcaNoLugar(mundo.jogadores[id], pos) > forcaNoLugar(mundo.jogadores[melhor], pos)) melhor = id
  }
  if (!substituir(mundo, estado, lado, saiId, melhor)) return null
  return estado.partida.eventos[estado.partida.eventos.length - 1]
}

/** Joga o minuto seguinte (1 a 90, com descontos opcionais) e devolve os eventos desse minuto. Ao 45 inclui 'intervalo'; no fim inclui 'fim' e marca partida.jogada = true. */
export function avancarMinuto(mundo: Mundo, estado: EstadoJogo): EventoJogo[] {
  const p = estado.partida
  if (p.jogada) return []
  const x = ex(estado)
  const rngAntes = estado.rng
  const rng = createRng(estado.rng)
  estado.minuto++
  const min = estado.minuto
  const evs: EventoJogo[] = []
  const sigla = (l: Lado) => mundo.clubes[l === 'casa' ? p.casaId : p.foraId]?.sigla ?? ''
  const efc = efeitosDe(x.condicoes)

  const campo = { casa: emCampo(mundo, estado, 'casa'), fora: emCampo(mundo, estado, 'fora') }
  const set = { casa: setores(mundo, estado, 'casa', campo.casa), fora: setores(mundo, estado, 'fora', campo.fora) }
  // Linha alta: o bloco fica curto e o meio-campo ganha; linha baixa: a equipa parte-se e o meio perde.
  for (const l of LADOS) set[l] = { ...set[l], meio: set[l].meio * linhaDe(estado.escalacoes[l].plano).meio * (sessaoClube(mundo, p, l) === 'tatica' ? MEIO_TATICA : 1) }
  const an = (x.analise ??= { min: [0, 0], posse: [0, 0], meio: [0, 0], ataque: [0, 0], defesa: [0, 0], xg: [0, 0, 0, 0], energia: [0, 0], nEnergia: 0 })
  const parteAn = min <= 45 ? 0 : 1
  an.min[parteAn]++
  for (const l of LADOS) {
    const i = idx(l)
    an.meio[i] += set[l].meio; an.ataque[i] += set[l].ataque; an.defesa[i] += set[l].defesa
  }
  // Nota: minutos e posição de quem está em campo; o gerador da nota é separado do do jogo.
  const cs = (x.contas ??= {})
  const rn = rngLeve(x.rngNota ?? (((estado.rng ^ 0x5bd1e995) >>> 0) || 1))
  for (const lado of LADOS) {
    const l = idx(lado)
    for (const c of campo[lado]) {
      const k = (cs[c.j.id] ??= novaConta(l, c.pos))
      k.m++
      k.pos = c.pos
    }
  }
  const conta = (c: EmCampo | undefined): ContaJogo | undefined => (c ? cs[c.j.id] : undefined)
  let houveRemate = false
  /** O motor já pôs um lance sem remate para o 2D (fora de jogo, livre aliviado): o perigo decorativo não o tapa. */
  let perigoMotor = false
  /** Cartão a um jogador em campo: amarelo (o segundo expulsa) ou vermelho direto. */
  const darCartao = (lado: Lado, c: EmCampo, tipo: 'amarelo' | 'vermelho', motivo = '') => {
    const il = idx(lado), id = c.j.id
    if (estado.fora.includes(id)) return
    if (tipo === 'amarelo') x.amarelosJogo[id] = (x.amarelosJogo[id] ?? 0) + 1
    if (tipo === 'amarelo') p.estat.amarelos[il]++
    if (tipo === 'amarelo' && x.amarelosJogo[id] < 2) {
      contarCartao(cs[id], 'amarelo')
      evs.push({ minuto: min, tipo: 'amarelo', lado, jogadorId: id, texto: `Amarelo para ${c.j.curto}${motivo} (${sigla(lado)}).` })
      return
    }
    p.estat.vermelhos[il]++
    x.expulsos.push(id)
    estado.fora.push(id)
    contarCartao(cs[id], tipo === 'amarelo' ? 'segundo' : 'direto')
    evs.push({ minuto: min, tipo: 'vermelho', lado, jogadorId: id, texto: tipo === 'amarelo' ? `Segundo amarelo para ${c.j.curto}${motivo}. Expulso! (${sigla(lado)})` : `Vermelho direto para ${c.j.curto}${motivo}! (${sigla(lado)})` })
    const r = reagirExpulsao(mundo, estado, lado, c)
    if (r) evs.push(...r)
  }
  // VAR: gerador à parte (não mexe nos lances), perfil do árbitro e o golo visto (ou anulado) pelo VAR.
  const rvar = rngLeve(x.rngVar ?? (((estado.rng ^ 0x1b873593) >>> 0) || 1))
  const perfilArb = x.condicoes?.arbitro.perfil
  const nomeClube = (l: Lado) => mundo.clubes[l === 'casa' ? p.casaId : p.foraId]?.nome ?? sigla(l)
  const verGolo = (ev: EventoJogo, revPen: Revisao | undefined): boolean => {
    const l = ev.lance!
    if (l.origem === 'penalti' && !revPen) return true
    const rev = l.origem === 'penalti' ? { ...revPen! } : sortearRevisao(rvar, 'golo', perfilArb, ev.lado === 'casa', l.origem)
    ev.rev = rev
    if (!x.var) return true
    if (rev.erro && rev.clara) {
      rev.quem = 'var'
      rev.mudou = true
      desfazerGolo(estado, ev)
      ev.texto = `${ev.texto} ${textoGoloAnulado(rev, mundo.jogadores[ev.jogadorId ?? -1]?.curto ?? '', ev.lado === 'casa')}`
      x.revisoes = (x.revisoes ?? 0) + 1
      return false
    }
    if (verificacaoVisivel(rev, rvar)) {
      rev.quem = 'var'
      rev.mudou = false
      ev.texto += textoGoloValidado(rev)
      x.revisoes = (x.revisoes ?? 0) + 1
    }
    return true
  }
  const vermelhoDireto = (c: EmCampo, lado: Lado, texto: string, rev?: Revisao) => {
    const il = idx(lado)
    p.estat.vermelhos[il]++
    x.expulsos.push(c.j.id)
    estado.fora.push(c.j.id)
    contarCartao(cs[c.j.id], 'direto')
    evs.push({ minuto: min, tipo: 'vermelho', lado, jogadorId: c.j.id, texto, ...(rev ? { rev } : {}) })
    const r = reagirExpulsao(mundo, estado, lado, c)
    if (r) evs.push(...r)
  }

  // Posse: decide o meio-campo.
  // Estilo contra marcação: a bola longa salta por cima da pressão alta; quem joga em posse com
  // mau passe perde bolas à saída contra quem pressiona (e com bom passe sai dela).
  const estilo = { casa: estado.escalacoes.casa.plano?.estilo, fora: estado.escalacoes.fora.plano?.estilo }
  // A posse segura a bola conforme o passe de quem constrói; o direto e o contra-ataque entregam-na.
  const meioVs = (l: Lado) => {
    const est = estilo[l]
    // Relvado encharcado ou pesado: o passe curto prende na relva (quem joga direto sofre pouco).
    const pas = est === 'posse' ? passeConstrucao(campo[l]) * efc.passe : 1
    let k = est === 'posse' ? 1.28 * clamp(Math.pow(pas, 2), 0.85, 1.15) : est === 'direto' ? 0.9 : est === 'contra' ? 0.78 : 1
    if (estado.escalacoes[outro(l)].plano?.marcacao === 'pressao') {
      if (est === 'direto') k *= 1.05
      else if (est === 'posse') k *= clamp(1 + 1.5 * (pas - 1), 0.9, 1.04)
    }
    return k
  }
  const mc = Math.pow(set.casa.meio * meioVs('casa') + 1, 1.5)
  const mf = Math.pow(set.fora.meio * meioVs('fora') + 1, 1.5)
  // Ímpeto: decai a cada minuto e treme um pouco; quem está por cima tem mais bola.
  // Queimar tempo parte o ritmo: o ímpeto de quem carregava esquece-se mais depressa.
  const partir = x.ordem?.casa === 'queimar' || x.ordem?.fora === 'queimar' ? 0.7 : 1
  x.impeto = clamp((x.impeto ?? 0) * DECAI_IMPETO * partir + (rng.next() - 0.5) * RUIDO_IMPETO, -1, 1)
  const kImp = Math.exp(PESO_IMPETO_POSSE * x.impeto)
  const posseCasa = (mc * kImp) / (mc * kImp + mf / kImp)
  x.posseAcum += posseCasa
  an.posse[parteAn] += posseCasa
  // Passes: quem tem a bola troca-a mais em posse do que a jogar direto; o passe dos jogadores conta.
  const pa = (x.passesAcum ??= [0, 0])
  for (const lado of LADOS) {
    const quota = lado === 'casa' ? posseCasa : 1 - posseCasa
    const base = PASSES_MINUTO[estilo[lado] ?? 'misto']
    const lc = campo[lado].filter((c) => c.pos !== 'GR')
    const pas = lc.length ? lc.reduce((s, c) => s + c.f.pas, 0) / lc.length : 1
    pa[idx(lado)] += quota * base * Math.pow(pas * efc.passe, 1.5)
  }
  p.estat.passes = [Math.round(pa[0]), Math.round(pa[1])]

  // Jogada de ataque deste minuto.
  // Um canto ganho no minuto anterior bate-se agora: a bola é de quem o ganhou.
  // Um penálti dado por revisão (pedido do banco) bate-se já, antes de tudo.
  const pp = x.penaltiPendente
  x.penaltiPendente = undefined
  const cp = min === 46 || pp ? undefined : x.cantoPendente
  x.cantoPendente = undefined
  // Um livre ganho perto da área no minuto anterior também se bate agora.
  const lp = min === 46 || pp || cp ? undefined : x.livrePendente
  x.livrePendente = undefined
  const atac: Lado = pp ?? cp ?? lp?.lado ?? (rng.chance(posseCasa) ? 'casa' : 'fora')
  const posseAntes = x.posseMinuto
  x.posseMinuto = atac
  x.remateMinuto = undefined
  x.cantoMinuto = undefined
  x.penaltiMinuto = undefined
  x.perigoMinuto = undefined
  x.cantoEsquema = undefined
  const def = outro(atac)
  const sa = set[atac], sd = set[def]
  const plA = estado.escalacoes[atac].plano, plD = estado.escalacoes[def].plano
  const linhaD = linhaDe(plD)
  const mcA = plA?.marcacao, mcD = plD?.marcacao
  // Avançados rápidos contra centrais lentos: mais contra-ataques e, contra marcação individual, menos defesa.
  const fVel = clamp(velMedia(campo[atac], 'AV') / velMedia(campo[def], 'DEF'), 0.7, 1.4)
  const fHomem = mcD === 'homem' ? clamp(1 - 0.8 * (fVel - 1), 0.8, 1.1) : 1
  const q = (sa.ataque + 1) / (sd.defesa * fHomem + 1)
  const ia = idx(atac)
  // Território (fases do jogo): onde está a bola quando o minuto começa e até onde quem ataca a consegue levar.
  // Perder a bola lá à frente deixa a equipa partida (contra-ataque do outro); ganhá-la alta (pressão) deixa
  // pouco caminho até à baliza. O meio-campo empurra o terreno: quem o ganha joga no meio-campo do outro.
  const sA = atac === 'casa' ? 1 : -1
  const bolaParada = !!(pp || cp || lp)
  const tIni = bolaParada ? 0.8 : x.terrenoParado ? -0.55 : (x.terreno ?? 0) * sA
  const transicao = !bolaParada && !x.terrenoParado && !!posseAntes && posseAntes !== atac
  x.terrenoParado = false
  // Duelo do meio-campo puro (sem o peso do estilo: a posse segura a bola, não a leva mais depressa).
  const rMeio = (sa.meio + 1) / (sd.meio + 1)
  let avanco = AVANCO_ESTILO[estilo[atac] ?? 'misto'] * clamp(Math.pow(rMeio, 0.6), 0.65, 1.5)
  // A pressão alta trava a saída de bola de quem ainda está no seu meio-campo (a bola longa salta-a; o bom passe sai dela).
  if (mcD === 'pressao' && tIni < 0.1 && estilo[atac] !== 'direto') avanco *= clamp(0.84 * Math.pow(passeConstrucao(campo[atac]) * efc.passe, 1.5), 0.7, 1)
  // Contra-ataque a sério: depois de ganhar a bola, a equipa que vive disso sai disparada.
  if (transicao && estilo[atac] === 'contra') avanco *= 1.5
  // Linha baixa: deixa chegar à entrada da área, mas lá dentro não há espaço.
  // O bloco baixo do contra-ataque faz o mesmo.
  const tetoT = plD?.linha === 'baixa' || estilo[def] === 'contra' ? 0.72 : 1
  const tFim = bolaParada ? tIni : clamp(tIni + avanco + (rng.next() - 0.5) * 0.5, -1, Math.max(tIni, tetoT))
  // Remates: quase só do último terço; do próprio meio-campo, só de quem chega lá depressa.
  const fZona = bolaParada || (transicao && estilo[atac] === 'contra') ? 1 : clamp(Math.exp(PESO_TERRENO * (tFim - 0.35)), 0.45, 1.6)
  // Bola ganha alta (pressão): pouco caminho até à baliza. Bola perdida lá à frente: a equipa do outro está partida.
  const fRecup = transicao && tIni > 0.15 ? 1 + RECUP_ALTA * tIni : 1
  // Quem joga em posse sobe os laterais e os médios: ao perder a bola fica ainda mais exposto.
  const fTrans = transicao ? (1 + TRANS_CONTRA * Math.abs(tIni)) * (estilo[def] === 'posse' && tIni < 0 ? 1.4 : 1) : CONTRA_SEM_TRANSICAO
  // Postura: ao ataque há mais gente na área e mais remates; à defesa, menos. A pressão alta também remata mais.
  const pAtac = estado.escalacoes[atac].postura
  // Estilo: a posse espera pelo espaço (remata menos), o jogo direto remata mais vezes, o contra-ataque escolhe o momento.
  const estA = estilo[atac], estD = estilo[def]
  const fRemate = (pAtac === 'ofensiva' ? 1.06 : pAtac === 'defensiva' ? 0.94 : 1) * (mcA === 'pressao' ? 1.04 : 1) * FATOR_REMATE_ESTILO[estA ?? 'misto']
    // Contra um bloco baixo há menos linhas de remate; quem joga ao contra tem mais espaço quanto mais o outro tem a bola.
    * (estD === 'contra' ? 0.9 : 1) * (estA === 'contra' ? 1 + 1.2 * ((atac === 'casa' ? 1 - posseCasa : posseCasa) - 0.5) : 1)
    * FATOR_ORDEM_ATACA[x.ordem?.[atac] ?? ''] * FATOR_ORDEM_DEFENDE[x.ordem?.[def] ?? '']
    * fatorAnimo(x, atac, min, p.golos[ia] - p.golos[1 - ia])
    * (1 + PESO_IMPETO_REMATE * impetoDe(x, atac))
    * fZona * fRecup
  // O canto: dá remate se alguém ganha a bola no ar (físico de quem ataca contra o de quem defende).
  let cantoRemate = false
  const top = (cs2: EmCampo[]) => {
    const v = cs2.filter((c) => c.pos !== 'GR').map((c) => c.f.fis).sort((a, b) => b - a).slice(0, 3)
    return v.length ? v.reduce((s2, y) => s2 + y, 0) / v.length : 1
  }
  if (cp) {
    cantoRemate = rng.chance(clamp(P_CANTO_REMATE * Math.pow(top(campo[atac]) / top(campo[def]), 1.5) * efc.cabeca, 0.15, 0.6))
    if (!cantoRemate) x.cantoMinuto = atac
  }
  // O livre: o batedor do plano (senão o melhor remate, no frontal, ou o melhor passe, no lateral).
  // Frontal com remate direto vai sempre à baliza (ou à barreira); cruzado só dá remate se alguém ganhar no ar.
  let livreRemate = false
  let livreEsq: Lance['esquema'] | undefined
  let livreBat: EmCampo | undefined
  if (lp) {
    const at = campo[atac].filter((c) => c.pos !== 'GR')
    livreBat = (plA?.batedor != null ? at.find((c) => c.j.id === plA.batedor) : undefined)
      ?? at.slice().sort((a, b) => (lp.zona === 'frontal' ? b.f.rem - a.f.rem : b.f.pas - a.f.pas))[0]
    livreEsq = lp.zona === 'lateral' ? 'cruzar' : plA?.livre ?? (livreBat && livreBat.f.rem >= top(campo[atac]) ? 'direto' : 'cruzar')
    livreRemate = livreEsq === 'direto' ? !!livreBat
      : rng.chance(clamp(P_LIVRE_CABECA * Math.pow(top(campo[atac]) / top(campo[def]), 1.5) * efc.cabeca * (livreBat ? livreBat.f.pas ** 0.5 : 1), 0.15, 0.65))
    if (!livreRemate && livreBat) {
      // Livre aliviado: o melhor no ar deles corta (só relato e 2D).
      const dfs = campo[def].filter((c) => c.pos !== 'GR')
      const cort = dfs.slice().sort((a, b) => b.f.fis - a.f.fis)[0]
      const alvo = at.filter((c) => c !== livreBat).sort((a, b) => b.f.fis - a.f.fis)[0] ?? livreBat
      const B = livreBat.j.curto, D = cort?.j.curto ?? 'a defesa'
      perigoMotor = true
      x.perigoMinuto = {
        lado: atac, tipo: 'livre', atacanteId: alvo.j.id, ...(cort ? { defensorId: cort.j.id } : {}), batedorId: livreBat.j.id, esquema: livreEsq,
        corredor: lp.corredor, texto: lp.zona === 'lateral' ? `Livre lateral de ${B} para a área, ${D} alivia de cabeça.` : `Livre à entrada da área (${sigla(atac)}): ${B} cruza e ${D} afasta.`,
      }
    }
  }
  if (pp || cantoRemate || livreRemate || (!cp && !lp && rng.chance(clamp(TAXA_REMATE * fRemate * efc.remate * Math.pow(q, 0.5), 0.05, 0.6)))) {
    // Contra-ataques: aparecem mais contra quem sobe as linhas (e pressiona alto) e para quem espera atrás.
    const pa = pAtac, pd = estado.escalacoes[def].postura
    const pContra = 0.13 * fVel * (pd === 'ofensiva' ? 1.7 : pd === 'defensiva' ? 0.5 : 1) * (pa === 'defensiva' ? 1.35 : pa === 'ofensiva' ? 0.8 : 1)
      * (mcD === 'pressao' ? 1.3 : 1) * (x.ordem?.[def] === 'abafar' ? 1.6 : 1)
      * fatorExposto(x, def, min, p.golos[1 - ia] - p.golos[ia])
      // Quem joga ao contra-ataque vive disto; quem tem a bola em posse deixa espaço nas costas ao perdê-la.
      * (estA === 'contra' ? 3 : estA === 'direto' ? 1.15 : estA === 'posse' ? 0.6 : 1) * (estD === 'posse' ? 1.2 : 1)
      // Linha alta: mais espaço nas costas (e mais ainda contra avançados rápidos); linha baixa: quase nenhum.
      * linhaD.costas * (plD?.linha === 'alta' ? fVel * fVel * (estA === 'direto' ? 1.2 : 1) : 1)
      * fTrans
    const r = rng.next()
    // O penálti nasce de uma falta na área: mais com marcação individual, linha baixa (muita gente na área),
    // defesas faltosos e avançados mais rápidos do que eles. O árbitro decide quantos marca.
    const defsD = campo[def].filter((c) => c.pos === 'DEF' || c.pos === 'MED')
    const faltososD = defsD.length ? defsD.reduce((s2, c) => s2 + fatorFaltaPers(c.j), 0) / defsD.length : 1
    const pPen = 0.03 * efc.penaltis[ia] * linhaD.pen * (mcD === 'homem' ? 1.15 : 1) * faltososD * clamp(Math.pow(fVel, 0.5), 0.85, 1.2)
    const pC = Math.min(0.55, pContra)
    // Os cantos e os livres já não saem daqui: só os ganhos em campo (minuto anterior) acabam em remate.
    // Penálti que o árbitro não viu (falta na área dada como livre à entrada): o VAR corrige; sem VAR fica o livre.
    const pFalha = 0.0035 * fatorErroVar(x, 'pedido', atac === 'fora')
    const falhado = !pp && !cantoRemate && !livreRemate && r >= pPen && r < pPen + pFalha
    let origem: Lance['origem'] = pp ? 'penalti' : cantoRemate ? 'canto' : livreRemate ? 'livre' : r < pPen || (falhado && x.var) ? 'penalti'
      : falhado ? 'livre' : r < pPen + pFalha + pC ? 'contra' : r < pPen + pFalha + pC + 0.14 * linhaD.longe ? 'longe' : 'jogada'
    // Contra um bloco baixo há pouco espaço na área: mais remates de fora.
    if (origem === 'jogada' && estD === 'contra' && rng.chance(0.2)) origem = 'longe'
    // Jogo direto: muitas jogadas acabam numa bola longa ou num cruzamento para a cabeça de alguém.
    const aerea = origem === 'jogada' && estA === 'direto' && rng.chance(0.4)
    const atacantes = campo[atac].filter((c) => c.pos !== 'GR')
    const defensores = campo[def].filter((c) => c.pos !== 'GR')
    const batedor = origem === 'livre' ? livreBat : plA?.batedor != null ? atacantes.find((c) => c.j.id === plA.batedor) : undefined
    let esquema: Lance['esquema']
    if (origem === 'canto') esquema = plA?.canto
    else if (origem === 'livre') esquema = livreEsq
    // Peso de cada jogador como rematador: a posição, a força, o remate e a instrução individual.
    const pesoRem = (c: EmCampo, longe: boolean) => PESO_REMATE[c.pos] * Math.pow(c.ef, 0.6) * c.f.rem150
      * (c.inst ? EFEITO_INSTRUCAO[c.inst].remate : 1) * (longe && c.inst === 'rematar' ? 2 : 1) * (c.marcador ? 0.6 : 1)
      * (c.alt ? Math.max(0.4, 1 + 0.6 * c.alt) : 1)
    // Bolas paradas pelo ar: ganha quem tem mais físico (os centrais sobem à área).
    const pesoCabeca = (c: EmCampo) => PESO_CABECA[c.pos] * Math.pow(c.ef, 0.6) * c.f.fis ** 2.5 * (c.marcador ? 0.6 : 1)
    let remC: EmCampo | undefined
    let faltaPen: { faltoso: EmCampo; sofreu: EmCampo } | undefined
    // VAR no penálti: o árbitro foi ver e afinal não era (simulação, fora da área, sem falta).
    let penRev: Revisao | undefined
    let penAnulado = false
    if (origem === 'penalti' && !pp && !falhado) {
      penRev = sortearRevisao(rvar, 'penalti', perfilArb, atac === 'casa')
      if (x.var && penRev.erro && penRev.clara) {
        penRev.quem = 'var'
        penRev.mudou = true
        const vit = pesado(rvar, campo[atac].filter((c) => c.pos !== 'GR'), (c) => (c.pos === 'AV' ? 3 : c.pos === 'MED' ? 1.5 : 0.5))
        let txt = `O VAR chama o árbitro ao monitor e o penálti ${paraNome(nomeClube(atac))} cai: ${penRev.motivo === 'simulacao' ? `${vit?.j.curto ?? 'o avançado'} atirou-se para o chão` : penRev.motivo === 'foradaarea' ? 'a falta foi fora da área, livre' : 'não houve falta'}.`
        if (penRev.motivo === 'simulacao' && vit && !x.amarelosJogo[vit.j.id]) {
          x.amarelosJogo[vit.j.id] = 1
          p.estat.amarelos[ia]++
          contarCartao(cs[vit.j.id], 'amarelo')
          txt += ` Amarelo para ${vit.j.curto} por simulação.`
          evs.push({ minuto: min, tipo: 'var', lado: atac, texto: txt, rev: penRev })
          evs.push({ minuto: min, tipo: 'amarelo', lado: atac, jogadorId: vit.j.id, texto: `Amarelo para ${vit.j.curto} por simulação (${sigla(atac)}).` })
        } else evs.push({ minuto: min, tipo: 'var', lado: atac, texto: `${txt} ${atac === 'casa' ? 'Assobios nas bancadas.' : 'O estádio aplaude o VAR.'}`, rev: penRev })
        if (penRev.motivo === 'foradaarea') origem = 'livre'
        else penAnulado = true
        penRev = undefined
      }
    }
    if (origem === 'penalti' && falhado && x.var) {
      const vit = pesado(rvar, campo[atac].filter((c) => c.pos !== 'GR'), (c) => (c.pos === 'AV' ? 3 : c.pos === 'MED' ? 1.5 : 0.5))
      evs.push({ minuto: min, tipo: 'var', lado: atac, texto: `O árbitro manda seguir, mas o VAR chama-o ao monitor: falta sobre ${vit?.j.curto ?? 'o avançado'} dentro da área. Penálti ${paraNome(nomeClube(atac))}!`, rev: { caso: 'pedido', motivo: 'contacto', erro: true, clara: true, quem: 'var', mudou: true } })
    }
    if (penAnulado) {
      // Sem remate: o lance acaba na decisão do VAR.
    } else if (origem === 'penalti') {
      // Quem faz a falta (defesas faltosos e lentos) e quem a sofre (avançados rápidos).
      const faltoso = pesado(rng, defensores, (c) => PESO_FALTA[c.pos] * fatorFaltaPers(c.j) * (2.2 - c.f.vel))
      const sofreu = pesado(rng, atacantes, (c) => PESO_REMATE[c.pos] * c.f.vel ** 2)
      if (faltoso && sofreu) faltaPen = { faltoso, sofreu }
      x.penaltiMinuto = atac
      const escolhido = x.batedorPenalti != null ? atacantes.find((c) => c.j.id === x.batedorPenalti) : undefined
      x.batedorPenalti = undefined
      remC = escolhido ?? batedor ?? atacantes.slice().sort((a, b) => atributo(b.j, 'rem') - atributo(a.j, 'rem') || b.j.forca - a.j.forca)[0]
    } else if (esquema === 'area' || esquema === 'cruzar') {
      remC = pesado(rng, atacantes.filter((c) => c !== batedor), pesoCabeca)
    } else if (aerea) {
      remC = pesado(rng, atacantes.filter((c) => c.pos !== 'DEF'), pesoCabeca)
    } else if (esquema === 'entrada') {
      remC = pesado(rng, atacantes.filter((c) => c.pos !== 'DEF'), (c) => pesoRem(c, true) * c.f.rem ** 1.5)
    } else if (origem === 'livre' && esquema === 'direto' && batedor) {
      remC = batedor
    } else {
      remC = pesado(rng, atacantes, (c) => pesoRem(c, origem === 'longe'))
    }
    // Instrução de rematar de longe: na jogada corrida, metade das vezes tenta de fora.
    if (remC && origem === 'jogada' && remC.inst === 'rematar' && rng.chance(0.5)) origem = 'longe'
    if (falhado && !x.var && remC) {
      const vit = pesado(rvar, campo[atac].filter((c) => c.pos !== 'GR'), (c) => (c.pos === 'AV' ? 3 : c.pos === 'MED' ? 1.5 : 0.5)) ?? remC
      evs.push({ minuto: min, tipo: 'relato', lado: atac, jogadorId: vit.j.id, texto: `Falta sobre ${vit.j.curto} e o árbitro marca livre à entrada da área. Os jogadores ${doNome(nomeClube(atac))} juram que foi dentro!`, rev: { caso: 'pedido', motivo: 'contacto', erro: true, clara: rvar.chance(0.7) } })
    }
    // Bola nas costas (sempre no contra-ataque, às vezes na jogada): a armadilha do fora de jogo pode apanhar
    // o avançado (mais com linha alta e bons defesas, menos contra avançados rápidos); se não apanha, ele vai isolado.
    const costas = !!remC && (origem === 'contra' || (origem === 'jogada' && !aerea && rng.chance(P_PASSE_COSTAS * Math.min(1, linhaD.costas))))
    let foraJogo = false
    let tatica = false
    if (remC && costas) {
      const defsDEF = defensores.filter((c) => c.pos === 'DEF')
      const defQ = defsDEF.length ? defsDEF.reduce((s2, c) => s2 + c.f.def, 0) / defsDEF.length : 1
      // Quem joga ao contra-ataque (ou recuado, com um só homem na frente) treina as desmarcações: cai menos na armadilha.
      foraJogo = rng.chance(linhaD.foraJogo * clamp(1 / (fVel * fVel), 0.6, 1.4) * clamp(defQ, 0.85, 1.15) * (estA === 'contra' ? 0.6 : pAtac === 'defensiva' ? 0.7 : 1))
      if (foraJogo) {
        const fj = (p.estat.foras ??= [0, 0]); fj[ia]++
        const ultimo = defsDEF.slice().sort((a, b) => b.f.def - a.f.def)[0] ?? defensores[0]
        const A = remC.j.curto
        const txt = plD?.linha === 'alta'
          ? [`A linha alta de ${sigla(def)} sobe no tempo certo: ${A} em fora de jogo.`, `Armadilha do fora de jogo! ${A} fica sozinho, mas a bandeirola já está no ar.`]
          : [`${A} isola-se, mas a bandeirola sobe: fora de jogo.`, `${A} parte em velocidade, apanhado em fora de jogo por um passo.`]
        perigoMotor = true
        x.perigoMinuto = { lado: atac, tipo: 'foradejogo', atacanteId: remC.j.id, ...(ultimo ? { defensorId: ultimo.j.id } : {}), corredor: rng.int(-1, 1) as -1 | 0 | 1, texto: txt[rng.int(0, txt.length - 1)] }
      }
    }
    // Falta tática: quem defende corta o contra-ataque com falta (com ordem do mister, muito mais; a ganhar no fim, também).
    if (remC && origem === 'contra' && !foraJogo) {
      const dif = p.golos[1 - ia] - p.golos[ia]
      const pTat = (plD?.faltaTatica ? P_FALTA_TATICA_ORDEM : P_FALTA_TATICA) * (min >= 75 && dif > 0 ? 1.4 : 1)
      const cands = defensores.filter((c) => c.pos !== 'AV' && !x.amarelosJogo[c.j.id])
      if (cands.length && rng.chance(pTat)) {
        tatica = true
        const f = pesado(rng, cands, (c) => (c.pos === 'MED' ? 2 : 1.5) * fatorFaltaPers(c.j))!
        const fl = (p.estat.faltas ??= [0, 0]); fl[idx(def)]++
        evs.push({ minuto: min, tipo: 'relato', lado: def, jogadorId: f.j.id, outroId: remC.j.id, texto: `Falta tática de ${f.j.curto} a travar o contra-ataque de ${remC.j.curto}.` })
        if (rng.chance(P_AMARELO_TATICA * efc.cartoes[idx(def)])) darCartao(def, f, 'amarelo', ' por travar o contra-ataque')
      }
    }
    if (remC && !penAnulado && !foraJogo && !tatica) {
      let pasC: EmCampo | undefined
      if (origem === 'penalti' || (origem === 'livre' && esquema !== 'cruzar')) pasC = undefined
      else if (esquema === 'cruzar' || esquema === 'area' || esquema === 'curto' || aerea) {
        // Quem cruza (ou combina no canto curto): o batedor, senão o melhor passe.
        pasC = batedor && batedor !== remC ? batedor
          : pesado(rng, atacantes.filter((c) => c !== remC), (c) => PESO_PASSE[c.pos] * c.ef * c.f.pas ** 3)
      } else pasC = pesado(rng, atacantes.filter((c) => c !== remC), (c) => PESO_PASSE[c.pos] * c.ef * c.f.pas150)
      const grC = campo[def].find((c) => c.pos === 'GR')
      const defC = faltaPen ? faltaPen.faltoso : remC.marcador ? defensores.find((c) => c.j === remC!.marcador)
        : pesado(rng, defensores, (c) => (c.pos === 'DEF' ? 3 : 1) * c.f.def)
      const grEf = sd.gr
      let fOrig = origem === 'penalti' ? (personalidadeDe(remC.j) === 'frio' ? 7.7 : 7) : origem === 'longe' ? 0.45 : origem === 'contra' ? 1.5 : origem === 'livre' ? 0.7 : 1
      // Sessão de bolas paradas na semana (sessao.ts): cantos e livres mais perigosos a favor e mais bem defendidos contra.
      if (origem === 'canto' || origem === 'livre') {
        if (sessaoClube(mundo, p, atac) === 'bolas') fOrig *= BOLAS_FAVOR
        if (sessaoClube(mundo, p, def) === 'bolas') fOrig *= BOLAS_CONTRA
      }
      // Remate do rematador (e velocidade, no contra-ataque) contra o guarda-redes.
      let fRem = remC.f.rem80 * (origem === 'contra' ? remC.f.vel40 : 1)
      if (esquema === 'area' || esquema === 'cruzar') {
        // Cabeceamento: físico do rematador contra o dos melhores de cabeça deles; a zona fecha melhor a área.
        const fisDef = defensores.map((c) => c.f.fis).sort((x, y) => y - x).slice(0, 3)
        const md = fisDef.length ? fisDef.reduce((s2, v) => s2 + v, 0) / fisDef.length : 1
        fRem = Math.pow(remC.f.fis / md, 1.5) * (pasC ? pasC.f.pas ** 0.5 : 1)
        fOrig = (esquema === 'cruzar' ? 0.8 : 1.05) * (mcD === 'zona' || !mcD ? 0.9 : 1)
      } else if (esquema === 'curto') {
        fOrig = 0.95 * (pasC ? pasC.f.pas ** 1.5 : 1) * efc.passe * (mcD === 'homem' ? 1.1 : 1)
      } else if (esquema === 'entrada') {
        fOrig = 0.72 * remC.f.rem ** 1.2 * (mcD === 'zona' || !mcD ? 1.1 : 1)
      } else if (esquema === 'direto') {
        fOrig = 0.66 * remC.f.rem ** 1.2
      } else if (aerea) {
        // Bola longa/cruzamento: o físico do avançado contra os centrais deles, o passe de quem mete a bola.
        const fisDef = defensores.filter((c) => c.pos === 'DEF').map((c) => c.f.fis).sort((x, y) => y - x).slice(0, 2)
        const md = fisDef.length ? fisDef.reduce((s2, v) => s2 + v, 0) / fisDef.length : 1
        fRem = Math.pow(remC.f.fis / md, 1.5) * (pasC ? pasC.f.pas ** 0.5 : 1)
        fOrig = 0.95
      } else if (origem === 'jogada' && estA === 'posse') {
        // Jogada trabalhada: com bom passe a ocasião aparece mais limpa.
        fOrig = 1.06 * Math.pow(passeConstrucao(campo[atac]) * efc.passe, 1.5)
      } else if (origem === 'longe' && remC.inst === 'rematar') {
        // Quem tem ordem para rematar de longe e sabe rematar escolhe melhor o momento.
        fOrig = 0.5 * remC.f.rem ** 1.5
      }
      // Tempo: bola molhada engana os guarda-redes nos remates de longe; com o vento nas costas o remate
      // de longe ganha força e os cruzamentos chegam; contra o vento morrem pelo caminho.
      const vComVento = ladoComVento(direcaoVento(x.condicoes, p), parteMinuto(min, p.prolongamento))
      const fv = !vComVento ? undefined : vComVento === atac ? VENTO_FAVOR : VENTO_CONTRA
      if (origem === 'longe' || esquema === 'direto') fOrig *= efc.longe * (fv?.longe ?? 1)
      else if (esquema === 'area' || esquema === 'cruzar' || aerea) fOrig *= efc.cabeca * (fv?.cabeca ?? 1)
      // Bloco baixo: a área está cheia de gente.
      if (origem === 'jogada' && estD === 'contra') fOrig *= 0.88
      // Bola nas costas que passa a linha: contra uma linha alta vai isolado; contra uma baixa há sempre alguém.
      if (costas) fOrig *= linhaD.isolado * (plD?.linha === 'alta' ? clamp(fVel, 0.85, 1.25) : 1)
      else if (origem === 'jogada') fOrig *= plD?.linha === 'baixa' ? 0.96 : 1
      // Livre direto: ou bate na barreira, ou vai por cima dela.
      if (origem === 'livre' && esquema === 'direto') fOrig = 0.85 * remC.f.rem ** 1.2
      const pGolo = clamp(CONVERSAO * fOrig * Math.pow(q, 0.8) * Math.pow((remC.ef * fRem + 1) / (grEf + 1), 0.6), 0.01, 0.85)
      const rr = rng.next()
      const naBarreira = origem === 'livre' && esquema === 'direto' && rng.chance(clamp(P_BARREIRA / Math.pow(remC.f.rem, 1.2), 0.12, 0.45))
      an.xg[parteAn * 2 + ia] += naBarreira ? 0 : pGolo
      let desfecho: Lance['desfecho']
      if (naBarreira) desfecho = 'fora'
      else if (rr < pGolo) desfecho = 'golo'
      else if (rr < pGolo + (1 - pGolo) * 0.24) desfecho = 'defesa'
      else if (rr < pGolo + (1 - pGolo) * 0.27) desfecho = 'poste'
      else desfecho = 'fora'
      let corredor = (rng.int(-1, 1)) as -1 | 0 | 1
      // Com posições à medida, o lance nasce no corredor de quem o criou (no 2D vê-se de onde vem).
      const criador = pasC ?? remC
      if (estado.escalacoes[atac].posicoes && criador.y != null) corredor = criador.y < 24 ? -1 : criador.y > 44 ? 1 : 0
      const lance: Lance = {
        origem, rematadorId: remC.j.id, desfecho, corredor,
        ...(pasC ? { passadorId: pasC.j.id } : {}),
        ...(defC ? { defensorId: defC.j.id } : {}),
        ...(grC ? { guardaRedesId: grC.j.id } : {}),
        ...(esquema && (origem === 'canto' || origem === 'livre') ? { esquema } : {}),
        ...(remC.marcador ? { marcadorId: remC.marcador.id } : {}),
        ...(origem === 'jogada' && !aerea && transicao && tIni > 0.3 ? { recuperacao: true } : {}),
        ...(naBarreira ? { barreira: true } : {}),
        ...(costas && origem !== 'contra' ? { costas: true as const } : {}),
        ...(faltaPen ? { falta: { faltosoId: faltaPen.faltoso.j.id, sofreuId: faltaPen.sofreu.j.id } } : origem === 'livre' && lp ? { falta: { faltosoId: lp.faltosoId, sofreuId: lp.sofreuId } } : {}),
        ...(aerea ? { estilo: 'direto' as const } : origem === 'contra' && estA === 'contra' ? { estilo: 'contra' as const } : origem === 'jogada' && estA === 'posse' ? { estilo: 'posse' as const } : {}),
      }
      if (origem === 'contra') { const ct = (p.estat.contras ??= [0, 0]); ct[ia]++ }
      if (aerea) { const cb = (x.cabecas ??= [0, 0]); cb[ia]++ }
      p.estat.remates[ia]++
      houveRemate = true
      if (desfecho === 'golo' || desfecho === 'defesa') p.estat.rematesBaliza[ia]++
      if (desfecho === 'golo') {
        p.golos[ia]++
        // Nota: golos com cada um em campo, e se houve erro do defesa ou do guarda-redes.
        for (const c of campo[atac]) cs[c.j.id].gf++
        for (const c of campo[def]) cs[c.j.id].gc++
        const erroDef = !!defC && origem !== 'penalti' && rn.chance(0.12 * clamp((remC.ef + 1) / (defC.ef + 1), 0.7, 1.5))
        const erroGR = !!grC && origem !== 'penalti' && rn.chance((origem === 'longe' || esquema === 'direto' ? 0.18 : 0.04) * efc.erroGR)
        contarRemate(cs, lance, true, erroDef, erroGR)
        // O tempo também entra no relato do golo.
        const vComVento = ladoComVento(direcaoVento(x.condicoes, p), parteMinuto(min, p.prolongamento))
        const cauda = origem === 'longe' && vComVento === atac ? ' O vento ajudou!'
          : erroGR && (x.condicoes?.relvado === 'encharcado') ? ' A bola molhada escorregou das mãos do guarda-redes.' : ''
        const evG: EventoJogo = { minuto: min, tipo: 'golo', lado: atac, jogadorId: remC.j.id, outroId: pasC?.j.id, lance, texto: `${textoGolo(lance, remC.j.curto, pasC?.j.curto)}${cauda} (${sigla(atac)})` }
        evs.push(evG)
        const vale = verGolo(evG, penRev)
        // Quem sofre e fica a perder por um (ou empatado) carrega logo à procura da resposta.
        const difDef = p.golos[1 - ia] - p.golos[ia]
        if (vale && min >= 10 && min < 90 && (difDef === -1 || difDef === 0)) {
          x.reacao = { lado: def, ate: min + DURACAO_REACAO }
          evs.push({ minuto: min, tipo: 'postura', lado: def, texto: `${mundo.clubes[def === 'casa' ? p.casaId : p.foraId]?.nome ?? sigla(def)} ${difDef === 0 ? 'sofre o empate e responde logo: carrega à procura de voltar à frente.' : 'reage ao golo e carrega à procura do empate.'}` })
        } else if (vale && x.reacao?.lado === atac) x.reacao = undefined
      } else {
        // A bola que sobra: a defesa para a frente ou o poste deixam a bola viva na área. Quem chega primeiro
        // (velocidade e faro de golo) recarga; a defesa deles pode chegar antes e aliviar.
        const fSobra = clamp((remC.ef * fRem + 1) / (grEf + 1), 0.75, 1.3)
        const sobra = (desfecho === 'defesa' || desfecho === 'poste') && rng.chance((desfecho === 'poste' ? P_SOBRA_POSTE : P_SOBRA_DEFESA) * fSobra)
        const recC = sobra ? pesado(rng, atacantes, (c) => (c.pos === 'AV' ? 4 : c.pos === 'MED' ? 1.6 : 0.4) * (c === remC ? 0.6 : 1) * Math.pow(c.ef, 0.6) * c.f.vel40 * c.f.rem80) : undefined
        const alivia = !!recC && rng.chance(clamp(P_ALIVIO_RECARGA * Math.pow((sd.defesa + 1) / (sa.ataque + 1), 0.7), 0.2, 0.7))
        if (recC && !alivia) {
          contarRemate(cs, lance, false, false, false)
          p.estat.remates[ia]++
          const pG2 = clamp(CONVERSAO_RECARGA * Math.pow((recC.ef * recC.f.rem80 + 1) / (grEf + 1), 0.6), 0.08, 0.7)
          an.xg[parteAn * 2 + ia] += pG2
          const r2 = rng.next()
          const d2: Lance['desfecho'] = r2 < pG2 ? 'golo' : r2 < pG2 + (1 - pG2) * 0.4 ? 'defesa' : 'fora'
          const l2: Lance = {
            origem, rematadorId: recC.j.id, desfecho: d2, corredor,
            ...(defC ? { defensorId: defC.j.id } : {}), ...(grC ? { guardaRedesId: grC.j.id } : {}),
            ...(lance.esquema ? { esquema: lance.esquema } : {}), ...(lance.estilo ? { estilo: lance.estilo } : {}),
            recarga: { rematadorId: remC.j.id, desfecho: desfecho as 'defesa' | 'poste', ...(pasC ? { passadorId: pasC.j.id } : {}) },
          }
          const rc = (x.recargas ??= [0, 0]); rc[ia]++
          if (d2 === 'golo' || d2 === 'defesa') p.estat.rematesBaliza[ia]++
          const txt = textoRecarga(l2, recC.j.curto, remC.j.curto, grC?.j.curto)
          if (d2 === 'golo') {
            p.golos[ia]++
            for (const c of campo[atac]) cs[c.j.id].gf++
            for (const c of campo[def]) cs[c.j.id].gc++
            contarRemate(cs, l2, true, false, false)
            const evG2: EventoJogo = { minuto: min, tipo: 'golo', lado: atac, jogadorId: recC.j.id, lance: l2, texto: `${txt} (${sigla(atac)})` }
            evs.push(evG2)
            const vale2 = verGolo(evG2, penRev)
            const difDef = p.golos[1 - ia] - p.golos[ia]
            if (vale2 && min >= 10 && min < 90 && (difDef === -1 || difDef === 0)) {
              x.reacao = { lado: def, ate: min + DURACAO_REACAO }
              evs.push({ minuto: min, tipo: 'postura', lado: def, texto: `${mundo.clubes[def === 'casa' ? p.casaId : p.foraId]?.nome ?? sigla(def)} ${difDef === 0 ? 'sofre o empate e responde logo: carrega à procura de voltar à frente.' : 'reage ao golo e carrega à procura do empate.'}` })
            } else if (vale2 && x.reacao?.lado === atac) x.reacao = undefined
          } else {
            contarRemate(cs, l2, true, false, false)
            evs.push({ minuto: min, tipo: 'oportunidade', lado: atac, jogadorId: recC.j.id, outroId: remC.j.id, lance: l2, texto: txt })
            if (d2 === 'defesa' && rng.chance(0.45)) { p.estat.cantos[ia]++; x.cantoPendente = atac }
          }
        } else {
          const clara = desfecho === 'poste' || origem === 'penalti' || (desfecho === 'defesa' && rng.chance(0.3)) || (desfecho === 'fora' && rng.chance(0.06))
          contarRemate(cs, lance, clara, false, false)
          if (clara) evs.push({ minuto: min, tipo: 'oportunidade', lado: atac, jogadorId: remC.j.id, outroId: pasC?.j.id, lance, texto: textoOportunidade(lance, remC.j.curto, grC?.j.curto) + (alivia ? ' A defesa alivia a sobra.' : '') })
          else x.remateMinuto = { lado: atac, lance }
          // Canto ganho: bate-se no minuto seguinte (o alívio da sobra também vai muitas vezes para canto).
          if (desfecho !== 'poste' && rng.chance(alivia ? 0.5 : 0.3)) { p.estat.cantos[ia]++; x.cantoPendente = atac }
        }
      }
    }
    // Penálti: quem o fez pode ver amarelo (ou vermelho, se não foi à bola).
    if (faltaPen) {
      const fl = (p.estat.faltas ??= [0, 0]); fl[idx(def)]++
      const rc = rng.next()
      if (rc < P_VERMELHO_PENALTI * efc.cartoes[idx(def)]) darCartao(def, faltaPen.faltoso, 'vermelho', ' na falta do penálti')
      else if (rc < (P_VERMELHO_PENALTI + P_AMARELO_PENALTI) * efc.cartoes[idx(def)]) darCartao(def, faltaPen.faltoso, 'amarelo', ' na falta do penálti')
    }
  } else if (!cp && !lp && rng.chance(0.02 * (1 + 2 * Math.max(0, tFim)))) {
    p.estat.cantos[ia]++
    x.cantoPendente = atac
  }
  // Território no fim do minuto: depois de um remate (ou golo) a bola fica parada (pontapé de baliza ou saída);
  // sem remate, o ataque recicla para trás e a bola fica onde a jogada morreu (para quem a ganhar).
  if (houveRemate || evs.some((v) => v.tipo === 'golo')) { x.terreno = 0; x.terrenoParado = !x.cantoPendente }
  else x.terreno = clamp(tFim * RECICLA, -1, 1) * sA
  // Estatística: minutos com a bola no meio-campo de cada um, e bolas ganhas lá à frente.
  {
    const tc = tFim * sA
    x.terrenoVisto = Math.round(tc * 100) / 100
    const tt = (x.terrenoMin ??= [0, 0, 0])
    if (tc > 0.15) tt[0]++; else if (tc < -0.15) tt[1]++; else tt[2]++
    const lados = tt[0] + tt[1] || 1
    p.estat.territorio = [Math.round(100 * tt[0] / lados), 100 - Math.round(100 * tt[0] / lados)]
    if (transicao && tIni > 0.15) { const ra = (p.estat.recuperacoes ??= [0, 0]); ra[ia]++ }
  }
  // Janela dos últimos minutos (para a leitura do jogo: adjunto e treinadores da IA).
  {
    const jn = (x.janela ??= [])
    const lances = [...evs.filter((v) => (v.tipo === 'golo' || v.tipo === 'oportunidade') && v.lance).map((v) => v.lance!), ...(x.remateMinuto ? [x.remateMinuto.lance] : [])]
    const l0 = lances[0]
    const aereo = !!l0 && (l0.estilo === 'direto' || l0.esquema === 'area' || l0.esquema === 'cruzar')
    jn.push([ia, Math.round(tFim * sA * 100), houveRemate ? ia : -1, l0?.origem === 'contra' ? ia : -1, transicao && tIni > 0.15 ? ia : -1, aereo ? ia : -1])
    if (jn.length > JANELA) jn.shift()
    x.meioCasa = Math.round(100 * (set.casa.meio + 1) / (set.fora.meio + 1)) / 100
  }
  // Relato: a jogada nasceu de uma bola roubada lá à frente.
  {
    const k = evs.findIndex((v) => (v.tipo === 'golo' || v.tipo === 'oportunidade') && v.lance?.recuperacao)
    if (k >= 0) {
      const v = evs[k]
      const dfs = campo[def].filter((c) => c.pos === 'DEF' || c.pos === 'MED')
      const perdeu = dfs.length ? dfs[(min + v.jogadorId!) % dfs.length].j.curto : 'a defesa'
      const quem = mundo.jogadores[v.outroId ?? v.jogadorId!]?.curto ?? ''
      const txt = mcA === 'pressao'
        ? `A pressão alta do ${nomeClube(atac)} dá frutos: ${quem} rouba a bola a ${perdeu} à saída da área.`
        : `${quem} antecipa-se a ${perdeu} e ganha a bola no meio-campo do ${nomeClube(def)}.`
      evs.splice(k, 0, { minuto: min, tipo: 'relato', lado: atac, ...(v.outroId != null || v.jogadorId != null ? { jogadorId: v.outroId ?? v.jogadorId } : {}), texto: txt })
    }
  }
  // Remates e cantos puxam quem os faz para cima; um golo baralha (quem sofre reage, ver fatorAnimo).
  {
    const s = atac === 'casa' ? 1 : -1
    if (evs.some((v) => v.tipo === 'golo')) x.impeto *= 0.4
    else if (houveRemate) x.impeto = clamp(x.impeto + s * IMPULSO_REMATE, -1, 1)
    if (x.cantoPendente) x.impeto = clamp(x.impeto + s * IMPULSO_CANTO, -1, 1)
    // Relato: uma equipa que fica claramente por cima (e quando o jogo acalma).
    const imp = x.impeto
    const lado: Lado | undefined = imp > 0.5 ? 'casa' : imp < -0.5 ? 'fora' : undefined
    if (lado && x.porCima !== lado && min > 5 && min < 90) {
      x.porCima = lado
      evs.push({ minuto: min, tipo: 'relato', lado, texto: `${mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? sigla(lado)} está por cima: ${RELATO_POR_CIMA[(min + p.golos[0] * 3 + p.golos[1]) % RELATO_POR_CIMA.length]}` })
    } else if (!lado && x.porCima && Math.abs(imp) < 0.15) x.porCima = undefined
  }
  if (x.cantoMinuto === atac && plA?.canto) x.cantoEsquema = plA.canto
  // Perigo sem remate: um gerador à parte, feito do estado antes do minuto (não mexe no resultado).
  if (!houveRemate && !x.cantoMinuto && !perigoMotor) {
    const rv = rngLeve(((rngAntes ^ 0x27d4eb2f) + min * 0x9e3779b1) >>> 0 || 1)
    const kPost = pAtac === 'ofensiva' ? 1.15 : pAtac === 'defensiva' ? 0.85 : 1
    const kOrdem = x.ordem?.[atac] === 'abafar' ? 1.25 : x.ordem?.[atac] === 'queimar' ? 0.6 : 1
    if (rv.chance(clamp(0.4 * kPost * kOrdem * Math.pow(q, 0.5), 0.15, 0.6))) {
      x.perigoMinuto = gerarPerigo(rv, atac, campo[atac], campo[def], plA, mcD, estado.escalacoes[def].postura, fVel, sigla(atac), plD?.linha)
      if (x.perigoMinuto?.tipo === 'foradejogo') { const fj = (p.estat.foras ??= [0, 0]); fj[ia]++ }
    }
  }
  // Nota: o que o motor não conta (passes, desarmes, perdas de bola) sai do gerador da nota.
  // Ganha mais desarmes quem defende melhor; perde mais bolas quem passa pior.
  if (!houveRemate) {
    const r = rn.next()
    if (r < 0.5) contarDesarme(conta(pesado(rn, campo[def], (c) => PESO_DESARME[c.pos] * c.f.def * (c.ef + 40) * (c.inst === 'marcar' ? 1.3 : 1) * (c.alt ? Math.max(0.4, 1 - 0.5 * c.alt) : 1))))
    else if (r < 0.85) contarPerda(conta(pesado(rn, campo[atac], (c) => PESO_PERDA[c.pos] * (2.2 - c.f.pas) / (c.ef + 40))))
  }

  // Cartões e lesões.
  for (const lado of LADOS) {
    const il = idx(lado)
    const cl = campo[lado].filter((c) => !estado.fora.includes(c.j.id))
    if (!cl.length) continue
    // Marcação individual e pressão alta fazem mais faltas.
    const mcl = estado.escalacoes[lado].plano?.marcacao
    // Faz mais faltas quem corre atrás da bola: menos posse, e a perder na reta final.
    const quota = lado === 'casa' ? posseCasa : 1 - posseCasa
    const dl = p.golos[il] - p.golos[1 - il]
    const kFalta = clamp(0.55 + 0.9 * (1 - quota), 0.7, 1.3) * (min >= 70 && dl < 0 ? 1.15 : 1)
    // Faltas: cada uma pode dar cartão; a de quem defende perto da área dá um livre perigoso (batido no minuto seguinte).
    // O árbitro que apita tudo vê mais faltas (os cartões por falta descontam isso: dependem do perfil dele à parte).
    if (rng.chance(P_FALTA * kFalta * efc.faltas * (mcl === 'homem' ? 1.2 : mcl === 'pressao' ? 1.15 : 1))) {
      // Quem já tem amarelo joga com cuidado: arrisca muito menos a falta.
      const c = pesado(rng, cl, (c) => PESO_FALTA[c.pos] * fatorFaltaPers(c.j) * (x.amarelosJogo[c.j.id] ? 0.3 : 1))!
      const fl = (p.estat.faltas ??= [0, 0]); fl[il]++
      let zona: 'frontal' | 'lateral' | undefined
      if (lado === def && !x.cantoPendente && !x.livrePendente && min !== 45 && min < 90) {
        // Linha baixa defende junto à área: as faltas caem mais perto dela. Quem ataca melhor ganha mais livres.
        const pFr = P_LIVRE_FRONTAL * linhaDe(estado.escalacoes[lado].plano).perigo * clamp(Math.pow(q, 0.3), 0.85, 1.2)
        const rz = rng.next()
        zona = rz < pFr ? 'frontal' : rz < pFr + P_LIVRE_LATERAL ? 'lateral' : undefined
      }
      const rc = rng.next()
      const kC = efc.cartoes[il] / efc.faltas * (zona === 'frontal' ? 1.3 : 1)
      if (rc < P_CARTAO_FALTA * kC) {
        if (!x.amarelosJogo[c.j.id] && x.var && rvar.chance(P_AMARELO_ERA_VERMELHO * fatorErroVar(x, 'amarelo', lado === 'fora'))) {
          // O VAR chama o árbitro: a entrada era para vermelho.
          x.revisoes = (x.revisoes ?? 0) + 1
          vermelhoDireto(c, lado, `Amarelo para ${c.j.curto}... mas o VAR chama o árbitro ao monitor: entrada violenta, vermelho direto! (${sigla(lado)})`,
            { caso: 'amarelo', motivo: 'entrada', erro: true, clara: true, quem: 'var', mudou: true })
        } else darCartao(lado, c, 'amarelo')
      } else if (rc < (P_CARTAO_FALTA + P_VERMELHO_FALTA) * kC && !x.amarelosJogo[c.j.id]) {
        // Quem já tem amarelo não arrisca a entrada para vermelho.
        const rev = sortearRevisao(rvar, 'vermelho', perfilArb, lado === 'fora')
        if (x.var && rev.erro && rev.clara) {
          // O árbitro revê no monitor: era só para amarelo.
          rev.quem = 'var'
          rev.mudou = true
          x.revisoes = (x.revisoes ?? 0) + 1
          x.amarelosJogo[c.j.id] = 1
          p.estat.amarelos[il]++
          contarCartao(cs[c.j.id], 'amarelo')
          evs.push({ minuto: min, tipo: 'amarelo', lado, jogadorId: c.j.id, rev, texto: `Vermelho para ${c.j.curto}? O árbitro vai ao monitor e muda para amarelo (${sigla(lado)}).` })
        } else vermelhoDireto(c, lado, `Vermelho direto para ${c.j.curto}! (${sigla(lado)})`, rev)
      }
      if (zona) {
        const vit = pesado(rng, campo[atac].filter((v) => v.pos !== 'GR' && !estado.fora.includes(v.j.id)), (v) => PESO_REMATE[v.pos] * v.f.vel)
        if (vit) {
          const corredor = (zona === 'lateral' ? (rng.chance(0.5) ? -1 : 1) : rng.int(-1, 1)) as -1 | 0 | 1
          x.livrePendente = { lado: atac, zona, faltosoId: c.j.id, sofreuId: vit.j.id, corredor }
          const F = c.j.curto, V = vit.j.curto
          const texto = zona === 'frontal'
            ? `Falta de ${F} sobre ${V} à entrada da área: livre perigoso para ${sigla(atac)}.`
            : `${F} derruba ${V} junto à área, na ala: livre para cruzar (${sigla(atac)}).`
          evs.push({ minuto: min, tipo: 'relato', lado: atac, jogadorId: vit.j.id, outroId: c.j.id, texto })
          // No 2D: a falta (se o minuto não tem outro lance para mostrar).
          if (!houveRemate && !x.cantoMinuto && !perigoMotor) x.perigoMinuto = { lado: atac, tipo: 'falta', atacanteId: vit.j.id, defensorId: c.j.id, corredor, texto }
        }
      }
    }
    const vivos = cl.filter((c) => !estado.fora.includes(c.j.id))
    // Lesões: quem está cansado (ou voltou antes do tempo) arrisca mais. 1,15 é o risco médio de um onze normal.
    // Pernas sem energia lesionam-se mais (sobretudo músculos): tirar quem está de rastos também protege.
    const kEn = (c: EmCampo) => 1 + Math.max(0, ENERGIA_ESGOTADO + 10 - energiaDe(estado, c.j)) / 60
    const risco = vivos.reduce((s, c) => s + riscoLesao(c.j) * kEn(c), 0) / Math.max(1, vivos.length)
    if (vivos.length && rng.chance(0.0017 * efc.lesoes * risco / 1.15)) {
      const c = pesado(rng, vivos, (c) => riscoLesao(c.j) * c.f.fisLes * kEn(c))!
      const les = sortearLesao(rng, c.j)
      const duracao = les.jogos
      x.lesionados.push(c.j.id)
      estado.fora.push(c.j.id)
      evs.push({ minuto: min, tipo: 'lesao', lado, jogadorId: c.j.id, duracao, tipoLesao: les.tipo.id, texto: `${c.j.curto} sai lesionado: ${les.tipo.nome.toLowerCase()} (${duracao} ${duracao === 1 ? 'jogo' : 'jogos'}).` })
      if (x.autoSub[lado]) {
        // substituir() regista o evento em partida.eventos; passa para a lista deste minuto.
        const s = retirarLesionadoAuto(mundo, estado, lado, c.j.id)
        if (s) { p.eventos.pop(); evs.push(s) }
      }
    }
  }

  // Queimar tempo: o árbitro desconta mais e, de vez em quando, mostra amarelo por antijogo.
  for (const lado of LADOS) {
    if (x.ordem?.[lado] !== 'queimar') continue
    x.queimados = (x.queimados ?? 0) + 1
    const il = idx(lado)
    if (rng.chance(0.025 * efc.cartoes[il])) {
      const cl = campo[lado].filter((c) => !estado.fora.includes(c.j.id) && !x.amarelosJogo[c.j.id])
      const c = cl.find((c) => c.pos === 'GR') && rng.chance(0.5) ? cl.find((c) => c.pos === 'GR') : cl[rng.int(0, Math.max(0, cl.length - 1))]
      if (c) {
        x.amarelosJogo[c.j.id] = 1
        p.estat.amarelos[il]++
        contarCartao(cs[c.j.id], 'amarelo')
        evs.push({ minuto: min, tipo: 'amarelo', lado, jogadorId: c.j.id, texto: `Amarelo para ${c.j.curto} por queimar tempo (${sigla(lado)}).` })
      }
    }
  }

  // Treinadores da IA mexem na postura conforme o resultado.
  for (const lado of LADOS) {
    if (!x.autoSub[lado]) continue
    const nova = reacaoIA(min, p.golos[idx(lado)] - p.golos[1 - idx(lado)], estado.escalacoes[lado].postura)
    if (nova) {
      estado.escalacoes[lado].postura = nova
      evs.push({ minuto: min, tipo: 'postura', lado, texto: `${mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? sigla(lado)} ${TEXTO_REACAO[nova]}` })
    }
    const ord = ordemIA(min, p.golos[idx(lado)] - p.golos[1 - idx(lado)], x.ordem?.[lado])
    if (ord !== undefined) {
      (x.ordem ??= {})[lado] = ord ?? undefined
      if (ord) evs.push({ minuto: min, tipo: 'postura', lado, texto: `${mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? sigla(lado)} ${TEXTO_ORDEM[ord]}` })
    }
  }

  // Leitura do jogo: os treinadores da IA ajustam a equipa ao que veem; o adjunto avisa o mister.
  {
    const rl = rngLeve(((rngAntes ^ 0x6a09e667) + min * 0x85ebca6b) >>> 0 || 1)
    evs.push(...leiturasDoMinuto(mundo, estado, () => rl.next()))
  }
  // Pedidos de penálti que não eram nada (sem VAR: o banco pode pedir revisão; com VAR: o VAR espreita).
  if (!houveRemate && rvar.chance(P_PEDIDO_FALSO)) {
    const vit = pesado(rvar, campo[atac].filter((c) => c.pos === 'AV' || c.pos === 'MED'), (c) => (c.pos === 'AV' ? 3 : 1))
    if (vit) {
      const rev: Revisao = { caso: 'pedido', motivo: 'contacto', erro: false, clara: true }
      if (!x.var) evs.push({ minuto: min, tipo: 'relato', lado: atac, jogadorId: vit.j.id, rev, texto: `${vit.j.curto} cai na área e pede penálti. O árbitro manda jogar.` })
      else if (rvar.chance(0.4)) {
        rev.quem = 'var'
        rev.mudou = false
        x.revisoes = (x.revisoes ?? 0) + 1
        evs.push({ minuto: min, tipo: 'var', lado: atac, jogadorId: vit.j.id, rev, texto: `${vit.j.curto} cai na área. O VAR verifica um possível penálti: nada a assinalar, o jogo segue.` })
      }
    }
  }
  // Os treinadores da IA pedem revisão quando acham que o árbitro errou (e às vezes por desespero).
  for (const lado of LADOS) {
    if (!x.autoSub[lado] || pedidosRestantes(estado, lado) <= 0) continue
    for (const ev of evs.slice()) {
      if (!revisavelPor(ev, lado, min)) continue
      if (ev.rev!.caso === 'pedido' && evs.some((v) => v.tipo === 'golo' && v.lado === lado)) continue
      if (!rvar.chance(ev.rev!.erro ? 0.55 : 0.07)) continue
      evs.push(aplicarRevisao(mundo, estado, ev, lado))
      break
    }
  }
  x.rngVar = rvar.state()
  evs.push(...relatoEstilo(mundo, estado, min))
  // Pernas: cada minuto gasta energia; o intervalo e as pausas para beber água devolvem um bocado.
  gastarEnergia(mundo, estado)
  if (min > 60) {
    for (const l of LADOS) {
      const ids = estado.escalacoes[l].titulares.filter((id) => !estado.fora.includes(id) && mundo.jogadores[id]?.posicao !== 'GR')
      const js = ids.map((id) => mundo.jogadores[id]).filter(Boolean)
      an.energia[idx(l)] += js.length ? js.reduce((s2, j) => s2 + energiaDe(estado, j), 0) / js.length : 100
    }
    an.nEnergia++
  }
  evs.push(...relatoCondicoes(mundo, estado, min))
  if (min === 45) recuperarEnergia(mundo, estado, 8)
  evs.push(...cansacoDoMinuto(mundo, estado, min))
  if (min === 45) evs.push({ minuto: 45, tipo: 'intervalo', lado: 'casa', texto: `Intervalo: ${sigla('casa')} ${p.golos[0]}-${p.golos[1]} ${sigla('fora')}.` })
  if (min === 90) x.fimMinuto = 90 + rng.int(0, 4) + Math.min(3, Math.floor((x.queimados ?? 0) / 6)) + Math.min(2, Math.floor((x.revisoes ?? 0) / 2))
  if (min >= 90 && min >= x.fimMinuto) {
    const pc = Math.round((100 * x.posseAcum) / min)
    p.estat.posse = [pc, 100 - pc]
    p.jogada = true
    p.porque = explicar(mundo, p)
    p.notas = calcularNotas(cs, p.golos, p.estat.posse)
    evs.push({ minuto: min, tipo: 'fim', lado: 'casa', texto: `Fim do jogo: ${sigla('casa')} ${p.golos[0]}-${p.golos[1]} ${sigla('fora')}.` })
  } else {
    const pc = Math.round((100 * x.posseAcum) / min)
    p.estat.posse = [pc, 100 - pc]
  }
  // Minutos do prolongamento (taça): as cenas 2D precisam de saber para que lado se ataca.
  if (p.prolongamento) for (const ev of evs) ev.prol = true
  estado.rng = rng.state()
  x.rngNota = rn.state()
  p.eventos.push(...evs)
  return evs
}

/** Parte do jogo de um minuto (0 = 1.ª, 1 = 2.ª, 2 e 3 = prolongamento). */
function parteMinuto(min: number, prol?: boolean): number {
  if (min <= 45) return 0
  if (min <= 90 || !prol) return 1
  return min <= 105 ? 2 : 3
}

/** Minutos em que a IA olha para as pernas da equipa e troca quem está esgotado. */
const MINUTOS_TROCA_CANSACO = [58, 63, 68, 73, 78, 83]
/** Máximo de trocas por cansaço da IA por jogo (guarda sempre uma para lesões). */
const MAX_TROCAS_CANSACO = 3

/**
 * Cansaço no minuto: o relato avisa quem está esgotado (uma vez por jogador, até dois por equipa)
 * e os treinadores da IA trocam quem já não aguenta por um suplente que renda mais. Sem sorteios.
 */
function cansacoDoMinuto(mundo: Mundo, estado: EstadoJogo, min: number): EventoJogo[] {
  const x = ex(estado)
  const p = estado.partida
  const evs: EventoJogo[] = []
  const en = x.energia ?? {}
  for (const lado of LADOS) {
    const esc = estado.escalacoes[lado]
    const vivos = esc.titulares.map((id, i) => ({ id, i, j: mundo.jogadores[id] }))
      .filter((t) => t.j && !estado.fora.includes(t.id) && posicaoDoLugar(esc.formacao, t.i) !== 'GR')
    // Relato: um esgotado novo por minuto e por equipa.
    const esg = (x.esgotados ??= [])
    const jaDados = esg.filter((e) => e.lado === lado).length
    const novo = vivos.filter((t) => (en[t.id] ?? 100) < ENERGIA_ESGOTADO && !esg.some((e) => e.id === t.id)).sort((a, b) => (en[a.id] ?? 100) - (en[b.id] ?? 100))[0]
    if (novo && jaDados < 2 && min < 88) {
      esg.push({ id: novo.id, lado })
      const nome = mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? ''
      evs.push({ minuto: min, tipo: 'relato', lado, jogadorId: novo.id, texto: `${novo.j.curto} (${nome}) está esgotado: já não acompanha o jogo.` })
    }
    // A IA troca quem está de rastos (quem joga é o jogador: decide ele).
    if (!x.autoSub[lado] || !MINUTOS_TROCA_CANSACO.includes(min) || estado.subs[lado] >= MAX_SUBS - 1) continue
    const tc = (x.trocasCansaco ??= [0, 0])
    if (tc[idx(lado)] >= MAX_TROCAS_CANSACO) continue
    const cansado = vivos.filter((t) => (en[t.id] ?? 100) < ENERGIA_ESGOTADO + 8).sort((a, b) => (en[a.id] ?? 100) - (en[b.id] ?? 100))[0]
    if (!cansado) continue
    const pos = posicaoDoLugar(esc.formacao, cansado.i)
    const agora = forcaNoLugar(cansado.j, pos) * fatorEnergia(en[cansado.id] ?? 100)
    const cands = esc.suplentes.filter((id) => !estado.fora.includes(id) && mundo.jogadores[id] && mundo.jogadores[id].posicao !== 'GR')
    const valor = (id: number) => forcaNoLugar(mundo.jogadores[id], pos) * fatorEnergia(energiaInicial(mundo.jogadores[id]))
    const entra = cands.sort((a, b) => valor(b) - valor(a) || a - b)[0]
    if (entra == null || valor(entra) < agora) continue
    if (!substituir(mundo, estado, lado, cansado.id, entra)) continue
    tc[idx(lado)]++
    evs.push(p.eventos.pop()!)
  }
  return evs
}

/** Relato do tempo: como está o dia, quem tem o vento, pausas para beber água e o relvado a castigar o passe. */
function relatoCondicoes(mundo: Mundo, estado: EstadoJogo, min: number): EventoJogo[] {
  const x = ex(estado)
  const c = x.condicoes
  if (!c) return []
  const p = estado.partida
  const nome = (l: Lado) => mundo.clubes[l === 'casa' ? p.casaId : p.foraId]?.nome ?? ''
  const out: EventoJogo[] = []
  const linha = (texto: string, lado: Lado = 'casa') => out.push({ minuto: min, tipo: 'relato', lado, texto })
  const vento = direcaoVento(c, p)
  if (min === 1) {
    const rel = NOME_RELVADO[c.relvado]
    if (c.tempo === 'temporal') linha(`Chove torrencialmente: ${rel}, a bola vai parar nas poças.`)
    else if (c.tempo === 'chuva') linha(`Joga-se à chuva, com ${rel}: a bola vai prender e o passe curto sofre.`)
    else if (c.tempo === 'neve') linha(`Neve e ${rel}: cada passo custa e há perigo de lesões.`)
    else if (c.tempo === 'calor') linha(`Calor de ${c.graus}°: vai ser um jogo de resistência${c.graus >= 30 ? ', com pausas para beber água' : ''}.`)
    else if (c.tempo === 'nevoeiro') linha('Nevoeiro cerrado: de longe mal se vê a baliza.')
    else if (vento) linha(`Vento forte: na 1.ª parte é ${nome(ladoComVento(vento, 0)!)} que o tem nas costas.`, ladoComVento(vento, 0))
    else if (c.relvado === 'pesado' || c.relvado === 'gelado') linha(`Atenção ao ${rel}: o jogo vai ser mais físico.`)
  }
  if (vento && min === 46) {
    const l = ladoComVento(vento, 1)!
    linha(`Trocaram de campo: agora é ${nome(l)} que tem o vento a favor. Remates de longe a contar!`, l)
  }
  if (c.tempo === 'calor' && c.graus >= 30 && (min === 30 || min === 75)) {
    recuperarEnergia(mundo, estado, 5)
    linha(`Pausa para beber água (${c.graus}°): os jogadores recuperam o fôlego.`)
  }
  if (min === 60 && (c.relvado === 'pesado' || c.relvado === 'encharcado')) {
    const l = LADOS.find((k) => estado.escalacoes[k].plano?.estilo === 'posse')
    if (l) linha(`O ${NOME_RELVADO[c.relvado]} está a castigar o passe curto de ${nome(l)}: a bola não corre.`, l)
    else linha(`O ${NOME_RELVADO[c.relvado]} pesa nas pernas: a partir de agora as substituições contam a dobrar.`)
  }
  return out
}

const TIPOS_PERIGO: Perigo['tipo'][] = ['corte', 'desarme', 'foradejogo', 'gr', 'pressao', 'livre']

/** Escolhe e descreve uma jogada de perigo sem remate (só relato e 2D). */
function gerarPerigo(rv: Rng, atac: Lado, at: EmCampo[], df: EmCampo[], plA: PlanoJogo | undefined, mcD: Marcacao | undefined, postD: Postura, fVel: number, sigla: string, linhaD?: LinhaDefensiva): Perigo | undefined {
  const atacantes = at.filter((c) => c.pos !== 'GR')
  const defensores = df.filter((c) => c.pos !== 'GR')
  const gr = df.find((c) => c.pos === 'GR')
  if (!atacantes.length || !defensores.length) return undefined
  // Linha subida (pressão alta ou postura ofensiva) dá mais foras de jogo e mais bolas roubadas lá à frente.
  const subida = mcD === 'pressao' || postD === 'ofensiva'
  const pesos: Record<Perigo['tipo'], number> = {
    corte: 3 * (mcD === 'zona' || !mcD ? 1.2 : 1),
    desarme: 2.2 * (mcD === 'homem' ? 1.3 : 1),
    // Fora de jogo: a linha alta apanha muitos; a baixa quase nenhum.
    foradejogo: 1.4 * fVel * (subida ? 1.4 : 1) * (linhaD === 'alta' ? 2 : linhaD === 'baixa' ? 0.3 : 1),
    gr: gr ? 1.4 : 0,
    pressao: mcD === 'pressao' ? 2.6 : 0.5,
    // Os livres perto da área nascem das faltas do motor (ver avancarMinuto): aqui já não se inventam.
    livre: 0,
    falta: 0,
  }
  const tipo = pesado(rv, TIPOS_PERIGO, (t) => pesos[t])!
  const pesoAt = (c: EmCampo) => PESO_REMATE[c.pos] * Math.pow(c.ef, 0.6) * (tipo === 'foradejogo' ? c.f.vel ** 2 : c.f.rem)
  const pesoDf = (c: EmCampo) => PESO_DESARME[c.pos] * c.f.def * (c.ef + 40)
  // A pressão rouba a bola a quem sai a jogar (defesas e médios), lá atrás.
  const a = tipo === 'pressao'
    ? pesado(rv, atacantes, (c) => PESO_PERDA[c.pos === 'AV' ? 'GR' : c.pos] * (2.2 - c.f.pas))!
    : pesado(rv, atacantes, pesoAt)!
  const d = tipo === 'pressao'
    ? pesado(rv, defensores, (c) => (c.pos === 'AV' ? 3 : c.pos === 'MED' ? 2 : 0.3) * c.f.vel * (c.f.fis + 0.5))!
    : pesado(rv, defensores, pesoDf)!
  const corredor = rv.int(-1, 1) as -1 | 0 | 1
  const v = (l: string[]) => l[Math.floor(rv.next() * l.length)]
  const A = a.j.curto, D = d.j.curto
  let texto: string
  let batedorId: number | undefined
  let esquema: Lance['esquema'] | undefined
  switch (tipo) {
    case 'corte': texto = v([`Corte providencial de ${D} quando ${A} já se preparava para rematar.`, `${D} mete o pé e corta o cruzamento para ${A}.`, `Cruzamento perigoso para ${A}, mas ${D} afasta de cabeça.`]); break
    case 'desarme': texto = v([`Carrinho perfeito de ${D} a travar ${A} à entrada da área.`, `${A} entra na área, mas ${D} desarma no último momento.`, `${D} ganha o duelo a ${A} quando ia isolado.`]); break
    case 'foradejogo': texto = v([`${A} isola-se, mas a bandeirola sobe: fora de jogo.`, `Fora de jogo de ${A}, que já festejava.`, `${A} parte em velocidade, apanhado em fora de jogo por um passo.`]); break
    case 'gr': texto = v([`${gr!.j.curto} sai da baliza e fica com a bola antes de ${A}.`, `${gr!.j.curto} agarra com segurança o cruzamento para ${A}.`, `Saída corajosa de ${gr!.j.curto} aos pés de ${A}.`]); break
    case 'pressao': texto = v([`${D} pressiona e rouba a bola a ${A} à saída da área.`, `Pressão alta! ${D} recupera a bola nas costas de ${A}.`, `${A} demora a soltar e ${D} rouba-lhe a bola.`]); break
    default: {
      // Livre perto da área: o esquema ensaiado do plano, batido pelo batedor (ou pelo melhor passe).
      esquema = plA?.livre ?? (rv.chance(0.6) ? 'cruzar' : 'direto')
      const bat = (plA?.batedor != null ? atacantes.find((c) => c.j.id === plA.batedor) : undefined)
        ?? atacantes.slice().sort((x, y) => y.f.pas - x.f.pas)[0]
      batedorId = bat.j.id
      texto = esquema === 'direto'
        ? v([`Livre à entrada da área (${sigla}): ${bat.j.curto} bate à barreira.`, `${bat.j.curto} tenta o livre direto, mas a barreira corta.`])
        : v([`Livre ensaiado (${sigla}): ${bat.j.curto} cruza e ${D} afasta.`, `Livre lateral de ${bat.j.curto} para a área, ${D} alivia.`])
    }
  }
  return { lado: atac, tipo, atacanteId: a.j.id, defensorId: (tipo === 'gr' ? gr! : d).j.id, corredor, texto, ...(batedorId != null ? { batedorId } : {}), ...(esquema ? { esquema } : {}) }
}

/** Minutos em que a equipa que sofreu carrega à procura da resposta. */
const DURACAO_REACAO = 6

/**
 * Ânimo de quem ataca: depois de sofrer carrega (mais remates), a ganhar por muito relaxa,
 * e a perder por um nos últimos dez minutos joga com o desespero. `dif` = golos de quem ataca - golos do outro.
 */
function fatorAnimo(x: Extra, atac: Lado, min: number, dif: number): number {
  let f = 1
  // Em casa, o público empurra a resposta e o desespero do fim.
  const casa = atac === 'casa'
  if (x.reacao?.lado === atac && min <= x.reacao.ate) f *= casa ? 1.38 : 1.18
  if (dif >= 2) f *= 0.88
  if (min >= 80 && dif === -1) f *= casa ? 1.16 : 1.06
  // O jogo abre com o cansaço: começa estudado e acaba partido (a média do jogo fica igual).
  if (min <= 15) f *= 0.88
  else if (min > 75) f *= 1 + Math.min(0.2, 0.012 * (min - 75))
  return f
}

/** Quem carrega deixa espaço atrás: mais contra-ataques contra ele. `dif` = golos de quem defende - do outro. */
function fatorExposto(x: Extra, def: Lado, min: number, dif: number): number {
  let f = 1
  if (x.reacao?.lado === def && min <= x.reacao.ate) f *= 1.35
  if (min >= 80 && dif === -1) f *= 1.25
  return f
}

/**
 * Treinador da IA reage a uma expulsão: a ganhar ou empatado (e com tempo e trocas), tira o avançado
 * mais fraco e mete um defesa ou médio para fechar; a ganhar, fecha-se também na postura.
 */
function reagirExpulsao(mundo: Mundo, estado: EstadoJogo, lado: Lado, expulso: EmCampo): EventoJogo[] | null {
  const x = ex(estado)
  if (!x.autoSub[lado] || estado.minuto > 82 || estado.subs[lado] >= MAX_SUBS) return null
  const p = estado.partida
  const il = idx(lado)
  const dif = p.golos[il] - p.golos[1 - il]
  if (dif < 0) return null
  const esc = estado.escalacoes[lado]
  const avs = esc.titulares.map((id, i) => ({ id, pos: posicaoDoLugar(esc.formacao, i) }))
    .filter((t) => t.pos === 'AV' && !estado.fora.includes(t.id) && mundo.jogadores[t.id])
  // Só se ficar pelo menos um avançado (ou se o expulso era defesa e há dois na frente).
  if (avs.length < (expulso.pos === 'DEF' ? 1 : 2)) return null
  const sai = avs.sort((a, b) => mundo.jogadores[a.id].forca - mundo.jogadores[b.id].forca)[0]
  const posEntra: Posicao = expulso.pos === 'MED' ? 'MED' : 'DEF'
  const cands = esc.suplentes.filter((id) => !estado.fora.includes(id) && mundo.jogadores[id] && mundo.jogadores[id].posicao !== 'GR')
  if (!cands.length) return null
  const entra = cands.slice().sort((a, b) => forcaNoLugar(mundo.jogadores[b], posEntra) - forcaNoLugar(mundo.jogadores[a], posEntra))[0]
  if (!substituir(mundo, estado, lado, sai.id, entra)) return null
  const evs: EventoJogo[] = [p.eventos.pop()!]
  const nome = mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? ''
  if (dif > 0 && esc.postura !== 'defensiva') esc.postura = 'defensiva'
  evs.push({ minuto: estado.minuto, tipo: 'postura', lado, texto: `${nome} reage à expulsão: tira um avançado para fechar ${dif > 0 ? 'e segurar a vantagem' : 'o meio-campo'}.` })
  return evs
}

/** Ordem rápida: quem ataca remata mais (abafar) ou menos (queimar); quem defende a queimar tempo também deixa jogar menos. */
const FATOR_ORDEM_ATACA: Record<string, number> = { '': 1, queimar: 0.7, abafar: 1.18 }
const FATOR_ORDEM_DEFENDE: Record<string, number> = { '': 1, queimar: 0.85, abafar: 1.05 }

/** Ritmo de remate por estilo (em jogadas de ataque): a posse espera, o direto despacha. */
const FATOR_REMATE_ESTILO: Record<Estilo | 'misto', number> = { misto: 1, posse: 0.78, direto: 1.12, contra: 0.95 }
/** Passes por minuto inteiro com bola (antes do passe dos jogadores). */
const PASSES_MINUTO: Record<Estilo | 'misto', number> = { misto: 10, posse: 14, direto: 6, contra: 8 }

/**
 * Linhas de relato sobre o estilo de cada equipa: no arranque, e quando os números o mostram
 * (posse, contra-ataques, bolas longas, pressão). Só lê o que já aconteceu; não decide nada.
 */
function relatoEstilo(mundo: Mundo, estado: EstadoJogo, min: number): EventoJogo[] {
  const MOMENTOS = [3, 27, 52, 71]
  if (!MOMENTOS.includes(min)) return []
  const p = estado.partida
  const x = ex(estado)
  const nome = (l: Lado) => mundo.clubes[l === 'casa' ? p.casaId : p.foraId]?.nome ?? ''
  const out: EventoJogo[] = []
  const pc = Math.round((100 * x.posseAcum) / Math.max(1, min))
  const posse: Record<Lado, number> = { casa: pc, fora: 100 - pc }
  for (const l of LADOS) {
    const esc = estado.escalacoes[l]
    const est = esc.plano?.estilo
    const o = outro(l)
    const i = idx(l), io = idx(o)
    const pressao = esc.plano?.marcacao === 'pressao'
    const linha = (texto: string) => out.push({ minuto: min, tipo: 'relato', lado: l, texto })
    if (min === 3) {
      if (est) linha(`${nome(l)} ${TEXTO_ESTILO[est]}.`)
      else if (pressao) linha(`${nome(l)} sobe as linhas e pressiona logo à saída.`)
      continue
    }
    const contras = p.estat.contras?.[i] ?? 0
    const cab = x.cabecas?.[i] ?? 0
    const pressAdv = estado.escalacoes[o].plano?.marcacao === 'pressao'
    if (est === 'posse' && posse[l] >= 57) {
      const fecha = p.estat.remates[i] <= p.estat.remates[io]
      linha(fecha ? `${nome(l)} tem ${posse[l]}% de bola, mas ${nome(o)} fecha os caminhos para a baliza.` : `${nome(l)} manda no jogo: ${posse[l]}% de posse e ${p.estat.passes?.[i] ?? 0} passes.`)
    } else if (est === 'posse' && pressAdv && posse[l] < 50) {
      linha(`A pressão de ${nome(o)} está a roubar bolas à saída de ${nome(l)}.`)
    } else if (est === 'contra' && contras >= 2) {
      linha(`Os contra-ataques de ${nome(l)} fazem estragos: ${contras} já acabaram em remate.`)
    } else if (est === 'contra' && min >= 52 && contras === 0) {
      linha(`${nome(l)} espera atrás, mas o contra-ataque ainda não apareceu.`)
    } else if (est === 'direto' && cab >= 2) {
      linha(pressAdv ? `As bolas longas de ${nome(l)} saltam por cima da pressão: ${cab} cabeceamentos na área.` : `${nome(l)} procura a cabeça dos avançados: ${cab} bolas longas já deram remate.`)
    } else if (pressao && min >= 71) {
      linha(`A pressão alta começa a pesar nas pernas de ${nome(l)}.`)
    } else if (pressao && posse[l] >= 55) {
      linha(`A pressão alta de ${nome(l)} não deixa ${nome(o)} respirar: ${posse[l]}% de posse.`)
    } else if (est && min === 52) {
      linha(`${nome(l)} continua fiel ao ${NOME_ESTILO[est].toLowerCase()}.`)
    }
  }
  return out
}

export const TEXTO_ORDEM: Record<Ordem, string> = {
  queimar: 'começa a queimar tempo: demora nas reposições e nas substituições.',
  abafar: 'vai com tudo para a frente: abafa o adversário mas deixa espaço atrás.',
}

/** Ordem rápida que a IA escolhe: undefined = manter, null = desligar. */
export function ordemIA(minuto: number, dif: number, atual: Ordem | undefined): Ordem | null | undefined {
  const quer: Ordem | null = minuto >= 82 && dif >= 1 && dif <= 2 ? 'queimar' : minuto >= 85 && dif === -1 ? 'abafar' : null
  return quer === (atual ?? null) ? undefined : quer
}

/** Dá ou tira uma ordem rápida a um lado (null tira). Fica no relato. */
export function mudarOrdem(mundo: Mundo, estado: EstadoJogo, lado: Lado, ordem: Ordem | null): void {
  const x = ex(estado)
  if ((x.ordem?.[lado] ?? null) === ordem) return
  ;(x.ordem ??= {})[lado] = ordem ?? undefined
  const p = estado.partida
  const nome = mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? ''
  p.eventos.push({ minuto: estado.minuto, tipo: 'postura', lado, texto: `${nome} ${ordem ? TEXTO_ORDEM[ordem] : 'volta a jogar normalmente.'}` })
}

/** Ordem rápida em vigor num lado. */
export function ordemDe(estado: EstadoJogo, lado: Lado): Ordem | undefined {
  return ex(estado).ordem?.[lado]
}

const TEXTO_REACAO: Record<Postura, string> = {
  ofensiva: 'arrisca tudo e passa a jogar ao ataque.',
  defensiva: 'fecha-se atrás para segurar o resultado.',
  equilibrada: 'volta a jogar de forma equilibrada.',
}

/** Postura que um treinador da IA escolhe a meio do jogo, ou null para manter. `dif` = golos marcados - sofridos. */
export function reacaoIA(minuto: number, dif: number, atual: Postura): Postura | null {
  // Ao intervalo, quem perde por dois ou mais já não espera pelos 60'.
  if (minuto < 60) return minuto >= 46 && dif === -2 && atual !== 'ofensiva' ? 'ofensiva' : null
  let quer: Postura | null = null
  if (dif < 0 && dif >= -2) quer = 'ofensiva'
  else if (dif === 1 && minuto >= 75) quer = 'defensiva'
  else if (dif >= 3 || dif <= -3) quer = 'equilibrada'
  return quer && quer !== atual ? quer : null
}

function explicar(mundo: Mundo, p: Partida): string {
  const [gc, gf] = p.golos
  const s = p.estat
  if (gc === gf) {
    const dom = s.posse[0] >= s.posse[1] ? 0 : 1
    const nome = mundo.clubes[dom === 0 ? p.casaId : p.foraId]?.nome ?? ''
    if (s.posse[dom] >= 58) return `Empate apesar do domínio de ${nome}: ${s.posse[dom]}% de posse.`
    return `Jogo equilibrado: ${s.posse[0]}%-${s.posse[1]}% de posse e ${s.remates[0]}-${s.remates[1]} em remates.`
  }
  const v = gc > gf ? 0 : 1
  const d = 1 - v
  const nome = mundo.clubes[v === 0 ? p.casaId : p.foraId]?.nome ?? ''
  if (s.vermelhos[d] > s.vermelhos[v]) return `${nome} aproveitou a expulsão no adversário.`
  const golosV = p.eventos.filter((e) => e.tipo === 'golo' && e.lado === (v === 0 ? 'casa' : 'fora'))
  const marca = (est: 'posse' | 'direto' | 'contra') => golosV.filter((e) => e.lance?.estilo === est).length
  if (marca('contra') >= 2 || (marca('contra') >= 1 && s.posse[v] <= 42)) return `${nome} ganhou em contra-ataque: ${s.posse[v]}% de posse, mas ${marca('contra')} ${marca('contra') === 1 ? 'golo' : 'golos'} em saídas rápidas.`
  if (marca('direto') >= 2) return `${nome} ganhou no ar: ${marca('direto')} golos de cabeça em bolas longas.`
  if (marca('posse') >= 1 && s.posse[v] >= 58) return `${nome} cansou o adversário com a bola: ${s.posse[v]}% de posse e ${s.passes?.[v] ?? 0} passes.`
  if (s.posse[v] >= 56) return `${nome} dominou o meio-campo: ${s.posse[v]}% de posse e ${s.remates[v]} remates.`
  if (s.remates[v] < s.remates[d]) return `Eficácia de ${nome}: ${p.golos[v]} golos em ${s.remates[v]} remates.`
  return `${nome} criou mais perigo: ${s.remates[v]} remates contra ${s.remates[d]}.`
}

/** Substituição: devolve false se não for permitida. */
export function substituir(mundo: Mundo, estado: EstadoJogo, lado: Lado, saiId: number, entraId: number): boolean {
  const x = ex(estado)
  const esc = estado.escalacoes[lado]
  if (estado.partida.jogada) return false
  if (estado.subs[lado] >= MAX_SUBS) return false
  const i = esc.titulares.indexOf(saiId)
  if (i < 0 || x.expulsos.includes(saiId)) return false
  if (!esc.suplentes.includes(entraId) || estado.fora.includes(entraId) || !mundo.jogadores[entraId]) return false
  esc.titulares[i] = entraId
  esc.suplentes = esc.suplentes.filter((id) => id !== entraId)
  if (!estado.fora.includes(saiId)) estado.fora.push(saiId)
  estado.subs[lado]++
  const sai = mundo.jogadores[saiId]?.curto ?? '?'
  const entra = mundo.jogadores[entraId].curto
  // Quem sai de rastos: o relato diz que a troca foi por cansaço.
  const jSai = mundo.jogadores[saiId]
  const eSai = jSai && !x.lesionados.includes(saiId) ? energiaDe(estado, jSai) : 100
  const cans = eSai < ENERGIA_CANSADO ? ` (sem pernas, ${Math.round(eSai)}% de energia)` : ''
  estado.partida.eventos.push({
    minuto: estado.minuto, tipo: 'substituicao', lado, jogadorId: saiId, outroId: entraId,
    texto: `Substituição: sai ${sai}${cans}, entra ${entra}.`,
  })
  return true
}

const NOME_POSTURA: Record<Postura, string> = { defensiva: 'defensiva', equilibrada: 'equilibrada', ofensiva: 'ofensiva' }

export function mudarPostura(estado: EstadoJogo, lado: Lado, postura: Postura): void {
  const esc = estado.escalacoes[lado]
  if (esc.postura === postura) return
  esc.postura = postura
  estado.partida.eventos.push({
    minuto: estado.minuto, tipo: 'postura', lado,
    texto: `${lado === 'casa' ? 'A equipa da casa' : 'A equipa visitante'} passa a jogar de forma ${NOME_POSTURA[postura]}.`,
  })
}

/** Estilo e pressão alta de cada lado, para o campo 2D ao vivo. */
export function estilosDoJogo(estado: EstadoJogo): { estilos: Partial<Record<Lado, Estilo>>; pressao: Partial<Record<Lado, boolean>>; linhas: Partial<Record<Lado, LinhaDefensiva>> } {
  const e = estado.escalacoes
  return {
    estilos: { casa: e.casa.plano?.estilo, fora: e.fora.plano?.estilo },
    pressao: { casa: e.casa.plano?.marcacao === 'pressao', fora: e.fora.plano?.marcacao === 'pressao' },
    linhas: { casa: e.casa.plano?.linha, fora: e.fora.plano?.linha },
  }
}

/** Muda o estilo de jogo a meio do jogo (undefined = misto). Fica no relato. */
export function mudarEstilo(mundo: Mundo, estado: EstadoJogo, lado: Lado, estilo: Estilo | undefined): void {
  const esc = estado.escalacoes[lado]
  if (esc.plano?.estilo === estilo || estado.partida.jogada) return
  const plano = { ...(esc.plano ?? {}) }
  if (estilo) plano.estilo = estilo
  else delete plano.estilo
  esc.plano = plano
  const p = estado.partida
  const nome = mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]?.nome ?? ''
  p.eventos.push({ minuto: estado.minuto, tipo: 'relato', lado, texto: estilo ? `${nome} muda de estilo: agora ${TEXTO_ESTILO[estilo]}.` : `${nome} deixa o estilo fixo e mistura o jogo.` })
}

const TEXTO_MARCACAO: Record<Marcacao, string> = { zona: 'passa a marcar à zona', homem: 'passa a marcar homem a homem', pressao: 'sobe as linhas e pressiona alto' }

/** Muda a marcação a meio do jogo (intervalo, pausas). */
export function mudarMarcacao(estado: EstadoJogo, lado: Lado, marcacao: Marcacao): void {
  const esc = estado.escalacoes[lado]
  if ((esc.plano?.marcacao ?? 'zona') === marcacao || estado.partida.jogada) return
  esc.plano = { ...(esc.plano ?? {}), marcacao }
  estado.partida.eventos.push({
    minuto: estado.minuto, tipo: 'postura', lado,
    texto: `${lado === 'casa' ? 'A equipa da casa' : 'A equipa visitante'} ${TEXTO_MARCACAO[marcacao]}.`,
  })
}

const TEXTO_LINHA: Record<LinhaDefensiva, string> = { alta: 'sobe a linha defensiva: armadilha do fora de jogo', media: 'volta a defender com a linha no meio', baixa: 'baixa a linha e defende junto à área' }

/** Muda a altura da linha defensiva a meio do jogo. Fica no relato. */
export function mudarLinha(estado: EstadoJogo, lado: Lado, linha: LinhaDefensiva): void {
  const esc = estado.escalacoes[lado]
  if ((esc.plano?.linha ?? 'media') === linha || estado.partida.jogada) return
  const plano = { ...(esc.plano ?? {}) }
  if (linha === 'media') delete plano.linha
  else plano.linha = linha
  esc.plano = plano
  estado.partida.eventos.push({ minuto: estado.minuto, tipo: 'postura', lado, texto: `${lado === 'casa' ? 'A equipa da casa' : 'A equipa visitante'} ${TEXTO_LINHA[linha]}.` })
}

/** Liga ou desliga as faltas táticas (cortar contra-ataques com falta). */
export function mudarFaltaTatica(estado: EstadoJogo, lado: Lado, sim: boolean): void {
  const esc = estado.escalacoes[lado]
  if (!!esc.plano?.faltaTatica === sim || estado.partida.jogada) return
  const plano = { ...(esc.plano ?? {}) }
  if (sim) plano.faltaTatica = true
  else delete plano.faltaTatica
  esc.plano = plano
  estado.partida.eventos.push({ minuto: estado.minuto, tipo: 'postura', lado, texto: `${lado === 'casa' ? 'A equipa da casa' : 'A equipa visitante'} ${sim ? 'passa a cortar os contra-ataques com falta.' : 'deixa de fazer faltas táticas.'}` })
}

/**
 * Muda a formação a meio do jogo: o guarda-redes fica, os outros dez são arrumados nos
 * novos lugares (primeiro pela posição natural, depois quem render mais no lugar que sobra).
 * Expulsos e lesionados continuam fora; não gasta substituições.
 */
export function mudarFormacao(mundo: Mundo, estado: EstadoJogo, lado: Lado, formacao: Formacao): void {
  const esc = estado.escalacoes[lado]
  if (esc.formacao === formacao || estado.partida.jogada) return
  const [d, m, a] = contagem(formacao)
  const lugares: Posicao[] = ['GR', ...Array<Posicao>(d).fill('DEF'), ...Array<Posicao>(m).fill('MED'), ...Array<Posicao>(a).fill('AV')]
  const gr = esc.titulares[0]
  const outros = esc.titulares.slice(1)
  const fora = new Set(estado.fora)
  const escolha: (number | undefined)[] = lugares.map((_, i) => (i === 0 ? gr : undefined))
  const usados = new Set<number>([gr])
  // Os que estão em campo primeiro (os de fora ficam com os lugares que sobrarem).
  const jog = (id: number) => mundo.jogadores[id]
  const ordem = outros.filter((id) => !fora.has(id)).sort((x, y) => (jog(y)?.forca ?? 0) - (jog(x)?.forca ?? 0))
  lugares.forEach((pos, i) => {
    if (i === 0) return
    const id = ordem.find((k) => !usados.has(k) && jog(k)?.posicao === pos)
    if (id != null) { escolha[i] = id; usados.add(id) }
  })
  lugares.forEach((pos, i) => {
    if (escolha[i] !== undefined) return
    let melhor: number | undefined
    for (const k of ordem) {
      if (usados.has(k) || !jog(k)) continue
      if (melhor == null || forcaNoLugar(jog(k), pos) > forcaNoLugar(jog(melhor), pos)) melhor = k
    }
    if (melhor != null) { escolha[i] = melhor; usados.add(melhor) }
  })
  const resto = outros.filter((id) => !usados.has(id))
  lugares.forEach((_, i) => { if (escolha[i] === undefined) escolha[i] = resto.shift() })
  esc.titulares = escolha.filter((id): id is number => id !== undefined)
  esc.formacao = formacao
  delete esc.posicoes
  estado.partida.eventos.push({
    minuto: estado.minuto, tipo: 'postura', lado,
    texto: `${lado === 'casa' ? 'A equipa da casa' : 'A equipa visitante'} muda para ${formacao}.`,
  })
}

/**
 * O treinador arrastou um jogador no campo tático a meio do jogo (intervalo, pausa ou com o jogo a correr).
 * Muda posições, papéis e formação; não gasta substituições. Devolve false se o movimento não for permitido.
 */
export function mudarPosicoes(mundo: Mundo, estado: EstadoJogo, lado: Lado, id: number, ponto: Ponto): boolean {
  const esc = estado.escalacoes[lado]
  const i = esc.titulares.indexOf(id)
  if (estado.partida.jogada || i <= 0 || estado.fora.includes(id)) return false
  const nova = moverJogador(esc, i, ponto)
  if (!nova) return false
  const antes: Escalacao = { ...esc }
  esc.titulares = nova.titulares
  esc.formacao = nova.formacao
  if (nova.posicoes) esc.posicoes = nova.posicoes
  else delete esc.posicoes
  // Uma linha por jogador e por minuto no relato (arrastar várias vezes não enche o relato).
  const texto = textoMovimento(antes, esc, id, mundo.jogadores[id]?.curto ?? '?')
  const evs = estado.partida.eventos
  const ult = evs[evs.length - 1]
  const ev: EventoJogo = { minuto: estado.minuto, tipo: 'postura', lado, jogadorId: id, texto }
  if (ult && ult.tipo === 'postura' && ult.minuto === estado.minuto && ult.lado === lado && ult.jogadorId === id) evs[evs.length - 1] = ev
  else evs.push(ev)
  return true
}

/** Volta às posições base da formação atual (a meio do jogo). */
export function reporPosicoes(estado: EstadoJogo, lado: Lado): void {
  const esc = estado.escalacoes[lado]
  if (!esc.posicoes || estado.partida.jogada) return
  delete esc.posicoes
  estado.partida.eventos.push({
    minuto: estado.minuto, tipo: 'postura', lado,
    texto: `${lado === 'casa' ? 'A equipa da casa' : 'A equipa visitante'} volta às posições do ${esc.formacao}.`,
  })
}

/** Joga o jogo inteiro de uma vez (para os jogos das outras divisões e para testes). */
export function simularJogo(mundo: Mundo, partida: Partida, casa: Escalacao, fora: Escalacao, semente: number): Partida {
  const e = iniciarJogo(mundo, partida, casa, fora, semente)
  let guarda = 0
  while (!e.partida.jogada && guarda++ < 200) avancarMinuto(mundo, e)
  return e.partida
}

/** Quem teve a bola no último minuto jogado (undefined antes do apito inicial). */
export function posseDoMinuto(estado: EstadoJogo): Lado | undefined {
  return ex(estado).posseMinuto
}

/** Remate sem perigo e canto do último minuto (para o campo 2D ao vivo). */
export function lancesDoMinuto(estado: EstadoJogo): { remate?: { lado: Lado; lance: Lance }; canto?: Lado; cantoEsquema?: Lance['esquema']; perigo?: Perigo; dominio?: number; terreno?: number } {
  const x = ex(estado)
  return {
    ...(x.impeto ? { dominio: x.impeto } : {}),
    ...(x.terrenoVisto != null ? { terreno: x.terrenoVisto } : {}),
    ...(x.remateMinuto ? { remate: x.remateMinuto } : {}), ...(x.cantoMinuto ? { canto: x.cantoMinuto } : {}),
    ...(x.cantoEsquema ? { cantoEsquema: x.cantoEsquema } : {}), ...(x.perigoMinuto ? { perigo: x.perigoMinuto } : {}),
  }
}

/** Cartão de um jogador no jogo: amarelo, expulso por 2.º amarelo, ou vermelho direto. */
export type CartaoJogo = 'amarelo' | 'segundo' | 'vermelho'

/**
 * Cartões de cada jogador neste jogo, por id (a única fonte: os amarelos e as expulsões que o motor
 * usa para decidir). Segue o jogador em substituições, mudanças de formação e prolongamento.
 */
export function cartoesDoJogo(estado: { [extra: string]: unknown }): Record<number, CartaoJogo> {
  const x = estado as unknown as Partial<Extra>
  const out: Record<number, CartaoJogo> = {}
  for (const k of Object.keys(x.amarelosJogo ?? {})) {
    const id = Number(k)
    if ((x.amarelosJogo![id] ?? 0) >= 1) out[id] = 'amarelo'
  }
  for (const id of x.expulsos ?? []) out[id] = (x.amarelosJogo?.[id] ?? 0) >= 2 ? 'segundo' : 'vermelho'
  return out
}

/** Os mesmos cartões, lidos dos eventos de uma partida já jogada (resumo, ficha). */
export function cartoesDosEventos(eventos: readonly EventoJogo[]): Record<number, CartaoJogo> {
  const out: Record<number, CartaoJogo> = {}
  for (const ev of eventos) {
    if (ev.jogadorId == null) continue
    if (ev.tipo === 'amarelo') out[ev.jogadorId] = 'amarelo'
    // Um vermelho direto a quem já tinha amarelo continua a ser vermelho direto (como no estado do motor).
    else if (ev.tipo === 'vermelho') out[ev.jogadorId] = out[ev.jogadorId] === 'amarelo' && ev.texto.startsWith('Segundo amarelo') ? 'segundo' : 'vermelho'
  }
  return out
}

/** Notas de agora (provisórias a meio do jogo, finais no fim). */
export function notasDoJogo(estado: EstadoJogo): Record<number, number> {
  const p = estado.partida
  return calcularNotas(ex(estado).contas ?? {}, p.golos, p.estat.posse)
}

/** Contas de um jogador no jogo (remates, desarmes, defesas...), para a UI. */
export function contaDoJogador(estado: EstadoJogo, id: number): ContaJogo | undefined {
  return ex(estado).contas?.[id]
}

/** Árbitro e tempo de um jogo a decorrer (jogos gravados antes desta versão: calculados do id). */
export function condicoesDoJogo(mundo: Mundo, estado: EstadoJogo): Condicoes {
  return ex(estado).condicoes ?? condicoesDe(estado.partida, mundo)
}

/** Lado a quem foi marcado penálti no último minuto jogado (ou undefined). */
export function penaltiDoMinuto(estado: EstadoJogo): Lado | undefined {
  return ex(estado).penaltiMinuto
}

/** Quem bate o próximo penálti (escolha do mister no momento). */
export function escolherBatedorPenalti(estado: EstadoJogo, id: number): void {
  ex(estado).batedorPenalti = id
}

/** Quem bateria um penálti agora, se o mister não escolher: o batedor do plano em campo, senão o melhor remate. */
export function batedorPenaltiAuto(mundo: Mundo, estado: EstadoJogo, lado: Lado): number | undefined {
  const at = emCampo(mundo, estado, lado).filter((c) => c.pos !== 'GR')
  const pl = estado.escalacoes[lado].plano
  const b = pl?.batedor != null ? at.find((c) => c.j.id === pl.batedor) : undefined
  return (b ?? at.slice().sort((a, c) => atributo(c.j, 'rem') - atributo(a.j, 'rem') || c.j.forca - a.j.forca)[0])?.j.id
}

/**
 * Avança um minuto, mas se o árbitro der penálti a `lado` (e o mister ainda não escolheu quem bate),
 * desfaz o minuto e devolve `penalti: true`: o ecrã pára, o mister escolhe, e o mesmo minuto volta a ser jogado
 * igual (o gerador é o mesmo) até ao penálti, agora com o batedor escolhido.
 */
export function avancarComPenalti(mundo: Mundo, estado: EstadoJogo, lado: Lado): { evs: EventoJogo[]; penalti: boolean; aviso?: EventoJogo } {
  const x = ex(estado)
  const escolhido = x.batedorPenalti != null
  const antes = JSON.stringify(estado)
  const evs = avancarMinuto(mundo, estado)
  if (escolhido || x.penaltiMinuto !== lado) return { evs, penalti: false }
  // O aviso: só a falta que dá o penálti (quem é derrubado e por quem), sem o desfecho.
  const pen = evs.find((ev) => ev.lado === lado && ev.lance?.origem === 'penalti')
  let aviso: EventoJogo | undefined
  if (pen?.lance) {
    const p = estado.partida
    const clube = mundo.clubes[lado === 'casa' ? p.casaId : p.foraId]
    const vit = mundo.jogadores[pen.lance.rematadorId]
    const def = pen.lance.defensorId != null ? mundo.jogadores[pen.lance.defensorId] : undefined
    const txt = `Penálti para o ${clube?.nome ?? ''}! ${def ? `${def.curto} derruba ${vit?.curto ?? ''}` : `${vit?.curto ?? ''} é derrubado`} na área.`
    aviso = { minuto: pen.minuto, tipo: 'oportunidade', lado, lance: pen.lance, texto: txt, ...(pen.prol ? { prol: true } : {}) }
  }
  const snap = JSON.parse(antes) as EstadoJogo
  const partida = estado.partida
  for (const k of Object.keys(partida)) delete (partida as unknown as Record<string, unknown>)[k]
  Object.assign(partida, snap.partida)
  for (const k of Object.keys(estado)) if (k !== 'partida') delete (estado as Record<string, unknown>)[k]
  Object.assign(estado, { ...snap, partida })
  return { evs: [], penalti: true, ...(aviso ? { aviso } : {}) }
}
