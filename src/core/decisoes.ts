// Feedback das decisões do mister ao vivo: guarda um retrato do jogo no momento de cada mudança
// (substituição, postura, marcação, formação, ordem) e compara o jogo antes e depois.
// Só lê o estado; não mexe no gerador nem no motor. Jogos gravados sem `decisoes` começam vazios.
import type { EstadoJogo } from './motor'
import type { Lado } from './partida'

export interface Decisao {
  min: number
  texto: string
  /** Retrato no momento: remates [meus, deles], golos [meus, deles], posse acumulada da casa. */
  remates: [number, number]
  golos: [number, number]
  posseAcum: number
}

export interface EfeitoDecisao {
  texto: string
  min: number
  /** Ainda há poucos minutos para julgar. */
  cedo: boolean
  minutos: number
  remates: [number, number]
  golos: [number, number]
  /** Posse média (%) desde a decisão, do meu lado. */
  posse: number
  /** Diferença de remates por 10 minutos antes da decisão e depois. */
  antes: number
  depois: number
  veredito: 'melhor' | 'pior' | 'igual'
  frase: string
}

const CEDO = 4

function dados(e: EstadoJogo, lado: Lado) {
  const i = lado === 'casa' ? 0 : 1
  const p = e.partida
  const posseAcum = (e as unknown as { posseAcum?: number }).posseAcum ?? 0
  return {
    remates: [p.estat.remates[i], p.estat.remates[1 - i]] as [number, number],
    golos: [p.golos[i], p.golos[1 - i]] as [number, number],
    posseAcum,
  }
}

function decisoesDe(e: EstadoJogo, lado: Lado): Decisao[] {
  const x = e as unknown as { decisoes?: Partial<Record<Lado, Decisao[]>> }
  return x.decisoes?.[lado] ?? []
}

/** Regista uma decisão do mister. Várias decisões no mesmo minuto juntam-se numa só. */
export function registarDecisao(e: EstadoJogo, lado: Lado, texto: string): void {
  const x = e as unknown as { decisoes?: Partial<Record<Lado, Decisao[]>> }
  const l = ((x.decisoes ??= {})[lado] ??= [])
  const ult = l[l.length - 1]
  if (ult && ult.min === e.minuto) {
    if (!ult.texto.split(' + ').includes(texto)) ult.texto = `${ult.texto} + ${texto}`
    return
  }
  l.push({ min: e.minuto, texto, ...dados(e, lado) })
  if (l.length > 12) l.shift()
}

/** Efeito da última decisão: o que mudou desde então, comparado com o jogo até aí. */
export function efeitoDecisao(e: EstadoJogo, lado: Lado): EfeitoDecisao | null {
  const l = decisoesDe(e, lado)
  const d = l[l.length - 1]
  if (!d) return null
  const agora = dados(e, lado)
  const minutos = Math.max(0, e.minuto - d.min)
  const remates: [number, number] = [agora.remates[0] - d.remates[0], agora.remates[1] - d.remates[1]]
  const golos: [number, number] = [agora.golos[0] - d.golos[0], agora.golos[1] - d.golos[1]]
  const posseCasa = minutos > 0 ? (100 * (agora.posseAcum - d.posseAcum)) / minutos : 50
  const posse = Math.round(lado === 'casa' ? posseCasa : 100 - posseCasa)
  // Nos primeiros minutos um só remate dava um ritmo enorme "antes": conta pelo menos 10 minutos.
  const antes = d.min > 0 ? (10 * (d.remates[0] - d.remates[1])) / Math.max(d.min, 10) : 0
  const depois = minutos > 0 ? (10 * (remates[0] - remates[1])) / minutos : 0
  const cedo = minutos < CEDO
  const saldo = (depois - antes) + (golos[0] - golos[1])
  const veredito: EfeitoDecisao['veredito'] = cedo ? 'igual' : saldo > 0.8 ? 'melhor' : saldo < -0.8 ? 'pior' : 'igual'
  const base = `Desde ${d.texto} (${d.min}')`
  const frase = cedo
    ? `${base}: ainda é cedo para ver o efeito.`
    : `${base}: remates ${remates[0]}-${remates[1]}, posse ${posse}%${golos[0] + golos[1] ? `, golos ${golos[0]}-${golos[1]}` : ''}. `
      + (veredito === 'melhor' ? 'A equipa está a responder.' : veredito === 'pior' ? 'Está a correr pior do que antes.' : 'O jogo está parecido com antes.')
  return { texto: d.texto, min: d.min, cedo, minutos, remates, golos, posse, antes, depois, veredito, frase }
}
