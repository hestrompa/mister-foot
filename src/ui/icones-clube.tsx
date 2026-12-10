// Ícones SVG (traço, 24x24) dos ecrãs do Clube e do Mister, e o cabeçalho de secção com ícone.
// Substituem os emojis: herdam a cor do texto (currentColor) e o tamanho de --icone.
import type { ReactNode } from 'react'
import './clube.css'

const P: Record<string, ReactNode> = {
  trofeu: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6" /></>,
  cadeado: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4M12 15v2" /></>,
  medalha: <><circle cx="12" cy="15" r="5" /><path d="M8.5 11.5L6 3h4l2 5 2-5h4l-2.5 8.5" /><path d="M12 13v4" /></>,
  fogo: <path d="M12 3c.8 3 5 5.2 5 10a5 5 0 0 1-10 0c0-2.2 1-3.8 2.2-4.8.1 1.9.9 3 1.8 3.3 0-3.2-.6-5.3 1-8.5z" />,
  escudo: <><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  luva: <path d="M8 21v-4.5L5.3 12.8a1.6 1.6 0 0 1 2.6-1.9L9 12.3V5.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v8.5A6.5 6.5 0 0 1 11.5 21z" />,
  carta: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M12 7.5l3 4.5-3 4.5-3-4.5z" /></>,
  estadio: <><ellipse cx="12" cy="8" rx="9" ry="3" /><path d="M3 8v8c0 1.7 4 3 9 3s9-1.3 9-3V8M7.5 10.6v7.6M16.5 10.6v7.6M12 11v8" /></>,
  banco: <path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18" />,
  direcao: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18M11 13v2h2v-2" /></>,
  adeptos: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15.5 14.6c3 .2 5.5 1.9 5.5 5.4" /></>,
  jornal: <><path d="M4 5h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z" /><path d="M17 9h3v10a2 2 0 0 1-2 2M7 9h7M7 13h7M7 17h4" /></>,
  dinheiro: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.6a4 4 0 1 0 0 6.8M7.5 11h6M7.5 13.5h6" /></>,
  carteira: <><path d="M4 7h15a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7l11-3v3" /><path d="M16 13.5h2" /></>,
  bilhete: <><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" /><path d="M14.5 6.5v2M14.5 11v2M14.5 15.5v2" /></>,
  camisola: <path d="M8 3l-5 3 2 4 2-1v11h10V9l2 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z" />,
  estrela: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  forca: <><path d="M4 18a8 8 0 1 1 16 0" /><path d="M12 18l4-5.5M8 18h8" /></>,
  grafico: <path d="M4 20h16M7 16v-4M12 16V7M17 16v-7" />,
  lapis: <><path d="M4 20l1-4L15.5 5.5a2.1 2.1 0 0 1 3 3L8 19z" /><path d="M13.5 7.5l3 3" /></>,
  obras: <><path d="M3 21h18M5 21V10l7-5 7 5v11" /><path d="M9 21v-6h6v6M9 11h.01M15 11h.01" /></>,
  livro: <><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M4 19V5M8 7h7M8 10.5h5" /></>,
  raio: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  alvo: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  bandeira: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  microfone: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" /></>,
  visto: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  bola: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4z" /><path d="M12 3v4.5M21 10.4h-5M17.6 19.3l-3.1-4.2M6.4 19.3l3.1-4.2M3 10.4h5" /></>,
  mensagem: <path d="M4 5h16v11H9l-5 4z" />,
  coroa: <><path d="M4 18L3 7l5 4 4-6 4 6 5-4-1 11z" /><path d="M4 21h16" /></>,
  aperto: <><path d="M3 11l4-4 4 2 3-2 4 1 3 3" /><path d="M7 7v6l4 4 2-1 3 2 4-5M11 13l2 2M13 11l2.5 2.5" /></>,
  relogio: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
}

export type NomeIcone = keyof typeof P

export function Icone({ nome, tamanho, className = '' }: { nome: NomeIcone; tamanho?: number; className?: string }) {
  return (
    <svg className={`ic ${className}`} viewBox="0 0 24 24" width={tamanho} height={tamanho} fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {P[nome]}
    </svg>
  )
}

/** Cabeçalho de secção: ícone, título na letra dos títulos e um extra opcional (contagem, etc.). */
export function CabSeccao({ icone, titulo, extra, children }: { icone: NomeIcone; titulo: ReactNode; extra?: ReactNode; children?: ReactNode }) {
  return (
    <div className="cs-cab">
      <span className="cs-ic"><Icone nome={icone} /></span>
      <h3 className="cs-tit">{titulo}</h3>
      {extra != null && <span className="cs-extra">{extra}</span>}
      {children}
    </div>
  )
}

/** Título dentro de um cartão, com ícone pequeno. */
export function TitCartao({ icone, children }: { icone: NomeIcone; children: ReactNode }) {
  return <h3 className="sub-tit tc-tit"><Icone nome={icone} />{children}</h3>
}

/** Estado vazio: ícone e uma frase, num cartão tracejado. */
export function Vazio({ icone, children }: { icone: NomeIcone; children: ReactNode }) {
  return <p className="vazio-cl"><Icone nome={icone} />{children}</p>
}
