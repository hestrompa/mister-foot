import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, definirAutoSub, energiasDoJogo, escalarAuto, fatorEnergia, iniciarJogo, substituir, type EstadoJogo } from './motor'
import { ladoComVento, type Condicoes } from './condicoes'
import { criarAmbiente, emCampoDe, ritmoEnergia } from './repeticao'
import type { Partida } from './partida'
import type { Mundo } from './types'

function partida(id: string, casaId: number, foraId: number): Partida {
  return {
    id, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

const COND = (tempo: Condicoes['tempo'], relvado: Condicoes['relvado'], graus = 18, vento?: 1 | -1): Condicoes =>
  ({ arbitro: { nome: 'X', perfil: 'equilibrado' }, tempo, relvado, graus, ...(vento ? { vento } : {}) })

function novo(m: Mundo, i: number, c: Condicoes | undefined): EstadoJogo {
  const [a, b] = m.divisoes[0].clubes
  const nada = new Set<number>()
  const e = iniciarJogo(m, partida(`mf${i}`, a, b), escalarAuto(m, a, nada), escalarAuto(m, b, nada), 5000 + i)
  e.condicoes = c
  return e
}

function ate(m: Mundo, e: EstadoJogo, minuto: number) {
  while (!e.partida.jogada && e.minuto < minuto) avancarMinuto(m, e)
}

const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length)

describe('fadiga: energia de cada jogador', () => {
  it('a energia cai ao longo do jogo, o intervalo devolve um bocado e o calor gasta mais', () => {
    const m = gerarMundo(4)
    const fim = (c: Condicoes | undefined) => {
      const vals: number[] = []
      for (let i = 0; i < 6; i++) {
        const e = novo(m, i, c)
        definirAutoSub(e, 'casa', false); definirAutoSub(e, 'fora', false)
        ate(m, e, 44)
        const en44 = energiasDoJogo(m, e)
        ate(m, e, 45)
        const en45 = energiasDoJogo(m, e)
        const id = e.escalacoes.casa.titulares[5]
        expect(en45[id]).toBeGreaterThan(en44[id])
        ate(m, e, 88)
        const en = energiasDoJogo(m, e)
        for (const id of e.escalacoes.casa.titulares.slice(1)) if (!e.fora.includes(id)) vals.push(en[id])
      }
      return media(vals)
    }
    const normal = fim(COND('sol', 'bom'))
    const calor = fim(COND('calor', 'seco', 34))
    expect(normal).toBeLessThan(75)
    expect(normal).toBeGreaterThan(35)
    expect(calor).toBeLessThan(normal - 5)
  })

  it('quem entra vem fresco e rende mais do que o titular cansado', () => {
    const m = gerarMundo(4)
    const e = novo(m, 1, COND('sol', 'bom'))
    definirAutoSub(e, 'casa', false)
    ate(m, e, 70)
    const esc = e.escalacoes.casa
    const sai = esc.titulares[6], entra = esc.suplentes.find((id) => m.jogadores[id].posicao !== 'GR')!
    const antes = energiasDoJogo(m, e)
    expect(substituir(m, e, 'casa', sai, entra)).toBe(true)
    const depois = energiasDoJogo(m, e)
    expect(depois[entra]).toBeGreaterThan(antes[sai] + 20)
    expect(fatorEnergia(depois[entra])).toBe(1)
    expect(fatorEnergia(30)).toBeLessThan(0.85)
  })

  it('a IA troca quem está esgotado; no lado do jogador o relato só avisa', () => {
    const m = gerarMundo(4)
    let trocasIA = 0, trocasJog = 0, avisos = 0
    for (let i = 0; i < 12; i++) {
      const e = novo(m, 100 + i, COND('calor', 'seco', 33))
      definirAutoSub(e, 'casa', false)
      ate(m, e, 200)
      for (const ev of e.partida.eventos) {
        if (ev.tipo === 'substituicao' && /sem pernas/.test(ev.texto)) { if (ev.lado === 'fora') trocasIA++; else trocasJog++ }
        if (ev.tipo === 'relato' && ev.lado === 'casa' && /esgotado/.test(ev.texto)) avisos++
      }
    }
    expect(trocasIA).toBeGreaterThan(6)
    expect(trocasJog).toBe(0)
    expect(avisos).toBeGreaterThan(3)
  })

  it('jogos gravados a meio sem energia continuam (começa cheia)', () => {
    const m = gerarMundo(4)
    const e = novo(m, 7, undefined)
    ate(m, e, 50)
    delete (e as Record<string, unknown>).energia
    delete (e as Record<string, unknown>).condicoes
    ate(m, e, 200)
    expect(e.partida.jogada).toBe(true)
  })
})

describe('meteorologia e relvado no jogo', () => {
  it('relvado encharcado estraga o passe: menos passes certos do que com sol', () => {
    const m = gerarMundo(5)
    const passes = (c: Condicoes) => {
      let s = 0
      for (let i = 0; i < 10; i++) { const e = novo(m, 200 + i, c); ate(m, e, 200); s += (e.partida.estat.passes?.[0] ?? 0) + (e.partida.estat.passes?.[1] ?? 0) }
      return s
    }
    expect(passes(COND('temporal', 'encharcado', 10))).toBeLessThan(passes(COND('sol', 'bom')) * 0.88)
  })

  it('o vento troca de lado ao intervalo e ajuda os remates de longe de quem o tem nas costas', () => {
    expect(ladoComVento(1, 0)).toBe('casa')
    expect(ladoComVento(1, 1)).toBe('fora')
    expect(ladoComVento(-1, 0)).toBe('fora')
    expect(ladoComVento(0, 0)).toBeUndefined()
    const m = gerarMundo(5)
    let favor = 0, contra = 0
    for (let i = 0; i < 480; i++) {
      const e = novo(m, 300 + i, COND('vento', 'bom', 15, 1))
      ate(m, e, 200)
      for (const ev of e.partida.eventos) {
        if (ev.tipo !== 'golo' || ev.lance?.origem !== 'longe') continue
        if (ladoComVento(1, ev.minuto <= 45 ? 0 : 1) === ev.lado) favor++
        else contra++
      }
    }
    // 480 jogos: com 160 havia só uns 20 golos de longe e o acaso decidia o rácio.
    expect(favor).toBeGreaterThan(contra * 1.4)
  })

  it('o relato fala do tempo: no início, na troca do vento e nas pausas para beber água', () => {
    const m = gerarMundo(5)
    const e = novo(m, 9, COND('vento', 'bom', 15, -1))
    ate(m, e, 46)
    expect(e.partida.eventos.some((ev) => ev.minuto === 1 && ev.tipo === 'relato' && /Vento forte/.test(ev.texto))).toBe(true)
    expect(e.partida.eventos.some((ev) => ev.minuto === 46 && ev.tipo === 'relato' && /vento a favor/.test(ev.texto))).toBe(true)
    const q = novo(m, 10, COND('calor', 'seco', 35))
    ate(m, q, 76)
    expect(q.partida.eventos.filter((ev) => /beber água/.test(ev.texto) && ev.tipo === 'relato')).toHaveLength(3)
  })
})

describe('fadiga e relvado no 2D', () => {
  it('as caricas cansadas levam a energia e correm menos', () => {
    expect(ritmoEnergia(100)).toBe(1)
    expect(ritmoEnergia(20)).toBeLessThan(0.9)
    const m = gerarMundo(4)
    const e = novo(m, 11, COND('temporal', 'encharcado', 9))
    definirAutoSub(e, 'casa', false); definirAutoSub(e, 'fora', false)
    ate(m, e, 85)
    const ec = emCampoDe(m, e)
    expect(ec.casa.ritmo).toBeLessThan(1)
    const cena = criarAmbiente({ emCampo: ec, posse: 'casa', minuto: 85, posturas: { casa: 'equilibrada', fora: 'equilibrada' }, semente: 3 })
    expect(cena.caricas.some((c) => c.en != null && c.en < 60)).toBe(true)
    expect(cena.caricas.every((c) => c.pos !== 'GR' || c.en == null)).toBe(true)
  })
})
