// Território e fases do jogo: o meio-campo empurra a bola para o meio-campo do outro, a pressão alta
// rouba bolas lá à frente (e a jogada começa aí, também no 2D), e o resultado não tem alvos.
import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, escalarAuto, iniciarJogo, lancesDoMinuto } from './motor'
import { criarRepeticao, emCampoDe } from './repeticao'
import type { Escalacao, Partida } from './partida'

function partida(i: number, a: number, b: number): Partida {
  return {
    id: `t${i}`, competicao: 'liga', divisao: 1, jornada: 1, casaId: a, foraId: b, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

describe('território e fases', () => {
  const m = gerarMundo(11)
  const NADA = new Set<number>()
  const [a, b] = m.divisoes[0].clubes
  const base = (id: number): Escalacao => { const e = escalarAuto(m, id, NADA); return { ...e, plano: { ...(e.plano ?? {}), marcacao: 'zona' } } }
  const jogar = (ea: Escalacao, eb: Escalacao, n: number, semente: number) => {
    let terr = 0, rec = [0, 0], cenaRec = false, relRec = 0, minutosTerr = 0
    for (let s = 0; s < n; s++) {
      const e = iniciarJogo(m, partida(s, a, b), ea, eb, semente + s)
      while (!e.partida.jogada) {
        const evs = avancarMinuto(m, e)
        const t = lancesDoMinuto(e).terreno
        if (t != null) { expect(t).toBeGreaterThanOrEqual(-1); expect(t).toBeLessThanOrEqual(1); minutosTerr++ }
        for (const v of evs) {
          if (v.tipo === 'relato' && /rouba a bola|ganha a bola no meio-campo/.test(v.texto)) relRec++
          if (!cenaRec && v.lance?.recuperacao && v.tipo === 'golo') {
            const c = criarRepeticao(v, emCampoDe(m, e), 3)
            cenaRec = !!c && c.acoes.some((x) => x.tipo === 'desarme' && x.t < 0.5)
          }
        }
      }
      const tt = e.partida.estat.territorio!
      expect(tt[0] + tt[1]).toBe(100)
      terr += tt[0]
      rec[0] += e.partida.estat.recuperacoes?.[0] ?? 0; rec[1] += e.partida.estat.recuperacoes?.[1] ?? 0
    }
    return { terr: terr / n, rec: rec.map((v) => v / n), cenaRec, relRec, minutosTerr }
  }

  it('pressão alta rouba mais bolas lá à frente, e a jogada começa no desarme', () => {
    const ea = base(a), eb = base(b)
    const zona = jogar(ea, eb, 80, 900)
    const pr = jogar({ ...ea, plano: { ...ea.plano, marcacao: 'pressao' } }, eb, 80, 900)
    expect(zona.minutosTerr).toBeGreaterThan(80 * 85)
    expect(pr.rec[0]).toBeGreaterThan(zona.rec[0] * 1.05)
    expect(pr.cenaRec || zona.cenaRec).toBe(true)
    expect(zona.relRec + pr.relRec).toBeGreaterThan(0)
  }, 60000)

  it('o meio-campo conta: mais um médio leva a bola mais vezes para o meio-campo do outro', () => {
    const ea = base(a), eb = base(b)
    const f442 = jogar({ ...ea, formacao: '4-4-2' }, eb, 60, 700)
    const f451 = jogar(escalarAuto(m, a, NADA, '4-5-1'), eb, 60, 700)
    const f433 = jogar(escalarAuto(m, a, NADA, '4-3-3'), eb, 60, 700)
    // 4-5-1 tem mais médios do que 4-3-3: mais território.
    expect(f451.terr).toBeGreaterThan(f433.terr)
    expect(f442.terr).toBeGreaterThan(30)
    expect(f442.terr).toBeLessThan(70)
  }, 60000)
})
