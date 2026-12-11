import { describe, expect, it } from 'vitest'
import { ONome, doNome, oNome, paraNome } from './artigos'

describe('artigos', () => {
  it('clubes com "o", seleções com o artigo do país', () => {
    expect(doNome('Atlético de Dornelas')).toBe('do Atlético de Dornelas')
    expect(doNome('Portugal')).toBe('de Portugal')
    expect(doNome('França')).toBe('da França')
    expect(doNome('Países Baixos')).toBe('dos Países Baixos')
    expect(paraNome('Portugal')).toBe('para Portugal')
    expect(paraNome('Itália')).toBe('para a Itália')
    expect(ONome('Brasil')).toBe('O Brasil')
    expect(oNome('Marrocos')).toBe('Marrocos')
  })
})
