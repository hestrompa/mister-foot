import { beforeEach, describe, expect, it } from 'vitest'
import { gerarMundo } from '../core/mundo'
import { novaEpoca } from '../core/epoca'
import { escalarAuto } from '../core/motor'
import type { Jogo } from '../core/types'
import { apagar, carregar, gravar } from './gravar'
import { apagarEspaco, espacoAtivo, espacoLivre, listarEspacos, trocarPara } from './espacos'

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
  return { mundo, epoca: novaEpoca(mundo, 1), escalacao: escalarAuto(mundo, clubeId, new Set()), treinador, clubeId, criado: '' } as Jogo
}

describe('espaços de carreira', () => {
  it('guarda 3 carreiras, troca entre elas e apaga', async () => {
    const a = jogoNovo(11, 'Ana')
    expect(gravar(a)).toBe(true)
    expect(espacoAtivo()).toBe(1)
    expect(listarEspacos()[0].resumo?.treinador).toBe('Ana')
    expect(espacoLivre()).toBe(2)

    // Jogo novo: o espaço 2 passa a ser o ativo e a Ana fica guardada no 1.
    expect(await trocarPara(2)).toBeNull()
    expect(espacoAtivo()).toBe(2)
    expect(carregar()).toBeNull()
    const tamJogo = mem['mister-foot:espaco:1'].length
    console.log('carreira comprimida (caracteres):', tamJogo, 'de', JSON.stringify(a).length)
    expect(tamJogo).toBeLessThan(JSON.stringify(a).length / 4)
    const b = jogoNovo(22, 'Bruno')
    gravar(b)
    expect(listarEspacos().map((e) => e.resumo?.treinador)).toEqual(['Ana', 'Bruno', undefined])

    expect(await trocarPara(1)).toBeNull()
    const volta = carregar()
    expect(volta?.treinador).toBe('Ana')
    expect(volta?.mundo.semente).toBe(a.mundo.semente)
    expect(listarEspacos().map((e) => e.ativo)).toEqual([true, false, false])

    apagarEspaco(2)
    expect(listarEspacos()[1].resumo).toBeUndefined()
    apagar()
    expect(listarEspacos().every((e) => !e.resumo)).toBe(true)
  }, 20_000)

  it('gravação antiga (sem resumos) aparece no espaço 1', () => {
    mem['mister-foot:jogo'] = JSON.stringify(jogoNovo(5, 'Velho'))
    expect(listarEspacos()[0].resumo).toBeDefined()
    expect(carregar()?.treinador).toBe('Velho')
    expect(listarEspacos()[0].resumo?.treinador).toBe('Velho')
  })
})
