import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import { garantirRivais, rivaisDe, rivalidade } from './rivalidades'
import { avancarRivais, estadoRivais, LIMIAR_RIVAL, rivaisVivos, type JogoComRivais } from './rivalidade-viva'
import { estadoMercado, noticiar, type JogoComMercado } from './mercado'
import { humorDe } from './adeptos'
import type { FichaJogo, JogoComFichas } from './fichas'

function novoJogo(semente = 31): JogoComRivais & JogoComFichas {
  const mundo = gerarMundo(semente)
  garantirRivais(mundo)
  const clubeId = mundo.divisoes[1].clubes[0]
  return { mundo, epoca: novaEpoca(mundo, semente), escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '', fichas: [] }
}

let seq = 0
function ficha(jogo: JogoComRivais, advId: number, golos: [number, number], extra: Partial<FichaJogo> = {}): FichaJogo {
  const eq = (id: number) => ({ id, nome: jogo.mundo.clubes[id].nome, sigla: '', cores: ['#000', '#fff'] as [string, string], titulares: [], suplentes: [] })
  return {
    id: `T${seq++}`, ano: jogo.epoca.ano, competicao: 'liga', ronda: 'Jornada 1', casa: eq(jogo.clubeId), fora: eq(advId), golos,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] }, eventos: [], ...extra,
  }
}

describe('rivalidades vivas', () => {
  it('o clássico começa quente e aquece com um jogo apertado e expulsões', () => {
    const jogo = novoJogo()
    const rival = rivaisDe(jogo.mundo, jogo.clubeId)[0].clube
    const antes = estadoRivais(jogo).rivais[rival.id].calor
    jogo.fichas!.push(ficha(jogo, rival.id, [2, 1], { estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [1, 1] } }))
    avancarRivais(jogo)
    const r = estadoRivais(jogo).rivais[rival.id]
    expect(r.calor).toBeGreaterThan(antes + 10)
    expect(r.encontros).toEqual([expect.objectContaining({ m: 2, s: 1, casa: true, vermelhos: 2 })])
    // A mesma ficha não conta duas vezes.
    avancarRivais(jogo)
    expect(estadoRivais(jogo).rivais[rival.id].encontros).toHaveLength(1)
    // No verão arrefece para perto da base.
    const quente = r.calor
    jogo.epoca = { ...jogo.epoca, ano: jogo.epoca.ano + 1 }
    expect(estadoRivais(jogo).rivais[rival.id].calor).toBeLessThan(quente)
  })

  it('eliminatórias e jogos quentes com o mesmo clube fazem nascer uma rivalidade nova, que conta como dérbi', () => {
    const jogo = novoJogo(32)
    const outro = jogo.mundo.divisoes[1].clubes.map((id) => jogo.mundo.clubes[id]).find((c) => c.id !== jogo.clubeId && !rivalidade(jogo.mundo.clubes[jogo.clubeId], c))!
    expect(rivalidade(jogo.mundo.clubes[jogo.clubeId], outro)).toBeNull()
    const quente = { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [1, 2] } as FichaJogo['estat']
    let noticias: string[] = []
    for (let k = 0; k < 3 && !noticias.length; k++) {
      jogo.fichas!.push(ficha(jogo, outro.id, [1, 1], { competicao: 'taca', ronda: 'Taça · Oitavos', penaltis: [4, 3], estat: quente }))
      noticias = avancarRivais(jogo).map((n) => n.titulo)
    }
    expect(noticias.some((t) => /Nasceu uma rivalidade/.test(t))).toBe(true)
    const r = rivalidade(jogo.mundo.clubes[jogo.clubeId], outro)
    expect(r?.tipo).toBe('recente')
    expect(r?.publico).toBeGreaterThan(1)
    expect(rivalidade(outro, jogo.mundo.clubes[jogo.clubeId])?.tipo).toBe('recente')
    const viva = rivaisVivos(jogo).find((x) => x.clube.id === outro.id)!
    expect(viva.r.motivo).toMatch(/Taça/)
    expect(LIMIAR_RIVAL).toBeGreaterThan(0)
  })

  it('vender ao rival é traição: os adeptos ficam furiosos e a rivalidade aquece', () => {
    const jogo = novoJogo(33)
    const rival = rivaisDe(jogo.mundo, jogo.clubeId)[0].clube
    estadoRivais(jogo)
    const meu = jogo.mundo.clubes[jogo.clubeId]
    const humor = humorDe(meu)
    const calor = estadoRivais(jogo).rivais[rival.id].calor
    const st = estadoMercado(jogo as JogoComMercado)
    noticiar(st, { jornada: 1, jogadorId: meu.plantel[0], deId: meu.id, paraId: rival.id, valor: 500_000 })
    const ns = avancarRivais(jogo)
    expect(ns.some((n) => /Traição/.test(n.titulo))).toBe(true)
    expect(humorDe(meu)).toBeLessThan(humor)
    expect(estadoRivais(jogo).rivais[rival.id].calor).toBeGreaterThan(calor)
    expect(avancarRivais(jogo)).toHaveLength(0)
  })
})
