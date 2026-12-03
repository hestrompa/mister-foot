import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { contratarLivre, estadoMercado, livres, PLANTEL_MIN, type JogoComMercado } from './mercado'
import { estadoBalneario, estatutos, moralDe, ambiente, type JogoComBalneario } from './balneario'
import { dispensarJogador, efeitoBalneario, indemnizacao, mesesEmFalta, recusaDispensa } from './rescisao'
import { definirPersonalidade } from './personalidade'

type J = JogoComMercado & JogoComBalneario

function novoJogo(semente = 5, div = 3): J {
  const mundo = gerarMundo(semente)
  const clubeId = mundo.divisoes[div - 1].clubes[0]
  const epoca = novaEpoca(mundo, semente)
  return { mundo, epoca, escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' }
}

function plantel(j: J) {
  return j.mundo.clubes[j.clubeId].plantel.map((id) => j.mundo.jogadores[id])
}

/** Um suplente sem traço que aqueça o balneário. */
function suplente(j: J) {
  const est = estatutos(j.mundo, j.clubeId)
  const x = plantel(j).find((p) => (est.get(p.id) === 'reserva' || est.get(p.id) === 'jovem') && !p.craque)!
  definirPersonalidade(x, undefined)
  return x
}

describe('dispensar jogadores (rescisão)', () => {
  it('indemnização = metade dos salários em falta, proporcional aos anos de contrato', () => {
    const j = novoJogo()
    estadoMercado(j)
    const x = suplente(j)
    x.contrato = 1
    const um = indemnizacao(j, x)
    x.contrato = 3
    const tres = indemnizacao(j, x)
    expect(mesesEmFalta(j, x)).toBeCloseTo(36, 0)
    expect(tres).toBeGreaterThan(um * 2.5)
    expect(tres).toBeCloseTo(x.salario * 36 * 0.5, -3)
    // A meio da época falta menos.
    j.epoca.jornada = Math.ceil(j.epoca.totalJornadas / 2) + 1
    x.contrato = 1
    expect(indemnizacao(j, x)).toBeLessThan(um)
    expect(indemnizacao(j, x)).toBeGreaterThanOrEqual(x.salario)
  })

  it('o jogador sai livre, o clube paga, e ele não volta nesta época', () => {
    const j = novoJogo()
    estadoMercado(j)
    const x = suplente(j)
    const meu = j.mundo.clubes[j.clubeId]
    const antes = meu.dinheiro
    const custo = indemnizacao(j, x)
    const r = dispensarJogador(j, x.id)
    expect(r.ok).toBe(true)
    expect(meu.dinheiro).toBe(antes - custo)
    expect(meu.plantel).not.toContain(x.id)
    expect(x.clubeId).toBe(0)
    expect(livres(j).map((p) => p.id)).toContain(x.id)
    expect(estadoMercado(j).noticias.at(-1)).toMatchObject({ jogadorId: x.id, tipo: 'dispensado', valor: custo })
    expect(Object.values(j.escalacao).flat?.() ?? []).not.toContain(x.id)
    const volta = contratarLivre(j, x.id, x.salario * 2, 1)
    expect(volta.ok).toBe(false)
    expect(volta.texto).toMatch(/não quer voltar/)
  })

  it('dispensar o craque custa moral ao plantel; um suplente quase não mexe', () => {
    const a = novoJogo(7)
    estadoMercado(a)
    const craque = plantel(a).sort((p, q) => b(q) - b(p))[0]
    function b(p: { forca: number }) { return p.forca }
    craque.craque = true
    expect(efeitoBalneario(a, craque).equipa).toBeLessThanOrEqual(-6)
    const m0 = ambiente(a.mundo, a.clubeId)
    expect(dispensarJogador(a, craque.id).ok).toBe(true)
    expect(ambiente(a.mundo, a.clubeId)).toBeLessThan(m0 - 2)

    const c = novoJogo(7)
    estadoMercado(c)
    const s = suplente(c)
    expect(efeitoBalneario(c, s).equipa).toBe(0)
    const outros = plantel(c).filter((p) => p.id !== s.id)
    const antes = outros.map(moralDe)
    expect(dispensarJogador(c, s.id).ok).toBe(true)
    expect(outros.every((p, i) => moralDe(p) >= antes[i])).toBe(true)
  })

  it('quem quer sair aceita menos e o balneário aceita bem', () => {
    const j = novoJogo()
    estadoMercado(j)
    const x = plantel(j).find((p) => estatutos(j.mundo, j.clubeId).get(p.id) === 'titular' && !p.craque)!
    definirPersonalidade(x, undefined)
    const normal = indemnizacao(j, x)
    estadoBalneario(j).conflitos.push({ id: 99, jogadorId: x.id, motivo: 'saida', texto: '', ano: j.epoca.ano, jornada: 1 })
    expect(indemnizacao(j, x)).toBeLessThan(normal)
    expect(efeitoBalneario(j, x).equipa).toBe(0)
    expect(dispensarJogador(j, x.id).ok).toBe(true)
    expect(estadoBalneario(j).conflitos.some((k) => k.jogadorId === x.id)).toBe(false)
  })

  it('não deixa ficar abaixo do mínimo do plantel nem sem dinheiro', () => {
    const j = novoJogo()
    estadoMercado(j)
    const meu = j.mundo.clubes[j.clubeId]
    const x = suplente(j)
    meu.dinheiro = 0
    expect(recusaDispensa(j, x)).toMatch(/não tens dinheiro/)
    expect(dispensarJogador(j, x.id).ok).toBe(false)
    expect(meu.plantel).toContain(x.id)
    meu.dinheiro = 1e9
    let n = 0
    while (meu.plantel.length > PLANTEL_MIN && n++ < 40) {
      const y = j.mundo.jogadores[meu.plantel.find((id) => !recusaDispensa(j, j.mundo.jogadores[id]))!]
      if (!y) break
      expect(dispensarJogador(j, y.id).ok).toBe(true)
    }
    expect(meu.plantel.length).toBeGreaterThanOrEqual(PLANTEL_MIN)
    expect(meu.plantel.every((id) => recusaDispensa(j, j.mundo.jogadores[id]) !== null)).toBe(true)
  })

  it('funciona numa carreira gravada antes desta versão (sem o campo dos dispensados)', () => {
    const j = novoJogo()
    estadoMercado(j)
    delete j.mercado!.dispensados
    const salvo = JSON.parse(JSON.stringify(j)) as J
    const x = suplente(salvo)
    expect(dispensarJogador(salvo, x.id).ok).toBe(true)
    expect(salvo.mercado!.dispensados).toEqual([x.id])
  })
})
