import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, epocaTerminada, novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { iniciarEpocaDirecao, avancarDirecao, estadoCarreira, type JogoComCarreira } from './direcao'
import { verificarConquistas, estadoConquistas } from './conquistas'
import { avancarMetas, estadoMetas, podeTreinar, usarCartaTreino, usarCartaFolga, metaAtual, metaCumprida, minhaPartida, nivelMister, xpParaNivel, type JogoComMetas } from './metas'
import type { Jogo } from './types'

function jogoEm(semente: number, div: number): Jogo {
  const mundo = gerarMundo(semente)
  const id = mundo.divisoes[div].clubes[0]
  const epoca = novaEpoca(mundo, semente + 1)
  const jogo = { mundo, epoca, escalacao: escalarAuto(mundo, id, new Set()), treinador: 'T', clubeId: id, criado: '' } as Jogo
  iniciarEpocaDirecao(jogo as JogoComCarreira)
  return jogo
}

describe('metas, sequências e níveis', () => {
  it('níveis crescem e a barra fica entre 0 e 100%', () => {
    expect(xpParaNivel(1)).toBe(0)
    expect(nivelMister(0).nivel).toBe(1)
    let ant = 0
    for (let n = 2; n < 20; n++) { const x = xpParaNivel(n); expect(x).toBeGreaterThan(ant); ant = x; expect(nivelMister(x).nivel).toBe(n); expect(nivelMister(x - 1).nivel).toBe(n - 1) }
    const m = nivelMister(500)
    expect(m.pct).toBeGreaterThanOrEqual(0)
    expect(m.pct).toBeLessThan(100)
  })

  it('metas cumpridas pelo resultado', () => {
    expect(metaCumprida('vencer', 1, 0)).toBe(true)
    expect(metaCumprida('vencer', 1, 1)).toBe(false)
    expect(metaCumprida('naoPerder', 1, 1)).toBe(true)
    expect(metaCumprida('semSofrer', 0, 0)).toBe(true)
    expect(metaCumprida('marcar2', 2, 3)).toBe(true)
    expect(metaCumprida('vencer2', 2, 1)).toBe(false)
  })

  it('uma época inteira: XP, prémios, metas e séries coerentes; jornada não conta duas vezes', () => {
    const jogo = jogoEm(11, 2)
    const dinheiro0 = jogo.mundo.clubes[jogo.clubeId].dinheiro
    expect(metaAtual(jogo)?.jornada).toBe(1)
    let n = 0
    let premios = 0
    while (!epocaTerminada(jogo.epoca)) {
      concluirJornada(jogo.mundo, jogo.epoca, 700 + n++)
      avancarDirecao(jogo as JogoComCarreira)
      verificarConquistas(jogo)
      const din = jogo.mundo.clubes[jogo.clubeId].dinheiro
      const r = avancarMetas(jogo)
      expect(r).toBeDefined()
      expect(jogo.mundo.clubes[jogo.clubeId].dinheiro - din).toBe(r!.dinheiro)
      premios += r!.dinheiro
      // Repetir a chamada não paga outra vez.
      expect(avancarMetas(jogo)).toBeUndefined()
      const st = estadoMetas(jogo)
      const p = minhaPartida(jogo, jogo.epoca.jornada - 1)!
      const [gm, gs] = p.casaId === jogo.clubeId ? p.golos : [p.golos[1], p.golos[0]]
      if (gm <= gs) expect(st.series.v).toBe(0)
      if (gs > 0) expect(st.series.limpas).toBe(0)
      if (!epocaTerminada(jogo.epoca)) expect(st.meta?.jornada).toBe(jogo.epoca.jornada)
    }
    const st = estadoMetas(jogo)
    expect(st.xp).toBeGreaterThan(200)
    expect(st.epoca!.metasTotal).toBe(jogo.epoca.totalJornadas)
    expect(st.epoca!.metasOk).toBeGreaterThan(0)
    expect(st.epoca!.metasOk).toBeLessThan(st.epoca!.metasTotal)
    expect(st.epoca!.mesesTotal).toBeGreaterThan(3)
    expect(st.epoca!.dinheiro).toBe(premios)
    // Os prémios ajudam mas não mudam a economia: menos de 40% da receita fixa da época.
    expect(premios).toBeLessThan(0.4 * jogo.epoca.totalJornadas * 15_000 + 1)
    expect(jogo.mundo.clubes[jogo.clubeId].dinheiro).not.toBe(dinheiro0)
  })

  it('carreira gravada sem metas: conquistas antigas dão XP mas não dinheiro; nível sobe a reputação', () => {
    const jogo = jogoEm(4, 1)
    const cq = estadoConquistas(jogo)
    cq.feitas = { vitoria1: 2025, titulo: 2025 }
    delete (jogo as JogoComMetas).metas
    const st = estadoMetas(jogo)
    expect(st.xp).toBe(400)
    expect(st.conquistasPagas.titulo).toBe(true)
    st.xp = xpParaNivel(3) - 1
    const rep = estadoCarreira(jogo as JogoComCarreira).reputacao
    concluirJornada(jogo.mundo, jogo.epoca, 1)
    const r = avancarMetas(jogo)!
    expect(r.linhas.some((l) => l.tipo === 'conquista')).toBe(false)
    expect(r.subiuNivel).toBe(3)
    expect(estadoCarreira(jogo as JogoComCarreira).reputacao).toBe(rep + 1)
  })

  it('cartas: treino dá +1 de força uma vez por época por jogador; folga gasta-se', () => {
    const jogo = jogoEm(8, 2)
    const st = estadoMetas(jogo)
    expect(usarCartaTreino(jogo, podeTreinar(jogo)[0])).toMatch(/Não tens/)
    st.cartas = { treino: 2, folga: 1 }
    const id = podeTreinar(jogo)[0]
    const f = jogo.mundo.jogadores[id].forca
    expect(usarCartaTreino(jogo, id)).toBeNull()
    expect(jogo.mundo.jogadores[id].forca).toBe(f + 1)
    expect(usarCartaTreino(jogo, id)).toMatch(/não pode/)
    expect(st.cartas.treino).toBe(1)
    expect(usarCartaFolga(jogo)).toBeNull()
    expect(usarCartaFolga(jogo)).toMatch(/Não tens/)
  })
})
