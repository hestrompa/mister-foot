import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, definirAutoSub, escalarAuto, iniciarJogo, lancesParaRever, pedidosRestantes, pedirRevisao, simularJogo, type EstadoJogo } from './motor'
import type { Lado, Partida } from './partida'
import { polemicasDoJogo, temVar } from './var'
import { efeitosDe, condicoesDe } from './condicoes'

const mundo = gerarMundo(77)
const daDivisao = (d: number) => Object.values(mundo.clubes).filter((c) => c.divisao === d && (!c.pais || c.pais === 'PT'))

function partida(div: number, k: number): Partida {
  const cl = daDivisao(div)
  const a = cl[k % cl.length], b = cl[(k * 7 + 3) % cl.length]
  return { id: `v${div}-${k}`, competicao: 'liga', divisao: div, jornada: 1 + (k % 30), casaId: a.id, foraId: b.id === a.id ? cl[(k + 1) % cl.length].id : b.id, golos: [0, 0], eventos: [], estat: {} as Partida['estat'], jogada: false }
}

function jogar(p: Partida, semente: number, meuLado?: Lado): EstadoJogo {
  const e = iniciarJogo(mundo, p, escalarAuto(mundo, p.casaId, new Set()), escalarAuto(mundo, p.foraId, new Set()), semente)
  if (meuLado) definirAutoSub(e, meuLado, false)
  return e
}

describe('VAR e pedidos de revisão', () => {
  it('há VAR na 1.ª divisão e na Europa, não na 2.ª', () => {
    expect(temVar(partida(1, 0), mundo)).toBe(true)
    expect(temVar(partida(2, 0), mundo)).toBe(false)
    expect(temVar({ ...partida(2, 0), competicao: 'europa' }, mundo)).toBe(true)
  })

  it('o marcador bate sempre certo com os golos que contam, e o VAR anula alguns', () => {
    let anulados = 0, validados = 0
    for (let k = 0; k < 300; k++) {
      const r = simularJogo(mundo, partida(1, k), escalarAuto(mundo, partida(1, k).casaId, new Set()), escalarAuto(mundo, partida(1, k).foraId, new Set()), 500 + k)
      for (const [i, lado] of (['casa', 'fora'] as Lado[]).entries()) {
        expect(r.golos[i]).toBe(r.eventos.filter((ev) => ev.tipo === 'golo' && ev.lado === lado).length)
      }
      anulados += r.eventos.filter((ev) => ev.tipo === 'var' && ev.lance).length
      validados += r.eventos.filter((ev) => ev.tipo === 'golo' && ev.rev?.quem === 'var').length
    }
    // Uns 4-5% dos golos; à volta de um golo anulado a cada 7-8 jogos (sem alvos: só grades largas).
    expect(anulados / 300).toBeGreaterThan(0.04)
    expect(anulados / 300).toBeLessThan(0.35)
    expect(validados).toBeGreaterThan(0)
  })

  it('o mesmo jogo dá sempre o mesmo (VAR determinístico)', () => {
    const a = simularJogo(mundo, partida(1, 3), escalarAuto(mundo, partida(1, 3).casaId, new Set()), escalarAuto(mundo, partida(1, 3).foraId, new Set()), 42)
    const b = simularJogo(mundo, partida(1, 3), escalarAuto(mundo, partida(1, 3).casaId, new Set()), escalarAuto(mundo, partida(1, 3).foraId, new Set()), 42)
    expect(JSON.stringify(a.eventos)).toBe(JSON.stringify(b.eventos))
  })

  it('pedido certo anula o golo e não se gasta; pedido errado gasta-se', () => {
    let certos = 0, errados = 0
    for (let k = 0; k < 400 && (certos < 2 || errados < 2); k++) {
      const e = jogar(partida(2, k), 900 + k, 'casa')
      while (!e.partida.jogada) {
        avancarMinuto(mundo, e)
        const ev = lancesParaRever(e, 'casa').find((v) => v.tipo === 'golo')
        if (!ev) continue
        const antes = e.partida.golos[1], ped = pedidosRestantes(e, 'casa'), erro = ev.rev!.erro
        const a = pedirRevisao(mundo, e, 'casa', ev)
        expect(a?.tipo).toBe('var')
        if (erro) {
          certos++
          expect(e.partida.golos[1]).toBe(antes - 1)
          expect(ev.tipo).toBe('var')
          expect(pedidosRestantes(e, 'casa')).toBe(ped)
        } else {
          errados++
          expect(e.partida.golos[1]).toBe(antes)
          expect(pedidosRestantes(e, 'casa')).toBe(ped - 1)
        }
        // Não se pede duas vezes o mesmo lance.
        expect(pedirRevisao(mundo, e, 'casa', ev)).toBeNull()
      }
      expect(e.partida.golos[1]).toBe(e.partida.eventos.filter((v) => v.tipo === 'golo' && v.lado === 'fora').length)
    }
    expect(certos).toBeGreaterThan(0)
    expect(errados).toBeGreaterThan(0)
  })

  it('pedir um penálti que era: o penálti bate-se no minuto seguinte', () => {
    let feito = false
    for (let k = 0; k < 600 && !feito; k++) {
      const e = jogar(partida(2, k), 3000 + k, 'casa')
      while (!e.partida.jogada && !feito) {
        avancarMinuto(mundo, e)
        const ev = lancesParaRever(e, 'casa').find((v) => v.rev?.caso === 'pedido' && v.rev.erro)
        if (!ev || e.minuto >= 88) continue
        pedirRevisao(mundo, e, 'casa', ev)
        const evs = avancarMinuto(mundo, e)
        expect(evs.some((v) => v.lado === 'casa' && v.lance?.origem === 'penalti')).toBe(true)
        feito = true
      }
    }
    expect(feito).toBe(true)
  })

  it('um jogo gravado antes do VAR continua a jogar-se (sem VAR, com pedidos)', () => {
    const e = jogar(partida(1, 5), 77, 'casa')
    for (const k of ['var', 'rngVar', 'pedidos', 'faltasAcum', 'revisoes']) delete (e as Record<string, unknown>)[k]
    while (!e.partida.jogada) avancarMinuto(mundo, e)
    expect(e.partida.golos[0] + e.partida.golos[1]).toBeGreaterThanOrEqual(0)
    expect(e.partida.eventos.some((v) => v.tipo === 'var' && v.lance)).toBe(false)
  })

  it('o árbitro que apita tudo marca mais faltas do que o que deixa jogar', () => {
    const c = condicoesDe(partida(1, 1), mundo)
    expect(efeitosDe({ ...c, arbitro: { nome: 'x', perfil: 'rigoroso' } }).faltas).toBeGreaterThan(efeitosDe({ ...c, arbitro: { nome: 'x', perfil: 'permissivo' } }).faltas)
  })

  it('polémica: golo sofrido irregular que ninguém reviu sai nos jornais', () => {
    const p = partida(2, 1)
    p.eventos = [{ minuto: 30, tipo: 'golo', lado: 'fora', jogadorId: 1, texto: 'Golo', rev: { caso: 'golo', motivo: 'foradejogo', erro: true, clara: true, margem: 14 } }]
    const n = polemicasDoJogo(p, 'casa', { meu: 'A', adv: 'B' })
    expect(n.length).toBe(1)
    expect(n[0].humor).toBeLessThan(0)
    expect(n[0].texto).toContain('14 cm')
  })
})
