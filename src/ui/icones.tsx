// Ícones SVG de traço (24x24, mesma linguagem da navegação). Usar <Icone nome="..." /> em vez de emojis.
import type { ReactNode } from 'react'
import './icones.css'

const DESENHOS = {
  jogar: <path d="M8 5.5v13l10.5-6.5z" />,
  novo: <><circle cx="12" cy="12" r="9" /><path d="M3.5 9h17M3.5 15h17M12 3c-2.6 2.5-3.8 5.5-3.8 9s1.2 6.5 3.8 9M12 3c2.6 2.5 3.8 5.5 3.8 9s-1.2 6.5-3.8 9" /></>,
  pasta: <path d="M3 7.5V18a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 18V9a1.5 1.5 0 0 0-1.5-1.5H12L10 5H4.5A1.5 1.5 0 0 0 3 6.5z" />,
  apagar: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5h10L18 7M9 7V4.5h6V7" />,
  descarregar: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />,
  carregar: <path d="M12 15.5V4.5M7.5 9L12 4.5 16.5 9M5 19.5h14" />,
  instalar: <><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M12 7v7M9.5 11.5L12 14l2.5-2.5M10.5 18.5h3" /></>,
  novidades: <path d="M12 3.5l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.4l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" />,
  guardadas: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 4v5h8V4M8 20v-6h8v6" /></>,
  voltar: <path d="M15 5l-7 7 7 7" />,
  assinar: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4M14 20h6" />,
  subida: <path d="M12 19V6M6 11.5L12 5.5l6 6" />,
  descida: <path d="M12 5v13M6 12.5l6 6 6-6" />,
  manter: <path d="M5 9.5h14M5 14.5h14" />,
  taca: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8 21h8M9 18h6" /></>,
  bola: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4z" /><path d="M12 3v4.5M21 10.4h-5M17.6 19.3l-3.1-4.2M6.4 19.3l3.1-4.2M3 10.4h5" /></>,
  euro: <path d="M17.5 6.5A6.5 6.5 0 1 0 17.5 17.5M4.5 10.5h9M4.5 13.5h9" />,
  escudo: <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />,
  sincronizar: <><rect x="2.5" y="5" width="10" height="7" rx="1" /><path d="M5 15h5" /><rect x="15" y="8" width="6.5" height="11" rx="1.5" /><path d="M8 18.5c2 1.5 5 1.5 6.5 0M12.5 2.5c2.3 0 4.5 1.2 5.5 3.5M16.5 5.5h1.8V3.7" /></>,
  partilhar: <><circle cx="17.5" cy="5.5" r="2.5" /><circle cx="6.5" cy="12" r="2.5" /><circle cx="17.5" cy="18.5" r="2.5" /><path d="M8.7 10.7l6.6-3.9M8.7 13.3l6.6 3.9" /></>,
  copiar: <><rect x="8.5" y="8.5" width="11" height="12" rx="1.5" /><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 5v10A1.5 1.5 0 0 0 6 16.5h2.5" /></>,
  colar: <><rect x="5" y="4.5" width="14" height="16.5" rx="1.5" /><path d="M9 4.5V3h6v1.5M9 2.5h6v3H9zM8.5 10.5h7M8.5 14h7M8.5 17.5h4" /></>,
  sino: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />,
  lingua: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z" /></>,
} satisfies Record<string, ReactNode>

export type NomeIcone = keyof typeof DESENHOS

export function Icone({ nome, className = '' }: { nome: NomeIcone; className?: string }) {
  return <svg className={`ico ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{DESENHOS[nome]}</svg>
}
