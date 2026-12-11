// "Porque perdemos?": a explicação do resultado no resumo de qualquer jogo meu (liga, taça, Supertaça, Europa).
import { useState } from 'react'
import type { AnaliseJogo as Analise } from '../core/analise'
import type { PlanoJogo } from '../core/plano'
import './analise.css'

const virg = (v: number) => v.toFixed(1).replace('.', ',')

function Barra({ t, a, b, fmt = String }: { t: string; a: number; b: number; fmt?: (v: number) => string }) {
  const tot = a + b || 1
  return (
    <div className="an-num">
      <div className="an-num-t"><b>{fmt(a)}</b><span>{t}</span><b>{fmt(b)}</b></div>
      <div className="an-barra"><i style={{ width: `${(100 * a) / tot}%` }} /></div>
    </div>
  )
}

/**
 * `aplicar` muda o plano do próximo jogo (sem ele, a sugestão aparece só em texto).
 * `porque` é a linha antiga do motor (fica como subtítulo).
 */
export function AnaliseJogo({ analise, porque, plano, aplicar }: { analise: Analise | null | undefined; porque?: string; plano?: PlanoJogo; aplicar?: (p: PlanoJogo) => void }) {
  const [feito, setFeito] = useState(false)
  if (!analise) return porque ? <p className="porque">{porque}</p> : null
  const { numeros: n, sugestao: s } = analise
  return (
    <section className={`analise-jogo an-${analise.resultado}`} aria-label={analise.titulo}>
      <h3 className="an-tit">{analise.titulo}</h3>
      {porque && <p className="porque">{porque}</p>}
      <div className="an-nums">
        <Barra t="Posse" a={n.posse[0]} b={n.posse[1]} fmt={(v) => `${v}%`} />
        <Barra t="Golos esperados" a={n.xg[0]} b={n.xg[1]} fmt={virg} />
        <Barra t="Remates" a={n.remates[0]} b={n.remates[1]} />
        {n.energia && <Barra t="Pernas no fim" a={n.energia[0]} b={n.energia[1]} fmt={(v) => `${v}%`} />}
      </div>
      <ul className="an-causas">
        {analise.causas.map((c, i) => (
          <li key={i} className={c.bom ? 'bom' : 'mau'}><span className="an-sinal" aria-label={c.bom ? 'a favor' : 'contra'}>{c.bom ? '+' : '−'}</span>{c.texto}</li>
        ))}
      </ul>
      {s && (
        <div className="an-sugestao">
          <span className="an-sug-t">Para o próximo jogo</span>
          <p>{s.texto}</p>
          {s.aplicar && s.rotulo && aplicar && (
            <button className={`botao ${feito ? 'aplicado' : ''}`} disabled={feito} onClick={() => { aplicar(s.aplicar!(plano)); setFeito(true) }}>
              {feito ? 'Feito: fica no plano de jogo' : s.rotulo}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
