import { describe, expect, it } from 'vitest'
import { gerarMundo } from '../core/mundo'
import { concluirJornada, epocaTerminada, fecharEpoca, novaEpoca } from '../core/epoca'

// Procura números impossíveis (NaN, Infinity) em qualquer ponto do mundo.
function numerosMaus(o: unknown, caminho = 'mundo', out: string[] = [], vistos = new Set<unknown>()): string[] {
  if (out.length > 20) return out
  if (typeof o === 'number') { if (!Number.isFinite(o)) out.push(`${caminho}=${o}`); return out }
  if (!o || typeof o !== 'object' || vistos.has(o)) return out
  vistos.add(o)
  if (o instanceof Map) { for (const [k, v] of o) numerosMaus(v, `${caminho}[${String(k)}]`, out, vistos); return out }
  if (o instanceof Set) return out
  for (const [k, v] of Object.entries(o)) numerosMaus(v, `${caminho}.${k}`, out, vistos)
  return out
}

describe('invariantes ao longo de várias épocas', () => {
  for (const [nome, semente, estrangeiros] of [['Portugal', 501, false], ['com estrangeiros', 502, true]] as const) {
    it(`3 épocas (${nome}) sem NaN, plantéis completos e golos plausíveis`, () => {
      const mundo = gerarMundo(semente, { estrangeiros })
      for (let e = 0; e < 3; e++) {
        const epoca = novaEpoca(mundo, 1 + e)
        let n = 0
        while (!epocaTerminada(epoca)) concluirJornada(mundo, epoca, semente * 100 + e * 50 + n++)
        expect(numerosMaus(epoca, 'epoca')).toEqual([])
        fecharEpoca(mundo, epoca)
        expect(numerosMaus(mundo)).toEqual([])
        for (const d of mundo.divisoes) {
          for (const cid of d.clubes) {
            const c = mundo.clubes[cid]
            const plantel = c.plantel.map((id) => mundo.jogadores[id])
            expect(plantel.every(Boolean), `${c.nome} ids órfãos`).toBe(true)
            expect(plantel.length, `${c.nome} plantel`).toBeGreaterThanOrEqual(14)
            expect(plantel.some((j) => j.posicao === 'GR'), `${c.nome} sem GR`).toBe(true)
          }
        }
        for (const j of mundo.divisoes.flatMap((d) => d.clubes).flatMap((cid) => mundo.clubes[cid].plantel).map((id) => mundo.jogadores[id])) {
          expect(j.idade).toBeGreaterThanOrEqual(14)
          expect(j.idade).toBeLessThan(50)
        }
      }
    }, 120_000)
  }
})
