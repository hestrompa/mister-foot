// Ícones SVG dos ecrãs da equipa (plantel, balneário, staff): traço simples, herdam a cor do texto.
import type { ReactNode } from 'react'
import './equipa.css'

export type NomeIcone =
  | 'sobe' | 'desce' | 'estrela' | 'capitao' | 'medico' | 'bandeira' | 'ambiente' | 'premio' | 'promessa'
  | 'jogadores' | 'noticias' | 'adjunto' | 'luva' | 'fisico' | 'olheiro' | 'setor' | 'treino' | 'evolucao'
  | 'jovem' | 'alvo' | 'conflito'

const D: Record<NomeIcone, ReactNode> = {
  sobe: <path d="M7 14l5-5 5 5" />,
  desce: <path d="M7 10l5 5 5-5" />,
  estrela: <path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />,
  // Braçadeira de capitão.
  capitao: <><rect x="3" y="7" width="18" height="10" rx="2" /><path d="M14.5 10a3 3 0 1 0 0 4" /></>,
  medico: <><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M12 8v8M8 12h8" /></>,
  bandeira: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  // Termómetro do balneário.
  ambiente: <><path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z" /><path d="M12 9v7" /></>,
  premio: <><circle cx="12" cy="9" r="5" /><path d="M9 13.5L7.5 21 12 18.5 16.5 21 15 13.5" /></>,
  promessa: <><path d="M4 12l4 4 8-8" /><path d="M12 16l1 1 7-7" /></>,
  jogadores: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6" /><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17 14.3c2.4.6 4 2.7 4 5.7" /></>,
  noticias: <><rect x="3" y="5" width="15" height="14" rx="2" /><path d="M18 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4" /></>,
  // Prancheta tática.
  adjunto: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M8.5 10l2 2M10.5 10l-2 2M14 15.5a1.5 1.5 0 1 0 0-.01M10.5 12.5l3 2" /></>,
  luva: <><path d="M7 21v-5L4.5 12a1.6 1.6 0 0 1 2.6-1.8L8 11.5V5a1.5 1.5 0 0 1 3 0v5V4a1.5 1.5 0 0 1 3 0v6V5a1.5 1.5 0 0 1 3 0v6.5V8a1.5 1.5 0 0 1 3 0v6c0 3.5-2 7-6 7z" /></>,
  fisico: <path d="M3 12h4l2-5 4 10 2-5h6" />,
  olheiro: <><circle cx="7" cy="15" r="3.5" /><circle cx="17" cy="15" r="3.5" /><path d="M10.5 15h3M5 11.5L7 5h3l.5 6.5M19 11.5L17 5h-3l-.5 6.5" /></>,
  setor: <><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></>,
  // Cone de treino.
  treino: <><path d="M9.5 4h5l4 14h-13z" /><path d="M4 18h16v2H4zM8 11h8" /></>,
  evolucao: <><path d="M4 17l5-5 4 4 7-8" /><path d="M15 8h5v5" /></>,
  jovem: <><path d="M12 21c-4-2-6-5.5-6-9.5C9 11 11 12.5 12 15c1-2.5 3-4 6-3.5 0 4-2 7.5-6 9.5z" /><path d="M12 15V7M12 7c0-2 1.5-3.5 3.5-3.5C15.5 5.5 14 7 12 7z" /></>,
  alvo: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r=".6" /></>,
  conflito: <><path d="M12 3.5L21 19H3z" /><path d="M12 10v4M12 16.5v.5" /></>,
}

export function IconeEq({ n, className = '', titulo }: { n: NomeIcone; className?: string; titulo?: string }) {
  return (
    <svg className={`ic-eq ${className}`} viewBox="0 0 24 24" aria-hidden={titulo ? undefined : true} role={titulo ? 'img' : undefined} aria-label={titulo}>
      {D[n]}
    </svg>
  )
}

/** Título de secção com ícone (cartões do balneário e do staff). */
export function TituloEq({ n, children }: { n: NomeIcone; children: ReactNode }) {
  return <h3 className="sub-tit tit-eq"><IconeEq n={n} />{children}</h3>
}
