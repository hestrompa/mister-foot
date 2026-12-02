// Peças das rivalidades vivas: temperatura e últimos encontros (Antevisão do dérbi e História).
import type { Encontro, RivalVivo } from '../core/rivalidade-viva'
import { extremos, nomeCalor } from '../core/rivalidade-viva'
import './rivais.css'

const ep = (ano: number) => `${ano}/${String(ano + 1).slice(2)}`

export function Temperatura({ calor }: { calor: number }) {
  const nivel = calor >= 85 ? 'odio' : calor >= 70 ? 'escaldante' : calor >= 50 ? 'quente' : calor >= 35 ? 'morna' : 'fria'
  return (
    <span className={`temperatura ${nivel}`} title={`Temperatura da rivalidade: ${calor}/100`}>
      <span className="temp-barra"><span style={{ width: `${Math.max(4, Math.min(100, calor))}%` }} /></span>
      <span className="temp-nome">{nomeCalor(calor)}</span>
    </span>
  )
}

function textoEncontro(e: Encontro): string {
  const pen = e.penaltis ? ` (${e.penaltis[0]}-${e.penaltis[1]} g.p.)` : ''
  return `${ep(e.ano)} · ${e.competicao === 'liga' ? 'Liga' : e.ronda} · ${e.casa ? 'casa' : 'fora'} ${e.m}-${e.s}${pen}${e.vermelhos ? ` · ${e.vermelhos} vermelho${e.vermelhos > 1 ? 's' : ''}` : ''}`
}

function letra(e: Encontro): 'V' | 'E' | 'D' {
  if (e.m !== e.s) return e.m > e.s ? 'V' : 'D'
  if (e.penaltis) return e.penaltis[0] > e.penaltis[1] ? 'V' : 'D'
  return 'E'
}

export function UltimosEncontros({ r, n = 5 }: { r: RivalVivo; n?: number }) {
  const ult = r.encontros.slice(-n)
  if (!ult.length) return <span className="dica">sem jogos registados</span>
  return (
    <span className="ultimos-enc">
      {ult.map((e, i) => <span key={i} className={`enc enc-${letra(e)}`} title={textoEncontro(e)}>{e.m}-{e.s}</span>)}
    </span>
  )
}

export function ExtremosRival({ r }: { r: RivalVivo }) {
  const { vitoria, derrota } = extremos(r)
  if (!vitoria && !derrota) return null
  return (
    <span className="extremos-rival">
      {vitoria && <>Maior vitória: {vitoria.m}-{vitoria.s} ({ep(vitoria.ano)}). </>}
      {derrota && <>Pior derrota: {derrota.m}-{derrota.s} ({ep(derrota.ano)}).</>}
    </span>
  )
}
