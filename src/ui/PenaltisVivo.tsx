// Desempate por penáltis mostrado remate a remate (taça, Supertaça e Europa), antes do resumo do jogo.
// O motor já decidiu a série (partida.serie); aqui só se revela devagar, com o marcador a evoluir.
import { useEffect, useState } from 'react'
import type { Mundo } from '../core/types'
import type { Partida } from '../core/partida'
import { Emblema } from './Emblema'
import { Icone } from './IconesProvas'
import './taca.css'

const MS_REMATE = 1300

export function PenaltisVivo({ mundo, p, cab, fim }: { mundo: Mundo; p: Partida; cab: string; fim: () => void }) {
  const serie = p.serie ?? []
  const [n, setN] = useState(0)
  const acabou = n >= serie.length
  useEffect(() => {
    if (acabou) return
    const h = setTimeout(() => setN((x) => x + 1), n === 0 ? 900 : MS_REMATE)
    return () => clearTimeout(h)
  }, [n, acabou])
  const vistos = serie.slice(0, n)
  const golos = [0, 1].map((l) => vistos.filter((x) => x[0] === l && x[2]).length)
  const ultimo = vistos[vistos.length - 1]
  const casa = mundo.clubes[p.casaId], fora = mundo.clubes[p.foraId]
  const proximo = serie[n]
  return (
    <div className="resumo-jornada">
      <div className="cartao resumo-meu penaltis-vivo" data-testid="penaltis-vivo">
        <div className="pj-cab">{cab}</div>
        <h2>Desempate por penáltis</h2>
        <p className="dica">{p.golos[0]}-{p.golos[1]} depois do prolongamento.</p>
        <div className="mj-placar">
          <div className="mj-eq"><Emblema clube={casa} tamanho={40} /><span>{casa.nome}</span></div>
          <div className="mj-golos" data-testid="pen-marcador">{golos[0]}<span>-</span>{golos[1]}</div>
          <div className="mj-eq"><Emblema clube={fora} tamanho={40} /><span>{fora.nome}</span></div>
        </div>
        <div className="penaltis">
          {[0, 1].map((l) => (
            <div key={l} className="pen-linha">
              <span className="pen-sigla">{(l === 0 ? casa : fora).sigla}</span>
              {vistos.filter((x) => x[0] === l).map((x, i) => <span key={i} className={`pen ${x[2] ? 'marcou' : 'falhou'}`}><Icone nome={x[2] ? 'certo' : 'errado'} /></span>)}
            </div>
          ))}
        </div>
        <p className="pen-relato" aria-live="polite">
          {acabou
            ? `${(golos[0] > golos[1] ? casa : fora).nome} ganha ${Math.max(golos[0], golos[1])}-${Math.min(golos[0], golos[1])} nos penáltis.`
            : ultimo
              ? `${mundo.jogadores[ultimo[1]]?.curto ?? ''} (${(ultimo[0] === 0 ? casa : fora).sigla}) ${ultimo[2] ? 'marca!' : 'falha!'}`
              : `${mundo.jogadores[proximo?.[1] ?? -1]?.curto ?? ''} (${(proximo?.[0] === 1 ? fora : casa).sigla}) vai bater o primeiro.`}
        </p>
        <div className="controlos">
          {acabou
            ? <button className="botao principal" onClick={fim}>Ver o resumo</button>
            : <button className="botao" onClick={() => setN(serie.length)}>Saltar os penáltis</button>}
        </div>
      </div>
    </div>
  )
}
