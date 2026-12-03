// Dispensar (rescindir contrato): para quando um jogador não se vende nem se empresta.
// O clube paga uma indemnização (parte dos salários que faltam pagar) e o balneário reage conforme quem sai.
import { capitaoDe, estadoBalneario, estatutos, mudarMoral, mudarMoralJogador, type JogoComBalneario } from './balneario'
import { corrigirEscalacao, estadoMercado, impedeSaida, noticiar, type JogoComMercado, type Resultado } from './mercado'
import { personalidadeDe } from './personalidade'
import { noticiaExtra } from './imprensa'
import type { Jogador } from './types'

type JogoComTudo = JogoComMercado & JogoComBalneario

/** Parte dos salários em falta que o clube paga num acordo de rescisão normal. */
export const PARTE_ACORDO = 0.5

/** Meses de salário que faltam pagar até ao fim do contrato (a época em curso conta só o que falta dela). */
export function mesesEmFalta(jogo: Pick<JogoComMercado, 'epoca'>, j: Jogador): number {
  const { jornada, totalJornadas } = jogo.epoca
  const resto = Math.min(1, Math.max(0, (totalJornadas - jornada + 1) / Math.max(1, totalJornadas)))
  return 12 * (Math.max(0, j.contrato - 1) + resto)
}

/** O jogador quer sair (pediu para sair, quer forçar uma transferência ou anda farto de não jogar)? */
export function querSair(jogo: JogoComTudo, j: Jogador): boolean {
  if (personalidadeDe(j) === 'ambicioso' && estatutos(jogo.mundo, j.clubeId).get(j.id) === 'reserva') return true
  return estadoBalneario(jogo).conflitos.some((k) => k.jogadorId === j.id && (k.motivo === 'saida' || k.motivo === 'forcar' || k.motivo === 'tempo'))
}

/** Indemnização a pagar ao dispensar: metade dos salários em falta (menos se ele quer sair), nunca menos de um mês. */
export function indemnizacao(jogo: JogoComTudo, j: Jogador): number {
  const parte = querSair(jogo, j) ? 0.3 : PARTE_ACORDO
  const v = j.salario * mesesEmFalta(jogo, j) * parte
  return Math.max(j.salario, Math.round(v / 100) * 100)
}

/** Efeito da saída na moral do resto do plantel (negativo = o balneário não gosta). */
export function efeitoBalneario(jogo: JogoComTudo, j: Jogador): { equipa: number; motivo: string } {
  if (querSair(jogo, j)) return { equipa: 0, motivo: `${j.curto} queria sair: o balneário aceita bem a rescisão.` }
  const est = estatutos(jogo.mundo, j.clubeId).get(j.id)
  const capitao = capitaoDe(jogo.mundo, j.clubeId) === j.id
  let d = est === 'titular' ? -3 : est === 'rotacao' ? -1 : 0
  if (j.craque) d = Math.min(d, -6)
  if (capitao) d = Math.min(d, -6)
  const p = personalidadeDe(j)
  if (p === 'lider') d -= 2
  if (p === 'leal') d -= 1
  const quem = capitao ? 'o capitão' : j.craque ? 'o craque' : est === 'titular' ? 'um titular' : 'um colega'
  if (d === 0) return { equipa: 0, motivo: `${j.curto} quase não jogava: o balneário nem dá pela saída.` }
  return { equipa: d, motivo: `O balneário não gostou de ver ${quem} (${j.curto}) dispensado.` }
}

/** Porque é que não se pode dispensar este jogador agora (null = pode). */
export function recusaDispensa(jogo: JogoComTudo, j: Jogador | undefined): string | null {
  if (!j || j.clubeId !== jogo.clubeId) return 'Esse jogador não é teu.'
  if (j.cedido) return `${j.curto} está emprestado ao teu clube: volta ao dono no fim da época.`
  const saida = impedeSaida(jogo.mundo, j)
  if (saida) return saida.replace(/^O .+? ficava/, 'Ficavas')
  const custo = indemnizacao(jogo, j)
  if (jogo.mundo.clubes[jogo.clubeId].dinheiro < custo) return `A indemnização é de ${custo.toLocaleString('pt-PT')} € e não tens dinheiro.`
  return null
}

/**
 * Rescinde o contrato: o clube paga a indemnização, o jogador fica livre (pode assinar por outro clube nas janelas,
 * mas não volta ao teu nesta época), e o plantel reage. Quem joga na mesma posição e tinha pouco espaço ganha confiança.
 */
export function dispensarJogador(jogo: JogoComTudo, jogadorId: number): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[jogadorId]
  const recusa = recusaDispensa(jogo, j)
  if (recusa) return { ok: false, texto: recusa }
  const meu = mundo.clubes[jogo.clubeId]
  const custo = indemnizacao(jogo, j)
  const efeito = efeitoBalneario(jogo, j)
  const est = estatutos(mundo, meu.id)
  const colegas = meu.plantel.filter((id) => id !== j.id && mundo.jogadores[id]?.posicao === j.posicao && est.get(id) !== 'titular')

  const st = estadoMercado(jogo)
  meu.dinheiro -= custo
  meu.plantel = meu.plantel.filter((id) => id !== j.id)
  j.clubeId = 0
  j.contrato = 0
  j.craque = false
  delete (j as Jogador & { clausula?: unknown }).clausula
  st.lista = st.lista.filter((a) => a.jogadorId !== j.id)
  st.propostas = st.propostas.filter((p) => p.jogadorId !== j.id)
  st.livres = [...(st.livres ?? []).filter((id) => id !== j.id), j.id]
  st.dispensados = [...(st.dispensados ?? []), j.id]
  noticiar(st, { jornada: jogo.epoca.jornada, jogadorId: j.id, deId: meu.id, paraId: 0, valor: custo, tipo: 'dispensado' })

  // O craque do clube passa a ser o melhor dos que ficam.
  const ordem = meu.plantel.map((id) => mundo.jogadores[id]).sort((a, b) => b.forca - a.forca)
  for (const x of ordem) x.craque = false
  if (ordem.length > 1 && ordem[0].forca - ordem[1].forca >= 2) ordem[0].craque = true

  const bal = estadoBalneario(jogo)
  bal.conflitos = bal.conflitos.filter((k) => k.jogadorId !== j.id)
  bal.promessas = bal.promessas.filter((p) => p.jogadorId !== j.id)
  if (bal.capitaoId === j.id) delete bal.capitaoId
  const comCap = meu as typeof meu & { capitaoId?: number }
  if (comCap.capitaoId === j.id) delete comCap.capitaoId

  mudarMoral(jogo, meu.id, efeito.equipa, efeito.motivo)
  for (const id of colegas) mudarMoralJogador(jogo, id, 4, '')
  corrigirEscalacao(jogo)
  noticiaExtra(jogo, 'meu', `${meu.nome} rescinde com ${j.nome}`,
    `Acordo de rescisão: o clube paga ${custo.toLocaleString('pt-PT')} € de indemnização e ${j.curto} fica livre para assinar por outro clube.`)
  return { ok: true, texto: `${j.nome} foi dispensado. Indemnização: ${custo.toLocaleString('pt-PT')} €.${efeito.equipa < 0 ? ' O balneário não gostou.' : ''}` }
}
