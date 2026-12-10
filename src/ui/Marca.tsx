// Marca do Mister-foot: o símbolo (um "M" desenhado como uma jogada no quadro tático) e o logótipo.
import './icones.css'

/** Símbolo: quadro tático com um "M" feito de passes entre três jogadores, a acabar na bola. */
export function Simbolo({ tamanho = 64, className = '' }: { tamanho?: number; className?: string }) {
  return (
    <svg className={`simbolo ${className}`} width={tamanho} height={tamanho} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="1" y="1" width="62" height="62" rx="15" fill="#11261a" stroke="#2f5a40" strokeWidth="2" />
      <path d="M1 46h62" stroke="#2f5a40" strokeWidth="1.5" />
      <path d="M22 63a10 10 0 0 1 20 0" fill="none" stroke="#2f5a40" strokeWidth="1.5" />
      <path d="M14 46V19l18 17 18-17v20" fill="none" stroke="#e8f1ec" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M44.5 34.5L50 41l5.5-6.5" fill="none" stroke="#3ddc84" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="19" r="4.2" fill="#3ddc84" />
      <circle cx="32" cy="36" r="4.2" fill="#3ddc84" />
      <circle cx="50" cy="19" r="4.2" fill="#3ddc84" />
      <circle cx="14" cy="49" r="3.4" fill="#f5c451" />
    </svg>
  )
}

/** Logótipo: símbolo + nome. "grande" no ecrã inicial, normal nos cabeçalhos. */
export function Logotipo({ grande = false }: { grande?: boolean }) {
  return (
    <div className={`logotipo ${grande ? 'grande' : ''}`}>
      <Simbolo tamanho={grande ? 76 : 36} />
      <span className="logotipo-nome" aria-label="Mister-foot">
        <span className="lt-a">Mister</span><span className="lt-h">-</span><span className="lt-b">foot</span>
      </span>
    </div>
  )
}
