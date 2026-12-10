// Navegação principal: 5 secções (barra em baixo no telemóvel) e os separadores da secção escolhida.
import { useRef, type ReactNode } from 'react'
import './navegacao.css'

export type Seccao = 'jogo' | 'equipa' | 'competicoes' | 'clube' | 'mister'

export interface SubSep<S extends string> { k: S; t: string; n?: number | '!' }

const ICONES: Record<Seccao, ReactNode> = {
  // Apito / bola: o próximo jogo.
  jogo: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4z" /><path d="M12 3v4.5M21 10.4l-5 0M17.6 19.3l-3.1-4.2M6.4 19.3l3.1-4.2M3 10.4h5" /></>,
  // Camisola: o plantel.
  equipa: <path d="M8 3l-5 3 2 4 2-1v11h10V9l2 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z" />,
  // Taça: as competições.
  competicoes: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6" /></>,
  // Estádio / emblema: o clube.
  clube: <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />,
  // Pessoa: o mister.
  mister: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></>,
}

export const NOMES_SECCAO: Record<Seccao, string> = { jogo: 'Jogo', equipa: 'Equipa', competicoes: 'Competições', clube: 'Clube', mister: 'Mister' }

const CURTOS: Partial<Record<Seccao, string>> = { competicoes: 'Provas' }

export function Navegacao<S extends string>({ seccoes, seccao, sep, irSeccao, irSep }: {
  seccoes: { s: Seccao; subs: SubSep<S>[] }[]
  seccao: Seccao
  sep: S
  irSeccao: (s: Seccao) => void
  irSep: (k: S) => void
}) {
  const subRef = useRef<HTMLElement>(null)
  const atual = seccoes.find((x) => x.s === seccao) ?? seccoes[0]
  return (
    <div className="nav-linha">
      <nav className="seccoes" aria-label="Secções">
        {seccoes.map(({ s, subs }) => {
          const alerta = subs.some((x) => x.n === '!')
          const total = subs.reduce((a, x) => a + (typeof x.n === 'number' ? x.n : 0), 0)
          return (
            <button key={s} data-sec={s} title={alerta ? `${NOMES_SECCAO[s]}: há jogo por jogar` : total > 0 ? `${NOMES_SECCAO[s]}: ${total} por ver` : undefined} className={s === seccao ? 'ativo' : ''} aria-current={s === seccao ? 'true' : undefined} onClick={() => irSeccao(s)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{ICONES[s]}</svg>
              <span className="sec-nome">{NOMES_SECCAO[s]}</span>{CURTOS[s] && <span className="sec-curto">{CURTOS[s]}</span>}
              {(alerta || total > 0) && <span className="sec-conta" aria-hidden="true">{alerta ? '!' : total}</span>}
            </button>
          )
        })}
      </nav>
      {atual.subs.length > 1 && (
        <nav className="separadores principal-nav sub-nav" aria-label={`Separadores de ${NOMES_SECCAO[atual.s]}`} ref={subRef}>
          {atual.subs.map(({ k, t, n }) => (
            <button key={k} data-sep={k} className={sep === k ? 'ativo' : ''} aria-current={sep === k ? 'page' : undefined}
              onClick={(e) => { irSep(k); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }}>
              {t}{n != null && n !== 0 && <span className="sub-conta">{n === '!' ? '!' : n}</span>}
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}
