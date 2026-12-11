// Estado da rede e da app: aviso "sem rede" (o jogo continua), versão nova pronta a abrir, e se este
// aparelho já tem tudo guardado para jogar sem internet.
import { useEffect, useState } from 'react'
import { gravarPendente } from '../jogo/gravar'
import './rede.css'

/** Verifica na cache do service worker se a página e todos os seus js/css estão guardados. */
export async function prontoSemRede(): Promise<boolean> {
  try {
    if (!('caches' in window) || !navigator.serviceWorker?.controller) return false
    const ficheiros = [...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[src*="/assets/"], link[rel=stylesheet][href*="/assets/"]')]
      .map((el) => (el as HTMLScriptElement).src || (el as HTMLLinkElement).href)
    const base = new URL('./', location.href).href
    for (const u of [base + 'index.html', ...ficheiros]) if (!(await caches.match(u, { ignoreSearch: true, ignoreVary: true }))) return false
    return ficheiros.length > 0
  } catch { return false }
}

export function EstadoRede() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [fechado, setFechado] = useState(false)
  const [nova, setNova] = useState(false)
  // O aviso "sem rede" encolhe para um ponto ao fim de 6 s (não tapa o placar no telemóvel).
  const [curto, setCurto] = useState(false)
  useEffect(() => {
    if (online) return
    setCurto(false)
    const t = setTimeout(() => setCurto(true), 6000)
    return () => clearTimeout(t)
  }, [online])
  useEffect(() => {
    const on = () => { setOnline(true); setFechado(false); navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {}) }
    const off = () => { setOnline(false); setFechado(false) }
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    const sw = navigator.serviceWorker
    const tinha = !!sw?.controller
    const troca = () => { if (tinha) setNova(true) }
    sw?.addEventListener('controllerchange', troca)
    // Procura versões novas de vez em quando (a app instalada pode ficar aberta dias).
    const t = setInterval(() => { if (navigator.onLine) sw?.getRegistration().then((r) => r?.update()).catch(() => {}) }, 30 * 60 * 1000)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); sw?.removeEventListener('controllerchange', troca); clearInterval(t) }
  }, [])
  if (nova) {
    return (
      <div className="rede-aviso nova" role="status">
        <span>Versão nova do Mister-foot pronta.</span>
        <button type="button" className="botao" onClick={() => { gravarPendente(); location.reload() }}>Atualizar</button>
        <button type="button" className="rede-fechar" aria-label="Mais tarde" onClick={() => setNova(false)}>×</button>
      </div>
    )
  }
  if (!online && !fechado && curto) {
    return (
      <button type="button" className="rede-ponto-so" data-testid="sem-rede" aria-label="Sem rede: o jogo continua e grava neste aparelho" title="Sem rede: o jogo continua e grava neste aparelho" onClick={() => setCurto(false)}>
        <span className="rede-ponto" aria-hidden="true" />
      </button>
    )
  }
  if (!online && !fechado) {
    return (
      <div className="rede-aviso" role="status" data-testid="sem-rede">
        <span className="rede-ponto" aria-hidden="true" />
        <span>Sem rede: o jogo continua e grava neste aparelho.</span>
        <button type="button" className="rede-fechar" aria-label="Fechar aviso" onClick={() => setFechado(true)}>×</button>
      </div>
    )
  }
  return null
}

/** Texto curto para o rodapé: "pronto para jogar sem internet" quando estiver tudo guardado. */
export function ProntoSemRede() {
  const [pronto, setPronto] = useState(false)
  useEffect(() => {
    let vivo = true
    const ver = () => { void prontoSemRede().then((p) => { if (vivo) setPronto(p) }) }
    ver()
    navigator.serviceWorker?.ready.then(() => setTimeout(ver, 1500)).catch(() => {})
    navigator.serviceWorker?.addEventListener('controllerchange', ver)
    return () => { vivo = false; navigator.serviceWorker?.removeEventListener('controllerchange', ver) }
  }, [])
  return pronto ? <span className="pronto-offline" data-testid="pronto-offline"> · pronto para jogar sem internet</span> : null
}
