// Laboratório da repetição 3D: abre uma repetição (escolhida pelo URL) com o componente do jogo.
// Servir com `npx vite --port 5174` na raiz e abrir /testes/rep3d/?origem=jogada&desfecho=golo&s=3
// Usado por testes/rep3d.mjs (compara as posições 2D e 3D no mesmo instante).
import { createRoot } from 'react-dom/client'
import '../../src/index.css'
import { gerarMundo } from '../../src/core/mundo'
import { escalarAuto } from '../../src/core/motor'
import { criarRepeticao, type EmCampoRep } from '../../src/core/repeticao'
import type { EventoJogo, Lado, Lance } from '../../src/core/partida'
import { coresJogo, Repeticao2D } from '../../src/ui/Repeticao2D'
import Repeticao3D from '../../src/ui/Repeticao3D'

const q = new URLSearchParams(location.search)
const m = gerarMundo(11)
const [a, b] = m.divisoes[0].clubes
const NADA = new Set<number>()
const escA = escalarAuto(m, a, NADA, '4-3-3'), escB = escalarAuto(m, b, NADA, '4-4-2')
const emCampo: Record<Lado, EmCampoRep> = { casa: { escalacao: escA, fora: [] }, fora: { escalacao: escB, fora: [] } }
const lado = (q.get('lado') ?? 'casa') as Lado
const at = lado === 'casa' ? escA : escB, df = lado === 'casa' ? escB : escA
const origem = (q.get('origem') ?? 'jogada') as Lance['origem']
const desfecho = (q.get('desfecho') ?? 'golo') as Lance['desfecho']
const lance: Lance = {
  origem, desfecho, corredor: Number(q.get('corredor') ?? 0) as -1 | 0 | 1, rematadorId: at.titulares[10],
  ...(origem === 'penalti' || origem === 'livre' ? {} : { passadorId: at.titulares[7] }),
  defensorId: df.titulares[2], guardaRedesId: df.titulares[0],
}
const ev: EventoJogo = { minuto: Number(q.get('min') ?? 33), tipo: desfecho === 'golo' ? 'golo' : 'oportunidade', lado, jogadorId: lance.rematadorId, lance, texto: 'Lance de teste' }
const cena = criarRepeticao(ev, emCampo, Number(q.get('s') ?? 3))!
;(window as unknown as { __repDebug: boolean; __cena: unknown }).__repDebug = true
;(window as unknown as { __cena: unknown }).__cena = cena
// ?t=4.2: só o 3D, parado nesse instante (para ver poses); ?angulo=1 para a vista de trás da baliza.
const tFixo = q.get('t')
const relogio = { current: { t: Number(tFixo ?? 0), angulo: q.get('angulo') === '1', var: false } }
;(window as unknown as { __tempos: unknown }).__tempos = { tRemate: cena.tRemate, tFim: cena.tFim, duracao: cena.duracao, acoes: cena.acoes.map((x) => [x.tipo, x.t]) }
createRoot(document.getElementById('raiz')!).render(tFixo != null ? (
  <div style={{ width: '100vw', height: '100vh' }}><div className="rep-tela" style={{ height: '100%' }}>
    <Repeticao3D cena={cena} casa={m.clubes[a]} fora={m.clubes[b]} cores={coresJogo(m.clubes[a], m.clubes[b])} relogio={relogio} />
  </div></div>
) : (
  <div style={{ padding: 8 }}>
    <Repeticao2D cena={cena} mundo={m} casa={m.clubes[a]} fora={m.clubes[b]} fim={() => {}} autoFim={false} velocidade={Number(q.get('vel') ?? 1)} />
  </div>
))
