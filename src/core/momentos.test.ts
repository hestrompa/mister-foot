import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { escalarAuto, iniciarJogo, avancarMinuto } from './motor'
import { criarIncidente, criarRepeticao, emCampoDe, type CenaRepeticao, type EmCampoRep } from './repeticao'
import { melhoresMomentos, rotuloMomento } from './momentos'
import type { EventoJogo, Lado, Lance } from './partida'

const m = gerarMundo(11)
const [a, b] = m.divisoes[0].clubes
const NADA = new Set<number>()
const escA = escalarAuto(m, a, NADA, '4-3-3')
const escB = escalarAuto(m, b, NADA, '4-4-2')
const emCampo: Record<Lado, EmCampoRep> = { casa: { escalacao: escA, fora: [] }, fora: { escalacao: escB, fora: [] } }

function cena(minuto: number, desfecho: Lance['desfecho'], rem = 10): CenaRepeticao {
  const lance: Lance = { origem: 'jogada', desfecho, corredor: 0, rematadorId: escA.titulares[rem], passadorId: escA.titulares[7], guardaRedesId: escB.titulares[0] }
  const ev: EventoJogo = { minuto, tipo: desfecho === 'golo' ? 'golo' : 'oportunidade', lado: 'casa', jogadorId: lance.rematadorId, lance, texto: 't' }
  return criarRepeticao(ev, emCampo, minuto)!
}

describe('melhores momentos', () => {
  it('ficam todos os golos e expulsões, pela ordem do jogo, e as ocasiões só até ao máximo', () => {
    const verm = criarIncidente({ minuto: 50, tipo: 'vermelho', lado: 'fora', jogadorId: escB.titulares[3], texto: 'v' }, emCampo, 3)!
    const amar = criarIncidente({ minuto: 20, tipo: 'amarelo', lado: 'fora', jogadorId: escB.titulares[4], texto: 'a' }, emCampo, 3)!
    const cenas = [cena(5, 'fora'), cena(12, 'golo'), amar, cena(30, 'defesa'), cena(44, 'poste'), verm, cena(61, 'fora'), cena(77, 'golo'), cena(88, 'golo', 9)]
    const r = melhoresMomentos(cenas, 5)
    expect(r.length).toBe(5)
    expect(r.filter((c) => c.desfecho === 'golo' && !c.incidente).length).toBe(3)
    expect(r).toContain(verm)
    expect(r).not.toContain(amar)
    expect(r.map((c) => c.minuto)).toEqual([...r.map((c) => c.minuto)].sort((x, y) => x - y))
    // Sobra um lugar: vai para a bola no poste (pesa mais do que a defesa e o remate para fora).
    expect(r.some((c) => c.desfecho === 'poste')).toBe(true)
  })

  it('não repete o mesmo lance e ignora o campo ao vivo', () => {
    const g = cena(12, 'golo')
    expect(melhoresMomentos([g, { ...g }, { ...cena(40, 'fora'), ambiente: true }])).toHaveLength(1)
  })

  it('rótulos', () => {
    const nome = (id: number) => m.jogadores[id].curto
    expect(rotuloMomento(cena(12, 'golo'), nome)).toMatch(/^Golo 12' · /)
    expect(rotuloMomento(cena(44, 'poste'), nome)).toMatch(/^Ao poste 44'/)
  })

  it('num jogo inteiro do motor o resumo traz os golos todos', () => {
    let golos = 0, testados = 0
    for (let s = 1; s <= 6; s++) {
      const p = m.divisoes[0].clubes
      const e = iniciarJogo(m, { id: `t${s}`, competicao: 'liga', divisao: 1, jornada: 1, casaId: p[0], foraId: p[1] } as never, escA, escB, s)
      const cenas: CenaRepeticao[] = []
      for (let g = 0; g < 200 && !e.partida.jogada; g++) {
        let fim = false
        for (const ev of avancarMinuto(m, e)) {
          if (ev.tipo === 'fim') fim = true
          if ((ev.tipo === 'golo' || ev.tipo === 'oportunidade') && ev.lance) {
            const c = criarRepeticao(ev, emCampoDe(m, e), s + ev.minuto)
            if (c) cenas.push(c)
          }
        }
        if (fim) break
      }
      const n = e.partida.eventos.filter((x) => x.tipo === 'golo' && x.lance).length
      golos += n
      testados++
      const r = melhoresMomentos(cenas)
      expect(r.filter((c) => c.desfecho === 'golo').length).toBe(n)
      expect(r.length).toBeLessThanOrEqual(Math.max(8, n))
    }
    expect(testados).toBe(6)
    expect(golos).toBeGreaterThan(0)
  })
})
