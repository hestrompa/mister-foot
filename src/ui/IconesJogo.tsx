// Ícones SVG do pré-jogo (traço, cor do texto). Substituem os emojis: veem-se iguais em todo o lado.
import type { ReactNode } from 'react'
import type { Tempo } from '../core/condicoes'
import './icones-jogo.css'

const P: Record<string, ReactNode> = {
  // Tempo
  sol: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></>,
  nublado: <path d="M7 18h10a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.2A3.4 3.4 0 0 0 7 18z" />,
  chuva: <><path d="M7 14h10a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.2A3.4 3.4 0 0 0 7 14z" /><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3" /></>,
  temporal: <><path d="M7 14h10a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.2A3.4 3.4 0 0 0 7 14z" /><path d="M12.5 15l-2 3.5h3l-2 3.5" /></>,
  vento: <path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7" />,
  calor: <><path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0z" /><path d="M12 9v7" /></>,
  neve: <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />,
  nevoeiro: <path d="M4 8h16M3 12h18M5 16h14M8 20h8" />,
  // Jogo
  cartao: <rect x="7" y="3.5" width="10" height="15" rx="1.5" transform="rotate(10 12 11)" />,
  ecra: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  casa: <><path d="M4 11l8-6.5 8 6.5" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-5h4v5" /></>,
  fora: <path d="M3 13l18-7-5 14-3.5-5.5z M12.5 14.5L21 6" />,
  calendario: <><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  campo: <><rect x="2.5" y="5" width="19" height="14" rx="1.5" /><path d="M12 5v14" /><circle cx="12" cy="12" r="2.5" /><path d="M2.5 9.5h3v5h-3M21.5 9.5h-3v5h3" /></>,
  prancheta: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M8.5 10l2 2-2 2M12.5 10l2 2M14.5 12l-2 2M9 17.5h6" /></>,
  olho: <><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  balanca: <path d="M12 4v16M7 20h10M5 7h14M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z" />,
  ideia: <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5v.5" /></>,
  auto: <><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5" /><path d="M20 4v4.5h-4.5" /><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5" /><path d="M4 20v-4.5h4.5" /></>,
  repor: <><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4v5h5" /></>,
  apito: <><circle cx="9" cy="14" r="5" /><path d="M12.5 10.5L20 6v4l-5 2" /><path d="M4 4l2 2" /></>,
  jogar: <path d="M8 5v14l11-7z" />,
  sobe: <path d="M12 19V5M6 11l6-6 6 6" />,
  desce: <path d="M12 5v14M6 13l6 6 6-6" />,
  seta: <path d="M9 6l6 6-6 6" />,
  troca: <path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />,
  aviao: <path d="M10.5 13.5L3 11l1.5-1.5 8 .5 4.5-4.5a2 2 0 0 1 3 3L15.5 13l.5 8-1.5 1.5-2.5-7.5-3 3V21l-1.5 1L6 19l-3-1.5 1-1.5h2.5z" />,
  sol_praia: <><circle cx="16" cy="7" r="3" /><path d="M3 20c3-2 6-2 9 0s6 2 9 0M3 16c3-2 6-2 9 0s6 2 9 0" /></>,
  moeda: <><circle cx="12" cy="12" r="8.5" /><path d="M15 9.2a3.5 3.5 0 1 0 0 5.6M7.5 11h5.5M7.5 13.5h5.5" /></>,
  moral: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />,
  tv: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M8 3l4 3 4-3" /></>,
  aperto: <path d="M3 12l4-4 4 2 3-3 4 1 3 4-4 4-3 3-4-2-3-1zM11 10l3 3" />,
  cadeira: <path d="M6 4v8h12V4M5 12h14l-1 3H6zM7 15l-1 5M17 15l1 5" />,
  diretor: <><circle cx="12" cy="7.5" r="3.5" /><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M12 14l-1.2 2.5L12 21l1.2-4.5z" /></>,
  estadio: <><ellipse cx="12" cy="9" rx="9" ry="3.5" /><path d="M3 9v6c0 2 4 3.5 9 3.5s9-1.5 9-3.5V9M8 12.5v6M16 12.5v6" /></>,
  trofeu: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6" /></>,
}

export type NomeIcone = keyof typeof P

export const ICONE_TEMPO_SVG: Record<Tempo, string> = {
  sol: 'sol', nublado: 'nublado', chuva: 'chuva', temporal: 'temporal', vento: 'vento', calor: 'calor', neve: 'neve', nevoeiro: 'nevoeiro',
}

/** Ícone de traço. `nome` é uma chave de P; um nome desconhecido não desenha nada. */
export function Icone({ nome, className = '', titulo }: { nome: string; className?: string; titulo?: string }) {
  const d = P[nome]
  if (!d) return null
  return (
    <svg className={`pjic pjic-${nome} ${className}`} viewBox="0 0 24 24" aria-hidden={titulo ? undefined : true} role={titulo ? 'img' : undefined} aria-label={titulo}>
      {d}
    </svg>
  )
}
