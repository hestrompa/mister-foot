// Contrato de patrocínio à escolha do mister antes da 1.ª jornada: fixo (já pago) ou por objetivos
// (metade agora, bónus no fim conforme a avaliação da direção).
import type { Clube, Jogo, Mundo } from './types'
import { nivelDe } from './ligas'
import type { EstadoEpoca } from './partida'
import type { EpocaComInicio } from './inicio-epoca'
import type { JogoComCarreira, Avaliacao } from './direcao'

/** Bónus no fim da época, em múltiplos do patrocínio fixo, por avaliação da direção. */
export const BONUS_PATROCINIO: Record<Avaliacao, number> = { superado: 1.5, cumprido: 1, quase: 0.25, falhado: 0 }

export type EpocaComPatrocinio = EpocaComInicio & { patrocinioObjetivos?: { clubeId: number; base: number }; patrocinioLongo?: number }

/** Contrato longo: mais 15% por época durante 3 épocas, mas corta 40% se o clube descer de divisão. */
export const EPOCAS_LONGO = 3
export const FATOR_LONGO = 1.15
export const CORTE_DESCIDA = 0.6

const MARCAS = ['Lusitânia Seguros', 'Telecom Atlântico', 'Banco do Mondego', 'Construções Ponte Nova', 'Águas da Estrela', 'Café Marinho', 'Lacticínios Serra Verde', 'Transportes Rota Sul']

export interface ContratoPatrocinio { marca: string; valor: number; desde: number; ate: number; nivel: number }
type ClubeComContrato = Clube & { contratoPatrocinio?: ContratoPatrocinio }

export function contratoPatrocinioDe(c: Clube): ContratoPatrocinio | undefined {
  return (c as ClubeComContrato).contratoPatrocinio
}

/** Marca do patrocinador principal desta época (determinística). */
export function marcaPatrocinador(jogo: Jogo): string {
  const c = jogo.mundo.clubes[jogo.clubeId]
  return contratoPatrocinioDe(c)?.marca ?? MARCAS[(jogo.mundo.semente + c.id * 3 + jogo.epoca.ano * 5) % MARCAS.length]
}

export function podeEscolherPatrocinio(jogo: Jogo): boolean {
  const ep = jogo.epoca as EpocaComPatrocinio
  const c = jogo.mundo.clubes[jogo.clubeId]
  return jogo.epoca.jornada === 1 && !!ep.inicio?.[jogo.clubeId]?.patrocinio && !ep.patrocinioObjetivos && ep.patrocinioLongo !== jogo.clubeId && !contratoPatrocinioDe(c)
}

/** Assina o contrato de 3 épocas: recebe já os 15% a mais desta época. */
export function patrocinioLongo(jogo: Jogo): boolean {
  if (!podeEscolherPatrocinio(jogo)) return false
  const ep = jogo.epoca as EpocaComPatrocinio
  const inj = ep.inicio![jogo.clubeId]
  const c = jogo.mundo.clubes[jogo.clubeId] as ClubeComContrato
  const valor = Math.round((inj.patrocinio * FATOR_LONGO) / 1000) * 1000
  const dif = valor - inj.patrocinio
  inj.patrocinio = valor
  inj.total += dif
  c.dinheiro += dif
  c.contratoPatrocinio = { marca: marcaPatrocinador(jogo), valor, desde: jogo.epoca.ano, ate: jogo.epoca.ano + EPOCAS_LONGO - 1, nivel: nivelDe(c) }
  ep.patrocinioLongo = jogo.clubeId
  return true
}

/** No arranque de cada época (depois de pagarInicioEpoca): os contratos longos pagam o valor fixado. */
export function aplicarContratosPatrocinio(mundo: Mundo, epoca: EpocaComInicio): void {
  for (const cl of Object.values(mundo.clubes)) {
    const c = cl as ClubeComContrato
    const k = c.contratoPatrocinio
    if (!k) continue
    if (epoca.ano > k.ate) { delete c.contratoPatrocinio; continue }
    const inj = epoca.inicio?.[c.id]
    if (!inj || epoca.ano === k.desde) continue
    const valor = nivelDe(c) > k.nivel ? Math.round((k.valor * CORTE_DESCIDA) / 1000) * 1000 : k.valor
    const dif = valor - inj.patrocinio
    inj.patrocinio = valor
    inj.total += dif
    c.dinheiro += dif
  }
}

/** Troca o patrocínio fixo pelo contrato por objetivos: devolve metade agora. */
export function patrocinioPorObjetivos(jogo: Jogo): boolean {
  if (!podeEscolherPatrocinio(jogo)) return false
  const ep = jogo.epoca as EpocaComPatrocinio
  const inj = ep.inicio![jogo.clubeId]
  const base = inj.patrocinio
  const devolve = Math.round(base / 2)
  inj.patrocinio -= devolve
  inj.total -= devolve
  jogo.mundo.clubes[jogo.clubeId].dinheiro -= devolve
  ep.patrocinioObjetivos = { clubeId: jogo.clubeId, base }
  return true
}

/** Bónus a pagar pela época anterior (chamar entre épocas, depois da avaliação da direção). */
export function bonusPatrocinio(jogo: Jogo, anterior: EstadoEpoca): number {
  const po = (anterior as EpocaComPatrocinio).patrocinioObjetivos
  const av = (jogo as JogoComCarreira).carreira?.ultimaAvaliacao
  if (!po || !av || av.ano !== anterior.ano || po.clubeId !== jogo.clubeId) return 0
  return Math.round((po.base * BONUS_PATROCINIO[av.avaliacao]) / 1000) * 1000
}
