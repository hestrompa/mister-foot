import { describe, expect, it } from 'vitest'
import { gerarMundo } from '../core/mundo'
import { concluirJornada, epocaTerminada, fecharEpoca, novaEpoca } from '../core/epoca'
import { escalarAuto } from '../core/motor'
import type { Jogo } from '../core/types'
import { carregar, desempacotar, empacotar, exportarTexto, gravar, importarTexto } from './gravar'

describe('época completa com gravação', () => {
  it('joga 2 épocas inteiras, grava e carrega, e o save fica pequeno', () => {
    const mem: Record<string, string> = {}
    ;(globalThis as any).localStorage = {
      getItem: (k: string) => mem[k] ?? null,
      setItem: (k: string, v: string) => { mem[k] = v },
      removeItem: (k: string) => { delete mem[k] },
    }
    const mundo = gerarMundo(77)
    const clubeId = mundo.divisoes[3].clubes[0]
    let epoca = novaEpoca(mundo, 1)
    const jogo: Jogo = { mundo, epoca, escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' } as Jogo
    let maior = 0
    for (let e = 0; e < 2; e++) {
      let n = 0
      while (!epocaTerminada(epoca)) {
        concluirJornada(mundo, epoca, 1000 + n++)
        jogo.epoca = epoca
        expect(gravar(jogo)).toBe(true)
        maior = Math.max(maior, Object.values(mem).reduce((s, v) => s + v.length, 0))
      }
      expect(n).toBe(34)
      const r = fecharEpoca(mundo, epoca)
      expect(r.campeoes).toHaveLength(4)
      for (const d of mundo.divisoes) expect(d.clubes).toHaveLength(18)
      epoca = novaEpoca(mundo, 2 + e)
      jogo.epoca = epoca
    }
    const back = carregar()
    expect(back?.mundo.epoca).toBe(mundo.epoca)
    console.log('save máximo (caracteres):', maior)
    expect(maior).toBeLessThan(4_000_000)
  }, 60_000)

  it('com Espanha e Inglaterra, o save continua pequeno', () => {
    const mem: Record<string, string> = {}
    ;(globalThis as any).localStorage = {
      getItem: (k: string) => mem[k] ?? null,
      setItem: (k: string, v: string) => { mem[k] = v },
      removeItem: (k: string) => { delete mem[k] },
    }
    const mundo = gerarMundo(78, { estrangeiros: ['ES', 'EN'] })
    const clubeId = mundo.divisoes[5].clubes[0]
    const epoca = novaEpoca(mundo, 1)
    const jogo: Jogo = { mundo, epoca, escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' } as Jogo
    let maior = 0, n = 0
    while (!epocaTerminada(epoca)) {
      concluirJornada(mundo, epoca, 2000 + n++)
      expect(gravar(jogo)).toBe(true)
      maior = Math.max(maior, mem['mister-foot:jogo'].length)
    }
    expect(carregar()?.mundo.divisoes).toHaveLength(8)
    console.log('save máximo com estrangeiros (caracteres):', maior)
    expect(maior).toBeLessThan(3_500_000)
  }, 120_000)

  it('com cinco campeonatos estrangeiros, a gravação comprimida cabe com folga', () => {
    const mem: Record<string, string> = {}
    ;(globalThis as any).localStorage = {
      getItem: (k: string) => mem[k] ?? null,
      setItem: (k: string, v: string) => { mem[k] = v },
      removeItem: (k: string) => { delete mem[k] },
    }
    const mundo = gerarMundo(79, { estrangeiros: true })
    const clubeId = mundo.divisoes[8].clubes[0]
    const epoca = novaEpoca(mundo, 1)
    const jogo: Jogo = { mundo, epoca, escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' } as Jogo
    let maior = 0, n = 0
    while (!epocaTerminada(epoca)) {
      concluirJornada(mundo, epoca, 3000 + n++)
      if (n % 6 === 0 || epocaTerminada(epoca)) { expect(gravar(jogo)).toBe(true); maior = Math.max(maior, mem['mister-foot:jogo'].length) }
    }
    expect(mem['mister-foot:jogo'].startsWith('z1:')).toBe(true)
    const back = carregar()
    expect(back?.mundo.divisoes).toHaveLength(14)
    expect(back?.clubeId).toBe(clubeId)
    console.log('save máximo com 5 países (caracteres):', maior)
    expect(maior).toBeLessThan(1_800_000)
  }, 270_000)

  it('lê as gravações antigas em JSON simples e as cópias de segurança comprimidas', () => {
    const mem: Record<string, string> = {}
    ;(globalThis as any).localStorage = {
      getItem: (k: string) => mem[k] ?? null,
      setItem: (k: string, v: string) => { mem[k] = v },
      removeItem: (k: string) => { delete mem[k] },
    }
    const mundo = gerarMundo(80)
    const clubeId = mundo.divisoes[3].clubes[0]
    const jogo: Jogo = { mundo, epoca: novaEpoca(mundo, 1), escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'Antigo', clubeId, criado: '' } as Jogo
    mem['mister-foot:jogo'] = JSON.stringify(jogo)
    expect(carregar()?.treinador).toBe('Antigo')
    expect(desempacotar(empacotar('{"a":"ção"}'))).toBe('{"a":"ção"}')
    expect(importarTexto(empacotar(exportarTexto(jogo)))).toBeNull()
    expect(carregar()?.treinador).toBe('Antigo')
  })
})
