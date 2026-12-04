// Bugs do Hugo (3 dez): nos descontos (91'+) as equipas trocavam de lado no 2D; e a escolha do batedor
// de penálti aparecia antes de se ver o penálti assinalado.
import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarComPenalti, avancarMinuto, escalarAuto, iniciarJogo } from './motor'
import { prolongar } from './taca'
import { cenaDepoisDoAviso, cenaPenaltiAssinalado, criarAmbiente, criarIncidente, criarRepeticao, emCampoDe, fimEmCampo, parteDoJogo, type EmCampoRep } from './repeticao'
import type { EventoJogo, Lado, Lance, Partida } from './partida'

const m = gerarMundo(11)
const [a, b] = m.divisoes[0].clubes
const NADA = new Set<number>()
const escA = escalarAuto(m, a, NADA, '4-3-3')
const escB = escalarAuto(m, b, NADA, '4-4-2')
const emCampo: Record<Lado, EmCampoRep> = { casa: { escalacao: escA, fora: [] }, fora: { escalacao: escB, fora: [] } }

function evento(minuto: number, lado: Lado, origem: Lance['origem'] = 'jogada', prol = false): EventoJogo {
  const at = lado === 'casa' ? escA : escB, df = lado === 'casa' ? escB : escA
  const lance: Lance = { origem, desfecho: 'golo', corredor: 0, rematadorId: at.titulares[10], defensorId: df.titulares[2], guardaRedesId: df.titulares[0] }
  return { minuto, tipo: 'golo', lado, jogadorId: lance.rematadorId, lance, texto: 'Golo!', ...(prol ? { prol: true as const } : {}) }
}

function partida(casaId: number, foraId: number, id: string, competicao: 'liga' | 'taca' = 'liga'): Partida {
  return {
    id, competicao, divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  } as Partida
}

describe('descontos da 2.ª parte: ninguém troca de lado', () => {
  it('parteDoJogo: 91-99 sem prolongamento é ainda a 2.ª parte', () => {
    for (const min of [91, 93, 95, 99]) expect(parteDoJogo(min)).toBe(1)
    expect(parteDoJogo(100, true)).toBe(2)
    expect(parteDoJogo(110, true)).toBe(3)
  })

  it('lances, cartões e minutos ao vivo dos descontos atacam para o mesmo lado da 2.ª parte', () => {
    for (const lado of ['casa', 'fora'] as Lado[]) {
      const seg = criarRepeticao(evento(70, lado), emCampo, 3)!.espelhar
      for (const min of [91, 92, 94, 96]) {
        expect(criarRepeticao(evento(min, lado), emCampo, 3)!.espelhar).toBe(seg)
        expect(criarRepeticao(evento(min, lado, 'penalti'), emCampo, 5)!.espelhar).toBe(seg)
        const id = (lado === 'casa' ? escA : escB).titulares[5]
        const inc = criarIncidente({ minuto: min, tipo: 'amarelo', lado, jogadorId: id, texto: '' }, emCampo, 4)
        if (inc) expect(inc.espelhar).toBe(criarIncidente({ minuto: 70, tipo: 'amarelo', lado, jogadorId: id, texto: '' }, emCampo, 4)!.espelhar)
      }
    }
    const base = { emCampo, posse: 'casa' as Lado, posturas: { casa: 'equilibrada', fora: 'equilibrada' } as const, semente: 7 }
    expect(criarAmbiente({ ...base, minuto: 93 }).espelhar).toBe(criarAmbiente({ ...base, minuto: 70 }).espelhar)
    // O fim do lance dos descontos passa para o campo ao vivo no mesmo sítio que um lance da 2.ª parte.
    for (const lado of ['casa', 'fora'] as Lado[]) {
      const fim = (min: number) => fimEmCampo(criarRepeticao(evento(min, lado), emCampo, 3)!).bola.x
      expect(fim(92)).toBe(fim(70))
    }
  })

  it('no prolongamento da taça os eventos vêm marcados e o lado volta a trocar', () => {
    const e = iniciarJogo(m, partida(a, b, 't1', 'taca'), escA, escB, 77)
    let g = 0
    while (!e.partida.jogada && g++ < 200) for (const ev of avancarMinuto(m, e)) expect(ev.prol).toBeUndefined()
    prolongar(e)
    const evs: EventoJogo[] = []
    while (!e.partida.jogada && g++ < 400) evs.push(...avancarMinuto(m, e))
    expect(evs.length).toBeGreaterThan(0)
    for (const ev of evs) expect(ev.prol).toBe(true)
    const s70 = criarRepeticao(evento(70, 'casa'), emCampo, 3)!.espelhar
    expect(criarRepeticao(evento(100, 'casa', 'jogada', true), emCampo, 3)!.espelhar).toBe(!s70)
    expect(criarRepeticao(evento(115, 'casa', 'jogada', true), emCampo, 3)!.espelhar).toBe(s70)
  })
})

describe('penálti ao vivo: primeiro o penálti assinalado, depois o batedor', () => {
  it('avancarComPenalti devolve o aviso da falta, sem o desfecho, e o minuto fica por jogar', () => {
    let vistos = 0
    const cl = m.divisoes[0].clubes
    for (let k = 0; k < 80 && vistos < 4; k++) {
      const ca = cl[k % cl.length], fo = cl[(k + 5) % cl.length]
      const e = iniciarJogo(m, partida(ca, fo, `q${k}`), escalarAuto(m, ca, NADA), escalarAuto(m, fo, NADA), 3000 + k)
      let g = 0
      while (!e.partida.jogada && g++ < 200) {
        const golos = [...e.partida.golos], min = e.minuto, nEv = e.partida.eventos.length
        const r = avancarComPenalti(m, e, 'casa')
        if (!r.penalti) continue
        vistos++
        const av = r.aviso!
        expect(av).toBeDefined()
        expect(av.lance?.origem).toBe('penalti')
        expect(av.minuto).toBe(min + 1)
        expect(av.texto).toMatch(/^Penálti para o .+! .+ na área\.$/)
        // Nada do desfecho: nem golo no marcador nem linha no relato.
        expect(e.partida.golos).toEqual(golos)
        expect(e.partida.eventos.length).toBe(nEv)
        expect(e.minuto).toBe(min)
        // A cena do aviso acaba antes do remate: vê-se a falta e mais nada.
        const rep = criarRepeticao(av, emCampoDe(m, e), 9)!
        const aviso = cenaPenaltiAssinalado(rep, av.texto)
        expect(aviso.acoes.some((x) => x.tipo === 'falta')).toBe(true)
        expect(aviso.duracao).toBeLessThan(rep.tRemate)
        expect(aviso.tFim).toBeGreaterThan(aviso.duracao)
        expect(aviso.festa).toBeUndefined()
        expect(aviso.texto).toBe(av.texto)
        // Depois da escolha, a repetição começa já na marcação.
        expect(cenaDepoisDoAviso(rep).inicio).toBeGreaterThan(rep.cortes[0])
        break
      }
    }
    expect(vistos).toBeGreaterThan(0)
  }, 180_000)
})
