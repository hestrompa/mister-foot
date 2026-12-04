import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import { escalarAuto, type Perigo } from './motor'
import { bolaEm, caricasEm, COMPRIMENTO, criarAmbiente, criarIncidente, criarRepeticao, fimEmCampo, POSTES, type AcaoRep, type EmCampoRep } from './repeticao'
import type { EventoJogo, Lado, Lance } from './partida'

const m = gerarMundo(11)
const [a, b] = m.divisoes[0].clubes
const NADA = new Set<number>()
const escA = escalarAuto(m, a, NADA, '4-3-3')
const escB = escalarAuto(m, b, NADA, '5-3-2')
const emCampo: Record<Lado, EmCampoRep> = { casa: { escalacao: escA, fora: [] }, fora: { escalacao: escB, fora: [] } }

const ORIGENS: Lance['origem'][] = ['jogada', 'contra', 'canto', 'livre', 'penalti', 'longe']
const DESFECHOS: Lance['desfecho'][] = ['golo', 'defesa', 'poste', 'fora']
const N_PERIGO = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.N_PERIGO ?? 240)

function evento(origem: Lance['origem'], desfecho: Lance['desfecho'], corredor: -1 | 0 | 1, lado: Lado = 'casa'): EventoJogo {
  const at = lado === 'casa' ? escA : escB
  const df = lado === 'casa' ? escB : escA
  const lance: Lance = {
    origem, desfecho, corredor, rematadorId: at.titulares[10],
    ...(origem === 'penalti' || origem === 'livre' ? {} : { passadorId: at.titulares[7] }),
    defensorId: df.titulares[2], guardaRedesId: df.titulares[0],
  }
  return { minuto: 33, tipo: desfecho === 'golo' ? 'golo' : 'oportunidade', lado, jogadorId: lance.rematadorId, lance, texto: 'teste' }
}

describe('repetição 2D', () => {
  it('cada equipa ataca para a sua baliza e troca ao intervalo', () => {
    const e = evento('jogada', 'golo', 0, 'casa')
    expect(criarRepeticao({ ...e, minuto: 20 }, emCampo, 3)!.espelhar).toBe(false)
    expect(criarRepeticao({ ...e, minuto: 70 }, emCampo, 3)!.espelhar).toBe(true)
    const f = evento('jogada', 'golo', 0, 'fora')
    expect(criarRepeticao({ ...f, minuto: 20 }, emCampo, 3)!.espelhar).toBe(true)
    expect(criarRepeticao({ ...f, minuto: 70 }, emCampo, 3)!.espelhar).toBe(false)
  })

  it('penálti: primeiro a falta, depois o corte para a marcação', () => {
    const c = criarRepeticao(evento('penalti', 'golo', 1), emCampo, 9)!
    const falta = c.acoes.find((a) => a.tipo === 'falta')!
    expect(falta).toBeDefined()
    expect(falta.t).toBeLessThan(c.cortes[0])
    expect(c.cortes[0]).toBeLessThan(c.tRemate)
    // A falta é dentro da área.
    const b = bolaEm(c, falta.t)
    expect(b.x).toBeGreaterThan(88.5)
  })

  it('é determinística', () => {
    const e = evento('jogada', 'golo', 1)
    expect(criarRepeticao(e, emCampo, 5)).toEqual(criarRepeticao(e, emCampo, 5))
    expect(criarRepeticao({ ...e, lance: undefined }, emCampo, 5)).toBeNull()
  })

  for (const origem of ORIGENS) {
    for (const desfecho of DESFECHOS) {
      it(`${origem} / ${desfecho}: bola e caricas coerentes`, () => {
        let fintas = 0
        for (let s = 1; s <= 12; s++) {
          const corredor = ((s % 3) - 1) as -1 | 0 | 1
          const c = criarRepeticao(evento(origem, desfecho, corredor, s % 2 ? 'casa' : 'fora'), emCampo, s * 977)!
          expect(c.caricas).toHaveLength(22)
          expect(c.tRemate).toBeLessThan(c.tFim)
          expect(c.tFim).toBeLessThan(c.duracao)
          // O rematador está com a bola no remate.
          const iR = c.caricas.findIndex((k) => k.id === c.rematadorId)
          const pr = caricasEm(c, c.tRemate)[iR]
          const br = bolaEm(c, c.tRemate)
          expect(Math.hypot(pr[0] - br.x, pr[1] - br.y)).toBeLessThan(1.6)
          // Onde a bola acaba bate certo com o desfecho.
          const bf = bolaEm(c, c.tFim)
          if (desfecho === 'golo') {
            const fim = bolaEm(c, c.duracao)
            expect(fim.x).toBeGreaterThan(COMPRIMENTO)
            expect(fim.y).toBeGreaterThan(POSTES[0])
            expect(fim.y).toBeLessThan(POSTES[1])
          }
          if (desfecho === 'fora') expect(bf.y < POSTES[0] - 0.5 || bf.y > POSTES[1] + 0.5).toBe(true)
          if (desfecho === 'poste') expect(Math.min(Math.abs(bf.y - POSTES[0]), Math.abs(bf.y - POSTES[1]))).toBeLessThan(0.1)
          if (desfecho === 'defesa') {
            const iG = c.caricas.findIndex((k) => k.pos === 'GR' && k.lado !== c.atacante)
            const pg = caricasEm(c, c.tFim)[iG]
            expect(Math.hypot(pg[0] - bf.x, pg[1] - bf.y)).toBeLessThan(1)
          }
          // Ninguém se teletransporta nem sai do mapa.
          for (let k = 1; k < c.quadros.length; k++) {
            if (c.cortes.some((tc) => (k - 1) * c.dt < tc - 1e-6 && k * c.dt >= tc - 1e-6)) continue
            for (let i = 0; i < 22; i++) {
              const [x0, y0] = c.quadros[k - 1][i], [x1, y1] = c.quadros[k][i]
              const salto = Math.hypot(x1 - x0, y1 - y0)
              if (salto >= 1.6) throw new Error(`salto ${salto.toFixed(2)} m: ${c.caricas[i].pos} ${c.caricas[i].lado === c.atacante ? 'ataque' : 'defesa'} t=${(k * c.dt).toFixed(1)} rem=${c.caricas[i].id === c.rematadorId}`)
              expect(x1).toBeGreaterThanOrEqual(-1)
              expect(x1).toBeLessThanOrEqual(COMPRIMENTO + 2)
            }
          }
          // Finta: o adversário chega à bola na altura da finta e o condutor fica com ela.
          for (const f of c.acoes.filter((a) => a.tipo === 'finta')) {
            const ps = caricasEm(c, f.t)
            const bt = bolaEm(c, f.t)
            const iV = c.caricas.findIndex((k) => k.id === f.vitimaId)
            const iA = c.caricas.findIndex((k) => k.id === f.autorId)
            expect(c.caricas[iV].lado).not.toBe(c.atacante)
            expect(Math.hypot(ps[iV][0] - bt.x, ps[iV][1] - bt.y)).toBeLessThan(3.5)
            expect(Math.hypot(ps[iA][0] - bt.x, ps[iA][1] - bt.y)).toBeLessThan(1.6)
            fintas++
          }
          // No penálti, só o marcador e o guarda-redes estão na área no remate.
          if (origem === 'penalti') {
            // Com recarga, a regra vale para o primeiro remate (depois todos podem entrar).
            const prim = c.acoes.some((x) => x.tipo === 'recarga') ? c.acoes.find((x) => x.tipo === 'defesa' || x.tipo === 'trave')!.t - 0.3 : c.tRemate
            const ps = caricasEm(c, prim)
            c.caricas.forEach((k, i) => {
              if (k.id === c.rematadorId || k.pos === 'GR') return
              expect(ps[i][0]).toBeLessThan(88.6)
            })
          }
        }
        if (origem === 'jogada' || origem === 'contra') expect(fintas).toBeGreaterThan(2)
      })
    }
  }
})

describe('campo ao vivo (minutos sem lance)', () => {
  const base = { emCampo, minuto: 10, posturas: { casa: 'equilibrada', fora: 'equilibrada' } as const }
  it('continua do minuto anterior, sem saltos, e a bola vai para um jogador da equipa com posse', () => {
    let c = criarAmbiente({ ...base, posse: 'casa', semente: 1 })
    for (let k = 0; k < 30; k++) {
      const posse = k % 4 === 3 ? 'fora' : 'casa'
      const antes = { ...fimEmCampo(c), posse: c.atacante }
      const n = criarAmbiente({ ...base, minuto: 10 + k, posse, antes, semente: 100 + k })
      // Primeiro quadro = onde o anterior acabou (a menos de um passo).
      n.caricas.forEach((kk, i) => {
        const [x, y] = antes.pos[kk.id]
        expect(Math.hypot(n.quadros[0][i][0] - x, n.quadros[0][i][1] - y)).toBeLessThan(1.2)
      })
      for (let f = 1; f < n.quadros.length; f++) for (let i = 0; i < 22; i++) {
        expect(Math.hypot(n.quadros[f][i][0] - n.quadros[f - 1][i][0], n.quadros[f][i][1] - n.quadros[f - 1][i][1])).toBeLessThan(1.2)
      }
      const iR = n.caricas.findIndex((kk) => kk.id === n.rematadorId)
      expect(n.caricas[iR].lado).toBe(posse)
      // A bola acaba com ele, ou ainda a caminho dele (passe a meio no fim do minuto).
      const b = bolaEm(n, n.duracao), b1 = bolaEm(n, n.duracao - 0.1)
      const p = caricasEm(n, n.duracao)[iR]
      const aCaminho = Math.hypot(p[0] - b.x, p[1] - b.y) < Math.hypot(p[0] - b1.x, p[1] - b1.y) - 0.3
      expect(Math.hypot(p[0] - b.x, p[1] - b.y) < 4 || aCaminho).toBe(true)
      c = n
    }
  })

  it('a postura muda a altura do bloco', () => {
    const med = (p: 'defensiva' | 'ofensiva') => {
      const c = criarAmbiente({ ...base, posturas: { casa: p, fora: 'equilibrada' }, posse: 'casa', antes: { pos: {}, bola: { x: 60, y: 34 }, posse: 'casa' }, semente: 4 })
      const q = c.quadros[c.quadros.length - 1]
      const xs = c.caricas.map((k, i) => (k.lado === 'casa' && k.pos !== 'GR' ? q[i][0] : null)).filter((x): x is number => x != null)
      return xs.reduce((a, b) => a + b, 0) / xs.length
    }
    expect(med('ofensiva')).toBeGreaterThan(med('defensiva') + 4)
  })
})

describe('2D com atributos e mais lances', () => {
  const base = { minuto: 20, posturas: { casa: 'equilibrada', fora: 'equilibrada' } as const }
  const comAtrib = (velCasa: number, velFora: number): Record<Lado, EmCampoRep> => {
    const at = (esc: typeof escA, v: number) => Object.fromEntries(esc.titulares.map((id) => [id, { vel: v, rem: 60, pas: 60, def: 60, fis: 60, gr: 60 }]))
    return { casa: { ...emCampo.casa, atrib: at(escA, velCasa) }, fora: { ...emCampo.fora, atrib: at(escB, velFora) } }
  }
  const jogar = (ec: Record<Lado, EmCampoRep>, n: number, extra: (k: number) => Partial<Parameters<typeof criarAmbiente>[0]> = () => ({})) => {
    const cenas = []
    let c = criarAmbiente({ ...base, emCampo: ec, posse: 'casa', semente: 7 })
    for (let k = 0; k < n; k++) {
      const posse: Lado = (k * 7919) % 5 < 2 ? 'fora' : 'casa'
      c = criarAmbiente({ ...base, emCampo: ec, minuto: 20 + (k % 20), posse, antes: { ...fimEmCampo(c), posse: c.atacante }, semente: 300 + k, ...extra(k) })
      cenas.push(c)
    }
    return cenas
  }

  it('no campo ao vivo há desarmes, cortes, lançamentos, cantos aliviados e remates bloqueados', () => {
    const tipos = new Set<string>()
    const cenas = jogar(emCampo, 300, (k) => {
      const posse: Lado = (k * 7919) % 5 < 2 ? 'fora' : 'casa'
      const at = posse === 'casa' ? escA : escB
      if (k % 9 === 4) return { remate: { lado: posse, lance: { origem: 'jogada', desfecho: k % 2 ? 'fora' : 'defesa', corredor: 0, rematadorId: at.titulares[9] } }, ...(k % 4 === 0 ? { canto: posse } : {}) }
      if (k % 11 === 5) return { canto: posse }
      return {}
    })
    for (const c of cenas) {
      for (const a of c.acoes) tipos.add(a.tipo)
      for (const q of c.quadros) for (const [x, y] of q) { expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true) }
      for (const b of c.bola) { expect(b.x).toBeGreaterThan(-2); expect(b.x).toBeLessThan(COMPRIMENTO + 2); expect(b.y).toBeGreaterThan(-2); expect(b.y).toBeLessThan(70) }
    }
    for (const t of ['desarme', 'corte', 'lancamento', 'cabeca', 'bloqueio']) expect(tipos.has(t), t).toBe(true)
  })

  it('a equipa mais rápida corre mais', () => {
    const cenas = jogar(comAtrib(90, 35), 80)
    let rapida = 0, lenta = 0
    for (const c of cenas) {
      if (c.cortes.length) continue
      for (let f = 1; f < c.quadros.length; f++) c.caricas.forEach((k, i) => {
        const d = Math.hypot(c.quadros[f][i][0] - c.quadros[f - 1][i][0], c.quadros[f][i][1] - c.quadros[f - 1][i][1])
        if (k.lado === 'casa') rapida = Math.max(rapida, d); else lenta = Math.max(lenta, d)
      })
    }
    expect(rapida).toBeGreaterThan(lenta + 0.1)
  })

  it('contra-ataque de avançado rápido contra defesa lento: arrancada', () => {
    let arr = 0
    for (let s = 1; s <= 12; s++) {
      const c = criarRepeticao(evento('contra', 'golo', 0), comAtrib(90, 35), s)!
      if (c.acoes.some((a) => a.tipo === 'arrancada')) arr++
    }
    expect(arr).toBeGreaterThan(6)
    const c = criarRepeticao(evento('contra', 'golo', 0), comAtrib(35, 90), 3)!
    expect(c.acoes.some((a) => a.tipo === 'arrancada')).toBe(false)
  })
})

describe('cartões e lesões no 2D', () => {
  for (const tipo of ['amarelo', 'vermelho', 'lesao'] as const) {
    it(`${tipo}: o jogador está em campo, a cena tem o momento certo e não há saltos`, () => {
      for (let s = 1; s <= 10; s++) {
        const id = escB.titulares[1 + (s % 10)]
        const ev: EventoJogo = { minuto: 30 + s, tipo, lado: 'fora', jogadorId: id, texto: 'x' }
        const c = criarIncidente(ev, { casa: emCampo.casa, fora: { ...emCampo.fora, fora: [id] } }, s)!
        expect(c.incidente).toEqual({ tipo, jogadorId: id, t: c.tFim })
        expect(c.caricas.some((k) => k.id === id)).toBe(true)
        expect(c.duracao).toBeGreaterThan(c.incidente!.t)
        expect(c.acoes.some((a) => a.tipo === (tipo === 'lesao' ? 'lesao' : 'cartao'))).toBe(true)
        for (let f = 1; f < c.quadros.length; f++) for (let i = 0; i < c.caricas.length; i++) {
          expect(Math.hypot(c.quadros[f][i][0] - c.quadros[f - 1][i][0], c.quadros[f][i][1] - c.quadros[f - 1][i][1])).toBeLessThan(1.6)
        }
      }
    })
  }
  it('outros eventos não têm cena', () => {
    expect(criarIncidente({ minuto: 3, tipo: 'substituicao', lado: 'casa', jogadorId: escA.titulares[3], texto: '' }, emCampo, 1)).toBeNull()
  })
})

describe('bolas paradas ensaiadas e marcação no 2D', () => {
  const com = (origem: Lance['origem'], esquema: Lance['esquema'], s: number) => {
    const e = evento(origem, 'golo', 1)
    return criarRepeticao({ ...e, lance: { ...e.lance!, esquema, passadorId: escA.titulares[7] } }, emCampo, s)!
  }
  it('canto curto, à entrada e ao segundo poste; livre cruzado vai à cabeça', () => {
    expect(com('canto', 'curto', 2).acoes.some((a) => a.tipo === 'curto')).toBe(true)
    const ent = com('canto', 'entrada', 2)
    expect(bolaEm(ent, ent.tRemate).x).toBeLessThan(90)
    expect(com('canto', 'area', 2).acoes.some((a) => a.tipo === 'poste2')).toBe(true)
    const lc = com('livre', 'cruzar', 3)
    expect(bolaEm(lc, lc.tRemate).x).toBeGreaterThan(92)
    expect(bolaEm(lc, lc.tRemate).z).toBeGreaterThan(1)
  })
})

describe('variedade dos lances 2D', () => {
  it('ressaltos, recargas, desvios e bolas ao poste aparecem, sem saltos e com o desfecho certo', () => {
    const conta: Record<string, number> = {}
    const assinaturas = new Set<string>()
    let n = 0
    for (const origem of ORIGENS) for (const desfecho of DESFECHOS) for (let s = 1; s <= 40; s++) {
      const corredor = ((s % 3) - 1) as -1 | 0 | 1
      const c = criarRepeticao(evento(origem, desfecho, corredor, s % 2 ? 'casa' : 'fora'), emCampo, s * 7919 + 13)!
      n++
      const tipos = [...new Set(c.acoes.map((a) => a.tipo))].sort()
      for (const t of tipos) conta[t] = (conta[t] ?? 0) + 1
      const fimB = bolaEm(c, c.duracao)
      assinaturas.add(`${origem}/${desfecho}/${tipos.join('+')}/${fimB.x > COMPRIMENTO ? 'linha' : fimB.x > 95 ? 'area' : 'longe'}`)
      const iR = c.caricas.findIndex((k) => k.id === c.rematadorId)
      const pr = caricasEm(c, c.tRemate)[iR], br = bolaEm(c, c.tRemate)
      expect(Math.hypot(pr[0] - br.x, pr[1] - br.y)).toBeLessThan(1.6)
      if (desfecho === 'golo') {
        expect(fimB.x).toBeGreaterThan(COMPRIMENTO)
        expect(fimB.y).toBeGreaterThan(POSTES[0])
        expect(fimB.y).toBeLessThan(POSTES[1])
      }
      for (let k = 1; k < c.quadros.length; k++) {
        if (c.cortes.some((tc) => (k - 1) * c.dt < tc - 1e-6 && k * c.dt >= tc - 1e-6)) continue
        for (let i = 0; i < 22; i++) {
          const salto = Math.hypot(c.quadros[k][i][0] - c.quadros[k - 1][i][0], c.quadros[k][i][1] - c.quadros[k - 1][i][1])
          if (salto >= 1.6) throw new Error(`${origem}/${desfecho} s=${s} salto ${salto.toFixed(2)} ${c.caricas[i].pos} t=${(k * c.dt).toFixed(1)} acoes=${tipos.join(',')}`)
        }
      }
    }
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.VER) console.log('VARIEDADE', n, assinaturas.size, JSON.stringify(conta))
    expect(conta.recarga ?? 0).toBeGreaterThan(n * 0.06)
    expect(conta.desvio ?? 0).toBeGreaterThan(n * 0.03)
    expect(conta.trave ?? 0).toBeGreaterThan(n * 0.02)
    expect(conta.dividida ?? 0).toBeGreaterThan(n * 0.03)
    expect(conta.ressalto ?? 0).toBeGreaterThan(n * 0.01)
    expect(assinaturas.size).toBeGreaterThan(150)
  })
})

describe('minutos de perigo sem remate e cantos ensaiados no 2D', () => {
  const base = { minuto: 30, posturas: { casa: 'equilibrada', fora: 'equilibrada' } as const }
  const TIPOS: Perigo['tipo'][] = ['corte', 'desarme', 'foradejogo', 'gr', 'pressao', 'livre', 'falta']
  const ACAO: Record<Perigo['tipo'], AcaoRep['tipo'][]> = {
    corte: ['corte', 'cabeca'], desarme: ['desarme'], foradejogo: ['foradejogo'], gr: ['agarra'], pressao: ['pressao'], livre: ['livre'], falta: ['falta'],
  }
  it('cada tipo encena a sua ação, continua do minuto anterior e não tem saltos', () => {
    let c = criarAmbiente({ ...base, emCampo, posse: 'casa', semente: 3 })
    let n = 0
    for (let s = 0; s < N_PERIGO; s++) {
      const tipo = TIPOS[s % TIPOS.length]
      const posse: Lado = s % 5 < 3 ? 'casa' : 'fora'
      const at = posse === 'casa' ? escA : escB, df = posse === 'casa' ? escB : escA
      const perigo: Perigo = {
        lado: posse, tipo, atacanteId: at.titulares[9 + (s % 2)], defensorId: tipo === 'gr' ? df.titulares[0] : df.titulares[2 + (s % 3)],
        corredor: ((s % 3) - 1) as -1 | 0 | 1, texto: 't', ...(tipo === 'livre' ? { batedorId: at.titulares[6], esquema: s % 2 ? 'direto' : 'cruzar' } : {}),
      }
      const antes = { ...fimEmCampo(c), posse: c.atacante }
      const nc = criarAmbiente({ ...base, emCampo, minuto: 30 + (s % 40), posse, antes, perigo, semente: 900 + s })
      expect(nc.acoes.some((a) => ACAO[tipo].includes(a.tipo)), `${tipo} s=${s}`).toBe(true)
      for (let f = 1; f < nc.quadros.length; f++) {
        if (nc.cortes.some((tc) => (f - 1) * nc.dt < tc - 1e-6 && f * nc.dt >= tc - 1e-6)) continue
        for (let i = 0; i < 22; i++) {
          const d = Math.hypot(nc.quadros[f][i][0] - nc.quadros[f - 1][i][0], nc.quadros[f][i][1] - nc.quadros[f - 1][i][1])
          if (d >= 1.2) throw new Error(`${tipo} s=${s} salto ${d.toFixed(2)} ${nc.caricas[i].pos}`)
        }
      }
      for (let k = 1; k < nc.bola.length; k++) {
        if (nc.cortes.some((tc) => nc.bola[k - 1].t < tc - 1e-6 && nc.bola[k].t >= tc - 1e-6)) continue
        const d = Math.hypot(nc.bola[k].x - nc.bola[k - 1].x, nc.bola[k].y - nc.bola[k - 1].y)
        if (d >= 4) throw new Error(`${tipo} s=${s} bola salta ${d.toFixed(2)} t=${nc.bola[k].t}`)
      }
      for (const b of nc.bola) { expect(b.x).toBeGreaterThan(-2); expect(b.x).toBeLessThan(COMPRIMENTO + 2) }
      n++
      c = nc
    }
    expect(n).toBe(N_PERIGO)
  })

  it('o canto segue o esquema ensaiado do plano', () => {
    const conta: Record<string, number> = {}
    let c = criarAmbiente({ ...base, emCampo, posse: 'casa', semente: 5 })
    for (let s = 0; s < 90; s++) {
      const esq = (['curto', 'entrada', 'area'] as const)[s % 3]
      const nc = criarAmbiente({ ...base, emCampo, minuto: 40, posse: 'casa', antes: { ...fimEmCampo(c), posse: 'casa' }, canto: 'casa', cantoEsquema: esq, semente: 50 + s })
      for (const a of new Set(nc.acoes.map((a) => a.tipo))) conta[`${esq}:${a}`] = (conta[`${esq}:${a}`] ?? 0) + 1
      for (let k = 1; k < nc.bola.length; k++) {
        if (nc.cortes.some((tc) => nc.bola[k - 1].t < tc - 1e-6 && nc.bola[k].t >= tc - 1e-6)) continue
        const d = Math.hypot(nc.bola[k].x - nc.bola[k - 1].x, nc.bola[k].y - nc.bola[k - 1].y)
        if (d >= 4) throw new Error(`canto ${esq} s=${s} bola salta ${d.toFixed(2)} t=${nc.bola[k].t}`)
      }
      c = nc
    }
    expect(conta['curto:curto']).toBe(30)
    expect(conta['entrada:entrada']).toBe(30)
    expect(conta['area:poste2']).toBe(30)
  })
})
