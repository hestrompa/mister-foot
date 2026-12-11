// VAR e pedidos de revisão. Cada golo, penálti, vermelho direto e pedido de penálti guarda a verdade do lance
// (`Revisao`): se o árbitro errou, porquê, e se o erro é claro. Nos jogos com VAR (1.ª divisão, Europa, taça com
// clubes da 1.ª) o VAR corrige sozinho os erros claros; o que fica por corrigir só sai com um pedido de revisão do
// treinador (o VAR em jogos sem VAR é o vídeo pedido pelo banco, como no futebol de formação). Tudo sai de um
// gerador à parte do jogo: os lances são os mesmos, o VAR só muda o que o árbitro decidiu.
import type { Rng } from './rng'
import type { EventoJogo, Lado, Lance, Partida } from './partida'
import type { Mundo } from './types'
import type { PerfilArbitro } from './condicoes'

export type MotivoVar = 'foradejogo' | 'falta' | 'mao' | 'simulacao' | 'foradaarea' | 'semfalta' | 'entrada' | 'contacto'
export type CasoVar = 'golo' | 'penalti' | 'vermelho' | 'amarelo' | 'pedido'

export interface Revisao {
  caso: CasoVar
  /** O que se verifica (num golo bem dado é o que o VAR foi ver e estava bem). */
  motivo: MotivoVar
  /** O árbitro errou. Escondido até alguém rever. */
  erro: boolean
  /** Erro claro e óbvio (o VAR só entra nestes; o fora de jogo é sempre claro, há linhas). */
  clara: boolean
  /** Fora de jogo: centímetros (positivo = adiantado; negativo = em jogo por pouco). */
  margem?: number
  /** Quem reviu: o VAR sozinho ou um pedido do banco. */
  quem?: 'var' | 'pedido'
  /** A decisão mudou depois de rever. */
  mudou?: boolean
  /** Lado do treinador que pediu a revisão. */
  pediu?: Lado
}

export const NOME_MOTIVO: Record<MotivoVar, string> = {
  foradejogo: 'fora de jogo', falta: 'falta no início da jogada', mao: 'mão na bola', simulacao: 'simulação',
  foradaarea: 'falta fora da área', semfalta: 'não houve falta', entrada: 'entrada', contacto: 'contacto na área',
}

/** Minutos que um lance fica aberto a pedido de revisão. */
export const JANELA_PEDIDO = 2

/** Jogos com VAR: 1.ª divisão, Europa e taça quando joga um clube da 1.ª. */
export function temVar(p: Partida, mundo?: Mundo): boolean {
  if (p.competicao === 'europa' || p.competicao === 'selecoes') return true
  if (p.competicao === 'liga') return p.divisao === 1
  return mundo?.clubes[p.casaId]?.divisao === 1 || mundo?.clubes[p.foraId]?.divisao === 1
}

/** Pedidos de revisão de cada treinador por jogo: com VAR só 1 (o VAR já vê tudo), sem VAR 2. Um pedido certo não se gasta. */
export function pedidosIniciais(comVar: boolean): number {
  return comVar ? 1 : 2
}

/** Erros do árbitro conforme o perfil. `aFavorCasa`: o erro ajudaria a equipa da casa. */
export function fatorErro(perfil: PerfilArbitro | undefined, caso: CasoVar, aFavorCasa: boolean): number {
  switch (perfil) {
    case 'rigoroso': return caso === 'pedido' ? 0.6 : 0.85
    case 'permissivo': return caso === 'pedido' ? 1.5 : caso === 'golo' ? 1.25 : 1
    case 'caseiro': return aFavorCasa ? 1.7 : 0.6
    case 'penaltis': return caso === 'penalti' ? 1.9 : 1
    case 'polemico': return 1.8
    default: return 1
  }
}

const P_ERRO: Record<CasoVar, number> = { golo: 0.055, penalti: 0.13, vermelho: 0.25, amarelo: 0.02, pedido: 0.25 }

/** Sorteia a verdade de um lance. */
export function sortearRevisao(rv: Rng, caso: CasoVar, perfil: PerfilArbitro | undefined, aFavorCasa: boolean, origem?: Lance['origem']): Revisao {
  const erro = rv.chance(Math.min(0.6, P_ERRO[caso] * fatorErro(perfil, caso, aFavorCasa)))
  let motivo: MotivoVar
  const u = rv.next()
  if (caso === 'penalti') motivo = u < 0.4 ? 'simulacao' : u < 0.7 ? 'foradaarea' : 'semfalta'
  else if (caso === 'vermelho' || caso === 'amarelo') motivo = 'entrada'
  else if (caso === 'pedido') motivo = 'contacto'
  else if (origem === 'canto') motivo = u < 0.65 ? 'falta' : 'mao'
  else if (origem === 'livre') motivo = u < 0.45 ? 'falta' : u < 0.8 ? 'foradejogo' : 'mao'
  else motivo = u < 0.6 ? 'foradejogo' : u < 0.85 ? 'falta' : 'mao'
  const clara = motivo === 'foradejogo' || caso === 'amarelo' || rv.chance(caso === 'vermelho' ? 0.8 : 0.68)
  const r: Revisao = { caso, motivo, erro, clara }
  if (motivo === 'foradejogo') {
    const v = rv.next()
    // Adiantado de 2 a 60 cm (quase sempre pouco); em jogo, também por pouco (o VAR só verifica os apertados).
    r.margem = erro ? Math.round(2 + 58 * v * v) : -Math.round(1 + 40 * v)
  }
  return r
}

/** O VAR verifica à vista de todos (o relato fala do lance) um golo que estava bem: só os apertados. */
export function verificacaoVisivel(rev: Revisao, rv: Rng): boolean {
  if (rev.erro) return false
  if (rev.motivo === 'foradejogo') return (rev.margem ?? -99) >= -6
  return rv.chance(0.06)
}

/** Texto do golo anulado (o motivo e a reação das bancadas). */
export function textoGoloAnulado(rev: Revisao, autor: string, emCasa: boolean): string {
  const base = rev.motivo === 'foradejogo'
    ? `Golo anulado! O VAR traça as linhas: ${autor} estava adiantado ${rev.margem ?? 0} cm.`
    : rev.motivo === 'mao' ? `Golo anulado! As imagens mostram mão na bola antes do golo de ${autor}.`
    : rev.caso === 'penalti' ? `Golo anulado! Afinal não havia penálti: ${NOME_MOTIVO[rev.motivo]}.`
    : `Golo anulado! O árbitro vai ao monitor e vê ${NOME_MOTIVO[rev.motivo]}.`
  return `${base} ${emCasa ? 'O estádio assobia.' : 'As bancadas explodem de alívio.'}`
}

/** O que se diz quando o VAR confirma um golo depois de ver. */
export function textoGoloValidado(rev: Revisao): string {
  return rev.motivo === 'foradejogo'
    ? ` O VAR verifica o fora de jogo: em jogo por ${Math.abs(rev.margem ?? 0)} cm, o golo conta!`
    : ' O VAR verifica o lance e o golo conta.'
}

/** Pode ser pedida revisão deste evento, por este lado, agora? */
export function revisavelPor(ev: EventoJogo, lado: Lado, minuto: number): boolean {
  const r = ev.rev
  if (!r || r.quem || minuto - ev.minuto > JANELA_PEDIDO) return false
  if (r.caso === 'golo' || r.caso === 'penalti') return ev.tipo === 'golo' && ev.lado !== lado
  if (r.caso === 'vermelho') return ev.tipo === 'vermelho' && ev.lado === lado
  if (r.caso === 'pedido') return ev.lado === lado
  return false
}

/** Rótulo do botão de revisão de um evento. */
export function rotuloPedido(ev: EventoJogo): string {
  const c = ev.rev?.caso
  return c === 'vermelho' ? 'Rever o vermelho' : c === 'pedido' ? 'Pedir o penálti' : 'Rever o golo'
}

/** Notícias de polémica de um jogo meu: decisões do VAR, pedidos, e erros que ficaram (as imagens mostram tudo). */
export function polemicasDoJogo(p: Partida, meuLado: Lado, nomes: { meu: string; adv: string; arbitro?: string }): { titulo: string; texto: string; humor: number }[] {
  const out: { titulo: string; texto: string; humor: number }[] = []
  const arb = nomes.arbitro ? ` ${nomes.arbitro}` : ''
  for (const ev of p.eventos) {
    const r = ev.rev
    if (!r) continue
    const nosso = ev.lado === meuLado
    const golo = r.caso === 'golo' || r.caso === 'penalti'
    if (r.mudou && golo && ev.tipo === 'var') {
      const apertado = r.motivo === 'foradejogo' && (r.margem ?? 99) <= 8
      if (!apertado && r.motivo !== 'falta') continue
      out.push(nosso
        ? { titulo: `Polémica: golo anulado ao ${nomes.meu}${apertado ? ` por ${r.margem} cm` : ''}`, texto: `Os adeptos não perdoam a decisão${r.quem === 'pedido' ? ' depois do pedido do banco adversário' : ' do VAR'} no jogo com o ${nomes.adv}. ${apertado ? 'Linhas traçadas ao centímetro, discussão garantida a semana toda.' : 'Falta ou não falta? Os comentadores dividem-se.'}`, humor: -2 }
        : { titulo: `${nomes.adv} queixa-se do VAR`, texto: `O golo anulado ao ${nomes.adv} (${NOME_MOTIVO[r.motivo]}) marca as conversas do jogo. No ${nomes.meu} ninguém se queixa.`, humor: 1 })
    } else if (!r.quem && r.erro && golo && ev.tipo === 'golo' && !nosso) {
      out.push({ titulo: `As imagens não mentem: o golo do ${nomes.adv} era irregular`, texto: `A repetição mostra ${r.motivo === 'foradejogo' ? `fora de jogo por ${r.margem} cm` : NOME_MOTIVO[r.motivo]} no golo sofrido pelo ${nomes.meu}. O árbitro${arb} deixou passar${r.quem ? '' : ' e ninguém pediu revisão'}.`, humor: -3 })
    } else if (!r.quem && r.erro && r.caso === 'pedido' && nosso) {
      out.push({ titulo: `Penálti por marcar no jogo do ${nomes.meu}`, texto: `As imagens mostram falta na área que o árbitro${arb} não viu. Ninguém pediu revisão.`, humor: -2 })
    } else if (r.quem === 'pedido' && r.pediu === meuLado && r.mudou) {
      out.push({ titulo: `O pedido de revisão do mister deu resultado`, texto: `O ${nomes.meu} pediu para rever e a decisão mudou. Os adeptos aplaudem a leitura do banco.`, humor: 1 })
    }
  }
  return out.slice(0, 2)
}
