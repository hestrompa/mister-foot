import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { escalarAuto } from './motor'
import { bolaEm, caricasEm, COMPRIMENTO, criarRepeticao, LARGURA, type EmCampoRep } from './repeticao'
import { bola3D, DURACAO_CLIPE, jogadores3D, pose3D, preparar3D } from './repeticao3d'
import type { EventoJogo, Lado, Lance } from './partida'

const m = gerarMundo(11)
const [a, b] = m.divisoes[0].clubes
const NADA = new Set<number>()
const escA = escalarAuto(m, a, NADA, '4-3-3')
const escB = escalarAuto(m, b, NADA, '5-3-2')
const emCampo: Record<Lado, EmCampoRep> = { casa: { escalacao: escA, fora: [] }, fora: { escalacao: escB, fora: [] } }

function evento(origem: Lance['origem'], desfecho: Lance['desfecho'], lado: Lado, minuto: number): EventoJogo {
  const at = lado === 'casa' ? escA : escB, df = lado === 'casa' ? escB : escA
  const lance: Lance = {
    origem, desfecho, corredor: 0, rematadorId: at.titulares[10],
    ...(origem === 'penalti' || origem === 'livre' ? {} : { passadorId: at.titulares[7] }),
    defensorId: df.titulares[2], guardaRedesId: df.titulares[0],
  }
  return { minuto, tipo: desfecho === 'golo' ? 'golo' : 'oportunidade', lado, jogadorId: lance.rematadorId, lance, texto: 'teste' }
}

describe('repetição 3D', () => {
  const casos: [Lance['origem'], Lance['desfecho']][] = [['jogada', 'golo'], ['contra', 'defesa'], ['canto', 'golo'], ['livre', 'poste'], ['penalti', 'golo'], ['longe', 'fora']]
  for (const [origem, desfecho] of casos) {
    it(`${origem} / ${desfecho}: o 3D mostra exatamente as posições do 2D`, () => {
      for (let s = 1; s <= 6; s++) {
        const lado: Lado = s % 2 ? 'casa' : 'fora'
        const c = criarRepeticao(evento(origem, desfecho, lado, s < 4 ? 30 : 70), emCampo, s * 311)!
        const p = preparar3D(c)
        for (let t = 0; t <= c.duracao; t += 0.037) {
          const q2 = caricasEm(c, t), q3 = jogadores3D(c, t)
          const b2 = bolaEm(c, t), b3 = bola3D(c, t)
          // Igual ao desenho 2D (que roda 180° quando a cena é espelhada).
          const m2 = (x: number, y: number) => (c.espelhar ? [COMPRIMENTO - x, LARGURA - y] : [x, y])
          for (let i = 0; i < 22; i++) {
            const [x, y] = m2(q2[i][0], q2[i][1])
            expect(Math.abs(q3[i][0] - x) + Math.abs(q3[i][1] - y)).toBeLessThan(1e-9)
            const po = pose3D(p, i, t)
            expect(po.x).toBe(q3[i][0]); expect(po.y).toBe(q3[i][1])
            expect(Number.isFinite(po.rumo)).toBe(true)
            const soma = po.camadas.reduce((acc, k) => acc + k.peso, 0)
            expect(soma).toBeGreaterThan(0.99); expect(soma).toBeLessThan(1.01)
            for (const k of po.camadas) { expect(k.tempo).toBeGreaterThanOrEqual(0); expect(k.tempo).toBeLessThanOrEqual(DURACAO_CLIPE[k.clipe]) }
          }
          const [bx, by] = m2(b2.x, b2.y)
          expect(Math.abs(b3.x - bx) + Math.abs(b3.y - by) + Math.abs(b3.z - b2.z)).toBeLessThan(1e-9)
        }
      }
    })
  }

  it('o rematador chuta no instante do remate e o guarda-redes de uma defesa mexe-se', () => {
    const c = criarRepeticao(evento('jogada', 'golo', 'casa', 30), emCampo, 5)!
    const p = preparar3D(c)
    const ir = c.caricas.findIndex((k) => k.id === c.rematadorId)
    const po = pose3D(p, ir, c.tRemate)
    expect(po.camadas.some((k) => (k.clipe === 'chuto' || k.clipe === 'chuto_corrida' || k.clipe === 'cabeca') && k.peso > 0.5)).toBe(true)
    // Festejo depois do golo.
    expect(pose3D(p, ir, c.duracao).camadas.some((k) => k.clipe === 'festa')).toBe(true)
  })

  it('é determinística', () => {
    const c = criarRepeticao(evento('canto', 'golo', 'fora', 60), emCampo, 8)!
    expect(pose3D(preparar3D(c), 5, 3.3)).toEqual(pose3D(preparar3D(c), 5, 3.3))
  })
})
