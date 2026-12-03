// Eventos da época: pequenas histórias que caem no meio da época (escândalo, crise de dinheiro, lesão do
// capitão, sondagem de outro clube, patrocinador polémico, claque zangada, arbitragem, jovem da casa,
// aniversário do clube). Cada um pede uma escolha com efeitos à vista (moral, direção, adeptos, dinheiro).
// Determinístico: a sorte de cada jornada vem de createRng(semente do mundo, ano, jornada).
import type { Jogador, Jogo } from './types'
import { createRng, type Rng } from './rng'
import { capitaoDe, mudarMoral, mudarMoralJogador } from './balneario'
import { humorDe, mudarHumor } from './adeptos'
import { estadoCarreira, type JogoComCarreira } from './direcao'
import { noticiaExtra } from './imprensa'
import { nivelDe } from './ligas'
import { contratarStaff, nivelDe as nivelStaff, salarioStaff } from './staff'
import { idolosDoClube, registarRegresso, regressos } from './panteao'
import { estadoBalneario, moralDe } from './balneario'
import { prometer } from './balneario-acoes'
import { definirFragil, tipoLesao } from './lesoes'

export type TipoEvento = 'noitada' | 'crise' | 'capitao' | 'sondagem' | 'apostas' | 'claque' | 'arbitragem' | 'jovem' | 'aniversario' | 'lenda'
  | 'lesaoGrave' | 'renovacao' | 'banco' | 'lideres' | 'boato'

export interface OpcaoEvento {
  texto: string
  moral?: number
  moralJogador?: number
  confianca?: number
  adeptos?: number
  /** Euros que entram (+) ou saem (-) da conta do clube. */
  dinheiro?: number
  /** Jogos que o jogador do evento fica de fora (castigo interno). */
  castigo?: number
  /** Jogos de lesão que se poupam (tratamento). */
  tratamento?: number
  /** Abre uma oferta real do clube do evento (vale 3 jornadas). */
  oferta?: boolean
  /** Contrata a lenda do evento como adjunto deste nível. */
  adjunto?: number
  /** Jogos em que o jogador fica frágil (regresso apressado de lesão). */
  fragil?: number
  /** Renova o contrato do jogador do evento (anos e aumento do salário, 0.25 = +25%). */
  renova?: { anos: number; aumento: number }
  /** Promete tempo de jogo ao jogador do evento (como no balneário). */
  promessa?: boolean
  /** Manchete que sai depois da escolha. */
  manchete: string
}

export interface Evento {
  id: number
  ano: number
  jornada: number
  tipo: TipoEvento
  titulo: string
  texto: string
  jogadorId?: number
  clubeId?: number
  /** Lenda do clube do evento (chave do panteão) e o nome dela. */
  lenda?: { chave: string; nome: string }
  opcoes: OpcaoEvento[]
  /** Opção que fica escolhida se o mister não responder a tempo. */
  padrao: number
  resposta?: number
  /** Resolvido sozinho (o mister deixou passar). */
  automatico?: boolean
}

export interface EstadoEventos {
  seq: number
  pendente?: Evento
  /** Últimos eventos resolvidos (mais recente no fim). */
  historico: Evento[]
  /** Tipos já usados por época (para não repetir). */
  usados: Record<number, TipoEvento[]>
  /** Última jornada já processada (ano*100 + jornada). */
  marca?: number
}

export type JogoComEventos = Jogo & { eventos?: EstadoEventos }

/** Jornadas para responder antes de a escolha "padrão" contar. */
export const PRAZO = 2
const MAX_POR_EPOCA = 6
const INTERVALO_MIN = 3
const CHANCE = 0.3

export function estadoEventos(jogo: Jogo): EstadoEventos {
  const j = jogo as JogoComEventos
  j.eventos ??= { seq: 0, historico: [], usados: {} }
  return j.eventos
}

function semente(...xs: number[]): number {
  let h = 0x2545f491
  for (const x of xs) h = Math.imul(h ^ (x >>> 0), 0x9e3779b1) ^ (h >>> 15)
  return (h >>> 0) || 1
}

function arred(v: number, passo: number): number {
  return Math.max(passo, Math.round(v / passo) * passo)
}

/** Salários do plantel por jornada (34 jornadas por ano). */
export function salariosPorJornada(jogo: Jogo, clubeId = jogo.clubeId): number {
  const c = jogo.mundo.clubes[clubeId]
  let s = 0
  for (const id of c?.plantel ?? []) s += jogo.mundo.jogadores[id]?.salario ?? 0
  return (s * 12) / 34
}

/** Último jogo do campeonato do meu clube (resultado do meu ponto de vista). */
function ultimoJogo(jogo: Jogo): { gm: number; gs: number; advId: number } | undefined {
  const meu = jogo.mundo.clubes[jogo.clubeId]
  const ronda = jogo.epoca.calendario[meu.divisao - 1]?.[jogo.epoca.jornada - 2]
  const p = ronda?.find((x) => x.jogada && (x.casaId === meu.id || x.foraId === meu.id))
  if (!p) return undefined
  const casa = p.casaId === meu.id
  return { gm: p.golos[casa ? 0 : 1], gs: p.golos[casa ? 1 : 0], advId: casa ? p.foraId : p.casaId }
}

function plantel(jogo: Jogo): Jogador[] {
  const c = jogo.mundo.clubes[jogo.clubeId]
  return c.plantel.map((id) => jogo.mundo.jogadores[id]).filter((j): j is Jogador => !!j)
}

type Gerador = (jogo: Jogo, rng: Rng) => Omit<Evento, 'id' | 'ano' | 'jornada' | 'tipo'> | undefined

const GERADORES: Record<TipoEvento, Gerador> = {
  noitada(jogo, rng) {
    const ind = jogo.epoca.indisponiveis
    const cands = plantel(jogo).filter((j) => j.idade <= 30 && j.posicao !== 'GR' && !(ind[j.id]?.jogos > 0)).sort((a, b) => b.forca - a.forca).slice(0, 8)
    if (!cands.length) return
    const j = rng.pick(cands)
    const multa = arred(j.salario / 2, 100)
    return {
      titulo: `${j.nome} apanhado na noite`,
      texto: `Um jornal publica fotografias de ${j.curto} numa discoteca às 4 da manhã, dois dias antes do jogo. O balneário está à espera de ver o que fazes.`,
      jogadorId: j.id,
      padrao: 1,
      opcoes: [
        { texto: 'Multa pesada e fica de fora no próximo jogo', dinheiro: multa, moralJogador: -15, castigo: 1, confianca: 3, adeptos: 2, manchete: `Mão pesada: ${j.curto} multado e afastado do próximo jogo` },
        { texto: 'Conversa em privado, sem castigo', moralJogador: -3, moral: 1, confianca: -2, adeptos: -3, manchete: `Mister desvaloriza a noitada de ${j.curto}` },
        { texto: 'Defendê-lo em público: "a vida privada é dele"', moralJogador: 8, moral: 2, confianca: -5, adeptos: -5, manchete: `Mister sai em defesa de ${j.curto}` },
      ],
    }
  },
  crise(jogo) {
    const c = jogo.mundo.clubes[jogo.clubeId]
    const sal = salariosPorJornada(jogo)
    if (c.dinheiro > sal * 2) return
    const ajuda = arred(sal * 4, 1000)
    return {
      titulo: 'Salários em risco',
      texto: `A conta do clube está ${c.dinheiro < 0 ? 'no vermelho' : 'quase vazia'} e os fornecedores batem à porta. O presidente quer saber como pagamos os salários deste mês.`,
      padrao: 0,
      opcoes: [
        { texto: 'Cortar os prémios de jogo do plantel', dinheiro: arred(sal * 2.5, 1000), moral: -8, manchete: 'Plantel fica sem prémios de jogo para salvar as contas' },
        { texto: 'Pedir ao presidente que meta dinheiro do bolso', dinheiro: ajuda, confianca: -10, manchete: 'Presidente injeta dinheiro a pedido do mister' },
        { texto: 'Campanha de sócios com lugares baratos', dinheiro: arred(sal * 1.5, 1000), adeptos: 4, manchete: 'Clube lança campanha de sócios para pagar salários' },
      ],
    }
  },
  capitao(jogo) {
    const cap = capitaoDe(jogo.mundo, jogo.clubeId)
    const ind = cap !== undefined ? jogo.epoca.indisponiveis[cap] : undefined
    if (cap === undefined || !ind || ind.motivo !== 'lesao' || ind.jogos < 4) return
    const j = jogo.mundo.jogadores[cap]
    const custo = arred(Math.max(20_000, salariosPorJornada(jogo) * 0.6), 1000)
    return {
      titulo: `O capitão ${j.curto} está lesionado`,
      texto: `${j.nome} vai falhar ${ind.jogos} jogos. Sem a braçadeira em campo, o balneário procura uma voz.`,
      jogadorId: j.id,
      padrao: 2,
      opcoes: [
        { texto: 'Dedicar-lhe os próximos jogos ("jogamos por ele")', moral: 5, moralJogador: 10, adeptos: 2, manchete: `Equipa promete jogar pelo capitão ${j.curto}` },
        { texto: `Pagar um tratamento especial (${Math.round(custo / 1000)} mil €)`, dinheiro: -custo, tratamento: Math.ceil(ind.jogos / 3), moralJogador: 5, manchete: `Clube paga tratamento especial a ${j.curto}` },
        { texto: 'Sem dramas: "ninguém é insubstituível"', confianca: 2, moral: -3, moralJogador: -6, manchete: `"Ninguém é insubstituível", diz o mister sobre ${j.curto}` },
      ],
    }
  },
  sondagem(jogo, rng) {
    const car = estadoCarreira(jogo as JogoComCarreira)
    if (car.confianca < 50) return
    const meu = jogo.mundo.clubes[jogo.clubeId]
    const cands = Object.values(jogo.mundo.clubes).filter((c) => c.id !== meu.id && nivelDe(c) <= nivelDe(meu) && c.reputacao > meu.reputacao + 3 && c.reputacao <= car.reputacao + 15)
    if (!cands.length) return
    const outro = rng.pick(cands)
    const extra = arred(salariosPorJornada(jogo) * 3, 1000)
    return {
      titulo: `O ${outro.nome} sonda o mister`,
      texto: `Um intermediário do ${outro.nome} ligou-te. A notícia já corre nos cafés e os adeptos querem saber se ficas.`,
      clubeId: outro.id,
      padrao: 2,
      opcoes: [
        { texto: 'Recusar em público: "o meu clube é este"', adeptos: 6, confianca: 4, moral: 2, manchete: 'Mister fecha a porta ao ' + outro.nome },
        { texto: 'Usar o interesse para pedir mais orçamento', dinheiro: extra, confianca: -8, adeptos: -3, manchete: 'Direção reforça o orçamento para segurar o mister' },
        { texto: 'Ouvir a proposta (fica 3 jornadas na Carreira)', oferta: true, confianca: -5, moral: -2, manchete: `Mister admite ouvir o ${outro.nome}` },
      ],
    }
  },
  apostas(jogo) {
    const div = jogo.mundo.clubes[jogo.clubeId].divisao
    const valor = arred(salariosPorJornada(jogo) * 3 + [150_000, 40_000, 15_000, 8_000][Math.min(3, div - 1)], 1000)
    return {
      titulo: 'Casa de apostas quer a camisola',
      texto: `Uma casa de apostas oferece ${Math.round(valor / 1000)} mil € para pôr o nome na frente da camisola até ao fim da época. A claque já avisou que não gosta.`,
      padrao: 1,
      opcoes: [
        { texto: 'Aceitar o dinheiro', dinheiro: valor, adeptos: -7, manchete: 'Casa de apostas na camisola: adeptos protestam' },
        { texto: 'Recusar: "a camisola não se vende"', adeptos: 4, confianca: -1, manchete: 'Clube recusa casa de apostas na camisola' },
        { texto: 'Só nos calções, por metade do valor', dinheiro: arred(valor / 2, 1000), adeptos: -2, manchete: 'Acordo discreto: casa de apostas nos calções' },
      ],
    }
  },
  claque(jogo) {
    const meu = jogo.mundo.clubes[jogo.clubeId]
    if (humorDe(meu) >= 35) return
    const custo = arred(salariosPorJornada(jogo) * 0.5, 500)
    return {
      titulo: 'A claque pede uma reunião',
      texto: 'Depois dos maus resultados, os líderes da claque esperam-te à porta do centro de treinos. Querem respostas.',
      padrao: 2,
      opcoes: [
        { texto: 'Recebê-los e ouvir as críticas', adeptos: 8, confianca: -2, moral: -1, manchete: 'Mister recebe a claque: "ouvimos e vamos dar a volta"' },
        { texto: `Oferecer bilhetes para o próximo jogo em casa (${Math.round(custo / 1000)} mil €)`, dinheiro: -custo, adeptos: 10, manchete: 'Clube oferece bilhetes à claque' },
        { texto: 'Fechar a porta: "quem decide é o treinador"', adeptos: -5, confianca: 2, moral: 1, manchete: 'Mister não recebe a claque' },
      ],
    }
  },
  arbitragem(jogo) {
    const u = ultimoJogo(jogo)
    if (!u || u.gm >= u.gs) return
    const adv = jogo.mundo.clubes[u.advId]
    const multa = arred(salariosPorJornada(jogo) * 0.3, 500)
    return {
      titulo: 'Polémica com a arbitragem',
      texto: `Na derrota com o ${adv?.nome ?? 'adversário'} ficou por marcar um penálti claro. Os jornalistas esperam a tua reação.`,
      padrao: 1,
      opcoes: [
        { texto: `Atacar o árbitro (multa de ${Math.round(multa / 1000)} mil €)`, dinheiro: -multa, adeptos: 5, moral: 3, confianca: -2, manchete: 'Mister arrasa a arbitragem e vai ser multado' },
        { texto: '"Não perdemos por causa do árbitro"', confianca: 3, moral: -2, manchete: 'Mister assume a derrota sem desculpas' },
      ],
    }
  },
  jovem(jogo) {
    const j = plantel(jogo).filter((x) => x.idade <= 20 && x.potencial >= x.forca + 8).sort((a, b) => b.potencial - a.potencial)[0]
    if (!j) return
    return {
      titulo: `Todos falam de ${j.curto}`,
      texto: `Os jornais chamam a ${j.nome} (${j.idade} anos) "a próxima estrela da casa". Ele pergunta-te quando tem uma oportunidade.`,
      jogadorId: j.id,
      padrao: 1,
      opcoes: [
        { texto: 'Prometer-lhe minutos em breve', moralJogador: 12, adeptos: 3, manchete: `Mister promete oportunidade a ${j.curto}` },
        { texto: 'Protegê-lo: "tem de trabalhar mais"', moralJogador: -4, confianca: 1, manchete: `Mister trava o entusiasmo à volta de ${j.curto}` },
      ],
    }
  },
  lenda(jogo, rng) {
    const meu = jogo.mundo.clubes[jogo.clubeId]
    const usadas = new Set(regressos(jogo.mundo).map((r) => r.chave))
    const cands = idolosDoClube(jogo.mundo, meu.id).filter((i) => !usadas.has(i.chave) && i.ate >= jogo.epoca.ano - 25 && i.ate <= jogo.epoca.ano - 1)
    if (!cands.length) return
    const i = rng.pick(cands)
    const nivel = Math.min(5, Math.max(3, nivelStaff(meu, 'adjunto')))
    const sal = salarioStaff(nivel, nivelDe(meu), 'adjunto')
    const custo = arred(salariosPorJornada(jogo) * 0.3, 500)
    return {
      titulo: `${i.nome} quer voltar a casa`,
      texto: `${i.nome}, glória do clube (${i.jogos} jogos e ${i.golos} golos entre ${i.de} e ${i.ate}), tirou o curso de treinador e diz que o sonho é ajudar o clube do coração.`,
      lenda: { chave: i.chave, nome: i.nome },
      padrao: 2,
      opcoes: [
        { texto: `Contratá-lo como adjunto (nível ${nivel}, ${Math.round(sal / 100) / 10} mil €/mês)`, adjunto: nivel, adeptos: 5, moral: 3, manchete: `${i.nome} regressa ao ${meu.nome} como adjunto` },
        { texto: `Embaixador do clube, com homenagem no estádio (${Math.round(custo / 1000)} mil €)`, dinheiro: -custo, adeptos: 4, moral: 1, manchete: `${i.nome} é o novo embaixador do ${meu.nome}` },
        { texto: 'Agradecer, mas a equipa técnica está fechada', adeptos: -2, manchete: `${meu.nome} fecha a porta a ${i.nome}` },
      ],
    }
  },
  aniversario(jogo) {
    const meu = jogo.mundo.clubes[jogo.clubeId]
    const custo = arred(salariosPorJornada(jogo) * 0.8, 1000)
    return {
      titulo: `O ${meu.nome} faz anos`,
      texto: 'O clube celebra mais um aniversário esta semana. A direção pergunta se a equipa entra na festa.',
      padrao: 1,
      opcoes: [
        { texto: `Festa com os adeptos no estádio (${Math.round(custo / 1000)} mil €)`, dinheiro: -custo, adeptos: 6, moral: 3, manchete: `Festa de aniversário enche o ${meu.estadio.nome}` },
        { texto: 'Só uma mensagem no site: o foco é o jogo', confianca: 1, manchete: 'Aniversário discreto: "o melhor presente é ganhar"' },
      ],
    }
  },
  lesaoGrave(jogo) {
    const ind = jogo.epoca.indisponiveis
    const cands = plantel(jogo).filter((j) => ind[j.id]?.motivo === 'lesao' && ind[j.id].jogos >= 5).sort((a, b) => b.forca - a.forca)
    const j = cands[0]
    if (!j) return
    const falta = ind[j.id].jogos
    const nome = tipoLesao(ind[j.id].tipo)?.nome.toLowerCase() ?? 'lesão grave'
    const clinica = arred(Math.max(j.salario * 3, salariosPorJornada(jogo) * 0.6), 1000)
    const poupa = Math.max(1, Math.round(falta * 0.35))
    const acelera = Math.max(2, Math.round(falta * 0.5))
    return {
      titulo: `${j.curto}: ${nome}`,
      texto: `${j.nome} tem ${falta} jogos de paragem pela frente. O médico apresenta três caminhos: uma clínica de referência no estrangeiro, a recuperação normal no clube, ou acelerar o regresso com o risco de recaída.`,
      jogadorId: j.id,
      padrao: 1,
      opcoes: [
        { texto: `Clínica no estrangeiro (${Math.round(clinica / 1000)} mil €, menos ${poupa} jogos de paragem)`, dinheiro: -clinica, tratamento: poupa, moralJogador: 8, moral: 1, manchete: `${j.curto} vai tratar-se ao estrangeiro, pago pelo clube` },
        { texto: 'Recuperação normal, sem pressas', moralJogador: 2, manchete: `${j.curto} recupera com calma: "o importante é voltar a 100%"` },
        { texto: `Acelerar: volta ${acelera} jogos mais cedo, mas frágil`, tratamento: acelera, fragil: 4, moralJogador: 4, confianca: 1, adeptos: 2, manchete: `${j.curto} quer queimar etapas na recuperação` },
      ],
    }
  },
  renovacao(jogo) {
    const ordem = plantel(jogo).sort((a, b) => b.forca - a.forca)
    const j = ordem.slice(0, 6).find((x) => x.contrato <= 1 && x.idade <= 31 && !(x as { cedido?: unknown }).cedido)
    if (!j) return
    const novo = arred(j.salario * 1.3, 100)
    const comissao = arred(j.salario * 2, 100)
    return {
      titulo: `${j.curto} quer saber do futuro`,
      texto: `${j.nome} acaba contrato no fim da época e o empresário dele já falou com outros clubes. Pede uma resposta: renovar agora, com aumento, ou fica a ouvir propostas.`,
      jogadorId: j.id,
      padrao: 1,
      opcoes: [
        { texto: `Renovar já por 3 anos (${Math.round(novo / 100) / 10} mil €/mês, mais ${Math.round(comissao / 1000)} mil € ao empresário)`, renova: { anos: 3, aumento: 0.3 }, dinheiro: -comissao, moralJogador: 12, moral: 2, adeptos: 3, manchete: `${j.curto} renova com o clube até ${jogo.epoca.ano + 3}` },
        { texto: 'Pedir calma: falamos no fim da época', moralJogador: -6, manchete: `Renovação de ${j.curto} em banho-maria` },
        { texto: 'Dizer que o clube não pode pagar mais', moralJogador: -15, moral: -1, adeptos: -3, confianca: 2, manchete: `${j.curto} a caminho da porta de saída?` },
      ],
    }
  },
  banco(jogo) {
    if (jogo.epoca.jornada < 8) return
    const st = estadoBalneario(jogo)
    if (st.ano !== jogo.epoca.ano) return
    const ind = jogo.epoca.indisponiveis
    const ordem = plantel(jogo).sort((a, b) => b.forca - a.forca)
    const j = ordem.slice(0, 16).find((x) => x.idade >= 21 && !(ind[x.id]?.jogos > 0) && (st.titular[x.id] ?? 0) <= jogo.epoca.jornada * 0.25 && moralDe(x) < 62 && !st.promessas.some((p) => p.jogadorId === x.id))
    if (!j) return
    return {
      titulo: `${j.curto} desabafa nos jornais`,
      texto: `"Não percebo porque não jogo. Trabalho como os outros." ${j.nome} foi titular só ${st.titular[j.id] ?? 0} vezes esta época e disse-o a um jornal. O balneário olha para ti.`,
      jogadorId: j.id,
      padrao: 1,
      opcoes: [
        { texto: 'Prometer-lhe a titularidade nos próximos jogos', promessa: true, moralJogador: 0, manchete: `Mister promete minutos a ${j.curto}` },
        { texto: '"Tem de lutar pelo lugar como todos"', moralJogador: -8, moral: 1, manchete: `Mister responde a ${j.curto}: "o lugar ganha-se no treino"` },
        { texto: 'Afastá-lo um jogo por falar para fora', castigo: 1, moralJogador: -15, moral: -1, confianca: 2, manchete: `${j.curto} castigado depois do desabafo` },
      ],
    }
  },
  lideres(jogo) {
    const u = ultimoJogo(jogo)
    if (!u || u.gm >= u.gs) return
    const cap = capitaoDe(jogo.mundo, jogo.clubeId)
    const veteranos = plantel(jogo).filter((j) => j.idade >= 29 && j.id !== cap).sort((a, b) => b.forca - a.forca)
    const c = cap !== undefined ? jogo.mundo.jogadores[cap] : veteranos[0]
    if (!c) return
    const outro = veteranos.find((v) => v.id !== c.id)
    const quem = outro ? `${c.curto} e ${outro.curto}` : c.curto
    return {
      titulo: 'Reunião de balneário',
      texto: `Depois da derrota (${u.gm}-${u.gs}), os líderes do balneário (${quem}) pedem para fazer uma reunião só entre jogadores. Dizem que é para "lavar a roupa suja" e voltar mais fortes.`,
      jogadorId: c.id,
      padrao: 0,
      opcoes: [
        { texto: 'Confiar neles: a reunião é dos jogadores', moral: 3, moralJogador: 6, confianca: -1, manchete: 'Jogadores fecham-se no balneário para uma reunião sem o mister' },
        { texto: 'Sim, mas com o mister presente', moral: 1, confianca: 1, manchete: 'Mister junta o grupo depois da derrota' },
        { texto: 'Não: quem manda no balneário é o treinador', moral: -3, moralJogador: -10, confianca: 3, manchete: 'Mister trava reunião dos capitães' },
      ],
    }
  },
  boato(jogo) {
    const pl = plantel(jogo)
    if (pl.length < 11) return
    const media = pl.reduce((s, j) => s + moralDe(j), 0) / pl.length
    if (media >= 52) return
    const custo = arred(salariosPorJornada(jogo) * 0.25, 500)
    return {
      titulo: 'Balneário dividido?',
      texto: 'Um jornal escreve que o balneário está partido em dois grupos e que há jogadores que já não falam com o mister. A notícia corre as rádios.',
      padrao: 0,
      opcoes: [
        { texto: 'Desmentir em conferência: "somos uma família"', adeptos: 2, confianca: -1, manchete: 'Mister desmente guerra no balneário' },
        { texto: `Jantar de grupo para unir a equipa (${Math.round(custo / 1000)} mil €)`, dinheiro: -custo, moral: 4, manchete: 'Jantar de equipa depois das notícias de divisão' },
        { texto: 'Caçar a fonte da fuga de informação', moral: -3, confianca: 3, manchete: 'Mister à procura da toupeira no balneário' },
      ],
    }
  },
}

/** Ordem de prioridade: os eventos ligados a uma situação passam à frente dos de sorte. */
const PRIORIDADE: TipoEvento[] = ['capitao', 'lesaoGrave', 'crise', 'renovacao', 'banco', 'claque', 'lideres', 'arbitragem', 'boato']
const SORTE: TipoEvento[] = ['noitada', 'sondagem', 'apostas', 'jovem', 'aniversario', 'arbitragem', 'lenda', 'lenda']

/** Evento pendente (a responder no separador Jogo). */
export function eventoPendente(jogo: Jogo): Evento | undefined {
  return (jogo as JogoComEventos).eventos?.pendente
}

/** Chamar depois de cada jornada do campeonato. Resolve o pendente fora de prazo e talvez crie um novo. */
export function avancarEventos(jogo: Jogo): Evento | undefined {
  const st = estadoEventos(jogo)
  const { ano, jornada, totalJornadas } = jogo.epoca
  const marca = ano * 100 + jornada
  if (st.marca !== undefined && st.marca >= marca) return
  st.marca = marca
  const p = st.pendente
  if (p && (p.ano !== ano || jornada - p.jornada >= PRAZO || jornada > totalJornadas)) resolverEvento(jogo, p.padrao, true)
  if (st.pendente) return
  if (jornada < 3 || jornada > totalJornadas - 1) return
  const usados = (st.usados[ano] ??= [])
  if (usados.length >= MAX_POR_EPOCA) return
  const ult = st.historico[st.historico.length - 1]
  if (ult && ult.ano === ano && jornada - ult.jornada < INTERVALO_MIN) return
  const rng = createRng(semente(jogo.mundo.semente, ano, jornada, jogo.clubeId))
  const tentar = (t: TipoEvento) => (usados.includes(t) ? undefined : GERADORES[t](jogo, rng))
  let tipo: TipoEvento | undefined
  let base: ReturnType<Gerador>
  for (const t of PRIORIDADE) {
    // As situações têm mais hipóteses, mas não são certas (senão cada derrota dava polémica).
    if (!rng.chance(t === 'capitao' || t === 'crise' ? 0.8 : 0.35)) continue
    base = tentar(t)
    if (base) { tipo = t; break }
  }
  if (!base) {
    if (!rng.chance(CHANCE)) return
    for (const t of rng.shuffle(SORTE)) {
      base = tentar(t)
      if (base) { tipo = t; break }
    }
  }
  if (!base || !tipo) return
  usados.push(tipo)
  st.pendente = { ...base, id: ++st.seq, ano, jornada, tipo }
  return st.pendente
}

/** Aplica a escolha. `automatico`: o prazo acabou e conta a opção padrão. */
export function resolverEvento(jogo: Jogo, i: number, automatico = false): boolean {
  const st = estadoEventos(jogo)
  const ev = st.pendente
  const o = ev?.opcoes[i]
  if (!ev || !o) return false
  const meu = jogo.mundo.clubes[jogo.clubeId]
  if (o.moral) mudarMoral(jogo, jogo.clubeId, o.moral, ev.titulo)
  if (o.moralJogador && ev.jogadorId !== undefined) mudarMoralJogador(jogo, ev.jogadorId, o.moralJogador, ev.titulo)
  if (o.adeptos) mudarHumor(meu, o.adeptos)
  if (o.dinheiro) meu.dinheiro += o.dinheiro
  const car = estadoCarreira(jogo as JogoComCarreira)
  if (o.confianca) car.confianca = Math.max(0, Math.min(100, car.confianca + o.confianca))
  if (o.castigo && ev.jogadorId !== undefined) {
    const atual = jogo.epoca.indisponiveis[ev.jogadorId]
    if (!atual || atual.jogos <= 0) jogo.epoca.indisponiveis[ev.jogadorId] = { jogos: o.castigo, motivo: 'castigo' }
  }
  if (o.tratamento && ev.jogadorId !== undefined) {
    const atual = jogo.epoca.indisponiveis[ev.jogadorId]
    if (atual && atual.motivo === 'lesao') atual.jogos = Math.max(1, atual.jogos - o.tratamento)
  }
  if (o.oferta && ev.clubeId !== undefined && jogo.mundo.clubes[ev.clubeId]) {
    car.ofertas.push({ clubeId: ev.clubeId, ano: jogo.epoca.ano, ate: jogo.epoca.jornada + 2, motivo: 'Querem-te depois de te sondarem a meio da época.' })
  }
  if (ev.lenda && o.adjunto) {
    const r = contratarStaff(jogo.mundo, meu.id, { id: 900_000 + ev.id, nome: ev.lenda.nome, funcao: 'adjunto', nivel: o.adjunto, salario: salarioStaff(o.adjunto, nivelDe(meu), 'adjunto') })
    if (r.ok) registarRegresso(jogo.mundo, { ano: jogo.epoca.ano, clubeId: meu.id, chave: ev.lenda.chave, nome: ev.lenda.nome, funcao: 'adjunto' })
    else noticiaExtra(jogo, 'meu', `${ev.lenda.nome} fica à espera`, r.texto)
  }
  const jx = ev.jogadorId !== undefined ? jogo.mundo.jogadores[ev.jogadorId] : undefined
  if (jx && jx.clubeId === jogo.clubeId) {
    if (o.fragil) definirFragil(jx, o.fragil)
    if (o.renova) {
      jx.contrato = Math.max(jx.contrato, o.renova.anos)
      jx.salario = Math.round(jx.salario * (1 + o.renova.aumento))
    }
    if (o.promessa) prometer(jogo, jx.id)
  }
  ev.resposta = i
  if (automatico) ev.automatico = true
  noticiaExtra(jogo, 'meu', o.manchete, automatico ? `${ev.titulo}: deixaste passar o prazo e ficou "${o.texto.toLowerCase()}".` : `${ev.titulo}: ${o.texto.toLowerCase()}.`)
  st.historico = [...st.historico, ev].slice(-60)
  st.pendente = undefined
  return true
}

/** Eventos resolvidos desta carreira (mais recente primeiro). */
export function momentos(jogo: Jogo): Evento[] {
  return [...((jogo as JogoComEventos).eventos?.historico ?? [])].reverse()
}
