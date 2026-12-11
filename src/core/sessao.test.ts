import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { garantirStaff } from './staff-ia'
import { chanceTreino } from './staff'
import { aplicarSessao, mudarSessao, sessaoDe, ultimaSessao } from './sessao'
import { avancarMinuto, escalarAuto, iniciarJogo } from './motor'
import { atributo } from './atributos'
import { definirFadiga, fadigaDe } from './lesoes'
import type { Partida } from './partida'
import type { Mundo } from './types'

function mundo(): { m: Mundo; a: number; b: number } {
  const m = gerarMundo(31)
  garantirStaff(m)
  const [a, b] = m.divisoes[1].clubes
  return { m, a, b }
}

function partida(casaId: number, foraId: number, i: number): Partida {
  return {
    id: `s-${i}`, competicao: 'liga', divisao: 2, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

function jogos(m: Mundo, a: number, b: number, n: number) {
  let posse = 0, golosBola = 0
  for (let i = 0; i < n; i++) {
    const e = iniciarJogo(m, partida(a, b, i), escalarAuto(m, a, new Set()), escalarAuto(m, b, new Set()), 4000 + i)
    while (!e.partida.jogada) avancarMinuto(m, e)
    posse += e.partida.estat.posse[0]
    golosBola += e.partida.eventos.filter((v) => v.tipo === 'golo' && v.lado === 'casa' && (v.lance?.origem === 'canto' || v.lance?.origem === 'livre')).length
  }
  return { posse: posse / n, golosBola }
}

describe('sessão de treino da semana', () => {
  it('por omissão é normal e não faz nada', () => {
    const { m, a } = mundo()
    expect(sessaoDe(m.clubes[a])).toBe('normal')
    const antes = JSON.stringify(m.clubes[a])
    aplicarSessao(m, a, new Set(), 1, () => { throw new Error('não devia haver lesões') })
    expect(JSON.stringify(m.clubes[a])).toBe(antes)
  })

  it('físico sobe o físico mas lesiona mais no treino', () => {
    const { m, a } = mundo()
    mudarSessao(m, a, 'fisico')
    const j = m.jogadores[m.clubes[a].plantel[3]]
    const fis0 = atributo(j, 'fis')
    let lesoes = 0
    for (let s = 0; s < 30; s++) aplicarSessao(m, a, new Set(), s, () => { lesoes++ })
    expect(lesoes).toBeGreaterThan(0)
    expect(atributo(j, 'fis')).toBeGreaterThan(fis0)
    expect(ultimaSessao(m.clubes[a])?.sessao).toBe('fisico')
  })

  it('recuperação tira o cansaço e quase não deixa evoluir', () => {
    const { m, a } = mundo()
    const j = m.jogadores[m.clubes[a].plantel.find((id) => m.jogadores[id].idade <= 21 && m.jogadores[id].forca < m.jogadores[id].potencial) ?? m.clubes[a].plantel[0]]
    const c0 = chanceTreino(m.clubes[a], j)
    mudarSessao(m, a, 'recuperacao')
    expect(chanceTreino(m.clubes[a], j)).toBeLessThan(c0 * 0.5)
    definirFadiga(j, 40)
    aplicarSessao(m, a, new Set(), 3, () => {})
    expect(fadigaDe(j)).toBe(20)
  })

  it('tática dá mais bola e bolas paradas dá mais golos de canto e livre', () => {
    const { m, a, b } = mundo()
    const base = jogos(m, a, b, 60)
    mudarSessao(m, a, 'tatica')
    const tat = jogos(m, a, b, 60)
    expect(tat.posse).toBeGreaterThan(base.posse)
    mudarSessao(m, a, 'bolas')
    const bol = jogos(m, a, b, 120)
    mudarSessao(m, a, 'normal')
    const nor = jogos(m, a, b, 120)
    expect(bol.golosBola).toBeGreaterThan(nor.golosBola)
  })
})
