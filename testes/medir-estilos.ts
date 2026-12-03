// Mede os estilos de jogo: npx tsx testes/medir-estilos.ts [jogos por par] [matriz]
// 1) Cada estilo (do clube A) contra o B com o plano da IA sem estilo: pontos, golos, posse, remates, passes, contra-ataques.
// 2) Com "matriz": estilo contra estilo (e pressão alta), média dos dois lados.
import { gerarMundo } from '../src/core/mundo'
import { simularJogo } from '../src/core/motor'
import { escalarIA } from '../src/core/tatica'
import type { Estilo, PlanoJogo } from '../src/core/plano'
import type { Escalacao, Partida } from '../src/core/partida'

const N = Number(process.argv[2] ?? 150)
const MATRIZ = process.argv.includes('matriz')
function partidaNova(casaId: number, foraId: number): Partida {
  return { id: `t-${casaId}-${foraId}`, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
    estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] } }
}
type Var = { estilo?: Estilo; pressao?: boolean }
const VARS: Record<string, Var> = {
  misto: {}, posse: { estilo: 'posse' }, direto: { estilo: 'direto' }, contra: { estilo: 'contra' }, pressao: { pressao: true },
  'posse+pressao': { estilo: 'posse', pressao: true }, 'direto+pressao': { estilo: 'direto', pressao: true },
}
const comVar = (pl: PlanoJogo | undefined, v: Var): PlanoJogo => {
  const out: PlanoJogo = { ...(pl ?? {}), marcacao: v.pressao ? 'pressao' : (pl?.marcacao === 'pressao' ? 'zona' : pl?.marcacao) }
  if (v.estilo) out.estilo = v.estilo; else delete out.estilo
  return out
}
const m = gerarMundo(11)
const d1 = m.divisoes[0].clubes
const pares: [number, number][] = []
for (let i = 0; i + 1 < d1.length; i += 2) pares.push([d1[i], d1[i + 1]])

interface Soma { pts: number; gm: number; gs: number; posse: number; rem: number; remS: number; pas: number; ct: number; cab: number; gPosse: number; gCont: number; gDir: number; jogos: number; zero: number }
const nova = (): Soma => ({ pts: 0, gm: 0, gs: 0, posse: 0, rem: 0, remS: 0, pas: 0, ct: 0, cab: 0, gPosse: 0, gCont: 0, gDir: 0, jogos: 0, zero: 0 })
function jogar(va: Var, vb: Var, s: Soma) {
  for (const [a0, b0] of pares) for (let k = 0; k < N; k++) {
    const [a, b] = k % 4 < 2 ? [a0, b0] : [b0, a0]
    const casa = k % 2 === 0
    const ea = escalarIA(m, a, b, casa, new Set()), eb = escalarIA(m, b, a, !casa, new Set())
    const eA: Escalacao = { ...ea, postura: 'equilibrada', plano: comVar(ea.plano, va) }
    const eB: Escalacao = { ...eb, postura: 'equilibrada', plano: comVar(eb.plano, vb) }
    const p = casa ? simularJogo(m, partidaNova(a, b), eA, eB, k * 7 + a) : simularJogo(m, partidaNova(b, a), eB, eA, k * 7 + a)
    const i = casa ? 0 : 1, lado = casa ? 'casa' : 'fora'
    s.pts += p.golos[i] > p.golos[1 - i] ? 3 : p.golos[i] === p.golos[1 - i] ? 1 : 0
    s.gm += p.golos[i]; s.gs += p.golos[1 - i]; s.jogos++
    if (p.golos[0] + p.golos[1] === 0) s.zero++
    s.posse += p.estat.posse[i]; s.rem += p.estat.remates[i]; s.remS += p.estat.remates[1 - i]
    s.pas += p.estat.passes?.[i] ?? 0; s.ct += p.estat.contras?.[i] ?? 0
    for (const e of p.eventos) if (e.tipo === 'golo' && e.lado === lado) {
      if (e.lance?.estilo === 'posse') s.gPosse++
      if (e.lance?.origem === 'contra') s.gCont++
      if (e.lance?.estilo === 'direto') s.gDir++
    }
  }
}
const f = (v: number, d = 2) => v.toFixed(d)
if (!MATRIZ) {
  console.log('estilo (A) contra B sem estilo — pts golos(m-s) posse remates(m-s) passes contra-rem | golos: posse/contra/cabeça-direto')
  for (const [nome, v] of Object.entries(VARS)) {
    const s = nova(); jogar(v, {}, s); const n = s.jogos
    console.log(`${nome.padEnd(15)} pts ${f(s.pts / n, 3)}  golos ${f(s.gm / n)}-${f(s.gs / n)}  posse ${f(s.posse / n, 1)}%  remates ${f(s.rem / n, 1)}-${f(s.remS / n, 1)}  passes ${f(s.pas / n, 0)}  contra ${f(s.ct / n, 2)} | ${f(s.gPosse / n)}/${f(s.gCont / n)}/${f(s.gDir / n)}`)
  }
} else {
  const nomes = Object.keys(VARS).slice(0, 5)
  console.log('pts de linha contra coluna (golos totais por jogo, % 0-0)')
  console.log(''.padEnd(10) + nomes.map((x) => x.padEnd(19)).join(''))
  for (const x of nomes) {
    let linha = x.padEnd(10)
    for (const y of nomes) { const s = nova(); jogar(VARS[x], VARS[y], s); const n = s.jogos; linha += `${f(s.pts / n)} (${f((s.gm + s.gs) / n, 1)}, ${f(100 * s.zero / n, 0)}%)`.padEnd(19) }
    console.log(linha)
  }
}
