// Tempo por jornada e tamanho da gravação ao longo de uma época: npx tsx testes/medir-mundo.ts [países, ex. ES,EN,IT,DE,FR]
import { gerarMundo } from '../src/core/mundo'
import { concluirJornada, epocaTerminada, novaEpoca } from '../src/core/epoca'
import { escalarAuto } from '../src/core/motor'
import type { Jogo } from '../src/core/types'
import { desempacotar, gravar } from '../src/jogo/gravar'
const mem: Record<string, string> = {}
;(globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v }, removeItem: (k: string) => { delete mem[k] } }
const paises = (process.argv[2] ?? 'ES,EN,IT,DE,FR').split(',').filter(Boolean)
const mundo = gerarMundo(77, { estrangeiros: paises })
const clubeId = mundo.divisoes[0].clubes[0]
const epoca = novaEpoca(mundo, 1)
const jogo = { mundo, epoca, escalacao: escalarAuto(mundo, clubeId, new Set()), treinador: 'T', clubeId, criado: '' } as Jogo
let n = 0, maior = 0, tg = 0
const t0 = Date.now()
while (!epocaTerminada(epoca)) {
  concluirJornada(mundo, epoca, 1000 + n++)
  const t = Date.now(); gravar(jogo); tg += Date.now() - t
  maior = Math.max(maior, mem['mister-foot:jogo'].length)
}
console.log(`${paises.join(',') || 'PT'}: ${mundo.divisoes.length} divisões, ${Object.keys(mundo.clubes).length} clubes, ${((Date.now() - t0 - tg) / n).toFixed(0)} ms/jornada, gravar ${(tg / n).toFixed(0)} ms, save máx ${(maior / 1e6).toFixed(2)} M caracteres`)
if (process.env.PARTES) {
  const d = JSON.parse(desempacotar(mem['mister-foot:jogo']))
  const L = (x: unknown) => (JSON.stringify(x) ?? '').length
  for (const k of Object.keys(d)) console.log(k, L(d[k]))
  for (const k of Object.keys(d.mundo)) console.log('  mundo.' + k, L(d.mundo[k]))
  for (const k of Object.keys(d.epoca)) console.log('  epoca.' + k, L(d.epoca[k]))
  const ext = d.epoca.calendario.map((c: unknown) => L(c)); console.log('  cal por div', ext.join(' '))
  console.log('  partida ex', JSON.stringify(d.epoca.calendario[10][3][0]))
}
