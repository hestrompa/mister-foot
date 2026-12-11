import { describe, expect, it } from 'vitest'
import { gerarMundo } from './mundo'
import type { MembroStaff } from './staff'
import { garantirStaff } from './staff-ia'
import { conhecimento, faixa, pedirRelatorio, relatoriosRestantes, verAdversarios, viesOlheiro, type JogoComNevoeiro } from './nevoeiro'
import { escalarAuto } from './motor'
import type { Jogo } from './types'

function jogoNovo(semente = 4): JogoComNevoeiro {
  const mundo = gerarMundo(semente)
  garantirStaff(mundo)
  const clubeId = mundo.divisoes[3].clubes[0]
  return { mundo, treinador: 'T', clubeId, criado: '', epoca: { jornada: 1 } as Jogo['epoca'], escalacao: escalarAuto(mundo, clubeId, new Set()) } as JogoComNevoeiro
}

function porOlheiro(jogo: Jogo, nivel: number, id = 900001) {
  const st = (jogo.mundo.clubes[jogo.clubeId] as unknown as { staff?: { membros: MembroStaff[] } })
  st.staff ??= { membros: [] }
  st.staff.membros = st.staff.membros.filter((m) => m.funcao !== 'olheiro')
  if (nivel > 0) st.staff.membros.push({ id, nome: 'O', funcao: 'olheiro', nivel, salario: 1 })
}

const outros = (jogo: Jogo) => Object.values(jogo.mundo.jogadores).filter((j) => j.clubeId !== jogo.clubeId && j.clubeId !== 0 && !j.craque).slice(0, 300)

describe('nevoeiro de informação', () => {
  it('o meu plantel vê-se claro; os outros em intervalos que contêm o valor certo', () => {
    const jogo = jogoNovo()
    porOlheiro(jogo, 0)
    for (const id of jogo.mundo.clubes[jogo.clubeId].plantel) {
      const j = jogo.mundo.jogadores[id]
      expect(faixa(jogo, j, j.forca)).toEqual({ min: j.forca, max: j.forca, centro: j.forca, exato: true })
    }
    for (const j of outros(jogo)) {
      const f = faixa(jogo, j, j.forca)
      expect(f.exato).toBe(false)
      expect(f.min).toBeLessThanOrEqual(j.forca)
      expect(f.max).toBeGreaterThanOrEqual(j.forca)
      expect(faixa(jogo, j, j.forca)).toEqual(f) // estável
    }
  })

  it('um olheiro melhor e os jogos contra eles apertam o intervalo', () => {
    const jogo = jogoNovo()
    const larg = () => { const xs = outros(jogo).map((j) => { const f = faixa(jogo, j, j.forca); return f.max - f.min }); return xs.reduce((a, b) => a + b, 0) / xs.length }
    porOlheiro(jogo, 0); const sem = larg()
    porOlheiro(jogo, 3); const medio = larg()
    porOlheiro(jogo, 5); const bom = larg()
    expect(sem).toBeGreaterThan(medio)
    expect(medio).toBeGreaterThan(bom)
    const j = outros(jogo)[0]
    const antes = conhecimento(jogo, j)
    verAdversarios(jogo, [j.id])
    expect(conhecimento(jogo, j)).toBeGreaterThan(antes)
  })

  it('relatórios: um máximo por jornada e o conhecimento sobe', () => {
    const jogo = jogoNovo()
    porOlheiro(jogo, 1)
    const js = outros(jogo)
    expect(relatoriosRestantes(jogo)).toBe(2)
    const k0 = conhecimento(jogo, js[0])
    expect(pedirRelatorio(jogo, js[0].id).ok).toBe(true)
    expect(conhecimento(jogo, js[0])).toBeGreaterThan(k0)
    expect(pedirRelatorio(jogo, js[1].id).ok).toBe(true)
    expect(pedirRelatorio(jogo, js[2].id).ok).toBe(false)
    jogo.epoca.jornada = 2
    expect(relatoriosRestantes(jogo)).toBe(2)
  })

  it('o viés puxa a estimativa para o seu lado (otimista acima, desconfiado abaixo)', () => {
    const jogo = jogoNovo()
    const media = () => { const js = outros(jogo); return js.reduce((s, j) => s + faixa(jogo, j, j.forca).centro - j.forca, 0) / js.length }
    const vistos: Record<string, number> = {}
    for (let id = 900001; id < 900040 && Object.keys(vistos).length < 4; id++) {
      porOlheiro(jogo, 1, id)
      const v = viesOlheiro(jogo)
      if (!(v in vistos)) vistos[v] = media()
    }
    expect(vistos.otimista).toBeGreaterThan(1)
    expect(vistos.pessimista).toBeLessThan(-1)
    expect(Math.abs(vistos.serio)).toBeLessThan(1)
  })
})
