import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { novaEpoca } from './epoca'
import { avancarMinuto, escalarAuto, iniciarJogo } from './motor'
import { precisaProlongamento, prolongar } from './taca'
import { jogarRondaTorneio, jogarTorneio, jogoDePortugal, RONDAS_TORNEIO, torneioAtual, type JogoComTorneios } from './torneios'
import { baixasDoJogo, codigoDe, escalacaoPortugal, escalacaoSelecao, fecharJogoVivo, idSelecao, mundoTorneio, partidaTorneio, torneioPorJogar } from './torneio-vivo'

function novoJogo(semente = 51, estrangeiros = false): JogoComTorneios {
  const mundo = gerarMundo(semente, { estrangeiros })
  const clubeId = mundo.divisoes[0].clubes[0]
  const jogo: JogoComTorneios = { mundo, epoca: novaEpoca(mundo, semente), escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' }
  jogo.epoca.jornada = jogo.epoca.totalJornadas + 1
  return jogo
}

describe('Europeu e Mundial ao vivo', () => {
  it.each([[53, false, 2027], [56, true, 2029]])('no fim da época o torneio espera pelo mister; Portugal joga no motor até ser eliminado ou campeão (semente %i)', (semente, estrangeiros, ano) => {
    const jogo = novoJogo(semente, estrangeiros)
    jogo.epoca.ano = ano
    const t = torneioPorJogar(jogo)!
    expect(t).toBeTruthy()
    expect(t.grupos).toHaveLength(4)
    expect(t.ronda).toBe(0)
    let guarda = 0
    while (torneioPorJogar(jogo) && guarda++ < 10) {
      const m = mundoTorneio(jogo, t)
      // Seleções sem jogadores no mundo têm um plantel inventado com nomes únicos.
      for (const cod of t.grupos.flat()) {
        const c = m.clubes[idSelecao(cod)]
        expect(c.plantel.length).toBeGreaterThanOrEqual(16)
        if (c.plantel[0] < 0) expect(new Set(c.plantel.map((id) => m.jogadores[id].curto)).size).toBe(c.plantel.length)
      }
      const [, a, b] = jogoDePortugal(t)!
      const eliminar = (t.ronda ?? 0) >= 3
      const pt = escalacaoPortugal(jogo, t, m)
      expect(pt.titulares).toHaveLength(11)
      const casa = a === 'PT' ? pt : escalacaoSelecao(m, a, b, true)
      const fora = b === 'PT' ? pt : escalacaoSelecao(m, b, a, false)
      const e = iniciarJogo(m, partidaTorneio(t, a, b), casa, fora, 1234 + guarda)
      let g = 0
      while (!e.partida.jogada && g++ < 300) {
        avancarMinuto(m, e)
        if (eliminar && precisaProlongamento(e)) prolongar(e)
      }
      expect(e.partida.jogada).toBe(true)
      const { jogo: jt, partida } = fecharJogoVivo(m, t, e, eliminar)
      expect(codigoDe(partida.casaId)).toBe(a)
      if (eliminar && jt.golos[0] === jt.golos[1]) expect(jt.penaltis![0]).not.toBe(jt.penaltis![1])
      t.baixas = baixasDoJogo(e, a === 'PT' ? 'casa' : 'fora')
      const ronda = jogarRondaTorneio(jogo, [jt])
      expect(ronda.find((x) => x.a === a && x.b === b)?.golos).toEqual(jt.golos)
    }
    const noticias = jogarTorneio(jogo)
    const fim = torneioAtual(jogo)!
    expect(fim.jogado).toBe(true)
    expect(fim.ronda).toBe(RONDAS_TORNEIO.length)
    expect(fim.jogos).toHaveLength(24 + 4 + 2 + 1)
    expect(fim.fase.PT).toBeTruthy()
    expect(noticias.length).toBeGreaterThan(0)
    expect(torneioPorJogar(jogo)).toBeNull()
  })

  it('simular o resto: o torneio fecha sem esperar', () => {
    const jogo = novoJogo(54, true)
    const t = torneioPorJogar(jogo)!
    t.simular = true
    expect(torneioPorJogar(jogo)).toBeNull()
    jogarTorneio(jogo)
    expect(torneioAtual(jogo)!.jogado).toBe(true)
    expect(torneioAtual(jogo)!.campeao).toBeTruthy()
  })

  it('sem torneio no verão ou com a época a meio, nada espera', () => {
    const jogo = novoJogo(55)
    jogo.epoca.jornada = 10
    expect(torneioPorJogar(jogo)).toBeNull()
  })
})
