// Faltas que dão livres e penáltis, faltas táticas, fora de jogo e linha defensiva.
// Números completos: `npx tsx testes/medir-dinamica.ts 3000` e `npx tsx testes/medir-linha.ts 150`.
import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, escalarAuto, iniciarJogo, lancesDoMinuto, mudarLinha, simularJogo, type EstadoJogo } from './motor'
import { criarAmbiente, emCampoDe } from './repeticao'
import type { Escalacao, EventoJogo, Partida } from './partida'
import type { PlanoJogo } from './plano'

function partida(i: number, a: number, b: number): Partida {
  return {
    id: `f${i}`, competicao: 'liga', divisao: 1, jornada: 1, casaId: a, foraId: b, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}
const m = gerarMundo(11)
const NADA = new Set<number>()
const [A, B] = m.divisoes[0].clubes
const comPlano = (e: Escalacao, p: PlanoJogo): Escalacao => ({ ...e, plano: { ...e.plano, ...p } })

describe('faltas, livres e penáltis', () => {
  it('os livres e os penáltis nascem de faltas: livre batido no minuto a seguir à falta perto da área', () => {
    const ea = escalarAuto(m, A, NADA), eb = escalarAuto(m, B, NADA)
    let livres = 0, livresSemFalta = 0, pens = 0, pensSemFalta = 0, faltas = 0, barreira = 0
    for (let s = 0; s < 200; s++) {
      const e = iniciarJogo(m, partida(s, A, B), ea, eb, 9100 + s)
      let anterior: EventoJogo[] = []
      while (!e.partida.jogada) {
        const evs = avancarMinuto(m, e)
        const lm = lancesDoMinuto(e)
        const ls = [...evs.filter((v) => v.lance).map((v) => v.lance!), ...(lm.remate ? [lm.remate.lance] : [])]
        for (const l of ls) {
          if (l.origem === 'livre' && !l.recarga) {
            livres++
            if (l.barreira) barreira++
            // A falta está no relato do minuto anterior (quem a sofreu e quem a fez).
            const f = anterior.find((v) => v.tipo === 'relato' && v.outroId === l.falta?.faltosoId && v.jogadorId === l.falta?.sofreuId)
            // Ou uma falta na área que o árbitro (ou o VAR) passou para livre à entrada da área, no próprio minuto.
            const erroArb = evs.some((v) => v.tipo === 'var' || (v.tipo === 'relato' && /marca livre à entrada da área/.test(v.texto)))
            if (!f && !erroArb) livresSemFalta++
          }
          if (l.origem === 'penalti' && !l.recarga) {
            pens++
            if (!l.falta || l.defensorId !== l.falta.faltosoId) pensSemFalta++
          }
        }
        anterior = evs
      }
      faltas += (e.partida.estat.faltas?.[0] ?? 0) + (e.partida.estat.faltas?.[1] ?? 0)
    }
    expect(livres).toBeGreaterThan(150)
    expect(livresSemFalta).toBe(0)
    expect(pens).toBeGreaterThan(50)
    expect(pensSemFalta).toBe(0)
    expect(barreira).toBeGreaterThan(5)
    expect(faltas / 200).toBeGreaterThan(18)
    expect(faltas / 200).toBeLessThan(32)
  })

  it('faltas táticas cortam contra-ataques e dão amarelos', () => {
    const ea = comPlano(escalarAuto(m, A, NADA), { faltaTatica: true }), eb = comPlano(escalarAuto(m, B, NADA), { estilo: 'contra' })
    let taticas = 0, amarelos = 0
    for (let s = 0; s < 150; s++) {
      const p = simularJogo(m, partida(s, A, B), ea, eb, 7300 + s)
      taticas += p.eventos.filter((v) => v.tipo === 'relato' && v.lado === 'casa' && v.texto.startsWith('Falta tática')).length
      amarelos += p.eventos.filter((v) => v.tipo === 'amarelo' && v.lado === 'casa' && v.texto.includes('contra-ataque')).length
    }
    expect(taticas / 150).toBeGreaterThan(0.4)
    expect(amarelos).toBeGreaterThan(taticas * 0.6)
  })
})

describe('linha defensiva e fora de jogo', () => {
  it('a linha alta apanha mais foras de jogo do que a média, e a média mais do que a baixa', () => {
    const eb = escalarAuto(m, B, NADA)
    const foras = (linha: PlanoJogo['linha']) => {
      const ea = comPlano(escalarAuto(m, A, NADA), { linha })
      let n = 0
      for (let s = 0; s < 150; s++) n += simularJogo(m, partida(s, A, B), ea, eb, 5200 + s).estat.foras?.[1] ?? 0
      return n / 150
    }
    const alta = foras('alta'), media = foras('media'), baixa = foras('baixa')
    expect(alta).toBeGreaterThan(media * 1.4)
    expect(media).toBeGreaterThan(baixa * 1.5)
  })

  it('a linha vê-se no 2D: tracejado no ambiente e defesas mais subidos com linha alta', () => {
    const ea = escalarAuto(m, A, NADA), eb = escalarAuto(m, B, NADA)
    const e = iniciarJogo(m, partida(1, A, B), ea, eb, 77)
    avancarMinuto(m, e)
    mudarLinha(e, 'fora', 'alta')
    expect(e.escalacoes.fora.plano?.linha).toBe('alta')
    const campo = emCampoDe(m, e)
    const base = { emCampo: campo, posse: 'casa' as const, minuto: 20, posturas: { casa: 'equilibrada', fora: 'equilibrada' } as const, antes: { pos: {}, bola: { x: 60, y: 34 }, posse: 'casa' as const }, semente: 5 }
    const mediaDef = (linhas: Record<string, 'alta' | 'baixa' | 'media'>) => {
      const c = criarAmbiente({ ...base, linhas })
      const ids = c.caricas.map((k, i) => [k, i] as const).filter(([k]) => k.lado === 'fora' && k.pos === 'DEF')
      return { c, x: ids.reduce((s, [, i]) => s + c.quadros[0][i][0], 0) / ids.length }
    }
    const alta = mediaDef({ fora: 'alta' }), baixa = mediaDef({ fora: 'baixa' })
    expect(alta.c.linhaDefesa).toEqual({ lado: 'fora', linha: 'alta' })
    // A equipa de fora defende a baliza da direita: linha alta = defesas mais à esquerda (mais longe da baliza).
    expect(alta.x).toBeLessThan(baixa.x - 8)
  })

  it('jogos gravados a meio (sem os campos novos) continuam e o livre pendente sobrevive a gravar', () => {
    const ea = escalarAuto(m, A, NADA), eb = escalarAuto(m, B, NADA)
    let pendentes = 0
    for (let s = 0; s < 40; s++) {
      const e = iniciarJogo(m, partida(s, A, B), ea, eb, 3300 + s)
      for (let k = 0; k < 30; k++) avancarMinuto(m, e)
      // Gravação antiga: sem faltas, foras nem livre pendente.
      const velho = JSON.parse(JSON.stringify(e)) as EstadoJogo
      delete (velho.partida.estat as { faltas?: unknown }).faltas
      delete (velho.partida.estat as { foras?: unknown }).foras
      delete velho.livrePendente
      while (!velho.partida.jogada) avancarMinuto(m, velho)
      expect(velho.partida.estat.faltas!.length).toBe(2)
      // Gravar com um livre por bater e continuar dá o mesmo jogo.
      const e2 = iniciarJogo(m, partida(s, A, B), ea, eb, 3300 + s)
      let copia: EstadoJogo | undefined
      while (!e2.partida.jogada) {
        avancarMinuto(m, e2)
        if (!copia && e2.livrePendente) { copia = JSON.parse(JSON.stringify(e2)) as EstadoJogo; pendentes++ }
      }
      if (copia) {
        while (!copia.partida.jogada) avancarMinuto(m, copia)
        expect(copia.partida.golos).toEqual(e2.partida.golos)
      }
    }
    expect(pendentes).toBeGreaterThan(20)
  })
})
