// Indisponíveis e onze para o PRÓXIMO jogo do meu clube, seja ele da liga, da taça (Supertaça incluída) ou da Europa.
// Cada prova tem os seus castigos: escalar com as baixas da liga quando o próximo jogo é da taça deixava o onze
// com buracos (ex.: 10 titulares e 0 suplentes) e o ecrã do jogo preso.
import { indisponiveisDe } from './epoca'
import { indisponiveisTaca, meuJogoPendente, type JogoComTaca } from './taca'
import { indisponiveisEuropa, meuJogoEuropa, type JogoComEuropa } from './europa'
import { escalarAuto } from './motor'
import { manterPlano } from './plano'
import type { Jogo } from './types'
import type { Escalacao } from './partida'

export type ProvaProxima = 'liga' | 'taca' | 'europa'

/** Prova do próximo jogo do meu clube (a taça e a Supertaça vêm antes da Europa, como no ecrã do jogo). */
export function provaDoProximoJogo(jogo: Jogo): ProvaProxima {
  // Só olha para a taça/Europa que já existam: perguntar não pode criar estado novo (gravar/carregar tem de dar o mesmo).
  if (jogo.epoca && (jogo as JogoComTaca).taca && meuJogoPendente(jogo as JogoComTaca)) return 'taca'
  if (jogo.epoca && (jogo as JogoComEuropa).europa && meuJogoEuropa(jogo as JogoComEuropa)) return 'europa'
  return 'liga'
}

/** Quem não pode jogar o próximo jogo do clube, com os castigos da prova certa. */
export function indisponiveisProximoJogo(jogo: Jogo, clubeId = jogo.clubeId): Set<number> {
  switch (provaDoProximoJogo(jogo)) {
    case 'taca': return indisponiveisTaca(jogo as JogoComTaca, clubeId)
    case 'europa': return indisponiveisEuropa(jogo as JogoComEuropa, clubeId)
    default: return indisponiveisDe(jogo.mundo, jogo.epoca, clubeId)
  }
}

/**
 * Onze para o próximo jogo: se alguém do onze não pode jogar, o onze está incompleto ou tem repetidos,
 * escala de novo (mantendo formação, postura e plano). Devolve null se o onze atual já serve.
 */
export function onzeParaProximoJogo(jogo: Jogo): Escalacao | null {
  const esc = jogo.escalacao
  const ind = indisponiveisProximoJogo(jogo)
  const plantel = new Set(jogo.mundo.clubes[jogo.clubeId]?.plantel ?? [])
  const nova = () => manterPlano(escalarAuto(jogo.mundo, jogo.clubeId, ind, esc?.formacao), esc)
  if (!esc) return nova()
  const n = nova().titulares.length
  const mau = (id: number) => ind.has(id) || !plantel.has(id)
  if (esc.titulares.length < n || new Set(esc.titulares).size !== esc.titulares.length || esc.titulares.some(mau)) return nova()
  return null
}
