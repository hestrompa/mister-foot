// Empréstimos de jogadores (cedências), com ou sem opção de compra.
// O jogador joga (e recebe) no clube onde está emprestado; o dono fica em `cedido.deId` e ele volta no fim da época,
// a não ser que o clube onde jogou exerça a opção de compra. Tudo determinístico (rngDe).
import type { Jogador, Mundo } from './types'
import { nivelDe, paisDe } from './ligas'
import { forcaClube } from './mundo'
import {
  arredonda, corrigirEscalacao, estadoMercado, ganho, iaPodePagar, impedeSaida, janelaAberta, noticiar,
  PLANTEL_MAX, recusaDoJogador, type JogoComMercado, type Resultado,
} from './mercado'
import type { Rng } from './rng'

/** Máximo de jogadores emprestados ao meu clube ao mesmo tempo. */
export const MAX_CEDIDOS = 3

/** Preço da opção de compra que o dono pede. */
export function precoOpcao(j: Jogador): number {
  return arredonda(j.valor * 1.25)
}

/** O que o meu clube paga ao dono para ter o jogador emprestado uma época. */
export function taxaEmprestimo(j: Jogador): number {
  return arredonda(j.valor * 0.08)
}

/** Muda o jogador de plantel sem mexer no contrato nem no salário (o clube onde joga paga-o). */
function mover(mundo: Mundo, j: Jogador, paraId: number) {
  const de = mundo.clubes[j.clubeId]
  const para = mundo.clubes[paraId]
  if (de) de.plantel = de.plantel.filter((id) => id !== j.id)
  if (!para.plantel.includes(j.id)) para.plantel.push(j.id)
  j.clubeId = paraId
  j.craque = false
  for (const c of [de, para]) {
    if (!c) continue
    const ordem = c.plantel.map((id) => mundo.jogadores[id]).sort((a, b) => b.forca - a.forca)
    for (const x of ordem) x.craque = false
    if (ordem.length > 1 && ordem[0].forca - ordem[1].forca >= 2) ordem[0].craque = true
  }
}

/** Clubes da IA que aceitam um jogador emprestado: jogaria lá a titular e eles conseguem pagar o salário. */
export function destinosEmprestimo(jogo: JogoComMercado, j: Jogador, comOpcao: boolean): number[] {
  const { mundo } = jogo
  const origem = mundo.clubes[j.clubeId]
  const out: { id: number; v: number }[] = []
  for (const c of Object.values(mundo.clubes)) {
    if (c.id === jogo.clubeId || c.id === j.clubeId) continue
    // Da mesma divisão ou de uma abaixo; no próprio país primeiro.
    const dn = nivelDe(c) - nivelDe(origem)
    if (dn < 0 || dn > 1) continue
    if (c.plantel.length >= PLANTEL_MAX - 2) continue
    const g = ganho(mundo, c.id, j)
    if (g <= 0) continue
    if (!iaPodePagar(mundo, c.id, j.salario)) continue
    if (comOpcao && c.dinheiro < precoOpcao(j) * 0.5) continue
    out.push({ id: c.id, v: g + (paisDe(c) === paisDe(origem) ? 6 : 0) - dn * 2 })
  }
  return out.sort((a, b) => b.v - a.v || a.id - b.id).map((x) => x.id)
}

/** Emprestar um jogador meu até ao fim da época (com opção de compra, se quiser). */
export function emprestar(jogo: JogoComMercado, jogadorId: number, comOpcao: boolean): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[jogadorId]
  if (!j || j.clubeId !== jogo.clubeId) return { ok: false, texto: 'Esse jogador não é teu.' }
  if (j.cedido) return { ok: false, texto: `${j.curto} já está emprestado.` }
  if (!janelaAberta(jogo.epoca)) return { ok: false, texto: 'O mercado está fechado.' }
  const saida = impedeSaida(mundo, j)
  if (saida) return { ok: false, texto: saida.replace(/^O .+? ficava/, 'Ficavas') }
  const destinos = destinosEmprestimo(jogo, j, comOpcao)
  if (!destinos.length) {
    return { ok: false, texto: comOpcao ? `Nenhum clube quer ${j.curto} com opção de compra. Tenta sem opção.` : `Nenhum clube onde ${j.curto} jogasse a titular o quer agora.` }
  }
  const c = mundo.clubes[destinos[0]]
  mover(mundo, j, c.id)
  j.cedido = { deId: jogo.clubeId, ano: jogo.epoca.ano, ...(comOpcao ? { opcao: precoOpcao(j) } : {}) }
  const st = estadoMercado(jogo)
  st.lista = st.lista.filter((a) => a.jogadorId !== j.id)
  st.propostas = st.propostas.filter((p) => p.jogadorId !== j.id)
  noticiar(st, { jornada: jogo.epoca.jornada, jogadorId: j.id, deId: jogo.clubeId, paraId: c.id, valor: 0, tipo: 'emprestimo' })
  corrigirEscalacao(jogo)
  return { ok: true, texto: `${j.curto} vai jogar emprestado no ${c.nome} até ao fim da época${comOpcao ? ` (opção de compra de ${j.cedido.opcao!.toLocaleString('pt-PT')} €)` : ''}.` }
}

/** Porque é que o clube dono não empresta este jogador (null = empresta). */
export function recusaEmprestimo(jogo: JogoComMercado, j: Jogador): string | null {
  const { mundo } = jogo
  const dono = mundo.clubes[j.clubeId]
  if (j.cedido) return `${j.curto} já está emprestado ao ${dono.nome}.`
  if (j.clubeId === 0) return null
  const saida = impedeSaida(mundo, j)
  if (saida) return saida
  // Só se empresta quem não é titular, ou um jovem que precisa de jogar.
  if (ganho(mundo, dono.id, j) > 0 && !(j.idade <= 21 && !j.craque)) return `O ${dono.nome} conta com ${j.curto} como titular: não o empresta.`
  if (j.craque) return `${j.curto} é o craque do ${dono.nome}: não sai emprestado.`
  return null
}

/** Pedir emprestado um jogador de outro clube: paga-se uma taxa e o salário; a opção de compra fica à escolha. */
export function pedirEmprestado(jogo: JogoComMercado, jogadorId: number, comOpcao: boolean): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[jogadorId]
  const meu = mundo.clubes[jogo.clubeId]
  if (!j || j.clubeId === jogo.clubeId) return { ok: false, texto: 'Esse jogador já é teu.' }
  if (j.clubeId === 0) return { ok: false, texto: 'Esse jogador está livre: contrata-o em Livres.' }
  if (!janelaAberta(jogo.epoca)) return { ok: false, texto: 'O mercado está fechado.' }
  if (meu.plantel.length >= PLANTEL_MAX) return { ok: false, texto: `O plantel já tem ${PLANTEL_MAX} jogadores.` }
  if (cedidosAMim(jogo).length >= MAX_CEDIDOS) return { ok: false, texto: `Já tens ${MAX_CEDIDOS} jogadores emprestados.` }
  const recusa = recusaEmprestimo(jogo, j) ?? recusaDoJogador(mundo, j, jogo.clubeId)
  if (recusa) return { ok: false, texto: recusa }
  // Ninguém vai para um clube onde fica no banco.
  if (ganho(mundo, jogo.clubeId, j) <= 0 && j.forca < forcaClube(mundo, jogo.clubeId)) return { ok: false, texto: `${j.curto} só aceita ir emprestado para jogar, e no teu plantel ficava no banco.` }
  const taxa = taxaEmprestimo(j)
  if (taxa > meu.dinheiro) return { ok: false, texto: `O ${mundo.clubes[j.clubeId].nome} pede ${taxa.toLocaleString('pt-PT')} € pelo empréstimo e não tens esse dinheiro.` }
  const dono = mundo.clubes[j.clubeId]
  meu.dinheiro -= taxa
  dono.dinheiro += taxa
  mover(mundo, j, jogo.clubeId)
  j.cedido = { deId: dono.id, ano: jogo.epoca.ano, ...(comOpcao ? { opcao: precoOpcao(j) } : {}) }
  const st = estadoMercado(jogo)
  st.lista = st.lista.filter((a) => a.jogadorId !== j.id)
  noticiar(st, { jornada: jogo.epoca.jornada, jogadorId: j.id, deId: dono.id, paraId: jogo.clubeId, valor: taxa, tipo: 'emprestimo' })
  return { ok: true, texto: `${j.nome} chega emprestado do ${dono.nome} até ao fim da época${comOpcao ? `, com opção de compra de ${j.cedido.opcao!.toLocaleString('pt-PT')} €` : ''}.` }
}

/** Exercer a opção de compra de um jogador emprestado ao meu clube (a qualquer altura da época). */
export function exercerOpcao(jogo: JogoComMercado, jogadorId: number): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[jogadorId]
  const meu = mundo.clubes[jogo.clubeId]
  if (!j || j.clubeId !== jogo.clubeId || !j.cedido) return { ok: false, texto: 'Esse jogador não está emprestado ao teu clube.' }
  const preco = j.cedido.opcao
  if (preco === undefined) return { ok: false, texto: `O empréstimo de ${j.curto} não tem opção de compra.` }
  if (preco > meu.dinheiro) return { ok: false, texto: `A opção custa ${preco.toLocaleString('pt-PT')} € e não tens esse dinheiro.` }
  const dono = mundo.clubes[j.cedido.deId]
  meu.dinheiro -= preco
  if (dono) dono.dinheiro += preco
  delete j.cedido
  j.contrato = Math.max(j.contrato, 3)
  noticiar(estadoMercado(jogo), { jornada: jogo.epoca.jornada, jogadorId: j.id, deId: dono?.id ?? 0, paraId: jogo.clubeId, valor: preco, tipo: 'opcao' })
  return { ok: true, texto: `Opção exercida: ${j.nome} é jogador do ${meu.nome} (3 anos de contrato).` }
}

/** Emprestados ao meu clube. */
export function cedidosAMim(jogo: JogoComMercado): Jogador[] {
  return jogo.mundo.clubes[jogo.clubeId].plantel.map((id) => jogo.mundo.jogadores[id]).filter((j) => j?.cedido)
}

/** Meus jogadores emprestados a outros clubes. */
export function cedidosPorMim(jogo: JogoComMercado): Jogador[] {
  return Object.values(jogo.mundo.jogadores).filter((j) => j.cedido?.deId === jogo.clubeId).sort((a, b) => b.forca - a.forca || a.id - b.id)
}

/**
 * Início de uma época nova: os emprestados da época passada voltam a casa, ou ficam se o clube da IA onde jogaram
 * exercer a opção de compra (quando lá são titulares e há dinheiro).
 */
export function devolverCedidos(jogo: JogoComMercado, rng: Rng): void {
  const { mundo } = jogo
  const st = jogo.mercado!
  const ids = Object.keys(mundo.jogadores).map(Number).sort((a, b) => a - b)
  for (const id of ids) {
    const j = mundo.jogadores[id]
    const ced = j.cedido
    if (!ced || ced.ano >= st.ano) continue
    const onde = mundo.clubes[j.clubeId]
    const dono = mundo.clubes[ced.deId]
    if (!dono) { delete j.cedido; continue }
    if (onde && onde.id !== jogo.clubeId && ced.opcao !== undefined && onde.dinheiro >= ced.opcao * 1.2 && ganho(mundo, onde.id, j) > 0 && rng.chance(0.75)) {
      onde.dinheiro -= ced.opcao
      dono.dinheiro += ced.opcao
      delete j.cedido
      j.contrato = Math.max(j.contrato, 3)
      noticiar(st, { jornada: jogo.epoca.jornada, jogadorId: id, deId: dono.id, paraId: onde.id, valor: ced.opcao, tipo: 'opcao' })
      continue
    }
    mover(mundo, j, dono.id)
    delete j.cedido
    noticiar(st, { jornada: jogo.epoca.jornada, jogadorId: id, deId: onde?.id ?? 0, paraId: dono.id, valor: 0, tipo: 'regressou' })
  }
  corrigirEscalacao(jogo)
}

/** Durante as janelas, os grandes emprestam jovens que não jogam a clubes de uma divisão abaixo. */
export function cedenciasIA(jogo: JogoComMercado, rng: Rng): void {
  const { mundo } = jogo
  if (!rng.chance(0.6)) return
  const grandes = Object.values(mundo.clubes).filter((c) => c.id !== jogo.clubeId && nivelDe(c) <= 2).sort((a, b) => a.id - b.id)
  for (let tent = 0; tent < 4; tent++) {
    const c = rng.pick(grandes)
    if (!c) return
    const jovens = c.plantel.map((id) => mundo.jogadores[id])
      .filter((j) => j && !j.cedido && j.idade <= 22 && j.potencial >= j.forca + 4 && ganho(mundo, c.id, j) <= 0 && !impedeSaida(mundo, j))
    if (!jovens.length) continue
    const j = rng.pick(jovens)
    const destino = destinosEmprestimo({ ...jogo }, j, false).find((id) => nivelDe(mundo.clubes[id]) === nivelDe(c) + 1)
    if (destino === undefined) continue
    mover(mundo, j, destino)
    j.cedido = { deId: c.id, ano: jogo.epoca.ano, ...(rng.chance(0.4) ? { opcao: precoOpcao(j) } : {}) }
    noticiar(jogo.mercado!, { jornada: jogo.epoca.jornada, jogadorId: j.id, deId: c.id, paraId: destino, valor: 0, tipo: 'emprestimo' })
    return
  }
}
