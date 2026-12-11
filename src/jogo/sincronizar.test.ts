import { beforeEach, describe, expect, it } from 'vitest'
import { gerarMundo } from '../core/mundo'
import { novaEpoca } from '../core/epoca'
import { escalarAuto } from '../core/motor'
import type { Jogo } from '../core/types'
import { carregar, exportarTexto, gravar } from './gravar'
import { espacoAtivo, listarEspacos, trocarPara } from './espacos'
import { codigoDe, lerRecebida, receber } from './sincronizar'

let mem: Record<string, string>
beforeEach(() => {
  mem = {}
  ;(globalThis as any).localStorage = {
    getItem: (k: string) => mem[k] ?? null,
    setItem: (k: string, v: string) => { mem[k] = v },
    removeItem: (k: string) => { delete mem[k] },
  }
})

function jogoNovo(semente: number, treinador: string): Jogo {
  const mundo = gerarMundo(semente)
  const clubeId = mundo.divisoes[3].clubes[0]
  return { mundo, epoca: novaEpoca(mundo, 1), escalacao: escalarAuto(mundo, clubeId, new Set()), treinador, clubeId, criado: '2026-12-01T10:00:00.000Z' } as Jogo
}

describe('passar a carreira para outro aparelho', () => {
  it('o código vai e volta igual, e apanha códigos cortados ou alterados', () => {
    const a = jogoNovo(31, 'Ana')
    const c = codigoDe(a)
    expect(c.startsWith('MF1.')).toBe(true)
    const r = lerRecebida(`  ${c.slice(0, 500)}\n${c.slice(500)}  `)
    expect(typeof r).toBe('object')
    if (typeof r === 'string') return
    expect(r.resumo.treinador).toBe('Ana')
    expect(JSON.parse(r.texto).jogo.mundo.semente).toBe(a.mundo.semente)
    expect(lerRecebida(c.slice(0, c.length - 40))).toMatch(/incompleto|caracteres/)
    const meio = c.length >> 1
    const trocado = c.slice(0, meio) + (c[meio] === 'A' ? 'B' : 'A') + c.slice(meio + 1)
    expect(lerRecebida(trocado)).toMatch(/incompleto|estragado/)
    expect(lerRecebida('olá')).toMatch(/não é/)
    // As cópias antigas (.json) continuam a abrir.
    expect(typeof lerRecebida(exportarTexto(a))).toBe('object')
  })

  it('a mesma carreira atualiza o seu espaço; uma carreira diferente vai para um espaço livre', async () => {
    // Telemóvel: carreira da Ana, jogada mais um pouco no PC.
    const a = jogoNovo(41, 'Ana')
    gravar(a)
    const b = jogoNovo(42, 'Bruno')
    expect(await trocarPara(2)).toBeNull()
    gravar(b)
    const noPC = jogoNovo(41, 'Ana')
    noPC.mundo.clubes[noPC.clubeId].dinheiro = 123456789
    const r = lerRecebida(codigoDe(noPC))
    if (typeof r === 'string') throw new Error(r)
    expect(r.mesmoEspaco).toBe(1)
    expect(await receber(r, 3)).toBeNull()
    expect(espacoAtivo()).toBe(1)
    expect(carregar()?.mundo.clubes[noPC.clubeId].dinheiro).toBe(123456789)
    expect(listarEspacos().map((e) => e.resumo?.treinador)).toEqual(['Ana', 'Bruno', undefined])

    const outra = lerRecebida(codigoDe(jogoNovo(43, 'Carla')))
    if (typeof outra === 'string') throw new Error(outra)
    expect(outra.mesmoEspaco).toBe(0)
    expect(await receber(outra, 3)).toBeNull()
    expect(listarEspacos().map((e) => e.resumo?.treinador)).toEqual(['Ana', 'Bruno', 'Carla'])
  }, 60_000)

  it('avisa quando a cópia deste aparelho é mais recente', () => {
    const a = jogoNovo(51, 'Ana')
    const velho = JSON.parse(exportarTexto(a))
    velho.exportado = '2020-01-01T00:00:00.000Z'
    gravar(a)
    const r = lerRecebida(JSON.stringify(velho))
    if (typeof r === 'string') throw new Error(r)
    expect(r.mesmoEspaco).toBe(1)
    expect(r.aquiMaisRecente).toBe(true)
  })
})
