// Campeões e percurso de Portugal em N torneios: npx tsx testes/medir-torneios.ts [N] (EST=1 com os 5 campeonatos)
import { gerarMundo } from '../src/core/mundo'
import { novaEpoca } from '../src/core/epoca'
import { escalarAuto } from '../src/core/motor'
import { jogarTorneio, torneioAtual } from '../src/core/torneios'
const N = Number(process.argv[2] ?? 30)
const camp: Record<string, number> = {}, pt: Record<string, number> = {}
let golos = 0, jogos = 0
for (let s = 1; s <= N; s++) {
  for (const ano of [2027, 2029]) {
    const mundo = gerarMundo(s * 7, { estrangeiros: !!process.env.EST })
    mundo.epoca = ano
    const clubeId = mundo.divisoes[0].clubes[0]
    const jogo: any = { mundo, epoca: novaEpoca(mundo, s), escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' }
    jogarTorneio(jogo)
    const t = torneioAtual(jogo)!
    camp[`${t.tipo[0]}:${t.campeao}`] = (camp[`${t.tipo[0]}:${t.campeao}`] ?? 0) + 1
    pt[t.fase.PT] = (pt[t.fase.PT] ?? 0) + 1
    for (const x of t.jogos) { golos += x.golos[0] + x.golos[1]; jogos++ }
  }
}
console.log('campeões', Object.entries(camp).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '))
console.log('Portugal', pt, 'golos/jogo', (golos / jogos).toFixed(2))
