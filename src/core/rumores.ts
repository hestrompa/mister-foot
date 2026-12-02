// Rumores de mercado: a imprensa liga jogadores a clubes. Alguns são verdade e acabam em transferência (ou numa proposta
// pelos meus jogadores), outros são desmentidos. Os meus jogadores cobiçados por clubes maiores distraem-se e, os mais
// ambiciosos, forçam a saída. Também há guerras de propostas pelos meus melhores. Determinístico (rngDe).
import { nivelDe } from './ligas'
import { forcaClube } from './mundo'
import { personalidadeDe } from './personalidade'
import { anotar, estadoBalneario, moralDe, mudarMoralJogador, type Conflito } from './balneario'
import {
  arredonda, estadoMercado, ganho, iaPodePagar, impedeSaida, interessados, janelaAberta, precoSemAnuncio, recusaDoJogador,
  rngDe, salarioNoClube, transferir, PLANTEL_MAX, type JogoComMercado, type Resultado,
} from './mercado'
import type { Jogador, Mundo } from './types'

export type TipoRumor = 'interesse' | 'confirmado' | 'desmentido' | 'guerra' | 'forcar'

export interface Rumor {
  id: number
  /** Jornada em que saiu a notícia. */
  jornada: number
  tipo: TipoRumor
  jogadorId: number
  /** Clube do jogador quando saiu o rumor. */
  deId: number
  /** Clube interessado. */
  paraId: number
  /** Envolve o meu clube. */
  meu?: boolean
  /** Escondido: o rumor é verdadeiro? (só nos de interesse por resolver). */
  verdade?: boolean
  /** Jornada em que se resolve. */
  prazo?: number
  /** Valor (transferências confirmadas e guerras de propostas). */
  valor?: number
  resolvido?: boolean
}

export interface EstadoRumores {
  ano: number
  jornada: number
  lista: Rumor[]
  seq: number
  /** Jogadores meus que já forçaram a saída nesta época (só uma vez cada). */
  forcaram: number[]
}

export type JogoComRumores = JogoComMercado & { rumores?: EstadoRumores }

const MAX_RUMORES = 40

export function estadoRumores(jogo: JogoComRumores): EstadoRumores {
  const ano = jogo.epoca.ano
  if (!jogo.rumores || jogo.rumores.ano !== ano) {
    jogo.rumores = { ano, jornada: jogo.epoca.jornada, lista: [], seq: jogo.rumores?.seq ?? 1, forcaram: [] }
  }
  return jogo.rumores
}

function publicar(st: EstadoRumores, r: Omit<Rumor, 'id'>, novos: Rumor[]): Rumor {
  const x = { ...r, id: st.seq++ }
  st.lista.push(x)
  novos.push(x)
  // Guarda os por resolver; dos outros, só os mais recentes.
  while (st.lista.length > MAX_RUMORES) {
    const i = st.lista.findIndex((y) => y.tipo !== 'interesse' || y.resolvido)
    st.lista.splice(i >= 0 ? i : 0, 1)
  }
  return x
}

/** Um clube "maior" do que o meu: divisão acima ou bem mais reputação. */
function maior(jogo: JogoComRumores, clubeId: number): boolean {
  const a = jogo.mundo.clubes[clubeId], b = jogo.mundo.clubes[jogo.clubeId]
  return nivelDe(a) < nivelDe(b) || a.reputacao >= b.reputacao + 8
}

/** Avança os rumores até à jornada atual. Devolve os novos (para as notícias). */
export function avancarRumores(jogo: JogoComRumores): Rumor[] {
  const st = estadoRumores(jogo)
  const novos: Rumor[] = []
  while (st.jornada < jogo.epoca.jornada) {
    st.jornada += 1
    passo(jogo, st, st.jornada, novos)
  }
  return novos
}

function passo(jogo: JogoComRumores, st: EstadoRumores, jornada: number, novos: Rumor[]) {
  const { mundo } = jogo
  const rng = rngDe(mundo, st.ano, jornada, 0x7a11)
  const aberta = janelaAberta({ jornada })
  const mercado = estadoMercado(jogo)

  // 1. Rumores que chegam ao prazo.
  for (const r of st.lista) {
    if (r.tipo !== 'interesse' || r.resolvido || (r.prazo ?? 0) > jornada) continue
    const j = mundo.jogadores[r.jogadorId]
    const c = mundo.clubes[r.paraId]
    // Fora da janela, o rumor espera pela próxima (até 4 jornadas depois do prazo).
    if (!aberta && jornada < (r.prazo ?? 0) + 4 && j?.clubeId === r.deId) continue
    r.resolvido = true
    if (!j || !c || j.clubeId !== r.deId) continue
    if (r.meu) {
      // Verdade: chega mesmo a proposta (se ainda houver janela).
      if (r.verdade && aberta && j.clubeId === jogo.clubeId && !impedeSaida(mundo, j) && !mercado.propostas.some((p) => p.jogadorId === j.id && p.clubeId === c.id)) {
        const valor = arredonda(Math.max(j.valor, precoSemAnuncio(j) * 0.75) * (1 + rng.next() * 0.2))
        if (c.dinheiro >= valor) mercado.propostas.push({ id: mercado.proximaProposta++, jogadorId: j.id, clubeId: c.id, valor, espontanea: true })
      }
      continue
    }
    const salario = salarioNoClube(mundo, j, c.id)
    const valor = arredonda(precoSemAnuncio(j) * (0.8 + rng.next() * 0.25))
    const pode = r.verdade && aberta && !impedeSaida(mundo, j) && c.plantel.length < PLANTEL_MAX - 1 && c.dinheiro >= valor * 1.15
      && iaPodePagar(mundo, c.id, salario, 1.02) && !recusaDoJogador(mundo, j, c.id)
    if (pode) {
      transferir(jogo, j.id, c.id, valor, salario, rng.int(2, 4))
      publicar(st, { jornada, tipo: 'confirmado', jogadorId: j.id, deId: r.deId, paraId: c.id, valor, meu: r.deId === jogo.clubeId || c.id === jogo.clubeId }, novos)
    } else if (rng.chance(0.6)) {
      publicar(st, { jornada, tipo: 'desmentido', jogadorId: j.id, deId: r.deId, paraId: c.id }, novos)
    }
  }

  // 2. Guerra de propostas: pelos meus jogadores com proposta, outro clube cobre a oferta.
  for (const p of mercado.propostas.slice()) {
    if (!aberta || !rng.chance(0.2)) continue
    const j = mundo.jogadores[p.jogadorId]
    if (!j || j.clubeId !== jogo.clubeId || mercado.propostas.filter((x) => x.jogadorId === j.id).length > 1) continue
    const rival = interessados(jogo, j, p.valor * 1.12, rng).find((o) => o.clubeId !== p.clubeId && mundo.clubes[o.clubeId].dinheiro >= o.valor * 1.2)
    if (!rival) continue
    const valor = arredonda(Math.max(rival.valor, p.valor * (1.08 + rng.next() * 0.1)))
    mercado.propostas.push({ id: mercado.proximaProposta++, jogadorId: j.id, clubeId: rival.clubeId, valor, espontanea: p.espontanea })
    publicar(st, { jornada, tipo: 'guerra', jogadorId: j.id, deId: p.clubeId, paraId: rival.clubeId, valor, meu: true }, novos)
  }

  // 3. Rumores novos: mais durante as janelas e logo antes delas.
  const perto = aberta || jornada === 16 || jornada >= 30
  const quantos = perto ? rng.int(1, 3) : rng.chance(0.45) ? 1 : 0
  for (let k = 0; k < quantos; k++) {
    if (rng.chance(0.3)) rumorMeu(jogo, st, jornada, rng, novos)
    else rumorIA(jogo, st, jornada, rng, novos)
  }
}

function jaFalado(st: EstadoRumores, jogadorId: number): boolean {
  return st.lista.some((r) => r.jogadorId === jogadorId && r.tipo === 'interesse' && !r.resolvido)
}

/** Um clube maior quer um dos meus melhores. */
function rumorMeu(jogo: JogoComRumores, st: EstadoRumores, jornada: number, rng: ReturnType<typeof rngDe>, novos: Rumor[]) {
  const { mundo } = jogo
  const meu = mundo.clubes[jogo.clubeId]
  const melhores = meu.plantel.map((id) => mundo.jogadores[id]).filter((j) => j && !j.cedido && !jaFalado(st, j.id))
    .sort((a, b) => b.forca - a.forca || a.id - b.id).slice(0, 6)
  if (!melhores.length) return
  const j = rng.pick(melhores)
  // Quem pode mesmo pagar e ganha com ele; os maiores primeiro.
  const cands = interessados(jogo, j, j.valor * 1.2, rng)
    .filter((o) => mundo.clubes[o.clubeId].reputacao >= meu.reputacao - 5)
    .sort((a, b) => mundo.clubes[b.clubeId].reputacao - mundo.clubes[a.clubeId].reputacao || a.clubeId - b.clubeId)
    .slice(0, 4)
  if (!cands.length) return
  const c = mundo.clubes[rng.pick(cands).clubeId]
  publicar(st, { jornada, tipo: 'interesse', jogadorId: j.id, deId: meu.id, paraId: c.id, meu: true, verdade: rng.chance(0.55), prazo: jornada + rng.int(1, 3) }, novos)
  if (!maior(jogo, c.id)) return
  // Um clube maior distrai; os ambiciosos (ou já chateados, ou muito acima do plantel) forçam a saída.
  mudarMoralJogador(jogo, j.id, -3, `${j.curto} anda distraído com as notícias do interesse do ${c.nome}.`)
  const ambicioso = personalidadeDe(j) === 'ambicioso'
  const quer = ambicioso || moralDe(j) < 45 || j.forca >= forcaClube(mundo, meu.id) + 6
  if (!quer || personalidadeDe(j) === 'leal' || st.forcaram.includes(j.id) || !rng.chance(ambicioso ? 0.55 : 0.3)) return
  const bal = estadoBalneario(jogo)
  if (bal.conflitos.some((k) => k.jogadorId === j.id)) return
  st.forcaram.push(j.id)
  const k: Conflito = {
    id: bal.proximoId++, jogadorId: j.id, motivo: 'forcar', clubeId: c.id, ano: jogo.epoca.ano, jornada: jornada + 1,
    texto: `${j.nome} quer ir para o ${c.nome}: o empresário diz que não volta a treinar a sério enquanto não o deixares sair.`,
  }
  bal.conflitos.push(k)
  anotar(jogo, k.texto, 'mau', j.id)
  publicar(st, { jornada, tipo: 'forcar', jogadorId: j.id, deId: meu.id, paraId: c.id, meu: true }, novos)
}

/** Um clube da IA quer um bom jogador de outro (às vezes vem mesmo). */
function rumorIA(jogo: JogoComRumores, st: EstadoRumores, jornada: number, rng: ReturnType<typeof rngDe>, novos: Rumor[]) {
  const { mundo } = jogo
  const meu = mundo.clubes[jogo.clubeId]
  // Divisões que me interessam: as do meu nível e de cima no meu país, e as primeiras de todos.
  const divs = mundo.divisoes.filter((d) => (d.pais ?? 'PT') === (meu.pais ?? 'PT') ? (d.nivel ?? d.numero) <= nivelDe(meu) : (d.nivel ?? d.numero) === 1)
  const d = rng.pick(divs)
  if (!d) return
  const bons: Jogador[] = d.clubes.filter((id) => id !== jogo.clubeId).flatMap((id) => mundo.clubes[id].plantel.map((x) => mundo.jogadores[x]))
    .filter((j) => j && !j.cedido && !jaFalado(st, j.id)).sort((a, b) => b.forca - a.forca || a.id - b.id).slice(0, 12)
  if (!bons.length) return
  const j = rng.pick(bons)
  const de = mundo.clubes[j.clubeId]
  const cands = Object.values(mundo.clubes)
    .filter((c) => c.id !== de.id && c.id !== jogo.clubeId && (c.reputacao > de.reputacao || nivelDe(c) < nivelDe(de)) && nivelDe(c) <= nivelDe(de)
      && ganho(mundo, c.id, j) > 0 && c.dinheiro >= precoSemAnuncio(j) * 0.8 && iaPodePagar(mundo, c.id, salarioNoClube(mundo, j, c.id), 1))
    .sort((a, b) => b.reputacao - a.reputacao || a.id - b.id).slice(0, 5)
  if (!cands.length) return
  const c = rng.pick(cands)
  publicar(st, { jornada, tipo: 'interesse', jogadorId: j.id, deId: de.id, paraId: c.id, verdade: rng.chance(0.45), prazo: jornada + rng.int(1, 3) }, novos)
}

// ---------- Respostas do treinador a quem força a saída ----------

/** Deixar sair: chega a proposta do clube (com a janela aberta) ou o jogador vai para a lista de vendas. */
export function deixarSair(jogo: JogoComRumores, k: Conflito): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[k.jogadorId]
  const c = k.clubeId !== undefined ? mundo.clubes[k.clubeId] : undefined
  const mercado = estadoMercado(jogo)
  const saida = impedeSaida(mundo, j)
  if (saida) return { ok: false, texto: saida.replace(/^O .+? ficava/, 'Ficavas') }
  mudarMoralJogador(jogo, j.id, 10, `${j.curto} agradece teres aberto a porta.`)
  if (c && janelaAberta(jogo.epoca)) {
    const valor = arredonda(Math.max(j.valor, precoSemAnuncio(j) * 0.7))
    if (c.dinheiro >= valor && !mercado.propostas.some((p) => p.jogadorId === j.id && p.clubeId === c.id)) {
      mercado.propostas.push({ id: mercado.proximaProposta++, jogadorId: j.id, clubeId: c.id, valor, espontanea: true })
      return { ok: true, texto: `O ${c.nome} fez logo uma proposta de ${valor.toLocaleString('pt-PT')} € por ${j.curto}: está nas Propostas do Mercado.` }
    }
  }
  mercado.lista = mercado.lista.filter((a) => a.jogadorId !== j.id)
  mercado.lista.push({ jogadorId: j.id, preco: Math.max(50, j.valor), meu: true })
  return { ok: true, texto: `${j.curto} fica na lista de vendas: sai quando chegar uma proposta.` }
}

/** Aumento para o segurar: +30% de salário e contrato até 3 anos (o empresário cobra a comissão). */
export function salarioAumento(j: Jogador): number {
  return arredonda(j.salario * 1.3)
}

export function darAumento(jogo: JogoComRumores, k: Conflito): Resultado {
  const { mundo } = jogo
  const j = mundo.jogadores[k.jogadorId]
  const meu = mundo.clubes[jogo.clubeId]
  const novo = salarioAumento(j)
  const comissao = arredonda(novo * 2)
  if (comissao > meu.dinheiro) return { ok: false, texto: 'Não tens dinheiro para a comissão do empresário.' }
  meu.dinheiro -= comissao
  j.salario = novo
  j.contrato = Math.max(j.contrato, 3)
  mudarMoralJogador(jogo, j.id, 14, `${j.curto} ficou contente com o aumento.`)
  return { ok: true, texto: `${j.curto} fica: passa a ganhar ${novo.toLocaleString('pt-PT')} € por mês, com contrato até ${j.contrato} anos. Alguns colegas tomaram nota.` }
}

/** Rumores para mostrar (mais recentes primeiro), sem revelar se são verdade. */
export function rumoresVisiveis(jogo: JogoComRumores): Rumor[] {
  return [...estadoRumores(jogo).lista].reverse()
}

/** Título e texto de um rumor, como nos jornais. */
export function textoRumor(mundo: Mundo, r: Rumor): { titulo: string; texto: string } {
  const j = mundo.jogadores[r.jogadorId]
  const nome = j?.nome ?? 'Jogador'
  const de = mundo.clubes[r.deId]?.nome ?? '?'
  const para = mundo.clubes[r.paraId]?.nome ?? '?'
  const eur = (v?: number) => (v ?? 0).toLocaleString('pt-PT') + ' €'
  switch (r.tipo) {
    case 'interesse':
      return r.meu
        ? { titulo: `Rumor: o ${para} quer ${nome}`, texto: `A imprensa garante que o ${para} está a seguir ${nome} e pode avançar com uma proposta nas próximas jornadas.` }
        : { titulo: `Rumor: ${nome} na mira do ${para}`, texto: `Fala-se de interesse do ${para} em ${nome} (${de}).` }
    case 'confirmado':
      return { titulo: `Confirmado: ${nome} assina pelo ${para}`, texto: `O rumor era verdade: ${nome} troca o ${de} pelo ${para} por ${eur(r.valor)}.` }
    case 'desmentido':
      return { titulo: `Desmentido: ${nome} fica no ${de}`, texto: `Afinal o ${para} não avançou por ${nome}.` }
    case 'guerra':
      return { titulo: `Guerra por ${nome}: o ${para} cobre a oferta`, texto: `O ${para} oferece ${eur(r.valor)} por ${nome}, mais do que o ${de}. As duas propostas estão no Mercado.` }
    case 'forcar':
      return { titulo: `${nome} força a saída para o ${para}`, texto: `${nome} quer jogar no ${para} e pede para sair. Decide no Balneário.` }
  }
}
