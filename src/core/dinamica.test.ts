// Dinâmica do jogo: períodos de domínio (ímpeto), cantos que nascem dos lances, recargas.
// Números completos: `npx tsx testes/medir-dinamica.ts 3000`.
import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, escalarAuto, iniciarJogo, lancesDoMinuto } from './motor'
import { criarRepeticao, emCampoDe } from './repeticao'
import type { Partida } from './partida'

function partida(i: number, a: number, b: number): Partida {
  return {
    id: `d${i}`, competicao: 'liga', divisao: 1, jornada: 1, casaId: a, foraId: b, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

describe('dinâmica do jogo', () => {
  it('cantos só dão remate depois de ganhos, há recargas, e o jogo tem períodos de domínio', () => {
    const m = gerarMundo(11)
    const NADA = new Set<number>()
    const [a, b] = m.divisoes[0].clubes
    const ea = escalarAuto(m, a, NADA), eb = escalarAuto(m, b, NADA)
    const N = 300
    let recargas = 0, golosRecarga = 0, porCima = 0, cantoSemCanto = 0, cantosRem = 0
    let cenaRecarga = false
    for (let s = 0; s < N; s++) {
      const e = iniciarJogo(m, partida(s, a, b), ea, eb, 4100 + s)
      let cantosAntes: [number, number] = [0, 0]
      let houvePorCima = false
      while (!e.partida.jogada) {
        const antes = cantosAntes
        const evs = avancarMinuto(m, e)
        const lm = lancesDoMinuto(e)
        const lances = [...evs.filter((v) => v.lance).map((v) => ({ lado: v.lado, l: v.lance! })), ...(lm.remate ? [{ lado: lm.remate.lado, l: lm.remate.lance }] : [])]
        for (const r of lances) {
          if (r.l.origem === 'canto') {
            cantosRem++
            // O canto foi ganho num minuto anterior (o contador já tinha subido).
            if (antes[r.lado === 'casa' ? 0 : 1] === 0) cantoSemCanto++
          }
          if (r.l.recarga) recargas++
        }
        for (const v of evs) {
          if (v.tipo === 'golo' && v.lance?.recarga) {
            golosRecarga++
            if (!cenaRecarga) {
              const cena = criarRepeticao(v, emCampoDe(m, e), 7)
              // A repetição mostra o primeiro remate e a recarga.
              cenaRecarga = !!cena && cena.acoes.some((x) => x.tipo === 'recarga')
            }
          }
          if (v.tipo === 'relato' && v.texto.includes('está por cima')) houvePorCima = true
        }
        cantosAntes = [e.partida.estat.cantos[0], e.partida.estat.cantos[1]]
      }
      if (houvePorCima) porCima++
    }
    expect(cantosRem).toBeGreaterThan(N)
    expect(cantoSemCanto).toBe(0)
    expect(recargas / N).toBeGreaterThan(0.3)
    expect(recargas / N).toBeLessThan(1.2)
    expect(golosRecarga).toBeGreaterThan(0)
    expect(cenaRecarga).toBe(true)
    expect(porCima / N).toBeGreaterThan(0.3)
  })
})
