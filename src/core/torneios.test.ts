import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { avancarTorneio, jogarTorneio, regressoTorneio, torneioAtual, torneioDoVerao, ultimoTorneio, type JogoComTorneios } from './torneios'
import { fadigaDe } from './lesoes'

function novoJogo(semente = 51, estrangeiros = false): JogoComTorneios {
  const mundo = gerarMundo(semente, { estrangeiros })
  const clubeId = mundo.divisoes[0].clubes[0]
  return { mundo, epoca: novaEpoca(mundo, semente), escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' }
}

describe('Europeu e Mundial', () => {
  it('Europeu nos verões múltiplos de 4, Mundial dois anos depois', () => {
    expect(torneioDoVerao(2027)).toBe('Europeu')
    expect(torneioDoVerao(2028)).toBeNull()
    expect(torneioDoVerao(2029)).toBe('Mundial')
    expect(torneioDoVerao(2031)).toBe('Europeu')
  })

  it('convocatória de 23 perto do fim da época, uma só vez', () => {
    const jogo = novoJogo()
    expect(jogo.epoca.ano).toBe(2027)
    jogo.epoca.jornada = 20
    expect(avancarTorneio(jogo)).toBeNull()
    jogo.epoca.jornada = jogo.epoca.totalJornadas - 3
    const t = avancarTorneio(jogo)!
    expect(t.tipo).toBe('Europeu')
    expect(t.convocados.PT).toHaveLength(23)
    expect(new Set(t.convocados.PT.map((id) => jogo.mundo.jogadores[id].nacionalidade))).toEqual(new Set(['PT']))
    expect(avancarTorneio(jogo)).toBeNull()
  })

  it('o torneio joga-se todo: grupos, quartos, meias e final, com marcadores', () => {
    const jogo = novoJogo(52, true)
    jogo.epoca.jornada = jogo.epoca.totalJornadas + 1
    const noticias = jogarTorneio(jogo)
    const t = torneioAtual(jogo)!
    expect(t.jogado).toBe(true)
    expect(t.jogos).toHaveLength(24 + 4 + 2 + 1)
    expect(Object.keys(t.fase)).toHaveLength(16)
    expect(t.fase[t.campeao!]).toBe('campeão')
    // Com os campeonatos estrangeiros, essas seleções usam os jogadores do mundo.
    for (const cod of ['ES', 'EN', 'IT', 'DE', 'FR']) expect(t.convocados[cod]?.length).toBe(23)
    expect(t.goleador?.golos).toBeGreaterThan(0)
    expect(noticias[0].titulo).toMatch(/Europeu 2028|Portugal é campeão/)
    expect(jogarTorneio(jogo)).toEqual([])
    // Determinístico.
    const outro = novoJogo(52, true)
    outro.epoca.jornada = outro.epoca.totalJornadas + 1
    jogarTorneio(outro)
    expect(torneioAtual(outro)!.jogos.map((x) => x.golos)).toEqual(t.jogos.map((x) => x.golos))
  })

  it('campeões variados e os convocados começam a época seguinte cansados', () => {
    const campeoes = new Set<string>()
    for (let s = 1; s <= 10; s++) {
      const jogo = novoJogo(60 + s)
      jogarTorneio(jogo)
      campeoes.add(torneioAtual(jogo)!.campeao!)
    }
    expect(campeoes.size).toBeGreaterThanOrEqual(3)
    const jogo = novoJogo(71)
    jogarTorneio(jogo)
    const t = ultimoTorneio(jogo)!
    const id = t.convocados.PT[0]
    jogo.mundo.jogadores[id] = { ...jogo.mundo.jogadores[id] }
    jogo.epoca = { ...novaEpoca(jogo.mundo, 9), ano: jogo.epoca.ano + 1 }
    regressoTorneio(jogo)
    expect(fadigaDe(jogo.mundo.jogadores[id])).toBeGreaterThanOrEqual(20)
    expect(t.regresso).toBe(true)
  })
})
