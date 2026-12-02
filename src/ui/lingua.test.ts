import { describe, expect, it } from 'vitest'
import { traduzir } from './lingua'

describe('inglês (beta)', () => {
  it('traduz textos exatos, padrões e contadores, e deixa o resto', () => {
    expect(traduzir('Jogar jornada')).toBe('Play matchday')
    expect(traduzir('  Plantel ')).toBe('  Squad ')
    expect(traduzir('Mercado (3)')).toBe('Transfers (3)')
    expect(traduzir('Época 2027/28')).toBe('Season 2027/28')
    expect(traduzir('4.ª Divisão')).toBe('Division 4')
    expect(traduzir('Sporting Clube da Amora')).toBe('Sporting Clube da Amora')
    expect(traduzir('Dificuldade: Difícil')).toBe('Difficulty: Hard')
  })
})

describe('inglês (beta): pedaços', () => {
  it('anos e época no cabeçalho', () => {
    expect(traduzir('2 anos')).toBe('2 years')
    expect(traduzir('1 ano')).toBe('1 year')
    expect(traduzir(' · Época ')).toBe(' · Season ')
  })
})
