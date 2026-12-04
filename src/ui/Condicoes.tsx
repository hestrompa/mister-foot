// Árbitro e tempo do jogo: linha curta no jogo ao vivo e cartão na antevisão.
import { dicaCondicoes, FAMA_ARBITRO, NOME_PERFIL, NOME_RELVADO, NOME_TEMPO, type Condicoes, type Tempo } from '../core/condicoes'
import './condicoes.css'

export const ICONE_TEMPO: Record<Tempo, string> = {
  sol: '☀️', nublado: '☁️', chuva: '🌧️', temporal: '⛈️', vento: '💨', calor: '🔥', neve: '❄️', nevoeiro: '🌫️',
}

/** Uma linha: tempo, graus, árbitro e VAR (ou os pedidos de revisão que restam, sem VAR). */
export function LinhaCondicoes({ c, comVar, pedidos }: { c: Condicoes; comVar?: boolean; pedidos?: number }) {
  return (
    <div className="cond-linha" data-testid="condicoes" title={`${NOME_TEMPO[c.tempo]}, ${NOME_RELVADO[c.relvado]}. Árbitro ${c.arbitro.nome}: ${FAMA_ARBITRO[c.arbitro.perfil]}.`}>
      <span>{ICONE_TEMPO[c.tempo]} {NOME_TEMPO[c.tempo]} · {c.graus}°{c.relvado !== 'bom' ? ` · ${NOME_RELVADO[c.relvado].replace('relvado ', '')}` : ''}</span>
      <span className={`cond-arb perfil-${c.arbitro.perfil}`}>🟨 {c.arbitro.nome} ({NOME_PERFIL[c.arbitro.perfil].toLowerCase()})</span>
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
      <h4>Condições do jogo</h4>
      <p><span className="cond-icone">{ICONE_TEMPO[c.tempo]}</span> {NOME_TEMPO[c.tempo]}, {c.graus}°, {NOME_RELVADO[c.relvado]}.</p>
      <p><span className="cond-icone">🟨</span> Árbitro: <b>{c.arbitro.nome}</b>, {FAMA_ARBITRO[c.arbitro.perfil]}.</p>
      {comVar !== undefined && <p data-testid="var-antevisao"><span className="cond-icone">📺</span> {comVar ? 'Jogo com VAR: erros claros corrigidos. Tens 1 pedido de revisão.' : 'Sem VAR: tens 2 pedidos de revisão (um pedido certo não se gasta).'}</p>}
      {dicas.length > 0 && <ul className="cond-dicas">{dicas.map((d) => <li key={d}>{d}</li>)}</ul>}
    </div>
  )
}
