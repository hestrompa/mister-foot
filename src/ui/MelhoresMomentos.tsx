// Resumo do jogo: os melhores momentos em caricas, seguidos ou um a um.
import { useState } from 'react'
import type { Mundo } from '../core/types'
import type { Partida } from '../core/partida'
import type { CenaRepeticao } from '../core/repeticao'
import { melhoresMomentos, rotuloMomento } from '../core/momentos'
import { condicoesDe } from '../core/condicoes'
import { Repeticao2D } from './Repeticao2D'
import { Icone } from './IconesVivo'

export function MelhoresMomentos({ mundo, p, cenas }: { mundo: Mundo; p: Partida; cenas: CenaRepeticao[] }) {
  const momentos = melhoresMomentos(cenas)
  /** Índice do momento a passar e se é o resumo seguido (passa ao seguinte sozinho). */
  const [ver, setVer] = useState<{ i: number; seguido: boolean } | null>(null)
  if (!momentos.length) return null
  const nome = (id: number) => mundo.jogadores[id]?.curto ?? '?'
  const c = ver ? momentos[ver.i] : null
  const ultimo = ver != null && ver.i >= momentos.length - 1
  return (
    <div className="momentos" data-testid="momentos">
      <div className="momentos-cab">
        <h3 className="sub-tit"><Icone n="filme" />Melhores momentos</h3>
        <button className={`botao com-ico ${ver?.seguido ? 'ativo' : 'principal'}`} data-testid="ver-resumo"
          onClick={() => setVer(ver?.seguido ? null : { i: 0, seguido: true })}>
          <Icone n={ver?.seguido ? 'pausa' : 'filme'} />{ver?.seguido ? 'Parar o resumo' : `Ver o resumo (${momentos.length} ${momentos.length === 1 ? 'lance' : 'lances'})`}
        </button>
      </div>
      <div className="rep-lista">
        {momentos.map((m, i) => (
          <button key={i} className={`botao com-ico mom ${m.incidente ? 'mom-inc' : ''} ${ver?.i === i ? 'ativo' : ''} ${m.desfecho === 'golo' && !m.incidente ? 'mom-golo' : ''}`}
            onClick={() => setVer({ i, seguido: false })}>
            <Icone n={m.incidente ? 'cartao' : m.desfecho === 'golo' ? 'bola' : 'alvo'} />{rotuloMomento(m, nome)}
          </button>
        ))}
      </div>
      {c && ver && (
        <Repeticao2D key={`${ver.i}-${c.minuto}-${c.rematadorId}`} cena={c} mundo={mundo} casa={mundo.clubes[p.casaId]} fora={mundo.clubes[p.foraId]}
          tempo={condicoesDe(p, mundo).tempo} cond={condicoesDe(p, mundo)}
          etiqueta={ver.seguido ? `Resumo ${ver.i + 1}/${momentos.length}` : undefined}
          autoFim={ver.seguido} rotuloFim={ver.seguido && !ultimo ? 'Seguinte' : 'Fechar'}
          fim={() => setVer(ver.seguido && !ultimo ? { i: ver.i + 1, seguido: true } : null)} />
      )}
    </div>
  )
}
