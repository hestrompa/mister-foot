// Botão para instalar o jogo como app (telemóvel ou computador), com dica para iPhone/iPad.
import { useEffect, useState } from 'react'
import { Icone } from './icones'

interface PedidoInstalar extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let guardado: PedidoInstalar | null = null
const ouvintes = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    guardado = e as PedidoInstalar
    ouvintes.forEach((f) => f())
  })
  window.addEventListener('appinstalled', () => { guardado = null; ouvintes.forEach((f) => f()) })
}

function instalado(): boolean {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
  } catch { return false }
}

function ehIOS(): boolean {
  const ua = navigator.userAgent
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

export function Instalar() {
  const [, mudou] = useState(0)
  const [feito, setFeito] = useState(false)
  useEffect(() => {
    const f = () => mudou((x) => x + 1)
    ouvintes.add(f)
    return () => { ouvintes.delete(f) }
  }, [])
  if (instalado() || feito) return null
  if (guardado) {
    return (
      <div className="cartao instalar" role="region" aria-label="Instalar">
        <div>
          <h2><Icone nome="instalar" />Instalar o Mister-foot</h2>
          <p className="dica">Fica com ícone próprio, abre em ecrã inteiro e joga-se sem internet.</p>
        </div>
        <button type="button" className="botao principal" onClick={async () => {
          const p = guardado
          if (!p) return
          await p.prompt()
          const r = await p.userChoice.catch(() => ({ outcome: '' }))
          if (r.outcome === 'accepted') { guardado = null; setFeito(true) }
        }}><Icone nome="instalar" />Instalar</button>
      </div>
    )
  }
  if (ehIOS()) {
    return (
      <div className="cartao instalar" role="region" aria-label="Instalar">
        <div>
          <h2><Icone nome="instalar" />Instalar no iPhone ou iPad</h2>
          <p className="dica">No Safari, toca em Partilhar e depois em "Adicionar ao ecrã principal". Fica com ícone próprio e joga-se sem internet.</p>
        </div>
      </div>
    )
  }
  return null
}
