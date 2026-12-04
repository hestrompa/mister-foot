// Árbitro e tempo do jogo: linha curta no jogo ao vivo e cartão na antevisão.
import { dicaCondicoes, FAMA_ARBITRO, NOME_RELVADO, NOME_TEMPO, type Condicoes, type Tempo } from '../core/condicoes'
import './condicoes.css'

export const ICONE_TEMPO: Record<Tempo, string> = {
  sol: '☀️', nublado: '☁️', chuva: '🌧️', temporal: '⛈️', vento: '💨', calor: '🔥', neve: '❄️', nevoeiro: '🌫️',
}

const CURTO_PERFIL = { equilibrado: 'equilibrado', rigoroso: 'rigoroso', permissivo: 'permissivo', caseiro: 'caseiro', penaltis: 'vê penáltis' } as const

/** Uma linha: tempo, graus e árbitro. */
export function LinhaCondicoes({ c }: { c: Condicoes }) {
  return (
    <div className="cond-linha" data-testid="condicoes" title={`${NOME_TEMPO[c.tempo]}, ${NOME_RELVADO[c.relvado]}. Árbitro ${c.arbitro.nome}: ${FAMA_ARBITRO[c.arbitro.perfil]}.`}>
      <span>{ICONE_TEMPO[c.tempo]} {NOME_TEMPO[c.tempo]} · {c.graus}°{c.relvado !== 'bom' ? ` · ${NOME_RELVADO[c.relvado].replace('relvado ', '')}` : ''}</span>
      <span className={`cond-arb perfil-${c.arbitro.perfil}`}>🟨 {c.arbitro.nome} ({CURTO_PERFIL[c.arbitro.perfil]})</span>
    </div>
  )
}

/** Cartão da antevisão: o árbitro, o tempo, o relvado e o que isso muda. */
export function CartaoCondicoes({ c }: { c: Condicoes }) {
  const dicas = dicaCondicoes(c)
  return (
    <div className="cond-cartao" data-testid="condicoes-antevisao">
      <h4>Condições do jogo</h4>
      <p><span className="cond-icone">{ICONE_TEMPO[c.tempo]}</span> {NOME_TEMPO[c.tempo]}, {c.graus}°, {NOME_RELVADO[c.relvado]}.</p>
      <p><span className="cond-icone">🟨</span> Árbitro: <b>{c.arbitro.nome}</b>, {FAMA_ARBITRO[c.arbitro.perfil]}.</p>
      {dicas.length > 0 && <ul className="cond-dicas">{dicas.map((d) => <li key={d}>{d}</li>)}</ul>}
    </div>
  )
}
