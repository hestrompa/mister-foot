// Negociação de transferências e contratos, em duas frentes:
//  1. com o clube que vende: proposta, contraproposta, cláusula de revenda (parte de uma futura venda baixa o preço);
//  2. com o empresário do jogador: salário, anos de contrato, cláusula de rescisão, prémio de assinatura e comissão.
// Cada empresário tem um feitio (duro, normal, flexível) e paciência; ofertas baixas gastam-na e, sem paciência, rompe.
// O jogador pode exigir mais (há outros clubes interessados, é ambicioso e vem para um clube mais fraco, quer segurança).
// Também se pode contrapropor nas propostas que a IA faz pelos meus jogadores.
// Tudo determinístico (rngDe); o estado fica em jogo.mercado.negociacoes (opcional: carreiras antigas funcionam).
import { forcaClube } from './mundo'
import { personalidadeDe } from './personalidade'
import {
  CLAUSULAS, PLANTEL_MAX, aceitarProposta, anosMaximos, arredonda, assinarLivre, clausulaDe, comissaoContrato, comissaoEmpresario,
  definirClausula, estadoMercado, impedeSaida, interessados, janelaAberta, minimoAceite, noticiar, pedidoLivre,
  pedidoRenovacao, pedidoSalarial, precoPedido, premioAssinatura, recusaDoJogador, recusaDoLivre, recusaRenovar, rngDe,
  transferir, type ComRevenda, type JogoComMercado, type NivelClausula, type Resultado,
} from './mercado'
import { registarTransferencia } from './orcamento'
import type { Jogador } from './types'

export type TipoNegociacao = 'compra' | 'livre' | 'renovar'
export type Feitio = 'duro' | 'normal' | 'flexivel'

/** O que se propõe (ou o que o empresário exige). */
export interface Termos {
  /** Salário mensal. */
  salario: number
  anos: number
  nivel: NivelClausula
  /** Prémio de assinatura (pago de uma vez). */
  premio: number
  /** Comissão do empresário (paga de uma vez). */
  comissao: number
}

export interface Linha {
  quem: 'eu' | 'clube' | 'agente' | 'jogador'
  texto: string
}

export interface Negociacao {
  jogadorId: number
  tipo: TipoNegociacao
  fase: 'clube' | 'agente' | 'rompida'
  /** Jornada da última mudança (o acordo com o clube vale esta jornada e a seguinte). */
  jornada: number
  /** Valor acordado com o clube (compra). */
  valor?: number
  /** % de revenda acordada com o clube. */
  revenda?: number
  viaClausula?: boolean
  /** Paciência do clube nesta jornada (`jornadaClube`). */
  pacClube?: number
  jornadaClube?: number
  /** Contraproposta do clube (o valor que aceita). */
  contraClube?: number
  /** Quanto o empresário ainda exige, em fração do pedido inicial (desce com as contrapropostas até ao mínimo dele). */
  fator: number
  /** Comissão que o empresário pede neste momento. */
  comissao?: number
  /** Paciência do empresário. */
  pac: number
  historico: Linha[]
}

export const REVENDAS = [0, 10, 20, 30] as const
/** Cada 10% de revenda baixa o preço que o clube aceita (até 12% com 30%). */
const DESCONTO_REVENDA: Record<number, number> = { 0: 1, 10: 0.955, 20: 0.92, 30: 0.88 }
const PAC_CLUBE = 3
const MAX_HIST = 12

/** Feitio do empresário: estável para cada jogador (é sempre o mesmo empresário). */
export function feitioDe(j: Jogador): Feitio {
  const h = Math.imul(j.id + 31, 2654435761) >>> 0
  const r = (h % 1000) / 1000
  return r < 0.3 ? 'duro' : r < 0.75 ? 'normal' : 'flexivel'
}

const FEITIO: Record<Feitio, { min: number; cede: number; pac: number; comissao: number; nome: string }> = {
  duro: { min: 0.96, cede: 0.25, pac: 2, comissao: 1.3, nome: 'duro' },
  normal: { min: 0.92, cede: 0.4, pac: 3, comissao: 1, nome: 'razoável' },
  flexivel: { min: 0.88, cede: 0.55, pac: 4, comissao: 0.9, nome: 'flexível' },
}

export function nomeFeitio(f: Feitio): string {
  return FEITIO[f].nome
}

/** Anos de contrato que o jogador prefere. Veteranos querem segurança; ambiciosos não se querem prender; jovens aceitam anos. */
export function anosPreferidos(j: Jogador): number {
  const max = anosMaximos(j)
  if (j.idade >= 30) return max
  if (personalidadeDe(j) === 'ambicioso') return Math.min(max, 2)
  return Math.min(max, j.idade <= 23 ? 4 : 3)
}

const cacheInteressados = new Map<string, number>()

/** Quantos clubes da IA também o querem (guardado por jornada: é caro e muda pouco). */
function contarInteressados(jogo: JogoComMercado, j: Jogador): number {
  const k = `${jogo.mundo.semente}:${jogo.epoca.ano}:${jogo.epoca.jornada}:${j.id}:${j.clubeId}`
  let v = cacheInteressados.get(k)
  if (v == null) {
    if (cacheInteressados.size > 500) cacheInteressados.clear()
    v = interessados(jogo, j, j.valor, rngDe(jogo.mundo, jogo.epoca.ano, 0, j.id, 0xa9e1)).length
    cacheInteressados.set(k, v)
  }
  return v
}

/** Motivos para o jogador exigir mais do que o normal, com o peso de cada um. */
export function exigenciasExtra(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao): { fator: number; motivos: string[] } {
  const motivos: string[] = []
  let fator = 1
  if (tipo === 'compra') {
    // Ambicioso que vem para uma equipa mais fraca do que a dele quer ser compensado.
    if (personalidadeDe(j) === 'ambicioso' && forcaClube(jogo.mundo, jogo.clubeId) < forcaClube(jogo.mundo, j.clubeId) - 2) {
      fator *= 1.12
      motivos.push(`${j.curto} é ambicioso e vem para uma equipa mais fraca: quer ser compensado.`)
    }
    // Outros clubes interessados: o empresário usa-os para subir o preço.
    const outros = contarInteressados(jogo, j)
    if (outros >= 2) {
      fator *= 1.08
      motivos.push(`O empresário diz que há ${outros >= 5 ? 'vários clubes' : `${outros} clubes`} interessados e quer mais.`)
    }
  }
  if (tipo === 'livre' && jogo.epoca.jornada <= 3 && j.forca >= forcaClube(jogo.mundo, jogo.clubeId) + 4) {
    fator *= 1.06
    motivos.push(`${j.curto} ainda espera propostas de clubes maiores.`)
  }
  return { fator, motivos }
}

/** Salário de partida pedido (antes do ajuste aos anos e à cláusula). */
function pedidoBase(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao): number {
  if (tipo === 'compra') return pedidoSalarial(jogo.mundo, j, jogo.clubeId)
  if (tipo === 'livre') return pedidoLivre(jogo.mundo, j, jogo.clubeId)
  return pedidoRenovacao(jogo.mundo, j)
}

/** Ajuste do pedido aos anos: cada ano longe do que o jogador prefere custa +4%. */
export function fatorAnos(j: Jogador, anos: number): number {
  return 1 + 0.04 * Math.abs(anos - anosPreferidos(j))
}

/** Prémio de assinatura que o jogador espera (os livres esperam dois meses de salário). */
function premioEsperado(tipo: TipoNegociacao, salario: number): number {
  return tipo === 'livre' ? premioAssinatura(salario) : 0
}

/** Comissão que o empresário pede de início (calculada sobre o contrato de referência: anos preferidos, cláusula normal). */
function comissaoInicial(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao): number {
  const salario = salarioExigido(jogo, j, tipo, anosPreferidos(j), 'normal')
  const n = negociacaoDe(jogo, j.id)
  const valor = n?.valor ?? (tipo === 'compra' ? precoPedido(jogo, j.id) : 0)
  const base = tipo === 'compra' ? comissaoEmpresario(valor, salario) : comissaoContrato(salario)
  return arredonda(base * FEITIO[feitioDe(j)].comissao)
}

/** Salário que o empresário exige para estes anos e cláusula (com o recuo que já fez). */
export function salarioExigido(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao, anos: number, nivel: NivelClausula, fator = 1): number {
  const extra = exigenciasExtra(jogo, j, tipo).fator
  return arredonda(pedidoBase(jogo, j, tipo) * extra * fatorAnos(j, anos) * CLAUSULAS[nivel].salario * fator)
}

/** Negociação em curso com este jogador (as de jornadas passadas caducam). */
export function negociacaoDe(jogo: JogoComMercado, jogadorId: number): Negociacao | undefined {
  const st = estadoMercado(jogo)
  const n = (st.negociacoes ?? []).find((x) => x.jogadorId === jogadorId)
  if (!n) return undefined
  // Um acordo com o clube vale esta jornada e a seguinte; uma rutura dura só a jornada.
  const prazo = n.fase === 'rompida' ? n.jornada : n.jornada + 1
  if (jogo.epoca.jornada > prazo) return undefined
  return n
}

function guardar(jogo: JogoComMercado, n: Negociacao) {
  const st = estadoMercado(jogo)
  const resto = (st.negociacoes ?? []).filter((x) => x.jogadorId !== n.jogadorId && jogo.epoca.jornada <= x.jornada + 1)
  if (n.historico.length > MAX_HIST) n.historico.splice(0, n.historico.length - MAX_HIST)
  st.negociacoes = [...resto, n]
}

function nova(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao): Negociacao {
  return { jogadorId: j.id, tipo, fase: tipo === 'compra' ? 'clube' : 'agente', jornada: jogo.epoca.jornada, fator: 1, pac: FEITIO[feitioDe(j)].pac, historico: [] }
}

/** O que o empresário exige agora, para os anos e a cláusula escolhidos. */
export function exigencias(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao, anos: number, nivel: NivelClausula): Termos {
  const n = negociacaoDe(jogo, j.id)
  const fator = n && n.tipo === tipo ? n.fator : 1
  const salario = salarioExigido(jogo, j, tipo, anos, nivel, fator)
  return {
    salario,
    anos,
    nivel,
    premio: premioEsperado(tipo, salarioExigido(jogo, j, tipo, anos, nivel)),
    comissao: n && n.tipo === tipo && n.comissao != null ? n.comissao : comissaoInicial(jogo, j, tipo),
  }
}

/** Motivo para nem sequer haver conversa (ou null). */
export function bloqueio(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao): string | null {
  const n = negociacaoDe(jogo, j.id)
  if (n?.fase === 'rompida') return `O empresário de ${j.curto} rompeu as negociações. Tenta outra vez na próxima jornada.`
  if (tipo === 'renovar') {
    if (j.clubeId !== jogo.clubeId) return 'Esse jogador não é teu.'
    if (j.cedido) return `${j.curto} está emprestado: o contrato é com o clube dele.`
    if (j.contrato > 2) return `${j.curto} ainda tem ${j.contrato} anos de contrato.`
    return recusaRenovar(j, jogo.mundo)
  }
  if (!janelaAberta(jogo.epoca)) return 'O mercado está fechado.'
  if (jogo.mundo.clubes[jogo.clubeId].plantel.length >= PLANTEL_MAX) return `O plantel já tem ${PLANTEL_MAX} jogadores. Vende alguém primeiro.`
  if (tipo === 'livre') {
    if (j.clubeId !== 0) return 'Esse jogador já não está livre.'
    if ((estadoMercado(jogo).dispensados ?? []).includes(j.id)) return `${j.curto} foi dispensado por ti nesta época e não quer voltar.`
    return recusaDoLivre(jogo.mundo, j, jogo.clubeId, jogo.epoca.jornada)
  }
  if (j.clubeId === jogo.clubeId) return 'Esse jogador já é teu.'
  if (j.clubeId === 0) return 'Esse jogador está livre: contrata-o em Livres.'
  return recusaDoJogador(jogo.mundo, j, jogo.clubeId)
}

// ---------- 1. Com o clube ----------

/** Preço mínimo que o clube aceita com esta revenda (escondido do utilizador). */
function minimoComRevenda(jogo: JogoComMercado, j: Jogador, revenda: number): number {
  return minimoAceite(jogo, j) * (DESCONTO_REVENDA[revenda] ?? 1)
}

/** Proposta ao clube que vende: valor e % de uma futura venda. Se aceitarem, passa-se ao empresário. */
export function proporAoClube(jogo: JogoComMercado, jogadorId: number, valor: number, revenda = 0): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[jogadorId]
  if (!j) return { ok: false, texto: 'Jogador desconhecido.' }
  const b = bloqueio(jogo, j, 'compra')
  if (b) return { ok: false, texto: b }
  const saida = impedeSaida(mundo, j)
  if (saida) return { ok: false, texto: `${saida} Não vende.` }
  const de = mundo.clubes[j.clubeId]
  const meu = mundo.clubes[jogo.clubeId]
  if (valor > meu.dinheiro) return { ok: false, texto: 'Não tens dinheiro para essa oferta.' }
  let n = negociacaoDe(jogo, j.id)
  if (n?.fase === 'agente') return { ok: false, texto: `Já tens acordo com o ${de.nome}: falta o empresário.` }
  if (!n || n.tipo !== 'compra') n = nova(jogo, j, 'compra')
  if (n.jornadaClube !== jogo.epoca.jornada) { n.jornadaClube = jogo.epoca.jornada; n.pacClube = PAC_CLUBE; n.contraClube = undefined }
  if ((n.pacClube ?? 0) <= 0) return { ok: false, texto: `O ${de.nome} não quer ouvir mais propostas nesta jornada.` }
  const rev = REVENDAS.includes(revenda as 0) ? revenda : 0
  n.jornada = jogo.epoca.jornada
  n.historico.push({ quem: 'eu', texto: `Ofereço ${valor.toLocaleString('pt-PT')} €${rev ? ` e ${rev}% de uma futura venda` : ''}.` })
  const minimo = minimoComRevenda(jogo, j, rev)
  const contra = n.contraClube
  if (valor >= minimo || (contra && valor >= contra * (DESCONTO_REVENDA[rev] ?? 1))) {
    n.fase = 'agente'
    n.valor = Math.round(valor)
    n.revenda = rev
    n.historico.push({ quem: 'clube', texto: `Aceitamos. Agora é contigo e com o empresário dele.` })
    guardar(jogo, n)
    return { ok: true, texto: `O ${de.nome} aceitou ${valor.toLocaleString('pt-PT')} €${rev ? ` com ${rev}% de revenda` : ''}. Falta acertar o contrato com o empresário de ${j.curto}.` }
  }
  const insulto = valor < minimo * 0.6
  n.pacClube = (n.pacClube ?? PAC_CLUBE) - (insulto ? 2 : 1)
  if (n.pacClube <= 0) {
    const st = estadoMercado(jogo)
    if (!st.recusados.includes(j.id)) st.recusados.push(j.id)
    n.historico.push({ quem: 'clube', texto: 'Chega. Não vendemos nesta jornada.' })
    guardar(jogo, n)
    return { ok: false, texto: `O ${de.nome} fartou-se e fechou a porta nesta jornada.` }
  }
  if (insulto) {
    n.historico.push({ quem: 'clube', texto: 'Isso nem é uma proposta séria.' })
    guardar(jogo, n)
    return { ok: false, texto: `O ${de.nome} recusou. A oferta é tão baixa que nem fazem contraproposta.` }
  }
  // Contraproposta: a primeira acima do mínimo; as seguintes aproximam-se do que ofereces, mas nunca abaixo do mínimo.
  const rng = rngDe(mundo, jogo.epoca.ano, jogo.epoca.jornada, j.id, 0xc1 + n.pacClube)
  const alvo = minimo * (1.03 + rng.next() * 0.09)
  const novo = contra ? Math.max(minimo, contra - (contra - valor) * 0.35) : alvo
  n.contraClube = Math.ceil(novo / (minimo >= 1_000_000 ? 50_000 : 5_000)) * (minimo >= 1_000_000 ? 50_000 : 5_000)
  n.historico.push({ quem: 'clube', texto: `Por menos de ${n.contraClube.toLocaleString('pt-PT')} € não sai.` })
  guardar(jogo, n)
  return { ok: false, texto: `O ${de.nome} recusou, mas faz uma contraproposta: vende por ${n.contraClube.toLocaleString('pt-PT')} €${rev ? ` (com ${rev}% de revenda)` : ''}.` }
}

/** Pagar a cláusula de rescisão: o clube não tem voto, mas o empresário ainda tem de chegar a acordo. */
export function clausulaParaAgente(jogo: JogoComMercado, jogadorId: number): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[jogadorId]
  const b = bloqueio(jogo, j, 'compra')
  if (b) return { ok: false, texto: b }
  if (j.cedido) return { ok: false, texto: `${j.curto} está emprestado: a cláusula não se pode pagar agora.` }
  if (mundo.clubes[j.clubeId].plantel.length <= 16) return { ok: false, texto: 'O clube ficava com menos de 16 jogadores: a liga não deixa.' }
  const valor = clausulaDe(j)
  if (valor > mundo.clubes[jogo.clubeId].dinheiro) return { ok: false, texto: `A cláusula é de ${valor.toLocaleString('pt-PT')} €. Não tens dinheiro.` }
  const n = negociacaoDe(jogo, j.id)?.tipo === 'compra' ? negociacaoDe(jogo, j.id)! : nova(jogo, j, 'compra')
  n.fase = 'agente'
  n.valor = valor
  n.revenda = 0
  n.viaClausula = true
  n.jornada = jogo.epoca.jornada
  n.historico.push({ quem: 'eu', texto: `Pago a cláusula de ${valor.toLocaleString('pt-PT')} €.` })
  guardar(jogo, n)
  return { ok: true, texto: `Vais pagar a cláusula (${valor.toLocaleString('pt-PT')} €). Falta acertar o contrato com o empresário de ${j.curto}.` }
}

// ---------- 2. Com o empresário ----------

/** Quanto vale a proposta face ao que o empresário exige (1 = exatamente o que pede). */
export function avaliar(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao, t: Termos): { sal: number; com: number; nota: number } {
  const base = salarioExigido(jogo, j, tipo, t.anos, t.nivel)
  // O prémio de assinatura conta como salário espalhado pelo contrato (a 80%: dinheiro já é melhor que prometido).
  const salEf = t.salario + ((t.premio - premioEsperado(tipo, base)) * 0.8) / (12 * Math.max(1, t.anos))
  const sal = salEf / Math.max(1, base)
  const com = t.comissao / Math.max(1, comissaoInicial(jogo, j, tipo))
  return { sal, com, nota: 0.85 * sal + 0.15 * Math.min(1.3, com) }
}

/** Custo imediato de fechar com estes termos (transferência + prémio + comissão). */
export function custoImediato(jogo: JogoComMercado, j: Jogador, t: Termos): number {
  const n = negociacaoDe(jogo, j.id)
  return (n?.tipo === 'compra' ? n.valor ?? 0 : 0) + t.premio + t.comissao
}

/** Proposta ao empresário. Aceita, contrapropõe (recua um pouco) ou, sem paciência, rompe. */
export function proporAoAgente(jogo: JogoComMercado, jogadorId: number, tipo: TipoNegociacao, t: Termos): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[jogadorId]
  if (!j) return { ok: false, texto: 'Jogador desconhecido.' }
  const b = bloqueio(jogo, j, tipo)
  if (b) return { ok: false, texto: b }
  let n = negociacaoDe(jogo, j.id)
  if (tipo === 'compra' && (!n || n.fase !== 'agente' || n.tipo !== 'compra')) return { ok: false, texto: 'Primeiro tens de chegar a acordo com o clube.' }
  if (!n || n.tipo !== tipo) n = nova(jogo, j, tipo)
  const anos = Math.max(1, Math.min(anosMaximos(j), Math.round(t.anos)))
  const termos: Termos = { ...t, anos, salario: Math.max(0, Math.round(t.salario)), premio: Math.max(0, Math.round(t.premio)), comissao: Math.max(0, Math.round(t.comissao)) }
  const meu = mundo.clubes[jogo.clubeId]
  if (custoImediato(jogo, j, termos) > meu.dinheiro) return { ok: false, texto: 'Não tens dinheiro para pagar isso agora (transferência, prémio e comissão).' }
  n.jornada = jogo.epoca.jornada
  const f = FEITIO[feitioDe(j)]
  n.historico.push({ quem: 'eu', texto: `${termos.salario.toLocaleString('pt-PT')} €/mês, ${anos} ${anos === 1 ? 'ano' : 'anos'}, cláusula ${CLAUSULAS[termos.nivel].nome.toLowerCase()}${termos.premio ? `, prémio ${termos.premio.toLocaleString('pt-PT')} €` : ''}, comissão ${termos.comissao.toLocaleString('pt-PT')} €.` })
  const a = avaliar(jogo, j, tipo, termos)
  // Aceita se chegar ao que ele ainda pede, ou ao mínimo do feitio dele (com a comissão em pelo menos 70%).
  const alvo = Math.max(f.min, n.fator)
  if (a.com >= 0.7 && a.sal >= f.min - 0.04 && a.nota >= alvo - 0.005) {
    guardar(jogo, n)
    return fechar(jogo, j, n, termos)
  }
  const insulto = a.nota < 0.75
  n.pac -= insulto ? 2 : 1
  if (n.pac <= 0) {
    n.fase = 'rompida'
    n.historico.push({ quem: 'agente', texto: 'Assim não dá. Vamos ouvir outros clubes.' })
    guardar(jogo, n)
    return { ok: false, texto: `O empresário de ${j.curto} perdeu a paciência e rompeu as negociações${tipo === 'compra' ? ' (o acordo com o clube cai)' : ''}.` }
  }
  // Recua uma parte da distância até à tua proposta, mas nunca abaixo do mínimo dele.
  if (a.nota < n.fator) n.fator = Math.max(f.min, n.fator - (n.fator - a.nota) * f.cede)
  const pedeCom = exigencias(jogo, j, tipo, anos, termos.nivel).comissao
  if (a.com < 0.7) n.comissao = arredonda(Math.max(termos.comissao, pedeCom * 0.85))
  const novo = exigencias(jogo, j, tipo, anos, termos.nivel)
  const frase = insulto
    ? `Isso é um insulto para um jogador como o ${j.curto}. Ele quer ${novo.salario.toLocaleString('pt-PT')} € por mês.`
    : a.com < 0.7
      ? `A minha comissão é de ${novo.comissao.toLocaleString('pt-PT')} €. E o salário: ${novo.salario.toLocaleString('pt-PT')} €.`
      : `Podemos baixar para ${novo.salario.toLocaleString('pt-PT')} € por mês, com ${anos} ${anos === 1 ? 'ano' : 'anos'}.`
  n.historico.push({ quem: 'agente', texto: frase })
  guardar(jogo, n)
  return { ok: false, texto: `O empresário recusou. ${frase}${n.pac === 1 ? ' Está a perder a paciência.' : ''}` }
}

/** Aceitar o que o empresário pede agora. */
export function aceitarExigencias(jogo: JogoComMercado, jogadorId: number, tipo: TipoNegociacao, anos: number, nivel: NivelClausula): Resultado {
  const j = jogo.mundo.jogadores[jogadorId]
  if (!j) return { ok: false, texto: 'Jogador desconhecido.' }
  return proporAoAgente(jogo, jogadorId, tipo, exigencias(jogo, j, tipo, Math.max(1, Math.min(anosMaximos(j), anos)), nivel))
}

/** Desistir: apaga a negociação (o clube volta a pedir o preço normal). */
export function desistir(jogo: JogoComMercado, jogadorId: number): void {
  const st = estadoMercado(jogo)
  st.negociacoes = (st.negociacoes ?? []).filter((x) => x.jogadorId !== jogadorId)
}

function fechar(jogo: JogoComMercado, j: Jogador, n: Negociacao, t: Termos): Resultado {
  const { mundo } = jogo
  const st = estadoMercado(jogo)
  const meu = mundo.clubes[jogo.clubeId]
  const anosTxt = `${t.anos} ${t.anos === 1 ? 'ano' : 'anos'}`
  if (n.tipo === 'compra') {
    const de = mundo.clubes[j.clubeId]
    const saida = impedeSaida(mundo, j)
    if (saida) { desistir(jogo, j.id); return { ok: false, texto: `${saida} O negócio caiu.` } }
    transferir(jogo, j.id, jogo.clubeId, n.valor ?? 0, t.salario, t.anos, false, n.viaClausula ? 'clausula' : undefined, t.comissao)
    meu.dinheiro -= t.premio
    if (t.premio) registarTransferencia(jogo, 0, jogo.clubeId, t.premio, 0)
    if (n.revenda) (j as ComRevenda).revenda = { clubeId: de.id, pct: n.revenda }
    definirClausula(j, t.nivel)
    desistir(jogo, j.id)
    return { ok: true, texto: `${j.nome} é jogador do ${meu.nome}! Contrato de ${anosTxt} a ${t.salario.toLocaleString('pt-PT')} € por mês.` }
  }
  if (n.tipo === 'livre') {
    assinarLivre(jogo, j, jogo.clubeId, t.salario, t.anos, t.premio, t.comissao)
    definirClausula(j, t.nivel)
    desistir(jogo, j.id)
    return { ok: true, texto: `${j.nome} assinou por ${anosTxt}, a custo zero!` }
  }
  meu.dinheiro -= t.premio + t.comissao
  j.salario = t.salario
  j.contrato = t.anos
  definirClausula(j, t.nivel)
  noticiar(st, { jornada: jogo.epoca.jornada, jogadorId: j.id, deId: jogo.clubeId, paraId: jogo.clubeId, valor: 0, tipo: 'renovou' })
  desistir(jogo, j.id)
  return { ok: true, texto: `${j.curto} renovou por ${anosTxt} (${t.salario.toLocaleString('pt-PT')} € por mês).` }
}

// ---------- Vender: contrapropor à IA ----------

type ComRonda = { ronda?: number }

/** Contrapropor numa proposta da IA por um jogador meu: o clube aceita, sobe um pouco ou desiste. */
export function contraporProposta(jogo: JogoComMercado, propostaId: number, valor: number): Resultado {
  const st = estadoMercado(jogo)
  const p = st.propostas.find((x) => x.id === propostaId)
  if (!p) return { ok: false, texto: 'A proposta já não existe.' }
  const c = jogo.mundo.clubes[p.clubeId]
  const pr = p as typeof p & ComRonda
  if (valor <= p.valor) return aceitarProposta(jogo, propostaId)
  // O máximo que o clube paga: escondido, entre +5% e +30% (mais se a proposta foi espontânea: querem mesmo o jogador).
  const rng = rngDe(jogo.mundo, jogo.epoca.ano, jogo.epoca.jornada, p.id, p.jogadorId, 0xc0de)
  const limite = Math.min(c.dinheiro / 1.1, p.valor * (1.05 + rng.next() * 0.25 + (p.espontanea ? 0.1 : 0)))
  const ronda = (pr.ronda ?? 0) + 1
  if (valor <= limite) {
    p.valor = arredonda(valor)
    const r = aceitarProposta(jogo, propostaId)
    return r.ok ? { ok: true, texto: `O ${c.nome} aceitou pagar ${p.valor.toLocaleString('pt-PT')} €. ${r.texto}` } : r
  }
  if (ronda <= 2 && valor <= limite * 1.25 && limite > p.valor * 1.02) {
    const novo = arredonda(p.valor + (limite - p.valor) * (ronda === 1 ? 0.6 : 1))
    if (novo > p.valor) {
      p.valor = novo
      pr.ronda = ronda
      return { ok: true, texto: `O ${c.nome} não chega aí, mas sobe a proposta para ${novo.toLocaleString('pt-PT')} €.${ronda === 2 ? ' Dizem que é a última.' : ''}` }
    }
  }
  st.propostas = st.propostas.filter((x) => x.id !== propostaId)
  return { ok: false, texto: `O ${c.nome} achou demasiado e retirou a proposta.` }
}

/** Paciência do empresário agora e a máxima (para mostrar). */
export function paciencia(jogo: JogoComMercado, j: Jogador, tipo: TipoNegociacao): { agora: number; max: number } {
  const max = FEITIO[feitioDe(j)].pac
  const n = negociacaoDe(jogo, j.id)
  return { agora: n && n.tipo === tipo && n.fase !== 'clube' ? Math.max(0, n.pac) : max, max }
}
