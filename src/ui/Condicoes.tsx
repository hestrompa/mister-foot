// Árbitro e tempo do jogo: linha curta no jogo ao vivo e cartão na antevisão.
import { dicaCondicoes, FAMA_ARBITRO, NOME_PERFIL, NOME_RELVADO, NOME_TEMPO, type Condicoes, type Tempo } from '../core/condicoes'
import { Icone, ICONE_TEMPO_SVG } from './IconesJogo'
import './condicoes.css'

/** Ícone SVG do tempo (sem emojis: veem-se iguais em todos os sistemas). */
export function IconeTempo({ t, className }: { t: Tempo; className?: string }) {
  return <Icone nome={ICONE_TEMPO_SVG[t]} className={`cond-ico-tempo tempo-${t} ${className ?? ''}`} />
}

/** Uma linha: tempo, graus, árbitro e VAR (ou os pedidos de revisão que restam, sem VAR). */
export function LinhaCondicoes({ c, comVar, pedidos }: { c: Condicoes; comVar?: boolean; pedidos?: number }) {
  return (
    <div className="cond-linha" data-testid="condicoes" title={`${NOME_TEMPO[c.tempo]}, ${NOME_RELVADO[c.relvado]}. Árbitro ${c.arbitro.nome}: ${FAMA_ARBITRO[c.arbitro.perfil]}.`}>
      <span className="cond-item"><IconeTempo t={c.tempo} className="pjic-s" /> {NOME_TEMPO[c.tempo]} · {c.graus}°{c.relvado !== 'bom' ? ` · ${NOME_RELVADO[c.relvado].replace('relvado ', '')}` : ''}</span>
      <span className={`cond-item cond-arb perfil-${c.arbitro.perfil}`}><Icone nome="cartao" className="pjic-s" /> {c.arbitro.nome} ({NOME_PERFIL[c.arbitro.perfil].toLowerCase()})</span>
      {comVar !== undefined && (
        <span className="cond-var" data-testid="var-linha" title={comVar ? 'Jogo com VAR: os erros claros são corrigidos. Tens 1 pedido de revisão (um pedido certo não se gasta).' : 'Jogo sem VAR: tens pedidos de revisão para os lances que contam (um pedido certo não se gasta).'}>
          {comVar ? 'VAR' : 'Sem VAR'}{pedidos !== undefined ? ` · ${pedidos} ${pedidos === 1 ? 'pedido' : 'pedidos'}` : ''}
        </span>
      )}
    </div>
  )
}

/** Cartão da antevisão: o árbitro, o tempo, o relvado e o que isso muda. */
export function CartaoCondicoes({ c, comVar }: { c: Condicoes; comVar?: boolean }) {
  const dicas = dicaCondicoes(c)
  return (
    <div className="cond-cartao" data-testid="condicoes-antevisao">
      <h4 className="cond-tit">Condições do jogo</h4>
      <div className="cond-grelha">
        <div className="cond-bloco">
          <IconeTempo t={c.tempo} className="pjic-l" />
          <div><b>{NOME_TEMPO[c.tempo]}, {c.graus}°</b><span>{NOME_RELVADO[c.relvado]}</span></div>
        </div>
        <div className={`cond-bloco perfil-${c.arbitro.perfil}`}>
          <Icone nome="cartao" className="pjic-l" />
          <div><span className="cond-rot">Árbitro: <b>{c.arbitro.nome}</b></span><span>{FAMA_ARBITRO[c.arbitro.perfil]}</span></div>
        </div>
        {comVar !== undefined && (
          <div className={`cond-bloco ${comVar ? 'com-var' : ''}`} data-testid="var-antevisao">
            <Icone nome="ecra" className="pjic-l" />
            <div><b>{comVar ? 'Jogo com VAR' : 'Sem VAR'}</b><span>{comVar ? 'Erros claros corrigidos. Tens 1 pedido de revisão.' : 'Tens 2 pedidos de revisão (um pedido certo não se gasta).'}</span></div>
          </div>
        )}
      </div>
      {dicas.length > 0 && <ul className="cond-dicas">{dicas.map((d) => <li key={d}>{d}</li>)}</ul>}
    </div>
  )
}
