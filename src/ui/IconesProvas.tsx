// Ícones SVG das competições (Taça, Europa, Calendário, Classificação): traço com currentColor, como a navegação.
import type { ReactNode } from 'react'
import './icones-provas.css'

const D: Record<string, ReactNode> = {
  // Escudo com riscas: a liga.
  liga: <><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8 10h8M8 14h8" /></>,
  // Troféu: a taça.
  taca: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6" /></>,
  // Troféu com estrela: a Supertaça.
  supertaca: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M12 6l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 8.1l2-.3z" /><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8" /></>,
  // Anel de estrelas: a Europa.
  europa: <><circle cx="12" cy="12" r="8.5" /><path d="M12 8l1.2 2.4 2.6.4-1.9 1.8.45 2.6L12 14l-2.35 1.2.45-2.6-1.9-1.8 2.6-.4z" /></>,
  // Casa / avião / campo neutro.
  casa: <><path d="M4 11l8-7 8 7" /><path d="M6 9.5V20h12V9.5M10 20v-5h4v5" /></>,
  fora: <><path d="M3 13l18-7-5 14-3-6z" /><path d="M13 14l8-8" /></>,
  neutro: <><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="M12 5v14" /><circle cx="12" cy="12" r="2.6" /></>,
  anterior: <path d="M15 5l-7 7 7 7" />,
  seguinte: <path d="M9 5l7 7-7 7" />,
  sobe: <path d="M6 15l6-6 6 6" />,
  desce: <path d="M6 9l6 6 6-6" />,
  // Bola: golos e marcadores.
  bola: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4z" /></>,
  // Jornal: notícias.
  noticias: <><rect x="3" y="5" width="15" height="15" rx="1.5" /><path d="M18 9h3v9a2 2 0 0 1-4 0M7 9h7M7 13h7M7 17h4" /></>,
  // Coroa: vencedores.
  coroa: <><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" /></>,
  calendario: <><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  certo: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  errado: <path d="M6 6l12 12M18 6L6 18" />,
  bandeira: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
}

export type NomeIcone = keyof typeof D

export function Icone({ nome, titulo, className = '' }: { nome: NomeIcone; titulo?: string; className?: string }) {
  return (
    <svg className={`icp ${className}`} viewBox="0 0 24 24" role={titulo ? 'img' : undefined} aria-hidden={titulo ? undefined : true} aria-label={titulo}>
      {D[nome]}
    </svg>
  )
}

/** Casa, fora ou campo neutro, com ícone e texto (o texto curto some nos ecrãs estreitos). */
export function Local({ onde }: { onde: 'C' | 'F' | 'N' }) {
  const nome = onde === 'C' ? 'casa' : onde === 'F' ? 'fora' : 'neutro'
  const txt = onde === 'C' ? 'Casa' : onde === 'F' ? 'Fora' : 'Neutro'
  return <span className={`icp-local local-${nome}`} title={txt}><Icone nome={nome} /><span className="icp-local-t">{txt}</span></span>
}
