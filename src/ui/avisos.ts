// Notificações sem servidor: o jogo só corre com a página aberta, por isso os avisos são
// (1) do jogo ao vivo quando estás noutra aba ou app (golo, intervalo, lesão, penálti, fim),
// (2) o número no ícone da app instalada (propostas, ofertas, conflitos, jogo da taça/Europa),
// (3) um lembrete diário opcional (Chrome/Edge com a app instalada: "Periodic Background Sync"),
//     que lê um resumo curto guardado pela página. Sem push de servidor não há mais do que isto.
import type { Jogo } from '../core/types'
import { textoJanela } from '../core/mercado'
import { partidasDaJornada } from '../core/epoca'

const CHAVE = 'mister-foot:avisos'
export const CACHE_LEMBRETE = 'mister-foot-lembrete'
export const URL_LEMBRETE = 'lembrete.json'

export type Suporte = 'sim' | 'ios-instalar' | 'nao'

function temNotificacoes(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator
}

function instalada(): boolean {
  try { return matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true } catch { return false }
}

function ehIOS(): boolean {
  const ua = navigator.userAgent
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

/** No iPhone/iPad as notificações só existem na app instalada no ecrã principal (iOS 16.4 ou mais recente). */
export function suporteAvisos(): Suporte {
  if (typeof window === 'undefined') return 'nao'
  if (ehIOS() && !instalada()) return 'ios-instalar'
  return temNotificacoes() ? 'sim' : 'nao'
}

export function avisosLigados(): boolean {
  try { return temNotificacoes() && localStorage.getItem(CHAVE) === 'sim' && Notification.permission === 'granted' } catch { return false }
}

/** Pede autorização (tem de vir de um toque). Devolve uma mensagem se não deu. */
export async function ligarAvisos(): Promise<string | null> {
  if (suporteAvisos() === 'ios-instalar') return 'No iPhone e iPad, instala primeiro a app (Partilhar, Adicionar ao ecrã principal) e liga os avisos a partir dela.'
  if (!temNotificacoes()) return 'Este browser não mostra notificações.'
  let p = Notification.permission
  if (p === 'default') { try { p = await Notification.requestPermission() } catch { p = 'denied' } }
  if (p !== 'granted') return 'As notificações estão bloqueadas para este site: muda isso nas definições do browser.'
  try { localStorage.setItem(CHAVE, 'sim') } catch { /* ignora */ }
  await pedirLembrete()
  return null
}

export function desligarAvisos(): void {
  try { localStorage.setItem(CHAVE, 'nao') } catch { /* ignora */ }
  void navigator.serviceWorker?.ready.then((r) => (r as unknown as { periodicSync?: { unregister: (t: string) => Promise<void> } }).periodicSync?.unregister('lembrete')).catch(() => {})
}

/** Mostra uma notificação só se a página estiver escondida (noutra aba, app minimizada). */
export function avisar(titulo: string, texto: string, tag = 'vivo'): void {
  if (!avisosLigados() || document.visibilityState !== 'hidden') return
  const opcoes = { body: texto, tag, icon: './icon-192.png', badge: './icon-192.png', renotify: true } as NotificationOptions
  navigator.serviceWorker?.ready.then((r) => r.showNotification(titulo, opcoes)).catch(() => {
    try { new Notification(titulo, opcoes) } catch { /* sem notificações */ }
  })
}

/** Número no ícone da app instalada (Chrome/Edge no computador, iPhone com a app instalada). */
export function marcarIcone(n: number): void {
  const nav = navigator as unknown as { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  try {
    if (n > 0) void nav.setAppBadge?.(n).catch(() => {})
    else void nav.clearAppBadge?.().catch(() => {})
  } catch { /* sem suporte */ }
}

/**
 * Com a página escondida as repetições não param o jogo (ninguém as está a ver): o jogo segue, os golos
 * contam logo (e avisam) e os lances ficam nos melhores momentos. Intervalo, lesões e penáltis param.
 */
export function modoRepVisivel<M extends string>(m: M): M | 'nada' {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden' ? 'nada' : m
}

// --- textos do jogo ao vivo (puros, testados) ---

export interface PlacarAviso { casa: string; fora: string; golos: [number, number]; minuto: number }

const placar = (p: PlacarAviso) => `${p.casa} ${p.golos[0]}-${p.golos[1]} ${p.fora}`

export function textoAvisoVivo(tipo: 'golo' | 'intervalo' | 'lesao' | 'penalti' | 'fim', p: PlacarAviso): { titulo: string; texto: string } {
  switch (tipo) {
    case 'golo': return { titulo: `Golo! ${placar(p)}`, texto: `${p.minuto}'. O jogo continua; a repetição fica nos melhores momentos.` }
    case 'intervalo': return { titulo: `Intervalo: ${placar(p)}`, texto: 'O jogo está parado à tua espera para a 2.ª parte.' }
    case 'lesao': return { titulo: `Lesão no teu jogo (${p.minuto}')`, texto: `${placar(p)}. Tens de escolher quem entra.` }
    case 'penalti': return { titulo: `Penálti! (${p.minuto}')`, texto: `${placar(p)}. Escolhe quem bate.` }
    case 'fim': return { titulo: `Fim do jogo: ${placar(p)}`, texto: 'Vê o resumo e a jornada.' }
  }
}

// --- lembrete diário (lido pelo service worker) ---

export interface Lembrete { titulo: string; texto: string; gravado: string }

/** Resumo curto para o lembrete: o próximo jogo e o estado do mercado. */
export function lembreteDe(jogo: Jogo): Lembrete {
  const clube = jogo.mundo.clubes[jogo.clubeId]
  const ep = jogo.epoca
  let jogoTxt = ''
  if (ep && clube) {
    const p = partidasDaJornada(ep, clube.divisao).find((x) => x.casaId === jogo.clubeId || x.foraId === jogo.clubeId)
    if (p) {
      const casa = p.casaId === jogo.clubeId
      const adv = jogo.mundo.clubes[casa ? p.foraId : p.casaId]
      jogoTxt = `Jornada ${ep.jornada}: ${casa ? 'recebes' : 'visitas'} o ${adv?.nome ?? 'adversário'}.`
    }
  }
  const mercado = ep ? textoJanela(ep) : ''
  return {
    titulo: `Mister ${jogo.treinador}, o ${clube?.nome ?? 'teu clube'} espera por ti`,
    texto: [jogoTxt, mercado].filter(Boolean).join(' '),
    gravado: new Date().toISOString(),
  }
}

/** Guarda o lembrete para o service worker (só com os avisos ligados). */
export function guardarLembrete(jogo: Jogo): void {
  if (!avisosLigados() || !('caches' in window)) return
  const l = lembreteDe(jogo)
  void caches.open(CACHE_LEMBRETE).then((c) => c.put(URL_LEMBRETE, new Response(JSON.stringify(l), { headers: { 'content-type': 'application/json' } }))).catch(() => {})
}

/** Regista o lembrete diário onde o browser deixa (Chrome/Edge com a app instalada). */
async function pedirLembrete(): Promise<void> {
  try {
    const r = await navigator.serviceWorker.ready as unknown as { periodicSync?: { register: (t: string, o: { minInterval: number }) => Promise<void> } }
    if (!r.periodicSync) return
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName })
    if (st.state === 'granted') await r.periodicSync.register('lembrete', { minInterval: 20 * 60 * 60 * 1000 })
  } catch { /* sem suporte */ }
}
