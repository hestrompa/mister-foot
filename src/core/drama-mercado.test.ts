import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { avancarMercado, estadoMercado, ganho, impedeSaida, type JogoComMercado } from './mercado'
import { cedidosAMim, cedidosPorMim, emprestar, exercerOpcao, pedirEmprestado, recusaEmprestimo } from './cedencias'
import { avancarRumores, estadoRumores, textoRumor, type JogoComRumores } from './rumores'
import { estadoBalneario } from './balneario'
import { resolverConflito } from './balneario-acoes'
import { definirPersonalidade } from './personalidade'

function novoJogo(semente = 5, div = 2): JogoComRumores {
  const mundo = gerarMundo(semente)
  const clubeId = mundo.divisoes[div - 1].clubes[0]
  const epoca = novaEpoca(mundo, semente)
  return { mundo, epoca, escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' }
}

/** Joga jornadas (mercado e rumores incluídos), como faz a App. */
function jogar(jogo: JogoComRumores, n: number) {
  for (let k = 0; k < n; k++) {
    concluirJornada(jogo.mundo, jogo.epoca, 900 + jogo.epoca.jornada)
    avancarMercado(jogo)
    avancarRumores(jogo)
  }
}

/** Nova época com o mesmo mundo (para os empréstimos acabarem). */
function proximaEpoca(jogo: JogoComMercado) {
  jogo.epoca = { ...novaEpoca(jogo.mundo, 77), ano: jogo.epoca.ano + 1 }
  estadoMercado(jogo)
}

describe('empréstimos', () => {
  it('emprestar um suplente: vai jogar a titular noutro clube e volta no fim da época', () => {
    const jogo = novoJogo()
    const meu = jogo.mundo.clubes[jogo.clubeId]
    const sup = meu.plantel.map((id) => jogo.mundo.jogadores[id]).filter((j) => j.posicao === 'MED').sort((a, b) => a.forca - b.forca)[0]
    const r = emprestar(jogo, sup.id, false)
    expect(r.ok, r.texto).toBe(true)
    expect(sup.clubeId).not.toBe(jogo.clubeId)
    expect(sup.cedido).toEqual({ deId: jogo.clubeId, ano: jogo.epoca.ano })
    expect(meu.plantel).not.toContain(sup.id)
    expect(cedidosPorMim(jogo).map((j) => j.id)).toEqual([sup.id])
    // Emprestado não se vende.
    expect(impedeSaida(jogo.mundo, sup)).toMatch(/emprestado/)
    proximaEpoca(jogo)
    expect(sup.clubeId).toBe(jogo.clubeId)
    expect(sup.cedido).toBeUndefined()
    expect(meu.plantel).toContain(sup.id)
    expect(estadoMercado(jogo).noticias.some((n) => n.tipo === 'regressou' && n.jogadorId === sup.id)).toBe(true)
  })

  it('pedir emprestado um suplente de outro clube e exercer a opção de compra', () => {
    const jogo = novoJogo(6, 3)
    const { mundo } = jogo
    // Um suplente de um clube de cima que seria titular no meu.
    const alvo = mundo.divisoes[1].clubes.flatMap((id) => mundo.clubes[id].plantel.map((x) => mundo.jogadores[x]))
      .filter((j) => !recusaEmprestimo(jogo, j) && ganho(mundo, jogo.clubeId, j) > 0 && !j.craque)
      .sort((a, b) => b.forca - a.forca)[0]
    expect(alvo).toBeDefined()
    const dono = alvo.clubeId
    const antes = mundo.clubes[jogo.clubeId].dinheiro
    const r = pedirEmprestado(jogo, alvo.id, true)
    expect(r.ok, r.texto).toBe(true)
    expect(alvo.clubeId).toBe(jogo.clubeId)
    expect(alvo.cedido?.deId).toBe(dono)
    expect(mundo.clubes[jogo.clubeId].dinheiro).toBeLessThan(antes)
    expect(cedidosAMim(jogo)).toHaveLength(1)
    const opcao = alvo.cedido!.opcao!
    mundo.clubes[jogo.clubeId].dinheiro += opcao
    const donoAntes = mundo.clubes[dono].dinheiro
    expect(exercerOpcao(jogo, alvo.id).ok).toBe(true)
    expect(alvo.cedido).toBeUndefined()
    expect(alvo.contrato).toBeGreaterThanOrEqual(3)
    expect(mundo.clubes[dono].dinheiro).toBe(donoAntes + opcao)
    // Já é meu: no fim da época não volta.
    proximaEpoca(jogo)
    expect(alvo.clubeId).toBe(jogo.clubeId)
  })

  it('os titulares e os craques não saem emprestados', () => {
    const jogo = novoJogo(7, 3)
    const outro = jogo.mundo.clubes[jogo.mundo.divisoes[2].clubes[5]]
    const craque = outro.plantel.map((id) => jogo.mundo.jogadores[id]).sort((a, b) => b.forca - a.forca)[0]
    expect(recusaEmprestimo(jogo, craque)).toBeTruthy()
    expect(pedirEmprestado(jogo, craque.id, false).ok).toBe(false)
  })

  it('a IA também empresta jovens durante a época, e eles voltam (ou ficam por opção)', () => {
    const jogo = novoJogo(8, 4)
    jogar(jogo, 20)
    const cedidos = Object.values(jogo.mundo.jogadores).filter((j) => j.cedido)
    expect(cedidos.length).toBeGreaterThan(0)
    for (const j of cedidos) {
      expect(jogo.mundo.clubes[j.clubeId].plantel).toContain(j.id)
      expect(jogo.mundo.clubes[j.cedido!.deId].plantel).not.toContain(j.id)
    }
    proximaEpoca(jogo)
    for (const j of cedidos) {
      expect(j.cedido).toBeUndefined()
      expect(jogo.mundo.clubes[j.clubeId].plantel).toContain(j.id)
    }
    // Ninguém ficou em dois planteis.
    const vistos = new Set<number>()
    for (const c of Object.values(jogo.mundo.clubes)) for (const id of c.plantel) { expect(vistos.has(id)).toBe(false); vistos.add(id) }
  })
})

describe('rumores', () => {
  it('ao longo de meia época há rumores, alguns confirmados com transferência, e são determinísticos', () => {
    // A semente só escolhe um mundo com mercado mexido (com os estilos de jogo, a 11 calhou sem confirmados).
    const a = novoJogo(5, 2)
    const b = novoJogo(5, 2)
    jogar(a, 20)
    jogar(b, 20)
    const la = estadoRumores(a).lista
    expect(la.map((r) => [r.tipo, r.jogadorId, r.paraId])).toEqual(estadoRumores(b).lista.map((r) => [r.tipo, r.jogadorId, r.paraId]))
    expect(la.length).toBeGreaterThan(8)
    const conf = la.filter((r) => r.tipo === 'confirmado')
    expect(conf.length).toBeGreaterThan(0)
    for (const r of conf) {
      expect(a.mundo.jogadores[r.jogadorId].clubeId === r.paraId || estadoMercado(a).mudaram?.includes(r.jogadorId)).toBe(true)
      expect(textoRumor(a.mundo, r).titulo).toMatch(/Confirmado/)
    }
    expect(la.some((r) => r.meu)).toBe(true)
  })

  it('um ambicioso cobiçado por um clube maior força a saída; deixar sair traz a proposta', () => {
    let forcou = false
    for (let s = 1; s <= 12 && !forcou; s++) {
      const jogo = novoJogo(20 + s, 3)
      for (const id of jogo.mundo.clubes[jogo.clubeId].plantel) definirPersonalidade(jogo.mundo.jogadores[id], 'ambicioso')
      jogar(jogo, 5)
      const k = estadoBalneario(jogo).conflitos.find((x) => x.motivo === 'forcar' && jogo.mundo.jogadores[x.jogadorId]?.clubeId === jogo.clubeId)
      if (!k) continue
      forcou = true
      expect(k.clubeId).toBeDefined()
      expect(estadoRumores(jogo).lista.some((r) => r.tipo === 'forcar' && r.jogadorId === k.jogadorId)).toBe(true)
      const r = resolverConflito(jogo, k.id, 'deixarSair')
      expect(r.ok, r.texto).toBe(true)
      const st = estadoMercado(jogo)
      expect(st.propostas.some((p) => p.jogadorId === k.jogadorId) || st.lista.some((a) => a.jogadorId === k.jogadorId && a.meu)).toBe(true)
    }
    expect(forcou).toBe(true)
  })

  it('dar aumento segura o jogador: mais salário, mais contrato, mais moral', () => {
    for (let s = 1; s <= 12; s++) {
      const jogo = novoJogo(40 + s, 3)
      for (const id of jogo.mundo.clubes[jogo.clubeId].plantel) definirPersonalidade(jogo.mundo.jogadores[id], 'ambicioso')
      jogar(jogo, 5)
      const k = estadoBalneario(jogo).conflitos.find((x) => x.motivo === 'forcar' && jogo.mundo.jogadores[x.jogadorId]?.clubeId === jogo.clubeId)
      if (!k) continue
      const j = jogo.mundo.jogadores[k.jogadorId]
      const sal = j.salario
      jogo.mundo.clubes[jogo.clubeId].dinheiro += 10_000_000
      expect(resolverConflito(jogo, k.id, 'aumento').ok).toBe(true)
      expect(j.salario).toBeGreaterThan(sal)
      expect(j.contrato).toBeGreaterThanOrEqual(3)
      return
    }
    throw new Error('nenhum jogador forçou a saída')
  })
})
