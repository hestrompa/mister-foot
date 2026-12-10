// Quadro de eliminatórias (taça, Europa, torneios de seleções): colunas ligadas da ronda mais cedo até à final.
import type { ReactNode } from 'react'
import { Icone } from './IconesProvas'
import './quadro.css'

export type IdLado = number | string

export interface LadoQuadro { id: IdLado; nome: ReactNode; golos?: string }

export interface Eliminatoria {
  chave: string
  a?: LadoQuadro
  b?: LadoQuadro
  vencedor?: IdLado
  /** Texto pequeno por baixo (ex.: "a.p.", "4-3 g.p.", "1.ª mão 2-1"). */
  nota?: string
}

export interface ColunaQuadro { titulo: string; elims: Eliminatoria[] }

/**
 * Ordena cada coluna para que as duas eliminatórias que dão um lugar na seguinte fiquem juntas,
 * e completa com lugares vazios (sorteios ainda por fazer).
 */
export function alinharQuadro(colunas: ColunaQuadro[]): ColunaQuadro[] {
  const n = colunas.length
  const out = colunas.map((c) => ({ ...c, elims: [...c.elims] }))
  for (let i = n - 1; i >= 0; i--) {
    const total = 2 ** (n - 1 - i)
    if (i < n - 1) {
      const seg = out[i + 1].elims
      const resto = [...out[i].elims]
      const tira = (id?: IdLado) => {
        if (id == null) return undefined
        const k = resto.findIndex((e) => e.a?.id === id || e.b?.id === id)
        return k >= 0 ? resto.splice(k, 1)[0] : undefined
      }
      const ord: (Eliminatoria | undefined)[] = []
      seg.forEach((e, j) => { ord[2 * j] = tira(e.a?.id); ord[2 * j + 1] = tira(e.b?.id) })
      for (let k = 0; k < total && resto.length; k++) if (!ord[k]) ord[k] = resto.shift()
      out[i].elims = Array.from({ length: total }, (_, k) => ord[k] ?? { chave: `vazio-${i}-${k}` })
    } else {
      out[i].elims = Array.from({ length: total }, (_, k) => out[i].elims[k] ?? { chave: `vazio-${i}-${k}` })
    }
  }
  return out
}

function Linha({ l, e, meu }: { l?: LadoQuadro; e: Eliminatoria; meu?: IdLado }) {
  if (!l) return <div className="qd-lado vazio"><span className="qd-nome">Por sortear</span></div>
  const estado = e.vencedor == null ? '' : e.vencedor === l.id ? 'ganha' : 'perde'
  return (
    <div className={`qd-lado ${estado} ${l.id === meu ? 'meu' : ''}`}>
      <span className="qd-nome">{l.nome}</span>
      <span className="qd-golos">{l.golos ?? ''}</span>
    </div>
  )
}

/** Quadro em colunas. `campeao` mostra o vencedor à direita da final. */
export function Quadro({ colunas, meu, campeao, rotulo }: { colunas: ColunaQuadro[]; meu?: IdLado; campeao?: ReactNode; rotulo: string }) {
  const cols = alinharQuadro(colunas)
  return (
    <div className="qd-rolo" role="region" aria-label={rotulo} tabIndex={0}>
      <div className="quadro" style={{ gridTemplateColumns: `repeat(${cols.length + (campeao ? 1 : 0)}, minmax(var(--qd-col), var(--qd-max)))` }}>
        {cols.map((c, i) => (
          <div key={c.titulo} className={`qd-col ${i === cols.length - 1 ? 'ultima' : ''} ${i === 0 ? 'primeira' : ''}`}>
            <div className="qd-tit">{c.titulo}</div>
            <div className="qd-pares">
              {Array.from({ length: Math.max(1, c.elims.length / 2) }, (_, p) => (
                <div key={p} className={`qd-par ${c.elims.length === 1 ? 'so' : ''}`}>
                  {c.elims.slice(p * 2, p * 2 + 2).map((e) => (
                    <div key={e.chave} className={`qd-elim ${e.a || e.b ? '' : 'vazia'} ${meu != null && (e.a?.id === meu || e.b?.id === meu) ? 'tem-meu' : ''}`}>
                      <Linha l={e.a} e={e} meu={meu} />
                      <Linha l={e.b} e={e} meu={meu} />
                      {e.nota && <div className="qd-nota">{e.nota}</div>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
        {campeao && (
          <div className="qd-col qd-campeao">
            <div className="qd-tit">Vencedor</div>
            <div className="qd-pares"><div className="qd-par so"><div className="qd-trofeu"><Icone nome="taca" />{campeao}</div></div></div>
          </div>
        )}
      </div>
    </div>
  )
}
