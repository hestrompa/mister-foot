import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { avancarMinuto, iniciarJogo, mudarEstilo, simularJogo } from './motor'
import { escalarIA } from './tatica'
import { estiloIA, porPosicao, type Estilo, type PlanoJogo } from './plano'
import { COMPRIMENTO, criarAmbiente, emCampoDe, fimEmCampo } from './repeticao'
import type { Escalacao, Lado, Partida } from './partida'

function partidaNova(casaId: number, foraId: number): Partida {
  return {
    id: `t-${casaId}-${foraId}`, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId,
    golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] },
  }
}

const m = gerarMundo(11)
const d1 = m.divisoes[0].clubes
const pares: [number, number][] = [[d1[0], d1[1]], [d1[2], d1[3]], [d1[4], d1[5]], [d1[6], d1[7]]]

interface Soma { pts: number; posse: number; passes: number; contras: number; cabeca: number; remates: number; jogos: number }
/** Cada clube A joga com o estilo dado contra B sem estilo (plano da IA no resto), metade em casa. */
function jogar(estilo: Estilo | undefined, n: number): Soma {
  const s: Soma = { pts: 0, posse: 0, passes: 0, contras: 0, cabeca: 0, remates: 0, jogos: 0 }
  const com = (pl: PlanoJogo | undefined, e: Estilo | undefined): PlanoJogo => { const p: PlanoJogo = { ...(pl ?? {}), marcacao: 'zona' }; if (e) p.estilo = e; else delete p.estilo; return p }
  for (const [a, b] of pares) for (let k = 0; k < n; k++) {
    const casa = k % 2 === 0
    const ea = escalarIA(m, a, b, casa, new Set()), eb = escalarIA(m, b, a, !casa, new Set())
    const eA: Escalacao = { ...ea, postura: 'equilibrada', plano: com(ea.plano, estilo) }
    const eB: Escalacao = { ...eb, postura: 'equilibrada', plano: com(eb.plano, undefined) }
    const p = casa ? simularJogo(m, partidaNova(a, b), eA, eB, k * 13 + a) : simularJogo(m, partidaNova(b, a), eB, eA, k * 13 + a)
    const i = casa ? 0 : 1
    s.pts += p.golos[i] > p.golos[1 - i] ? 3 : p.golos[i] === p.golos[1 - i] ? 1 : 0
    s.posse += p.estat.posse[i]; s.passes += p.estat.passes![i]; s.contras += p.estat.contras?.[i] ?? 0; s.remates += p.estat.remates[i]
    s.cabeca += p.eventos.filter((e) => e.tipo === 'golo' && e.lado === (casa ? 'casa' : 'fora') && e.lance?.estilo === 'direto').length
    s.jogos++
  }
  return s
}

describe('estilos de jogo', () => {
  // 120 jogos por par: com 40, o ruído dos pontos (±0,15) já chegava ao limite de 0,25.
  const N = 120
  const r = { misto: jogar(undefined, N), posse: jogar('posse', N), direto: jogar('direto', N), contra: jogar('contra', N) }
  const med = (s: Soma, k: keyof Soma) => s[k] / s.jogos

  it('cada estilo deixa marca nas estatísticas', () => {
    // Posse: mais bola e muitos mais passes. Contra-ataque: menos bola, mais contra-ataques. Direto: poucos passes, golos de cabeça.
    expect(med(r.posse, 'posse')).toBeGreaterThan(med(r.misto, 'posse') + 5)
    expect(med(r.posse, 'passes')).toBeGreaterThan(med(r.misto, 'passes') * 1.3)
    expect(med(r.contra, 'posse')).toBeLessThan(med(r.misto, 'posse') - 6)
    expect(med(r.contra, 'contras')).toBeGreaterThan(med(r.misto, 'contras') * 1.7)
    expect(med(r.direto, 'passes')).toBeLessThan(med(r.misto, 'passes') * 0.7)
    expect(med(r.direto, 'remates')).toBeGreaterThan(med(r.posse, 'remates'))
    expect(r.direto.cabeca).toBeGreaterThan(0)
    // O misto só joga direto quando o treinador da IA lê o jogo e muda de estilo a meio (leitura.ts).
    expect(r.misto.cabeca).toBeLessThan(r.direto.cabeca * 0.2)
  }, 180_000)

  it('nenhum estilo ganha sempre: todos perto do misto em pontos', () => {
    for (const k of ['posse', 'direto', 'contra'] as const) expect(Math.abs(med(r[k], 'pts') - med(r.misto, 'pts'))).toBeLessThan(0.25)
  })

  it('mudar de estilo a meio do jogo fica no relato, e o relato fala do estilo', () => {
    const [a, b] = pares[0]
    const ea = escalarIA(m, a, b, true, new Set()), eb = escalarIA(m, b, a, false, new Set())
    const e = iniciarJogo(m, partidaNova(a, b), { ...ea, plano: { ...ea.plano, estilo: 'contra' } }, eb, 5)
    for (let k = 0; k < 3; k++) avancarMinuto(m, e)
    expect(e.partida.eventos.some((ev) => ev.tipo === 'relato' && ev.lado === 'casa' && /espera atrás/.test(ev.texto))).toBe(true)
    mudarEstilo(m, e, 'casa', 'posse')
    expect(e.escalacoes.casa.plano?.estilo).toBe('posse')
    expect(e.partida.eventos.at(-1)?.tipo).toBe('relato')
    mudarEstilo(m, e, 'casa', undefined)
    expect(e.escalacoes.casa.plano?.estilo).toBeUndefined()
    while (!e.partida.jogada) avancarMinuto(m, e)
  })

  it('a IA escolhe estilos variados conforme o plantel', () => {
    const vistos = new Set<string>()
    for (const d of m.divisoes) for (const id of d.clubes) {
      const ids = m.clubes[id].plantel
      vistos.add(estiloIA(porPosicao(m, ids, 'DEF'), porPosicao(m, ids, 'MED'), porPosicao(m, ids, 'AV'), 'equilibrada') ?? 'misto')
    }
    expect(vistos.size).toBeGreaterThanOrEqual(3)
  })

  it('no campo 2D o bloco do contra-ataque fica atrás e a pressão alta sobe', () => {
    const [a, b] = pares[0]
    const ea = escalarIA(m, a, b, true, new Set()), eb = escalarIA(m, b, a, false, new Set())
    const emCampo = emCampoDe(m, { escalacoes: { casa: ea, fora: eb }, fora: [] })
    // Altura média (medida da própria baliza) da equipa de fora, sem bola, ao longo de vários minutos.
    const altura = (estilos: Partial<Record<Lado, Estilo>>, pressao: Partial<Record<Lado, boolean>>) => {
      let soma = 0, n = 0
      let c = criarAmbiente({ emCampo, minuto: 10, posse: 'casa', posturas: { casa: 'equilibrada', fora: 'equilibrada' }, estilos, pressao, semente: 3 })
      for (let k = 0; k < 12; k++) {
        c = criarAmbiente({ emCampo, minuto: 11 + k, posse: 'casa', posturas: { casa: 'equilibrada', fora: 'equilibrada' }, estilos, pressao, antes: { ...fimEmCampo(c), posse: 'casa' }, semente: 50 + k })
        const q = c.quadros[c.quadros.length - 1]
        c.caricas.forEach((cr, i) => { if (cr.lado === 'fora' && cr.pos !== 'GR') { soma += COMPRIMENTO - q[i][0]; n++ } })
      }
      return soma / n
    }
    const normal = altura({}, {})
    expect(altura({ fora: 'contra' }, {})).toBeLessThan(normal - 3)
    expect(altura({}, { fora: true })).toBeGreaterThan(normal + 3)
  })
})
