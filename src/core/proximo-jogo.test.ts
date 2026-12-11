import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { concluirJornada, epocaTerminada, indisponiveisDe, novaEpoca } from './epoca'
import { escalarAuto } from './motor'
import type { Jogo } from './types'
import { avancarTaca, garantirTaca, indisponiveisTaca, jogarRondaTaca, meuJogoPendente, type JogoComTaca } from './taca'
import { avancarEuropa, garantirEuropa, indisponiveisEuropa, meuJogoEuropa, type JogoComEuropa } from './europa'
import { indisponiveisProximoJogo, onzeParaProximoJogo, provaDoProximoJogo } from './proximo-jogo'

function novoJogo(semente: number, div: number, i = 0): JogoComEuropa & JogoComTaca {
  const mundo = gerarMundo(semente)
  const clubeId = mundo.divisoes[div - 1].clubes[i]
  const epoca = novaEpoca(mundo, semente + 1)
  return { mundo, epoca, escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' } as Jogo
}

/** Avança a época como a App até o próximo jogo do meu clube ser da prova pedida. */
function ateProva(jogo: JogoComEuropa & JogoComTaca, prova: 'taca' | 'europa'): boolean {
  garantirTaca(jogo)
  garantirEuropa(jogo)
  let n = 0
  while (!epocaTerminada(jogo.epoca)) {
    if (provaDoProximoJogo(jogo) === prova) return true
    if (meuJogoPendente(jogo)) { jogarRondaTaca(jogo); continue }
    concluirJornada(jogo.mundo, jogo.epoca, 900 + n++)
    avancarTaca(jogo)
    avancarEuropa(jogo)
  }
  return false
}

/** Castiga na liga todos menos `ficam` jogadores do plantel (como uma série de expulsões e acumulação de amarelos). */
function castigarNaLiga(jogo: Jogo, ficam: number) {
  const plantel = jogo.mundo.clubes[jogo.clubeId].plantel
  for (const id of plantel.slice(ficam)) jogo.epoca.indisponiveis[id] = { jogos: 3, motivo: 'castigo' }
}

describe('onze para o próximo jogo de qualquer prova', () => {
  it('taça a seguir: os castigos da liga não deixam o onze com 10 e sem suplentes', () => {
    const jogo = novoJogo(31, 4)
    expect(ateProva(jogo, 'taca')).toBe(true)
    castigarNaLiga(jogo, 10)
    // O erro antigo: escalar com as baixas da liga deixava 10 titulares e 0 suplentes.
    const antigo = escalarAuto(jogo.mundo, jogo.clubeId, indisponiveisDe(jogo.mundo, jogo.epoca, jogo.clubeId))
    expect(antigo.titulares.length).toBe(10)
    jogo.escalacao = antigo

    const ind = indisponiveisProximoJogo(jogo)
    expect(ind).toEqual(indisponiveisTaca(jogo, jogo.clubeId))
    const onze = onzeParaProximoJogo(jogo)
    expect(onze).not.toBeNull()
    expect(onze!.titulares).toHaveLength(11)
    expect(new Set(onze!.titulares).size).toBe(11)
    expect(onze!.suplentes.length).toBeGreaterThan(0)
    expect(onze!.titulares.some((id) => ind.has(id))).toBe(false)
    expect(jogo.mundo.jogadores[onze!.titulares[0]].posicao).toBe('GR')
    // Com o onze certo, nada mais a mudar.
    jogo.escalacao = onze!
    expect(onzeParaProximoJogo(jogo)).toBeNull()
  })

  it('castigado na taça fica fora do onze da taça mas volta a ser escolhido para a liga', () => {
    const jogo = novoJogo(31, 4)
    expect(ateProva(jogo, 'taca')).toBe(true)
    const estrela = jogo.escalacao.titulares[5]
    garantirTaca(jogo).castigos[estrela] = 1
    const onze = onzeParaProximoJogo(jogo)!
    expect(onze.titulares).not.toContain(estrela)
    expect(indisponiveisDe(jogo.mundo, jogo.epoca, jogo.clubeId).has(estrela)).toBe(false)
  })

  it('Europa a seguir: usa os castigos da Europa, não os da liga', () => {
    let jogo: (JogoComEuropa & JogoComTaca) | null = null
    for (let i = 0; i < 6 && !jogo; i++) {
      const j = novoJogo(74, 1, i)
      if (ateProva(j, 'europa')) jogo = j
    }
    expect(jogo).not.toBeNull()
    const j = jogo!
    expect(meuJogoEuropa(j)).not.toBeNull()
    castigarNaLiga(j, 10)
    j.escalacao = escalarAuto(j.mundo, j.clubeId, indisponiveisDe(j.mundo, j.epoca, j.clubeId))
    expect(j.escalacao.titulares.length).toBe(10)
    const ind = indisponiveisProximoJogo(j)
    expect(ind).toEqual(indisponiveisEuropa(j, j.clubeId))
    const onze = onzeParaProximoJogo(j)!
    expect(onze.titulares).toHaveLength(11)
    expect(onze.titulares.some((id) => ind.has(id))).toBe(false)
  })

  it('liga a seguir: continua a usar as baixas da liga', () => {
    const jogo = novoJogo(31, 4)
    expect(provaDoProximoJogo(jogo)).toBe('liga')
    const fora = jogo.escalacao.titulares[3]
    jogo.epoca.indisponiveis[fora] = { jogos: 1, motivo: 'castigo' }
    const onze = onzeParaProximoJogo(jogo)!
    expect(onze.titulares).toHaveLength(11)
    expect(onze.titulares).not.toContain(fora)
  })
})
