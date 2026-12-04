// Mede a linha defensiva e as faltas táticas: npx tsx testes/medir-linha.ts [jogos por par]
// O clube A muda só a linha (o resto é o plano da IA) contra o B com o plano da IA. Separa os jogos em que
// os avançados de B são mais rápidos do que os defesas de A (a linha alta deve sofrer aí) dos outros.
import { gerarMundo } from '../src/core/mundo'
import { simularJogo } from '../src/core/motor'
import { escalarIA } from '../src/core/tatica'
import { mediaAtributo, porPosicao, type PlanoJogo } from '../src/core/plano'
import type { Escalacao, Partida } from '../src/core/partida'

const N = Number(process.argv[2] ?? 200)
const nova = (casaId: number, foraId: number): Partida => ({ id: `l-${casaId}-${foraId}`, competicao: 'liga', divisao: 1, jornada: 1, casaId, foraId, golos: [0, 0], eventos: [], jogada: false,
  estat: { posse: [50, 50], remates: [0, 0], rematesBaliza: [0, 0], cantos: [0, 0], amarelos: [0, 0], vermelhos: [0, 0] } })
const VARS: Record<string, (p: PlanoJogo | undefined) => PlanoJogo> = {
  'linha baixa': (p) => ({ ...p, linha: 'baixa', faltaTatica: false }),
  'linha média': (p) => ({ ...p, linha: 'media', faltaTatica: false }),
  'linha alta': (p) => ({ ...p, linha: 'alta', faltaTatica: false }),
  'média + f. tática': (p) => ({ ...p, linha: 'media', faltaTatica: true }),
  'alta + f. tática': (p) => ({ ...p, linha: 'alta', faltaTatica: true }),
}
const m = gerarMundo(11)
const d1 = m.divisoes[0].clubes
const pares: [number, number][] = []
for (let i = 0; i < d1.length; i++) for (let k = 1; k <= 2; k++) pares.push([d1[i], d1[(i + k) % d1.length]])
for (const [nome, v] of Object.entries(VARS)) {
  const acc = { rap: [0, 0, 0, 0, 0, 0], len: [0, 0, 0, 0, 0, 0] } // pts, gm, gs, jogos, amarelos, foras sofridos
  for (const [a, b] of pares) {
    const ea0 = escalarIA(m, a, b, true, new Set()), eb0 = escalarIA(m, b, a, false, new Set())
    const rapidos = mediaAtributo(porPosicao(m, eb0.titulares, 'AV'), 'vel') > mediaAtributo(porPosicao(m, ea0.titulares, 'DEF'), 'vel') + 2
    const k = rapidos ? acc.rap : acc.len
    for (let s = 0; s < N; s++) {
      const casa = s % 2 === 0
      const ea = escalarIA(m, a, b, casa, new Set()), eb = escalarIA(m, b, a, !casa, new Set())
      const eA: Escalacao = { ...ea, postura: 'equilibrada', plano: v(ea.plano) }
      const p = casa ? simularJogo(m, nova(a, b), eA, eb, s * 7 + a) : simularJogo(m, nova(b, a), eb, eA, s * 7 + a)
      const i = casa ? 0 : 1
      k[0] += p.golos[i] > p.golos[1 - i] ? 3 : p.golos[i] === p.golos[1 - i] ? 1 : 0
      k[1] += p.golos[i]; k[2] += p.golos[1 - i]; k[3]++
      k[4] += p.estat.amarelos[i]; k[5] += p.estat.foras?.[1 - i] ?? 0
    }
  }
  const f = (k: number[]) => `pts ${(k[0] / k[3]).toFixed(3)} golos ${(k[1] / k[3]).toFixed(2)}-${(k[2] / k[3]).toFixed(2)} amarelos ${(k[4] / k[3]).toFixed(2)} foras deles ${(k[5] / k[3]).toFixed(2)} (${k[3]} jogos)`
  console.log(`${nome.padEnd(18)} | lentos: ${f(acc.len)} | rápidos: ${f(acc.rap)}`)
}
