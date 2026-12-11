// Ícones SVG do jogo ao vivo, das repetições, das notas e da ficha (traço com a cor do texto).
// Em vez de emojis, que mudam de aspeto de sistema para sistema.
import type { ReactNode } from 'react'
import './icones-vivo.css'

export type NomeIcone =
  | 'bola' | 'cartao' | 'troca' | 'lesao' | 'var' | 'alvo' | 'perigo' | 'apito' | 'relogio' | 'postura' | 'conversa' | 'penalti'
  | 'play' | 'rapido' | 'pausa' | 'camisola' | 'repetir' | 'som' | 'mudo' | 'saltar' | 'lento' | 'camara' | 'seguinte'
  | 'lista' | 'estrela' | 'grelha' | 'tabela' | 'sobe' | 'desce' | 'ao-vivo' | 'filme'

const D: Record<NomeIcone, ReactNode> = {
  bola: <><circle cx="12" cy="12" r="9" /><path d="M12 7.6l4 2.9-1.5 4.6h-5L8 10.5z" /><path d="M12 3v4.6M21 10.5h-5M17.6 19.3l-3.1-4.2M6.4 19.3l3.1-4.2M3 10.5h5" /></>,
  cartao: <rect x="7" y="3.5" width="10" height="17" rx="1.6" />,
  troca: <><path d="M4 8h13l-3.5-3.5" /><path d="M20 16H7l3.5 3.5" /></>,
  lesao: <><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M12 8v8M8 12h8" /></>,
  var: <><rect x="3" y="4" width="18" height="12" rx="1.6" /><path d="M8 20h8M12 16v4" /><path d="M10 8.2l4 1.8-4 1.8z" /></>,
  alvo: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="0.8" /></>,
  perigo: <><path d="M12 3.5l9 16H3z" /><path d="M12 10v4.5M12 17.3v.2" /></>,
  apito: <><path d="M3.5 10.5a5 5 0 1 0 9.6 2H21v-4.5H9.5" /><path d="M15 8V5" /><circle cx="8.5" cy="12" r="1.3" /></>,
  relogio: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  postura: <><path d="M4 18l5-6 4 3 7-9" /><path d="M15 6h5v5" /></>,
  conversa: <path d="M4 5h16v10H10l-4.5 4v-4H4z" />,
  penalti: <><path d="M3 6h18v8H3z" /><path d="M7 6v8M17 6v8M3 10h18" /><circle cx="12" cy="19" r="1.4" /></>,
  play: <path d="M8 5l11 7-11 7z" />,
  rapido: <><path d="M4 6l8 6-8 6z" /><path d="M12 6l8 6-8 6z" /></>,
  pausa: <><path d="M8.5 5v14M15.5 5v14" /></>,
  camisola: <path d="M8 3l-5 3 2 4 2-1v11h10V9l2 1 2-4-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z" />,
  repetir: <><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4v4.5h4.5" /><path d="M10.5 9.3l4 2.7-4 2.7z" /></>,
  som: <><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></>,
  mudo: <><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></>,
  saltar: <><path d="M5 6l8 6-8 6z" /><path d="M17 6v12" /></>,
  lento: <><circle cx="12" cy="13" r="7.5" /><path d="M12 13V9M10 3.5h4" /></>,
  camara: <><rect x="3" y="7" width="12.5" height="10" rx="1.6" /><path d="M15.5 10.5L21 7.5v9l-5.5-3" /></>,
  seguinte: <path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5" />,
  lista: <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.5M4.5 12h.5M4.5 17.5h.5" />,
  estrela: <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z" />,
  grelha: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.2" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.2" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.2" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.2" /></>,
  tabela: <><rect x="3.5" y="4" width="17" height="16" rx="1.6" /><path d="M3.5 9h17M3.5 14.5h17M9 4v16" /></>,
  sobe: <path d="M6 15l6-6 6 6" />,
  desce: <path d="M6 9l6 6 6-6" />,
  'ao-vivo': <circle cx="12" cy="12" r="5" />,
  filme: <><rect x="3.5" y="5" width="17" height="14" rx="1.6" /><path d="M3.5 9.5h17M8 5l-2 4.5M13 5l-2 4.5M18 5l-2 4.5" /></>,
}

/** Ícones cheios (o resto é só traço). */
const CHEIO = new Set<NomeIcone>(['cartao', 'play', 'rapido', 'saltar', 'estrela', 'ao-vivo'])

export function Icone({ n, className, titulo }: { n: NomeIcone; className?: string; titulo?: string }) {
  return (
    <svg className={`icv icv-${n}${CHEIO.has(n) ? ' icv-cheio' : ''}${className ? ` ${className}` : ''}`} viewBox="0 0 24 24"
      aria-hidden={titulo ? undefined : true} role={titulo ? 'img' : undefined} aria-label={titulo}>
      {D[n]}
    </svg>
  )
}

/** Ícone de cada tipo de evento do relato e da ficha. */
export const ICONE_EVENTO: Record<string, NomeIcone> = {
  golo: 'bola', oportunidade: 'alvo', amarelo: 'cartao', vermelho: 'cartao', lesao: 'lesao', substituicao: 'troca',
  intervalo: 'apito', fim: 'apito', postura: 'postura', relato: 'conversa', adjunto: 'postura', var: 'var', perigo: 'perigo', penalti: 'penalti', falta: 'apito',
}

export function IconeEvento({ tipo }: { tipo: string }) {
  const n = ICONE_EVENTO[tipo] ?? 'conversa'
  return <Icone n={n} className={`icv-ev icv-ev-${tipo}`} />
}
