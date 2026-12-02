// Desafios de carreira (separador Carreira): aceitar, ver o progresso e os já cumpridos.
import type { Jogo } from '../core/types'
import { aceitarDesafio, defDesafio, desistirDesafio, DESAFIOS, estadoDesafios, MAX_ATIVOS, motivoNaoAceitar } from '../core/desafios'
import './desafios.css'

const ep = (ano: number) => `${ano}/${String(ano + 1).slice(2)}`

export function Desafios({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const st = estadoDesafios(jogo)
  const livres = DESAFIOS.filter((d) => !st.ativos.some((a) => a.id === d.id))
  return (
    <section className="cartao ds-sec" aria-label="Desafios de carreira" data-testid="desafios">
      <h3 className="sub-tit">Desafios de carreira · {st.ativos.length}/{MAX_ATIVOS} aceites</h3>
      {st.ativos.length > 0 && (
        <div className="ds-lista">
          {st.ativos.map((a) => {
            const def = defDesafio(a.id)
            const p = def.progresso(jogo, a)
            const pct = Math.max(0, Math.min(100, Math.round((100 * p.atual) / p.alvo)))
            return (
              <div key={a.id} className="cartao ds-ativo">
                <div className="ds-topo"><b>{def.nome}</b><button className="botao fantasma pequeno" onClick={() => { desistirDesafio(jogo, a.id); atualizar(jogo) }}>Desistir</button></div>
                <span className="nota">{def.texto}</span>
                {p.alvo > 1 && <span className="ds-barra" aria-label={`${pct}%`}><span style={{ width: `${pct}%` }} /></span>}
                <span className="ds-prog">{p.texto}{def.doClube ? ` · no ${jogo.mundo.clubes[a.clubeId]?.nome ?? '?'}` : ''} · desde {ep(a.desde)}</span>
              </div>
            )
          })}
        </div>
      )}
      {livres.length > 0 && (
        <div className="ds-lista">
          {livres.map((d) => {
            const motivo = motivoNaoAceitar(jogo, d.id)
            return (
              <div key={d.id} className="cartao ds-livre">
                <b>{d.nome}</b>
                <span className="nota">{d.texto}</span>
                {motivo ? <span className="nota ds-nao">{motivo}</span>
                  : <button className="botao pequeno" onClick={() => { aceitarDesafio(jogo, d.id); atualizar(jogo) }}>Aceitar desafio</button>}
              </div>
            )
          })}
        </div>
      )}
      {st.feitos.length > 0 && (
        <>
          <h4 className="ds-sub">Cumpridos</h4>
          <ul className="ds-feitos">
            {[...st.feitos].reverse().map((f, k) => <li key={k}>🏅 <b>{defDesafio(f.id).nome}</b> no {f.clube} ({ep(f.ano)})</li>)}
          </ul>
        </>
      )}
    </section>
  )
}
