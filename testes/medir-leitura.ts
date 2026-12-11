// Leitura do jogo: a mesma equipa (A) com e sem leitura da IA, contra B com um estilo fixo (e B sem leitura).
// npx tsx testes/medir-leitura.ts [jogos por par]
import { gerarMundo } from '../src/core/mundo'
import { avancarMinuto, iniciarJogo } from '../src/core/motor'
import { escalarIA } from '../src/core/tatica'
import type { Estilo, PlanoJogo } from '../src/core/plano'
import type { Escalacao, Lado, Partida } from '../src/core/partida'

const N = Number(process.argv[2] ?? 60)
const m = gerarMundo(11)
const d1 = m.divisoes[0].clubes
const pares: [number, number][] = []
for (let i = 0; i + 1 < d1.length; i += 2) pares.push([d1[i], d1[i + 1]])
const partidaNova = (casaId: number, foraId: number): Partida => ({ id: `l-${casaId}-${foraId}`, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
  estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] } })
type Var = { estilo?: Estilo; pressao?: boolean; linha?: 'alta' | 'baixa' }
const VARS: Record<string, Var> = { contra: { estilo: 'contra' }, 'pressao+posse': { estilo: 'posse', pressao: true }, direto: { estilo: 'direto' }, 'linha alta': { linha: 'alta' }, misto: {} }
const comVar = (pl: PlanoJogo | undefined, v: Var): PlanoJogo => {
  const out: PlanoJogo = { ...(pl ?? {}), marcacao: v.pressao ? 'pressao' : 'zona' }
  if (v.estilo) out.estilo = v.estilo; else delete out.estilo
  if (v.linha) out.linha = v.linha; else delete out.linha
  return out
}
function jogar(vb: Var, comLeitura: boolean) {
  let pts = 0, jogos = 0, ajustes = 0
  for (const [a0, b0] of pares) for (let k = 0; k < N; k++) {
    const [a, b] = k % 4 < 2 ? [a0, b0] : [b0, a0]
    const casa = k % 2 === 0
    const ea = escalarIA(m, a, b, casa, new Set()), eb = escalarIA(m, b, a, !casa, new Set())
    const eA: Escalacao = { ...ea, postura: 'equilibrada', plano: comVar(ea.plano, {}) }
    const eB: Escalacao = { ...eb, postura: 'equilibrada', plano: comVar(eb.plano, vb) }
    const ladoA: Lado = casa ? 'casa' : 'fora', ladoB: Lado = casa ? 'fora' : 'casa'
    const e = casa ? iniciarJogo(m, partidaNova(a, b), eA, eB, k * 7 + a) : iniciarJogo(m, partidaNova(b, a), eB, eA, k * 7 + a)
    const lx = ((e as unknown as { leituras?: Partial<Record<Lado, string[]>> }).leituras ??= {})
    lx[ladoB] = ['-', '-']
    if (!comLeitura) lx[ladoA] = ['-', '-']
    while (!e.partida.jogada) avancarMinuto(m, e)
    const i = casa ? 0 : 1, p = e.partida
    pts += p.golos[i] > p.golos[1 - i] ? 3 : p.golos[i] === p.golos[1 - i] ? 1 : 0
    jogos++
    ajustes += p.eventos.filter((v) => v.lado === ladoA && v.texto.includes('lê o jogo')).length
  }
  return { pts: pts / jogos, ajustes: ajustes / jogos }
}
for (const [nome, v] of Object.entries(VARS)) {
  const sem = jogar(v, false), com = jogar(v, true)
  console.log(`B ${nome.padEnd(14)} A sem leitura ${sem.pts.toFixed(3)}  com leitura ${com.pts.toFixed(3)} (${(com.pts - sem.pts >= 0 ? '+' : '') + (com.pts - sem.pts).toFixed(3)})  ajustes/jogo ${com.ajustes.toFixed(2)}`)
}
