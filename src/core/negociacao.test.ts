import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { avancarMercado, estadoMercado, listaIA, porAVenda, transferir, type JogoComMercado } from './mercado'
import { concluirJornada } from './epoca'
import {
  aceitarExigencias, anosPreferidos, clausulaParaAgente, contraporProposta, exigencias, feitioDe, negociacaoDe, proporAoAgente,
  proporAoClube, type Termos,
} from './negociacao'

function novoJogo(semente = 5, div = 3): JogoComMercado {
  const mundo = gerarMundo(semente)
  const clubeId = mundo.divisoes[div - 1].clubes[0]
  const epoca = novaEpoca(mundo, semente)
  const jogo: JogoComMercado = { mundo, epoca, escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' }
  mundo.clubes[clubeId].dinheiro = 80_000_000
  return jogo
}

function alvoDaLista(j: JogoComMercado) {
  const meu = j.mundo.clubes[j.clubeId]
  return listaIA(j).map((a) => ({ a, x: j.mundo.jogadores[a.jogadorId] })).find(({ x }) => {
    const c = j.mundo.clubes[x.clubeId]
    return c.reputacao - meu.reputacao <= 35 && meu.divisao - c.divisao < 2
  })!
}

function totalDinheiro(j: JogoComMercado) {
  return Object.values(j.mundo.clubes).reduce((s, c) => s + c.dinheiro, 0)
}

describe('negociação com o clube e com o empresário', () => {
  it('compra em duas fases: clube aceita, empresário aceita as exigências, dinheiro bate certo', () => {
    const j = novoJogo()
    const { a, x } = alvoDaLista(j)
    const deId = x.clubeId
    const total = totalDinheiro(j)
    expect(proporAoAgente(j, x.id, 'compra', exigencias(j, x, 'compra', 2, 'normal')).texto).toMatch(/clube/)
    const r1 = proporAoClube(j, x.id, a.preco)
    expect(r1.ok, r1.texto).toBe(true)
    expect(negociacaoDe(j, x.id)?.fase).toBe('agente')
    const anos = anosPreferidos(x)
    const t = exigencias(j, x, 'compra', anos, 'normal')
    const r2 = aceitarExigencias(j, x.id, 'compra', anos, 'normal')
    expect(r2.ok, r2.texto).toBe(true)
    expect(x.clubeId).toBe(j.clubeId)
    expect(x.contrato).toBe(anos)
    expect(x.salario).toBe(t.salario)
    expect(j.mundo.clubes[deId].plantel).not.toContain(x.id)
    // Só a comissão (negociada) e o prémio saem da economia.
    expect(totalDinheiro(j)).toBe(total - t.comissao - t.premio)
    expect(negociacaoDe(j, x.id)).toBeUndefined()
  })

  it('o clube faz contrapropostas, perde a paciência e fecha a porta nesta jornada', () => {
    const j = novoJogo()
    const { a, x } = alvoDaLista(j)
    const r = proporAoClube(j, x.id, Math.round(a.preco * 0.7))
    expect(r.ok).toBe(false)
    expect(r.texto).toMatch(/contraproposta/)
    const contra1 = negociacaoDe(j, x.id)!.contraClube!
    expect(contra1).toBeGreaterThan(a.preco * 0.7)
    // Uma segunda oferta, ainda abaixo, traz uma contraproposta mais perto (nunca abaixo do mínimo).
    proporAoClube(j, x.id, Math.round(a.preco * 0.72))
    const contra2 = negociacaoDe(j, x.id)!.contraClube!
    expect(contra2).toBeLessThanOrEqual(contra1)
    expect(proporAoClube(j, x.id, Math.round(a.preco * 0.72)).texto).toMatch(/fartou|fechou/)
    expect(proporAoClube(j, x.id, a.preco * 2).ok).toBe(false)
  })

  it('a cláusula de revenda baixa o preço que o clube aceita e paga-se na venda seguinte', () => {
    // Procura um jogador em que só a revenda faz a diferença.
    const j = novoJogo(7)
    const { a, x } = alvoDaLista(j)
    let fechou = false
    for (const f of [0.78, 0.8, 0.82, 0.84, 0.86, 0.88]) {
      const jj = novoJogo(7)
      const xx = jj.mundo.jogadores[x.id]
      const sem = proporAoClube(jj, xx.id, Math.round(a.preco * f), 0).ok
      const jj2 = novoJogo(7)
      const com = proporAoClube(jj2, xx.id, Math.round(a.preco * f), 30).ok
      if (!sem && com) {
        expect(aceitarExigencias(jj2, xx.id, 'compra', anosPreferidos(xx), 'normal').ok).toBe(true)
        const y = jj2.mundo.jogadores[xx.id]
        const antigo = (y as { revenda?: { clubeId: number; pct: number } }).revenda!
        expect(antigo.pct).toBe(30)
        const antigoClube = jj2.mundo.clubes[antigo.clubeId]
        const antes = antigoClube.dinheiro
        const outro = jj2.mundo.divisoes[2].clubes.find((c) => c !== jj2.clubeId && c !== antigo.clubeId)!
        transferir(jj2, y.id, outro, 1_000_000, y.salario, 2)
        expect(antigoClube.dinheiro).toBe(antes + 300_000)
        fechou = true
        break
      }
    }
    expect(fechou).toBe(true)
  })

  it('o empresário recua com contrapropostas, mas rompe se as ofertas forem insultuosas', () => {
    const j = novoJogo()
    const { a, x } = alvoDaLista(j)
    expect(proporAoClube(j, x.id, a.preco).ok).toBe(true)
    const anos = anosPreferidos(x)
    const pede0 = exigencias(j, x, 'compra', anos, 'normal')
    const baixa: Termos = { ...pede0, salario: Math.round(pede0.salario * 0.85) }
    const r = proporAoAgente(j, x.id, 'compra', baixa)
    expect(r.ok).toBe(false)
    const pede1 = exigencias(j, x, 'compra', anos, 'normal')
    expect(pede1.salario).toBeLessThan(pede0.salario)
    expect(pede1.salario).toBeGreaterThanOrEqual(Math.round(pede0.salario * 0.85))
    // Insultos gastam a paciência toda.
    for (let k = 0; k < 4 && negociacaoDe(j, x.id)?.fase !== 'rompida'; k++) proporAoAgente(j, x.id, 'compra', { ...pede0, salario: Math.round(pede0.salario * 0.3) })
    expect(negociacaoDe(j, x.id)?.fase).toBe('rompida')
    expect(proporAoClube(j, x.id, a.preco).texto).toMatch(/rompeu/)
    expect(x.clubeId).not.toBe(j.clubeId)
    // Na jornada seguinte pode recomeçar-se.
    j.epoca.jornada += 1
    expect(negociacaoDe(j, x.id)).toBeUndefined()
  })

  it('anos fora do que o jogador prefere custam mais; um prémio de assinatura compensa salário', () => {
    const j = novoJogo()
    const { a, x } = alvoDaLista(j)
    proporAoClube(j, x.id, a.preco)
    const pref = anosPreferidos(x)
    const outro = pref === 1 ? 2 : 1
    expect(exigencias(j, x, 'compra', outro, 'normal').salario).toBeGreaterThan(exigencias(j, x, 'compra', pref, 'normal').salario)
    expect(exigencias(j, x, 'compra', pref, 'alta').salario).toBeGreaterThan(exigencias(j, x, 'compra', pref, 'normal').salario)
    // Salário 3% abaixo, mas com um bom prémio: o feitio mais duro aceita a 96%, por isso com prémio passa.
    const t = exigencias(j, x, 'compra', pref, 'normal')
    const r = proporAoAgente(j, x.id, 'compra', { ...t, salario: Math.round(t.salario * 0.97), premio: Math.round(t.salario * 12 * pref * 0.1) })
    expect(r.ok, r.texto).toBe(true)
  })

  it('pagar a cláusula salta o clube, mas o empresário ainda negoceia', () => {
    const j = novoJogo()
    const { x } = alvoDaLista(j)
    const r = clausulaParaAgente(j, x.id)
    expect(r.ok, r.texto).toBe(true)
    expect(negociacaoDe(j, x.id)?.viaClausula).toBe(true)
    expect(aceitarExigencias(j, x.id, 'compra', anosPreferidos(x), 'normal').ok).toBe(true)
    expect(estadoMercado(j).noticias.at(-1)?.tipo).toBe('clausula')
  })

  it('renovar e assinar livres passam pelo empresário', () => {
    const j = novoJogo()
    const meu = j.mundo.clubes[j.clubeId]
    const fim = meu.plantel.map((id) => j.mundo.jogadores[id]).find((x) => x.contrato <= 2)!
    const r = aceitarExigencias(j, fim.id, 'renovar', 2, 'normal')
    if (!r.ok) expect(r.texto).toMatch(/desmotivado|ambicioso/)
    else expect(fim.contrato).toBe(2)
  })

  it('os feitios dos empresários estão espalhados e são estáveis', () => {
    const j = novoJogo()
    const f = Object.values(j.mundo.jogadores).slice(0, 600).map(feitioDe)
    for (const k of ['duro', 'normal', 'flexivel'] as const) expect(f.filter((x) => x === k).length).toBeGreaterThan(60)
    const x = Object.values(j.mundo.jogadores)[3]
    expect(feitioDe(x)).toBe(feitioDe(x))
  })

  it('contrapropor numa proposta da IA: sobe, aceita ou desiste', () => {
    const j = novoJogo(11, 2)
    const meu = j.mundo.clubes[j.clubeId]
    for (const id of meu.plantel.slice(0, 8)) porAVenda(j, id, j.mundo.jogadores[id].valor * 0.8)
    const resultados = new Set<string>()
    for (let n = 0; n < 6; n++) {
      concluirJornada(j.mundo, j.epoca, 300 + n)
      avancarMercado(j)
      for (const p of estadoMercado(j).propostas.slice()) {
        const antes = p.valor
        const r = contraporProposta(j, p.id, Math.round(antes * 1.15))
        resultados.add(r.ok ? (j.mundo.jogadores[p.jogadorId].clubeId === j.clubeId ? 'subiu' : 'vendeu') : 'desistiu')
        if (r.ok && j.mundo.jogadores[p.jogadorId].clubeId === j.clubeId) expect(p.valor).toBeGreaterThan(antes)
      }
    }
    expect(resultados.size).toBeGreaterThanOrEqual(2)
  })

  it('carreira antiga sem negociações continua a funcionar', () => {
    const j = novoJogo()
    const st = estadoMercado(j)
    delete st.negociacoes
    const { x } = alvoDaLista(j)
    expect(negociacaoDe(j, x.id)).toBeUndefined()
    expect(exigencias(j, x, 'compra', 2, 'normal').salario).toBeGreaterThan(0)
  })
})
