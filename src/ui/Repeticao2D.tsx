import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ONome, doNome, paraNome } from '../core/artigos'
import type { Clube, Mundo } from '../core/types'
import type { Lado } from '../core/partida'
import type { Condicoes, Relvado, Tempo } from '../core/condicoes'
import { bolaEm, caricasEm, COMPRIMENTO, LARGURA, POSTES, RAIO, T_MACAS, TEXTO_FESTA, type AcaoRep, type CenaRepeticao } from '../core/repeticao'
import { NOME_MOTIVO } from '../core/var'
import './repeticao.css'
import { Icone } from './IconesVivo'
import type { Relogio } from './Repeticao3D'

// Repetição em 3D (teste): só se carrega quando se carrega no botão (Three.js e o jogador 3D à parte).
const Repeticao3D = lazy(() => import('./Repeticao3D'))
const CHAVE_3D = 'mister-foot-3d'
function ler3D(): boolean {
  try { return localStorage.getItem(CHAVE_3D) === '1' } catch { return false }
}

/** Margem à volta do campo (m): relva, placas e bancada. */
const MARGEM = 7
const ALT_M = LARGURA + MARGEM * 2
/** Placas de publicidade e bancada (m fora da linha). */
const PLACA = [2.4, 4.0]
const BANCADA = 4.3

/** Câmara: perto (segue a bola) ou campo inteiro. Guardado no browser. */
type Camara = 'perto' | 'campo'
const CHAVE_CAMARA = 'mister-foot-camara'
const CHAVE_LENTA = 'mister-foot-lenta'
function lerLenta(): boolean {
  try { return localStorage.getItem(CHAVE_LENTA) === '1' } catch { return false }
}
function lerCamara(): Camara {
  try { return localStorage.getItem(CHAVE_CAMARA) === 'campo' ? 'campo' : 'perto' } catch { return 'perto' }
}

const ROTULO_ACAO: Partial<Record<AcaoRep['tipo'], [string, string]>> = {
  finta: ['Finta!', '#ffe066'], tabela: ['Tabelinha!', '#8fe3ff'], chapeu: ['Chapéu!', '#ffe066'], defesa: ['Grande defesa!', '#9cf5b0'],
  arrancada: ['Arrancada!', '#ffb347'], desarme: ['Desarme!', '#9cf5b0'], corte: ['Corte!', '#9cf5b0'], bloqueio: ['Bloqueado!', '#9cf5b0'],
  lancamento: ['Lançamento', '#e6edf3'], cabeca: ['Corte de cabeça!', '#9cf5b0'], lesao: ['Ficou no chão!', '#ff8a80'],
  recarga: ['Recarga!', '#ffb347'], desvio: ['Desvio!', '#ffb347'], trave: ['Ao poste!', '#ffe066'], ressalto: ['Ressalto!', '#ffb347'], dividida: ['Bola dividida!', '#ffe066'],
  curto: ['Canto curto!', '#8fe3ff'], entrada: ['À entrada da área!', '#8fe3ff'], poste2: ['Segundo poste!', '#8fe3ff'],
  foradejogo: ['Fora de jogo!', '#ffe066'], agarra: ['Agarra!', '#9cf5b0'], pressao: ['Pressão!', '#ffb347'], livre: ['Livre ensaiado', '#8fe3ff'],
}

const TIPO_INCIDENTE = { amarelo: 'Cartão amarelo', vermelho: 'Cartão vermelho', lesao: 'Lesão' } as const

const ORIGEM: Record<CenaRepeticao['origem'], string> = {
  jogada: 'Jogada', contra: 'Contra-ataque', canto: 'Canto', livre: 'Livre', penalti: 'Penálti', longe: 'Remate de longe',
}

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function parecidas(a: string, b: string, limite = 110): boolean {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b)
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < limite
}
function claro(hex: string): boolean {
  const [r, g, b] = rgb(hex)
  return r * 0.3 + g * 0.59 + b * 0.11 > 150
}

/** Cores das caricas: o visitante troca de equipamento se for parecido com o da casa. */
export function coresJogo(casa: Clube, fora: Clube): Record<Lado, [string, string]> {
  let f: [string, string] = [fora.cores[0], fora.cores[1]]
  if (parecidas(f[0], casa.cores[0])) f = [fora.cores[1], fora.cores[0]]
  if (parecidas(f[0], casa.cores[0])) f = claro(casa.cores[0]) ? ['#20242c', '#f4f4f4'] : ['#f4f4f4', '#20242c']
  return { casa: [casa.cores[0], casa.cores[1]], fora: f }
}

/**
 * Chuva, neve, nevoeiro, calor e vento por cima do campo (em píxeis de ecrã; `s` em segundos).
 * `vento`: para onde sopra no ecrã (1 = para a direita, -1 = para a esquerda).
 */
export function desenharTempo(ctx: CanvasRenderingContext2D, w: number, h: number, tempo: Tempo, s: number, dpr: number, vento: 1 | -1 | 0 = 0): void {
  ctx.save()
  if (tempo === 'vento' && vento) {
    // Rajadas: riscos compridos a atravessar o campo, a ondular um pouco, e uma seta no canto.
    ctx.strokeStyle = 'rgba(235,245,255,0.32)'
    ctx.lineWidth = Math.max(1, dpr)
    ctx.lineCap = 'round'
    const n = 26, vx = w * 0.55
    for (let i = 0; i < n; i++) {
      const fx = (i * 0.6180339) % 1, fy = (i * 0.4142135) % 1
      const comp = (40 + (i % 5) * 18) * dpr
      const x0 = ((fx * (w + comp) + s * vx * (0.7 + (i % 3) * 0.2)) % (w + comp)) - comp
      const x = vento > 0 ? x0 : w - x0
      const y = fy * h + Math.sin(s * 2 + i) * 4 * dpr
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x - vento * comp * 0.5, y - 3 * dpr, x - vento * comp, y)
      ctx.stroke()
    }
    const fs = Math.round(11 * dpr), px = vento > 0 ? w - 12 * dpr : 12 * dpr, py = 14 * dpr
    ctx.font = `800 ${fs}px system-ui, sans-serif`
    ctx.textBaseline = 'middle'; ctx.textAlign = vento > 0 ? 'right' : 'left'
    ctx.fillStyle = 'rgba(10,14,20,0.6)'
    const tw = ctx.measureText('VENTO ⟶').width
    ctx.fillRect(vento > 0 ? px - tw - 6 * dpr : px - 6 * dpr, py - fs * 0.8, tw + 12 * dpr, fs * 1.6)
    ctx.fillStyle = '#e6f2ff'
    ctx.fillText(vento > 0 ? 'VENTO ⟶' : '⟵ VENTO', px, py)
  }
  if (tempo === 'chuva' || tempo === 'temporal') {
    const forte = tempo === 'temporal'
    ctx.fillStyle = forte ? 'rgba(20,30,50,0.28)' : 'rgba(20,30,50,0.14)'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = forte ? 'rgba(200,215,240,0.55)' : 'rgba(200,215,240,0.4)'
    ctx.lineWidth = Math.max(1, dpr)
    const n = forte ? 170 : 90, comp = (forte ? 16 : 11) * dpr, vy = h * (forte ? 2.2 : 1.6)
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      const fx = (i * 0.6180339) % 1, fy = (i * 0.4142135) % 1
      const x = (fx * w + s * vy * 0.25) % w, y = (fy * h + s * vy) % h
      ctx.moveTo(x, y)
      ctx.lineTo(x - comp * 0.25, y - comp)
    }
    ctx.stroke()
  } else if (tempo === 'neve') {
    ctx.fillStyle = 'rgba(230,240,255,0.12)'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    for (let i = 0; i < 120; i++) {
      const fx = (i * 0.6180339) % 1, fy = (i * 0.4142135) % 1
      const x = (fx * w + Math.sin(s * 1.3 + i) * 12 * dpr) % w, y = (fy * h + s * h * 0.12) % h
      ctx.beginPath()
      ctx.arc(x, y, (1 + (i % 3) * 0.6) * dpr, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (tempo === 'nevoeiro') {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.15, w / 2, h / 2, Math.max(w, h) * 0.65)
    g.addColorStop(0, 'rgba(210,215,220,0.12)')
    g.addColorStop(1, 'rgba(210,215,220,0.62)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  } else if (tempo === 'calor') {
    ctx.fillStyle = 'rgba(255,170,60,0.08)'
    ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}

/**
 * Repetição de um lance em caricas, vista de cima. Toca sozinha; `fim` é chamado quando acaba
 * (ou ao carregar em "Continuar"/"Saltar").
 */
/** Lama, poças, geada ou relva queimada pintadas no relvado (em píxeis do relvado; SX/SY passam metros para píxeis). */
function pintarEstadoRelvado(g: CanvasRenderingContext2D, relvado: Relvado, SX: (x: number) => number, SY: (y: number) => number, esc: number, dpr: number): void {
  if (relvado === 'bom') return
  let sm = 4242
  const rnd = () => { sm = (sm * 1103515245 + 12345) >>> 0; return sm / 4294967296 }
  // Zonas mais pisadas: as pequenas áreas, as marcas de penálti e o círculo central.
  const zonas: [number, number, number][] = [[3, 34, 5], [11, 34, 4], [52.5, 34, 6], [102, 34, 5], [94, 34, 4]]
  const mancha = (x: number, y: number, rx: number, ry: number, cor: string) => {
    g.beginPath(); g.ellipse(SX(x), SY(y), rx * esc, ry * esc, rnd() * Math.PI, 0, Math.PI * 2); g.fillStyle = cor; g.fill()
  }
  if (relvado === 'pesado' || relvado === 'encharcado') {
    for (const [zx, zy, r] of zonas) {
      for (let k = 0; k < 9; k++) mancha(zx + (rnd() - 0.5) * r * 1.6, zy + (rnd() - 0.5) * r * 2.4, r * (0.25 + rnd() * 0.45), r * (0.2 + rnd() * 0.35), `rgba(92,64,38,${(0.22 + rnd() * 0.2).toFixed(2)})`)
    }
    // Riscos de pitons na lama.
    g.strokeStyle = 'rgba(70,48,28,0.28)'; g.lineWidth = Math.max(1, 0.2 * esc)
    for (let k = 0; k < 60; k++) {
      const [zx, zy, r] = zonas[k % zonas.length]
      const x = zx + (rnd() - 0.5) * r * 2, y = zy + (rnd() - 0.5) * r * 3
      g.beginPath(); g.moveTo(SX(x), SY(y)); g.lineTo(SX(x + (rnd() - 0.5) * 3), SY(y + (rnd() - 0.5) * 3)); g.stroke()
    }
  }
  if (relvado === 'encharcado') {
    // Poças a brilhar.
    for (let k = 0; k < 14; k++) {
      const x = 8 + rnd() * 89, y = 6 + rnd() * 56, rx = 1.5 + rnd() * 3.5, ry = rx * (0.4 + rnd() * 0.3)
      mancha(x, y, rx, ry, 'rgba(120,150,175,0.35)')
      g.beginPath(); g.ellipse(SX(x - rx * 0.2), SY(y - ry * 0.3), rx * 0.5 * esc, ry * 0.25 * esc, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(230,240,255,0.22)'; g.fill()
    }
  }
  if (relvado === 'gelado') {
    g.fillStyle = 'rgba(225,238,255,0.2)'
    g.fillRect(SX(0), SY(0), 105 * esc, 68 * esc)
    for (let k = 0; k < 900; k++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(SX(rnd() * 105), SY(rnd() * 68), 1.2 * dpr, 1.2 * dpr) }
  }
  if (relvado === 'seco') {
    g.fillStyle = 'rgba(205,185,90,0.1)'
    g.fillRect(SX(0), SY(0), 105 * esc, 68 * esc)
    for (const [zx, zy, r] of zonas) for (let k = 0; k < 5; k++) mancha(zx + (rnd() - 0.5) * r * 1.4, zy + (rnd() - 0.5) * r * 2, r * (0.2 + rnd() * 0.35), r * (0.15 + rnd() * 0.3), 'rgba(196,170,100,0.25)')
  }
}

export function Repeticao2D({ cena, mundo, casa, fora, fim, rotuloFim = 'Continuar', velocidade = 1, autoFim = true, outroJogo, emDireto = false, revelar, tempo, cond, etiqueta }: {
  cena: CenaRepeticao; mundo: Mundo; casa: Clube; fora: Clube; fim: () => void; rotuloFim?: string; velocidade?: number; autoFim?: boolean
  /** Em direto: o desfecho só aparece quando a bola chega ao fim (`revelar` é chamado nesse instante). */
  emDireto?: boolean
  revelar?: () => void
  /** Quando é a repetição de outro jogo: o resultado desse jogo. */
  outroJogo?: string
  /** Tempo do jogo: chuva, neve e nevoeiro desenhados por cima do campo. */
  tempo?: Tempo
  /** Condições completas (relvado com lama/poças/geada, vento com direção). Sem isto, só o `tempo`. */
  cond?: Condicoes
  /** Etiqueta no cabeçalho (ex.: "Resumo 2/5"). */
  etiqueta?: string
}) {
  const tela = useRef<HTMLCanvasElement>(null)
  const caixa = useRef<HTMLDivElement>(null)
  // Só valores simples nas dependências (as condições podem vir num objeto novo a cada desenho).
  const relvadoC = cond?.relvado
  const ventoC: 1 | -1 | 0 = cond?.tempo === 'vento' ? (cond.vento ?? 1) : 0
  const [vez, setVez] = useState(0)
  const [acabou, setAcabou] = useState(false)
  const fimRef = useRef(fim)
  useEffect(() => { fimRef.current = fim }, [fim])
  const revelarRef = useRef(revelar)
  useEffect(() => { revelarRef.current = revelar }, [revelar])
  /** 0 = lance a decorrer, 1 = já houve a falta do penálti, 2 = desfecho conhecido. */
  const [direto] = useState(emDireto)
  const rotRef = useRef(new Map<number, number>())
  const antRef = useRef(new Map<number, [number, number]>())
  const arbRef = useRef<{ x: number; y: number } | null>(null)
  const [marco, setMarco] = useState(emDireto ? 0 : 2)
  const marcoRef = useRef(marco)
  const [camara, setCamara] = useState<Camara>(lerCamara)
  /** VAR no fim da repetição: 0 ainda não, 1 a verificar (imagem parada), 2 decidido. */
  const [varFase, setVarFase] = useState<0 | 1 | 2>(0)
  /** Câmara lenta no lance todo (não só no remate). */
  const [lentaTudo, setLentaTudo] = useState(lerLenta)
  const lentaRef = useRef(lentaTudo)
  useEffect(() => {
    lentaRef.current = lentaTudo
    try { localStorage.setItem(CHAVE_LENTA, lentaTudo ? '1' : '0') } catch { /* sem armazenamento */ }
  }, [lentaTudo])
  const camRef = useRef(camara)
  /** Vista 3D por cima do desenho 2D: o 2D continua a contar o tempo e o 3D mostra o mesmo instante. */
  const [ver3d, setVer3d] = useState(ler3D)
  const relogio = useRef<Relogio>({ t: 0, angulo: false, var: false })
  const coresMemo = useMemo(() => coresJogo(casa, fora), [casa, fora])
  useEffect(() => { try { localStorage.setItem(CHAVE_3D, ver3d ? '1' : '0') } catch { /* sem armazenamento */ } }, [ver3d])
  /** Redesenha já com a câmara nova (também com a repetição parada no fim). */
  const redesenharRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    camRef.current = camara
    redesenharRef.current?.()
    try { localStorage.setItem(CHAVE_CAMARA, camara) } catch { /* sem armazenamento */ }
  }, [camara])

  useEffect(() => {
    const cv = tela.current, cx = caixa.current
    if (!cv || !cx) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const cores = coresJogo(casa, fora)
    const atac = cena.atacante
    // Guarda-redes com cor própria.
    const corGR = (lado: Lado) => (parecidas(cores[lado][0], '#e8c547', 170) ? '#5ec46a' : '#e8c547')
    const rem = mundo.jogadores[cena.rematadorId]
    const pas = cena.passadorId != null ? mundo.jogadores[cena.passadorId] : undefined
    let w = 0, h = 0, esc = 1, dpr = 1
    // Em ecrãs estreitos mostra-se só a parte do campo onde o lance acontece (caricas maiores).
    const xMinLance = Math.min(...cena.bola.map((p) => p.x))
    let x0 = -MARGEM
    const esp = cena.espelhar === true
    // No jogo ao vivo o campo tem um espaço fixo (.lv-palco): encaixa em largura e altura.
    const encaixa = cx.closest('.lv-palco') != null
    const medir = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = cx.clientWidth
      const hMax = encaixa ? cx.clientHeight : Infinity
      // Janela visível em coordenadas do ecrã (depois de rodar o campo, se for o caso).
      const corteMax = Math.max(-MARGEM, Math.min(52, xMinLance - 10))
      let corte = w < 640 && !cena.ambiente ? corteMax : -MARGEM
      if (encaixa && !cena.ambiente && hMax > 0) {
        // Espaço mais alto do que o campo inteiro: mostra só a parte do lance, com caricas maiores.
        const largDesejada = (w * ALT_M) / hMax
        corte = Math.max(-MARGEM, Math.min(corteMax, COMPRIMENTO + MARGEM - largDesejada))
      }
      x0 = esp ? -MARGEM : corte
      const x1 = esp ? COMPRIMENTO - corte : COMPRIMENTO + MARGEM
      const largM = x1 - x0
      h = Math.round((w * ALT_M) / largM)
      if (h > hMax && hMax > 0) { h = Math.floor(hMax); w = Math.floor((h * largM) / ALT_M) }
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      cv.style.height = `${h}px`
      if (encaixa) cv.style.width = `${w}px`
      esc = (w / largM) * dpr
    }
    medir()
    // SX/SY: ecrã (o campo é simétrico); X/Y: posições do lance, rodadas 180° quando a equipa ataca para a esquerda.
    const SX = (x: number) => (x - x0) * esc
    const SY = (y: number) => (y + MARGEM) * esc
    const X = (x: number) => SX(esp ? COMPRIMENTO - x : x)
    const Y = (y: number) => SY(esp ? LARGURA - y : y)
    const rasto: { x: number; y: number }[] = []
    // Relvado pintado uma vez por tamanho (riscas do corte, manchas, sombra nos cantos).
    let relva: HTMLCanvasElement | null = null
    const pintarRelva = () => {
      const c = document.createElement('canvas')
      c.width = cv.width; c.height = cv.height
      const g = c.getContext('2d')
      if (!g) return null
      g.fillStyle = '#1d5e2e'; g.fillRect(0, 0, c.width, c.height)
      const faixas = 14, lf = COMPRIMENTO / faixas
      for (let i = -1; i <= faixas; i++) {
        const xa = SX(lf * i), xb = SX(lf * (i + 1))
        const gr = g.createLinearGradient(xa, 0, xb, 0)
        const base = i % 2 ? [47, 139, 67] : [41, 126, 60]
        gr.addColorStop(0, `rgb(${base[0] - 2},${base[1] - 3},${base[2] - 2})`)
        gr.addColorStop(0.5, `rgb(${base[0] + 2},${base[1] + 3},${base[2] + 1})`)
        gr.addColorStop(1, `rgb(${base[0] - 2},${base[1] - 3},${base[2] - 2})`)
        g.fillStyle = gr
        g.fillRect(xa, SY(-1.5), xb - xa + 1, (LARGURA + 3) * esc)
      }
      // Manchas de relva (sempre as mesmas: semente fixa).
      let sm = 12345
      const rnd = () => { sm = (sm * 1103515245 + 12345) >>> 0; return sm / 4294967296 }
      const n = Math.round((c.width * c.height) / 260)
      for (let i = 0; i < n; i++) {
        const x = rnd() * c.width, y = rnd() * c.height
        g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'
        g.fillRect(x, y, 1.5 * dpr, 1.5 * dpr)
      }
      if (relvadoC) pintarEstadoRelvado(g, relvadoC, SX, SY, esc, dpr)
      // Placas de publicidade à volta.
      const placa = (y0: number, yl: number) => {
        g.fillStyle = '#121820'
        g.fillRect(0, SY(y0), c.width, yl * esc)
        g.font = `800 ${Math.round(yl * esc * 0.62)}px system-ui, sans-serif`
        g.textBaseline = 'middle'; g.textAlign = 'center'
        const nomes = [casa.sigla, 'MISTER-FOOT', fora.sigla]
        const passo = Math.max(80 * dpr, yl * esc * 9)
        for (let x = passo / 2, k = 0; x < c.width; x += passo, k++) {
          const cor = k % 3 === 1 ? '#3ddc84' : k % 3 === 0 ? cores.casa[0] : cores.fora[0]
          const [r1, g1, b1] = rgb(cor)
          g.fillStyle = r1 * 0.3 + g1 * 0.59 + b1 * 0.11 < 70 ? '#e8e8e8' : cor
          g.fillText(nomes[k % 3], x, SY(y0 + yl / 2))
        }
      }
      g.fillStyle = '#0d1117'
      g.fillRect(0, 0, c.width, SY(-BANCADA))
      g.fillRect(0, SY(LARGURA + BANCADA), c.width, c.height - SY(LARGURA + BANCADA))
      placa(-PLACA[1], PLACA[1] - PLACA[0])
      placa(LARGURA + PLACA[0], PLACA[1] - PLACA[0])
      // Vinheta suave.
      const v = g.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.3, c.width / 2, c.height / 2, c.width * 0.75)
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.22)')
      g.fillStyle = v; g.fillRect(0, 0, c.width, c.height)
      return c
    }
    // Rotação de cada carica (rola quando corre) e posição anterior.
    // Guardados entre cenas (o campo ao vivo troca de cena a cada minuto).
    const rot = rotRef.current
    const ant = antRef.current
    // Árbitro: segue a bola com atraso, sem entrar no lance.
    let arb = arbRef.current

    const campo = () => {
      const X = SX, Y = SY
      if (!cv.width || !cv.height) return
      if (!relva || relva.width !== cv.width || relva.height !== cv.height) relva = pintarRelva()
      if (relva && relva.width && relva.height) ctx.drawImage(relva, 0, 0)
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'
      ctx.lineWidth = Math.max(1, 0.18 * esc)
      ctx.strokeRect(X(0), Y(0), COMPRIMENTO * esc, LARGURA * esc)
      ctx.beginPath(); ctx.moveTo(X(52.5), Y(0)); ctx.lineTo(X(52.5), Y(68)); ctx.stroke()
      ctx.beginPath(); ctx.arc(X(52.5), Y(34), 9.15 * esc, 0, Math.PI * 2); ctx.stroke()
      for (const lado of [0, 1]) {
        const x0 = lado ? COMPRIMENTO : 0, s = lado ? -1 : 1
        ctx.strokeRect(X(lado ? x0 - 16.5 : x0), Y(34 - 20.16), 16.5 * esc, 40.32 * esc)
        ctx.strokeRect(X(lado ? x0 - 5.5 : x0), Y(34 - 9.16), 5.5 * esc, 18.32 * esc)
        ctx.beginPath(); ctx.arc(X(x0 + s * 11), Y(34), 0.3 * esc, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill()
        ctx.beginPath()
        const a = Math.acos(5.5 / 9.15)
        if (lado) ctx.arc(X(x0 - 11), Y(34), 9.15 * esc, Math.PI - a, Math.PI + a)
        else ctx.arc(X(x0 + 11), Y(34), 9.15 * esc, -a, a)
        ctx.stroke()
        // Baliza com rede.
        const gx = lado ? X(x0) : X(x0 - 2)
        ctx.fillStyle = 'rgba(255,255,255,0.18)'
        ctx.fillRect(gx, Y(POSTES[0]), 2 * esc, (POSTES[1] - POSTES[0]) * esc)
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'
        ctx.lineWidth = Math.max(0.5, 0.06 * esc)
        for (let yy = POSTES[0]; yy <= POSTES[1]; yy += 0.7) { ctx.beginPath(); ctx.moveTo(gx, Y(yy)); ctx.lineTo(gx + 2 * esc, Y(yy)); ctx.stroke() }
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = Math.max(1.5, 0.25 * esc)
        ctx.strokeRect(gx, Y(POSTES[0]), 2 * esc, (POSTES[1] - POSTES[0]) * esc)
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'
        ctx.lineWidth = Math.max(1, 0.18 * esc)
      }
    }

    const carica = (x: number, y: number, fundo: string, borda: string, num: number | string, destaque: boolean, giro = 0, vel = 0) => {
      const r = Math.max(6 * dpr, RAIO * esc)
      const cxp = X(x), cyp = Y(y)
      // Sombra: a correr, a carica "levanta" um pouco e a sombra afasta-se.
      const lev = Math.min(1, vel / 7)
      ctx.beginPath(); ctx.arc(cxp + r * (0.18 + lev * 0.2), cyp + r * (0.22 + lev * 0.25), r * (1 - lev * 0.06), 0, Math.PI * 2); ctx.fillStyle = `rgba(0,0,0,${0.3 - lev * 0.08})`; ctx.fill()
      // Borda serrilhada da carica (roda quando corre).
      ctx.beginPath()
      const dentes = 21
      for (let i = 0; i <= dentes * 2; i++) {
        const a = (i / (dentes * 2)) * Math.PI * 2 + giro
        const rr = i % 2 ? r : r * 0.9
        const px = cxp + Math.cos(a) * rr, py = cyp + Math.sin(a) * rr
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py)
      }
      ctx.closePath()
      ctx.fillStyle = borda; ctx.fill()
      ctx.beginPath(); ctx.arc(cxp, cyp, r * 0.74, 0, Math.PI * 2); ctx.fillStyle = fundo; ctx.fill()
      // Brilho
      ctx.beginPath(); ctx.arc(cxp - r * 0.25, cyp - r * 0.28, r * 0.32, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill()
      if (destaque) { ctx.beginPath(); ctx.arc(cxp, cyp, r * 1.35, 0, Math.PI * 2); ctx.strokeStyle = '#ffe066'; ctx.lineWidth = Math.max(1.5, r * 0.18); ctx.stroke() }
      // Número com contraste: a cor da borda se se ler bem, senão branco ou preto.
      const lum = (c: string) => { const [r1, g1, b1] = rgb(c); return r1 * 0.3 + g1 * 0.59 + b1 * 0.11 }
      ctx.fillStyle = Math.abs(lum(fundo) - lum(borda)) > 110 ? borda : claro(fundo) ? '#111' : '#fff'
      ctx.font = `700 ${Math.round(r * 0.95)}px system-ui, sans-serif`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(num), cxp, cyp + r * 0.04)
    }

    const etiqueta = (pt: DOMPoint, txt: string) => {
      const r = Math.max(6 * dpr, RAIO * esc) * (cam?.z ?? 1)
      ctx.font = `600 ${Math.max(10, Math.round(Math.min(r, 13 * dpr) * 0.95))}px system-ui, sans-serif`
      const tw = ctx.measureText(txt).width
      const px = pt.x, py = pt.y - r * 1.9
      ctx.fillStyle = 'rgba(10,14,20,0.72)'
      ctx.fillRect(px - tw / 2 - 4, py - r * 0.7, tw + 8, r * 1.4)
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(txt, px, py)
    }

    const faixa = (txt: string, cor: string) => {
      const fs = Math.round(Math.max(12 * dpr, Math.min(cv.width * 0.035, 22 * dpr)))
      ctx.save()
      ctx.font = `800 ${fs}px system-ui, sans-serif`
      const tw = ctx.measureText(txt).width
      const y = cv.height - fs * 1.4
      ctx.fillStyle = 'rgba(10,14,20,0.8)'
      ctx.fillRect(cv.width / 2 - tw / 2 - fs * 0.6, y - fs * 0.8, tw + fs * 1.2, fs * 1.6)
      ctx.fillStyle = cor
      ctx.fillRect(cv.width / 2 - tw / 2 - fs * 0.6, y - fs * 0.8, fs * 0.25, fs * 1.6)
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(txt, cv.width / 2, y)
      ctx.restore()
    }
    // Adeptos na bancada: pontos com as cores dos clubes (os da casa em maioria), saltam com os golos.
    const adeptos: { x: number; y: number; cor: string; fase: number; lado: Lado }[] = []
    {
      let sm = 777
      const rnd = () => { sm = (sm * 1103515245 + 12345) >>> 0; return sm / 4294967296 }
      for (const topo of [true, false]) {
        for (let fila = 0; fila < 4; fila++) {
          for (let x = -MARGEM + 0.6; x < COMPRIMENTO + MARGEM; x += 1.25) {
            if (rnd() < 0.12) continue
            // A ponta direita da bancada de baixo é a dos visitantes.
            const lado: Lado = !topo && x > COMPRIMENTO * 0.78 ? 'fora' : 'casa'
            const cs = cores[lado]
            const r = rnd()
            const cor = r < 0.45 ? cs[0] : r < 0.7 ? cs[1] : ['#d9d2c5', '#3a3f4a', '#8a6a4e', '#c9b38f'][Math.floor(rnd() * 4)]
            const y = topo ? -BANCADA - 0.6 - fila * 0.7 : LARGURA + BANCADA + 0.6 + fila * 0.7
            adeptos.push({ x: x + (rnd() - 0.5) * 0.5, y, cor, fase: rnd() * 6.28, lado })
          }
        }
      }
    }
    const golo = cena.desfecho === 'golo' && !cena.ambiente
    // Os papelinhos e os flashes do golo (sempre os mesmos: semente fixa).
    const papeis = Array.from({ length: 70 }, (_, i) => {
      const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12345.678
      const f1 = a - Math.floor(a), f2 = b - Math.floor(b)
      return { y: 34 + (f1 - 0.5) * 30, vx: -2 - f2 * 9, vy: (f1 - 0.5) * 8, cor: i % 2 ? cores[atac][0] : cores[atac][1], g: f2 * 6.28 }
    })
    const desenharAdeptos = () => {
      const pulo = golo && t > cena.tFim ? Math.max(0, 1 - (t - cena.tFim) / 3) : 0
      for (const a of adeptos) {
        const festa = a.lado === atac ? pulo : 0
        const dy = Math.sin(t * (festa ? 14 : 2) + a.fase) * (0.12 + festa * 0.35)
        const lado = Math.max(1.2, 0.5 * esc)
        ctx.fillStyle = a.cor
        ctx.fillRect(SX(a.x) - lado / 2, SY(a.y + dy) - lado / 2, lado, lado)
        // Flashes das máquinas fotográficas.
        if (festa > 0.2 && Math.sin(a.fase * 97 + Math.floor(t * 9)) > 0.985) {
          ctx.fillStyle = '#fffbe6'
          ctx.beginPath(); ctx.arc(SX(a.x), SY(a.y), lado * 1.6, 0, Math.PI * 2); ctx.fill()
        }
      }
    }

    let t = cena.inicio ?? 0, ultimo = performance.now(), raf = 0, parado = false
    let dtDesenho = 0, giroBola = 0
    let bAnt: { x: number; y: number } | null = null
    // Câmara (em píxeis do ecrã sem câmara): centro, zoom e rotação, suavizados.
    let cam: { x: number; y: number; z: number; rot: number } | null = null
    /** Segunda vista do golo, atrás da baliza e em câmara lenta. */
    let angulo = false
    let tFimAngulo = 0
    // VAR: depois do lance a imagem volta ao passe e pára (linhas do fora de jogo, ou o lance da falta).
    const vr = cena.var
    let varIni = -1, varFeito = false
    const DUR_VAR = 4.8
    const tLinha = (() => {
      if (!vr) return 0
      const iP = cena.passadorId != null ? cena.caricas.findIndex((c) => c.id === cena.passadorId) : -1
      if (iP >= 0) {
        for (let tt = cena.tRemate; tt >= 0; tt -= 0.05) {
          const b = bolaEm(cena, tt), q = caricasEm(cena, tt)[iP]
          if (Math.hypot(b.x - q[0], b.y - q[1]) < 1.6) return tt
        }
      }
      return Math.max(0, cena.tRemate - (vr.motivo === 'foradejogo' ? 0.8 : 0.35))
    })()
    const acabar = () => {
      if (vr && !varFeito) {
        varFeito = true
        varIni = performance.now()
        t = tLinha
        angulo = false
        cam = null
        setVarFase(1)
        return
      }
      t = cena.duracao
      parado = true
      setAcabou(true)
    }
    setVarFase(0)
    const alvoCamara = (b: { x: number; y: number }) => {
      if (angulo) {
        // Atrás da baliza: a baliza fica em cima, perto.
        const golX = esp ? -1 : 1
        return { x: X(COMPRIMENTO - 12), y: Y(34), z: cv.height / (30 * esc), rot: golX > 0 ? -Math.PI / 2 : Math.PI / 2 }
      }
      if (cena.ambiente || camRef.current === 'campo') return { x: cv.width / 2, y: cv.height / 2, z: 1, rot: 0 }
      const perto = t > cena.tRemate - 1 && t < cena.tFim + 1.2
      return { x: X(b.x), y: Y(b.y), z: w < 640 ? (perto ? 1.5 : 1.25) : perto ? 2.1 : 1.6, rot: 0 }
    }
    const aplicarCamara = (b: { x: number; y: number }, salto: boolean) => {
      const a = alvoCamara(b)
      if (!cam || salto || dtDesenho <= 0) cam = { ...a }
      else {
        const k = Math.min(1, dtDesenho * 3.2)
        cam = { x: cam.x + (a.x - cam.x) * k, y: cam.y + (a.y - cam.y) * k, z: cam.z + (a.z - cam.z) * Math.min(1, dtDesenho * 1.8), rot: a.rot }
      }
      // Sem mostrar fora do desenho (só sem rotação).
      if (!cam.rot) {
        const mw = cv.width / (2 * cam.z), mh = cv.height / (2 * cam.z)
        cam.x = Math.max(mw, Math.min(cv.width - mw, cam.x))
        cam.y = Math.max(mh, Math.min(cv.height - mh, cam.y))
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.translate(cv.width / 2, cv.height / 2)
      ctx.rotate(cam.rot)
      ctx.scale(cam.z, cam.z)
      ctx.translate(-cam.x, -cam.y)
    }
    /** Ponto do campo (m) para o ecrã, com a câmara. */
    const noEcra = (mt: DOMMatrix, x: number, y: number) => mt.transformPoint(new DOMPoint(X(x), Y(y)))
    const desenhar = () => {
      if (!cv.width || !cv.height) return
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#0d1117'
      ctx.fillRect(0, 0, cv.width, cv.height)
      const b0 = bolaEm(cena, t)
      aplicarCamara(b0, false)
      const mt = ctx.getTransform()
      campo()
      desenharAdeptos()
      const ps = caricasEm(cena, t)
      const b = bolaEm(cena, t)
      relogio.current = { t, angulo, var: varIni >= 0 }
      const dbg = window as unknown as { __repDebug?: boolean; __rep2d?: unknown }
      if (dbg.__repDebug) dbg.__rep2d = { t, espelhar: esp, jogadores: ps, bola: [b.x, b.y, b.z] }
      // Rasto do carrinho na relva.
      for (const f of cena.acoes ?? []) {
        if (f.tipo !== 'finta' && f.tipo !== 'falta' && f.tipo !== 'joelhos' && f.tipo !== 'desarme') continue
        if (t < f.t - 0.3 || t > f.t + 2) continue
        const fr = Math.min(1, Math.max(0, (t - (f.t - 0.3)) / 0.4))
        ctx.save()
        ctx.globalAlpha = t > f.t + 1.4 ? Math.max(0, (f.t + 2 - t) / 0.6) : 1
        ctx.strokeStyle = 'rgba(120, 80, 40, 0.55)'
        ctx.lineCap = 'round'
        ctx.lineWidth = Math.max(3, RAIO * 1.1 * esc)
        ctx.beginPath(); ctx.moveTo(X(f.de.x), Y(f.de.y))
        ctx.lineTo(X(f.de.x + (f.ate.x - f.de.x) * fr), Y(f.de.y + (f.ate.y - f.de.y) * fr)); ctx.stroke()
        ctx.restore()
      }
      // Quanto cada carica andou desde o último desenho (para rodar e "levantar").
      const vels = ps.map((p, i) => {
        const id = cena.caricas[i].id
        const a = ant.get(id)
        ant.set(id, p)
        if (!a || dtDesenho <= 0) return 0
        const d = Math.hypot(p[0] - a[0], p[1] - a[1])
        if (d > 4) return 0 // corte de plano
        rot.set(id, (rot.get(id) ?? 0) + (d / RAIO) * 0.5 * (i % 2 ? 1 : -1))
        return d / dtDesenho
      })
      // Árbitro: atrás do lance, na diagonal, sem chocar com ninguém.
      const dArb = cena.ambiente && cena.atacante === 'fora' ? -1 : 1
      let alvoArb = { x: Math.max(13, Math.min(b.x - 9 * dArb, 92)), y: b.y < 34 ? Math.min(66, b.y + 11) : Math.max(2, b.y - 11) }
      // Cartão: o árbitro vai ter com o jogador para o mostrar.
      const inc = cena.incidente
      const iInc = inc ? cena.caricas.findIndex((c) => c.id === inc.jogadorId) : -1
      if (inc && inc.tipo !== 'lesao' && iInc >= 0 && t > inc.t - 1.7) {
        const [px, py] = ps[iInc]
        alvoArb = { x: px - 2.6, y: py + (py < 34 ? 2.2 : -2.2) }
      }
      if (!arb || dtDesenho <= 0 || Math.hypot(alvoArb.x - arb.x, alvoArb.y - arb.y) > 40) arb = { ...alvoArb }
      else {
        const dx = alvoArb.x - arb.x, dy = alvoArb.y - arb.y, d = Math.hypot(dx, dy)
        const passo = Math.min(d, (inc ? 8 : 6.5) * dtDesenho)
        if (d > 0.01) arb = { x: arb.x + (dx / d) * passo, y: arb.y + (dy / d) * passo }
      }
      arbRef.current = arb
      carica(arb.x, arb.y, '#15181d', '#f2d200', 'A', false, t * 2, 3)
      // O cartão, levantado por cima da cabeça do árbitro.
      if (inc && inc.tipo !== 'lesao' && t >= inc.t) {
        ctx.save()
        ctx.translate(X(arb.x), Y(arb.y))
        ctx.rotate(-0.25)
        ctx.fillStyle = inc.tipo === 'amarelo' ? '#ffd400' : '#e02020'
        ctx.strokeStyle = '#10141a'; ctx.lineWidth = Math.max(1, 0.12 * esc)
        const cw = 1.1 * esc, ch = 1.6 * esc
        ctx.fillRect(0.6 * esc, -RAIO * esc - ch, cw, ch); ctx.strokeRect(0.6 * esc, -RAIO * esc - ch, cw, ch)
        ctx.restore()
      }
      // Lesão: a equipa médica sai do banco e vai ao jogador.
      if (inc && inc.tipo === 'lesao' && iInc >= 0 && t > inc.t + 1.5) {
        const f = Math.min(1, (t - inc.t - 1.5) / T_MACAS)
        const [px, py] = ps[iInc]
        for (const k of [-1, 1]) {
          const de = { x: 52.5 + k * 1.6, y: LARGURA + 1.6 }
          const ate = { x: px + k * 1.4, y: py + (py < 34 ? -1.2 : 1.2) }
          const mx = de.x + (ate.x - de.x) * f, my = de.y + (ate.y - de.y) * f
          carica(mx, my, '#f4f4f4', '#c62828', '+', false, 0, f < 1 ? 5 : 0)
        }
      }
      // Linha defensiva: tracejado no último defesa (sem o guarda-redes) de quem defende.
      if (cena.linhaDefesa) {
        const ld = cena.linhaDefesa
        let lx: number | undefined
        cena.caricas.forEach((c, i) => {
          if (c.lado !== ld.lado || c.pos === 'GR') return
          const x = ps[i][0]
          if (lx === undefined || (ld.lado === 'casa' ? x < lx : x > lx)) lx = x
        })
        if (lx !== undefined) {
          ctx.save()
          ctx.strokeStyle = ld.linha === 'alta' ? 'rgba(255,224,102,0.7)' : ld.linha === 'baixa' ? 'rgba(143,227,255,0.65)' : 'rgba(255,255,255,0.55)'
          ctx.lineWidth = Math.max(1, 0.18 * esc)
          ctx.setLineDash([0.9 * esc, 0.7 * esc])
          ctx.beginPath(); ctx.moveTo(X(lx), Y(0)); ctx.lineTo(X(lx), Y(LARGURA)); ctx.stroke()
          ctx.setLineDash([])
          if (ld.linha !== 'media') {
            ctx.font = `700 ${Math.max(9, Math.round(1.5 * esc))}px system-ui, sans-serif`
            ctx.fillStyle = ctx.strokeStyle
            ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
            ctx.fillText(ld.linha === 'alta' ? 'LINHA ALTA' : 'LINHA BAIXA', X(lx), Y(esp ? LARGURA : 0) - 2 * dpr)
          }
          ctx.restore()
        }
      }
      // Primeiro os de trás, a bola por cima.
      cena.caricas.forEach((c, i) => {
        const [x, y] = ps[i]
        const gr = c.pos === 'GR'
        const [f, bd] = gr ? [corGR(c.lado), '#1b1b1b'] : cores[c.lado]
        carica(x, y, f, bd, c.num, !cena.ambiente && c.id === cena.rematadorId && t < cena.tFim + 0.2, rot.get(c.id) ?? 0, vels[i])
        // Cansaço: um arco de energia à volta da carica (laranja, depois vermelho) e gotas de suor quando está de rastos.
        if (c.en != null) {
          const r = Math.max(6 * dpr, RAIO * esc)
          const fr = Math.max(0.05, c.en / 60)
          ctx.save()
          ctx.lineCap = 'round'
          ctx.lineWidth = Math.max(1.5, r * 0.2)
          ctx.strokeStyle = 'rgba(10,14,20,0.55)'
          ctx.beginPath(); ctx.arc(X(x), Y(y), r * 1.22, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke()
          ctx.strokeStyle = c.en < 40 ? '#ff5a4e' : '#ffb347'
          ctx.beginPath(); ctx.arc(X(x), Y(y), r * 1.22, Math.PI * 0.85 - Math.PI * 0.7 * fr, Math.PI * 0.85); ctx.stroke()
          if (c.en < 40) {
            for (const k of [0, 1]) {
              const fase = ((t * 1.4 + k * 0.5 + c.id * 0.13) % 1)
              const dx = (k ? 1 : -1) * r * 0.95, dy = -r * 0.9 + fase * r * 1.2
              ctx.globalAlpha = 1 - fase
              ctx.fillStyle = '#9fd8ff'
              ctx.beginPath()
              ctx.moveTo(X(x) + dx, Y(y) + dy - r * 0.32)
              ctx.quadraticCurveTo(X(x) + dx + r * 0.2, Y(y) + dy, X(x) + dx, Y(y) + dy + r * 0.12)
              ctx.quadraticCurveTo(X(x) + dx - r * 0.2, Y(y) + dy, X(x) + dx, Y(y) + dy - r * 0.32)
              ctx.fill()
            }
          }
          ctx.restore()
        }
        // Quem já tem amarelo leva um cartãozinho ao lado da carica (na cena do próprio cartão, só depois de o árbitro o mostrar).
        // No 2.º amarelo o jogador mostra o primeiro até ver o vermelho.
        const doInc = inc != null && inc.jogadorId === c.id
        if (c.am && !(doInc && inc.tipo === 'amarelo' && t < inc.t) && !(doInc && inc.tipo === 'vermelho' && t >= inc.t)) {
          const r = Math.max(6 * dpr, RAIO * esc)
          const cw = Math.max(5 * dpr, r * 0.7), ch = cw * 1.4
          const cx0 = X(x) + r * 0.55, cy0 = Y(y) - r * 1.15
          ctx.fillStyle = '#ffd400'; ctx.fillRect(cx0, cy0, cw, ch)
          ctx.strokeStyle = '#10141a'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.strokeRect(cx0, cy0, cw, ch)
        }
      })
      rasto.push({ x: b.x, y: b.y })
      if (rasto.length > 14) rasto.shift()
      if (rasto.length > 2) {
        ctx.save()
        ctx.lineCap = 'round'
        for (let i = 1; i < rasto.length; i++) {
          const f = i / rasto.length
          ctx.strokeStyle = `rgba(255,255,255,${(0.4 * f).toFixed(3)})`
          ctx.lineWidth = Math.max(1, 0.5 * esc * f)
          ctx.beginPath(); ctx.moveTo(X(rasto[i - 1].x), Y(rasto[i - 1].y)); ctx.lineTo(X(rasto[i].x), Y(rasto[i].y)); ctx.stroke()
        }
        ctx.restore()
      }
      const rb = Math.max(3.2, 0.55 * esc) * (1 + b.z * 0.12)
      ctx.beginPath(); ctx.arc(X(b.x + b.z * 0.35), Y(b.y + b.z * 0.45), Math.max(3, 0.55 * esc), 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill()
      ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), rb, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill()
      ctx.strokeStyle = '#222'; ctx.lineWidth = Math.max(1, rb * 0.22); ctx.stroke()
      // Gomos da bola a rodar.
      giroBola += Math.hypot(b.x - (bAnt?.x ?? b.x), b.y - (bAnt?.y ?? b.y)) * 1.6
      bAnt = b
      ctx.fillStyle = '#2a2a2a'
      for (let k = 0; k < 3; k++) {
        const a = giroBola + (k * Math.PI * 2) / 3
        ctx.beginPath(); ctx.arc(X(b.x) + Math.cos(a) * rb * 0.45, Y(b.y) + Math.sin(a) * rb * 0.45, rb * 0.22, 0, Math.PI * 2); ctx.fill()
      }
      // Golo: a rede estica onde a bola entrou.
      if (cena.desfecho === 'golo' && t > cena.tFim && t < cena.tFim + 1.4) {
        const f = Math.sin(Math.min(1, (t - cena.tFim) / 1.4) * Math.PI)
        ctx.save()
        ctx.strokeStyle = `rgba(255,255,255,${(0.7 * f).toFixed(3)})`
        ctx.lineWidth = Math.max(1, 0.12 * esc)
        ctx.beginPath()
        ctx.ellipse(X(COMPRIMENTO + 1.8), Y(b.y), 0.9 * esc * f + 1, 2.2 * esc, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      // Papelinhos a voar para a baliza no golo.
      if (golo && t > cena.tFim && t < cena.tFim + 3) {
        const dt = t - cena.tFim
        for (const p of papeis) {
          const px = COMPRIMENTO + 6 + p.vx * dt, py = p.y + p.vy * dt * 0.6
          ctx.save()
          ctx.translate(X(px), Y(py)); ctx.rotate(p.g + dt * 6)
          ctx.globalAlpha = Math.max(0, 1 - dt / 3)
          ctx.fillStyle = p.cor
          ctx.fillRect(-0.35 * esc, -0.15 * esc, 0.7 * esc, 0.3 * esc)
          ctx.restore()
        }
      }
      // A partir daqui, letras sem câmara (tamanho fixo), nos sítios certos.
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      if (tempo) desenharTempo(ctx, cv.width, cv.height, tempo, performance.now() / 1000, dpr, ventoC)
      const P = (x: number, y: number) => noEcra(mt, x, y)
      // Nomes do passe e do remate.
      const iR = cena.caricas.findIndex((c) => c.id === cena.rematadorId)
      if (rem && iR >= 0) etiqueta(P(ps[iR][0], ps[iR][1]), rem.curto)
      if (pas && t < cena.tRemate) {
        const iP = cena.caricas.findIndex((c) => c.id === cena.passadorId)
        if (iP >= 0) etiqueta(P(ps[iP][0], ps[iP][1]), pas.curto)
      }
      // "Finta!", "Tabelinha!", "Chapéu!", "Grande defesa!" por cima de quem a faz.
      const rLetra = Math.min(Math.max(6 * dpr, RAIO * esc) * (cam?.z ?? 1), 16 * dpr)
      for (const f of cena.acoes ?? []) {
        const rot = ROTULO_ACAO[f.tipo]
        if (!rot || t < f.t - 0.15 || t > f.t + 0.9) continue
        const iA = cena.caricas.findIndex((c) => c.id === f.autorId)
        if (iA < 0) continue
        const r = rLetra
        const pt = P(ps[iA][0], ps[iA][1])
        ctx.save()
        ctx.font = `800 ${Math.round(r * 1.2)}px system-ui, sans-serif`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.lineWidth = Math.max(2, r * 0.25); ctx.strokeStyle = '#10141a'; ctx.fillStyle = rot[1]
        const sobe = (t - f.t) * r * 1.5
        ctx.strokeText(rot[0], pt.x, pt.y + r * 3 - sobe)
        ctx.fillText(rot[0], pt.x, pt.y + r * 3 - sobe)
        ctx.restore()
      }
      // Falta que dá penálti: apito e "Penálti!" (nos cartões, "Falta!").
      for (const f of cena.acoes ?? []) {
        if (f.tipo !== 'falta' || t < f.t || t > (cena.cortes?.[0] ?? f.t + 1.2)) continue
        const txtFalta = cena.origem === 'penalti' ? 'Penálti!' : 'Falta!'
        const iV = cena.caricas.findIndex((c) => c.id === f.vitimaId)
        if (iV < 0) continue
        const r = rLetra
        const pt = P(ps[iV][0], ps[iV][1])
        ctx.save()
        ctx.font = `800 ${Math.round(r * 1.5)}px system-ui, sans-serif`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.lineWidth = Math.max(2, r * 0.3); ctx.strokeStyle = '#10141a'; ctx.fillStyle = '#ff6b5e'
        ctx.strokeText(txtFalta, pt.x, pt.y + r * 3.2)
        ctx.fillText(txtFalta, pt.x, pt.y + r * 3.2)
        ctx.restore()
      }
      // "Amarelo!" / "Vermelho!" ao lado do árbitro.
      if (inc && inc.tipo !== 'lesao' && t >= inc.t && t < inc.t + 1.8 && arb) {
        const r = rLetra
        const pt = P(arb.x, arb.y)
        ctx.save()
        ctx.font = `900 ${Math.round(r * 1.6)}px system-ui, sans-serif`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.lineWidth = Math.max(2, r * 0.3); ctx.strokeStyle = '#10141a'; ctx.fillStyle = inc.tipo === 'amarelo' ? '#ffd400' : '#ff4d4d'
        const txt = inc.tipo === 'amarelo' ? 'Amarelo!' : 'Vermelho!'
        ctx.strokeText(txt, pt.x, pt.y - r * 3.2)
        ctx.fillText(txt, pt.x, pt.y - r * 3.2)
        ctx.restore()
      }
      // Corte para a marcação: escurece e volta.
      for (const tc of cena.cortes ?? []) {
        const d = Math.abs(t - tc)
        if (d > 0.35) continue
        ctx.fillStyle = `rgba(6,10,14,${(1 - d / 0.35).toFixed(3)})`
        ctx.fillRect(0, 0, cv.width, cv.height)
      }
      // Festejo: uma faixa em baixo.
      if (golo && !angulo && cena.festa && t > cena.festa.t + 0.6 && t < cena.festa.t + 3.5) {
        faixa(TEXTO_FESTA[cena.festa.tipo], cores[atac][0])
      }
      if (angulo) faixa('Outro ângulo · atrás da baliza', '#e5675c')
      // Grande "GOLO!" no fim.
      if (golo && !angulo && t > cena.tFim && t < cena.tFim + 1.6) {
        const f = Math.min(1, (t - cena.tFim) / 0.35)
        ctx.save()
        ctx.globalAlpha = f * Math.min(1, (cena.tFim + 1.6 - t) / 0.4)
        ctx.font = `900 ${Math.round(Math.min(cv.width * 0.16, cv.height * 0.2) * (0.8 + 0.2 * f))}px system-ui, sans-serif`
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.lineWidth = Math.max(3, cv.height * 0.012)
        ctx.strokeStyle = cores[atac][1]
        ctx.fillStyle = cores[atac][0]
        ctx.strokeText('GOLO!', cv.width / 2, cv.height / 2)
        ctx.fillText('GOLO!', cv.width / 2, cv.height / 2)
        ctx.restore()
      }
      // VAR: imagem parada no passe, as linhas (ou o lance) e a decisão.
      if (vr && varIni >= 0) {
        const s = (performance.now() - varIni) / 1000
        const fs = Math.max(12 * dpr, Math.min(cv.width * 0.035, 26 * dpr))
        ctx.save()
        ctx.fillStyle = 'rgba(8,18,48,0.32)'
        ctx.fillRect(0, 0, cv.width, cv.height)
        const yAt = iR >= 0 ? ps[iR][1] : LARGURA / 2
        const xAt0 = iR >= 0 ? ps[iR][0] : COMPRIMENTO - 11
        const linha = (x: number, cor: string) => {
          const a = P(x, -1), b = P(x, LARGURA + 1)
          ctx.strokeStyle = cor
          ctx.lineWidth = Math.max(2, 2.2 * dpr)
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
        }
        const anel = (x: number, y: number, cor: string, txt: string) => {
          const c = P(x, y)
          const r = Math.max(10 * dpr, RAIO * 2.2 * esc * (cam?.z ?? 1))
          ctx.strokeStyle = cor
          ctx.lineWidth = Math.max(2, 2.5 * dpr)
          ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.stroke()
          ctx.font = `800 ${Math.round(fs * 0.8)}px system-ui, sans-serif`
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
          ctx.lineWidth = Math.max(2, fs * 0.15); ctx.strokeStyle = '#0a0e14'; ctx.fillStyle = cor
          ctx.strokeText(txt, c.x, c.y - r - fs * 0.6)
          ctx.fillText(txt, c.x, c.y - r - fs * 0.6)
        }
        if (vr.motivo === 'foradejogo') {
          // Penúltimo defensor (o guarda-redes costuma ser o último) e o avançado no momento do passe.
          const xs = cena.caricas.map((c, i) => (c.lado !== atac ? ps[i][0] : -1)).filter((v) => v >= 0).sort((a, b) => b - a)
          const xDef = xs[1] ?? xs[0] ?? COMPRIMENTO - 11
          const m = vr.margem ?? 0
          const xAt = m > 0 ? Math.max(xAt0, xDef + Math.max(0.35, m * 0.03)) : Math.min(xAt0, xDef - Math.max(0.3, -m * 0.03))
          if (s > 0.5) linha(xDef, '#4fc3f7')
          if (s > 1.2) {
            const cor = m > 0 ? '#ff5252' : '#69f0ae'
            linha(xAt, cor)
            anel(xAt, yAt, cor, `${Math.abs(m)} cm`)
          }
        } else if (s > 0.6) {
          anel(xAt0, yAt, '#ffd54f', vr.motivo === 'falta' ? 'Falta?' : vr.motivo === 'mao' ? 'Mão?' : `${NOME_MOTIVO[vr.motivo]}?`)
        }
        // Caixa do VAR em cima; a decisão no fim.
        const titulo = vr.pedido ? 'REVISÃO PEDIDA' : 'VAR'
        const sub = s < 2.6 ? `A verificar: ${NOME_MOTIVO[vr.motivo]}...` : vr.decisao === 'anulado' ? `Decisão: ${NOME_MOTIVO[vr.motivo]}` : 'Decisão: lance legal'
        ctx.font = `900 ${Math.round(fs)}px system-ui, sans-serif`
        const tw = Math.max(ctx.measureText(titulo).width, (ctx.font = `700 ${Math.round(fs * 0.7)}px system-ui, sans-serif`, ctx.measureText(sub).width))
        const bx = fs * 0.6, by = fs * 0.6, bw = tw + fs * 1.4, bh = fs * 2.3
        ctx.fillStyle = 'rgba(10,14,22,0.88)'
        ctx.fillRect(bx, by, bw, bh)
        ctx.fillStyle = '#3d7bff'
        ctx.fillRect(bx, by, fs * 0.25, bh)
        ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#fff'
        ctx.font = `900 ${Math.round(fs)}px system-ui, sans-serif`
        ctx.fillText(titulo, bx + fs * 0.6, by + fs * 0.25)
        ctx.font = `700 ${Math.round(fs * 0.7)}px system-ui, sans-serif`
        ctx.fillStyle = '#c9d4e3'
        ctx.fillText(sub, bx + fs * 0.6, by + fs * 1.35)
        if (s > 2.6) {
          const f = Math.min(1, (s - 2.6) / 0.3)
          const txt = vr.decisao === 'anulado' ? 'GOLO ANULADO' : 'GOLO VALIDADO'
          ctx.globalAlpha = f
          ctx.font = `900 ${Math.round(Math.min(cv.width * 0.1, cv.height * 0.15))}px system-ui, sans-serif`
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
          ctx.lineWidth = Math.max(3, cv.height * 0.012)
          ctx.strokeStyle = '#0a0e14'
          ctx.fillStyle = vr.decisao === 'anulado' ? '#ff5252' : '#69f0ae'
          ctx.strokeText(txt, cv.width / 2, cv.height / 2)
          ctx.fillText(txt, cv.width / 2, cv.height / 2)
        }
        ctx.restore()
      }
    }
    const passo = (agora: number) => {
      const dtR = Math.min(0.05, (agora - ultimo) / 1000)
      ultimo = agora
      // Câmara lenta no remate (não no campo ao vivo) e na segunda vista do golo.
      if (varIni >= 0) {
        ultimo = agora
        if ((agora - varIni) / 1000 >= DUR_VAR) { varIni = -1; setVarFase(2); revelarRef.current?.(); acabar() }
        desenhar()
        if (!parado) raf = requestAnimationFrame(passo)
        return
      }
      const lenta = !cena.ambiente && (angulo || (t > cena.tRemate - 0.35 && t < cena.tFim + 0.25)) ? (angulo ? 0.4 : 0.5) : 1
      dtDesenho = parado ? 0 : dtR * velocidade * lenta * (lentaRef.current && !cena.ambiente && (!direto || marcoRef.current === 2) ? 0.45 : 1)
      if (!parado) {
        t += dtDesenho
        if (angulo && t >= tFimAngulo) { angulo = false; cam = null; acabar() }
        else if (golo && !angulo && t >= cena.duracao && tFimAngulo === 0) {
          // Golo: volta atrás e mostra outra vez, de trás da baliza.
          angulo = true
          tFimAngulo = Math.min(cena.duracao, cena.tFim + 0.9)
          t = Math.max(0, cena.tRemate - 1.4)
          cam = null
          rasto.length = 0
        }
        const falta = cena.acoes?.find((a) => a.tipo === 'falta')
        const m = t >= cena.tFim ? 2 : falta && t >= falta.t ? 1 : 0
        if (m > marcoRef.current) {
          marcoRef.current = m
          setMarco(m)
          if (m === 2 && !vr) revelarRef.current?.()
        }
        if (!angulo && !parado && varIni < 0 && t >= cena.duracao) acabar()
      }
      desenhar()
      if (!parado) raf = requestAnimationFrame(passo)
    }
    redesenharRef.current = () => { cam = null; desenhar() }
    setAcabou(false)
    if (marcoRef.current === 2) setMarco(2)
    raf = requestAnimationFrame(passo)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { medir(); if (parado) desenhar() }) : null
    ro?.observe(cx)
    return () => { cancelAnimationFrame(raf); ro?.disconnect() }
  }, [cena, mundo, casa, fora, vez, velocidade, tempo, relvadoC, ventoC])

  // Depois de acabar, segue sozinha ao fim de um instante.
  useEffect(() => {
    if (!acabou || !autoFim) return
    const t = setTimeout(() => fimRef.current(), 900)
    return () => clearTimeout(t)
  }, [acabou, autoFim])

  const lado = cena.atacante === 'casa' ? casa : fora
  const TEASER: Record<CenaRepeticao['origem'], string> = {
    jogada: `Ataque perigoso ${doNome(lado.nome)}...`, contra: `Contra-ataque ${doNome(lado.nome)}!`, canto: `Canto ${paraNome(lado.nome)}...`,
    livre: `Livre perigoso ${paraNome(lado.nome)}...`, longe: `${ONome(lado.nome)} arrisca de longe...`, penalti: `${ONome(lado.nome)} entra na área...`,
  }
  const tipo = cena.incidente ? TIPO_INCIDENTE[cena.incidente.tipo] : cena.origem === 'penalti' && marco === 0 ? 'Jogada' : ORIGEM[cena.origem]
  const texto = cena.var && marco === 2 && varFase < 2 ? (varFase === 1 ? 'O VAR está a ver o lance...' : 'Golo! Mas o lance vai ser verificado...') : marco === 2 ? cena.texto : cena.origem === 'penalti' && marco === 1 ? `Penálti ${paraNome(lado.nome)}!` : TEASER[cena.origem]
  if (cena.ambiente) {
    return (
      <div className="cartao campo-vivo" data-testid="campo-vivo">
        <div className="rep-tela" ref={caixa}><canvas ref={tela} /></div>
      </div>
    )
  }
  return (
    <div className="cartao repeticao" data-testid="repeticao">
      <div className="rep-cab">
        <span className="rep-min">{cena.minuto}'</span>
        {direto && <span className={`rep-direto ${marco === 2 ? 'rep-de-novo' : ''}`}>{marco !== 2 && <span className="rep-ponto" aria-hidden="true" />}{marco === 2 ? 'Repetição' : 'Em direto'}</span>}
        <span className="rep-tipo">{tipo} · {(cena.incidente ? (cena.atacante === 'casa' ? fora : casa) : lado).sigla}</span>
        {etiqueta && <span className="rep-direto rep-etiqueta">{etiqueta}</span>}
        {outroJogo && <span className="rep-outro">Noutro jogo: {outroJogo}</span>}
        <span className="rep-texto">{texto}</span>
      </div>
      <div className={`rep-tela ${ver3d && varFase !== 1 ? 'com-3d' : ''}`} ref={caixa}>
        <canvas ref={tela} />
        {ver3d && varFase !== 1 && (
          <Suspense fallback={<div className="rep3d"><div className="rep3d-aviso">A carregar o 3D...</div></div>}>
            <Repeticao3D cena={cena} casa={casa} fora={fora} cores={coresMemo} relogio={relogio} />
          </Suspense>
        )}
      </div>
      <div className="rep-botoes">
        <button className="botao com-ico" onClick={() => setVez((v) => v + 1)}><Icone n="repetir" />Ver outra vez</button>
        <button className={`botao com-ico ${lentaTudo ? 'ativo' : ''}`} data-testid="rep-lenta" aria-pressed={lentaTudo} title="Ver o lance todo em câmara lenta" onClick={() => setLentaTudo((v) => !v)}><Icone n="lento" />Câmara lenta</button>
        <button className={`botao com-ico ${ver3d ? 'ativo' : ''}`} data-testid="rep-3d-botao" aria-pressed={ver3d} title="Ver a repetição em 3D (teste)" onClick={() => setVer3d((v) => !v)}><Icone n="camara" />{ver3d ? 'Ver em 2D' : '3D (teste)'}</button>
        <button className="botao com-ico" data-testid="rep-camara" title="Câmara que segue a bola ou o campo inteiro" onClick={() => setCamara((c) => (c === 'perto' ? 'campo' : 'perto'))}><Icone n="camara" />{camara === 'perto' ? 'Câmara: perto' : 'Câmara: campo'}</button>
        <button className="botao principal com-ico" onClick={() => fimRef.current()}>{rotuloFim}<Icone n="seguinte" /></button>
      </div>
    </div>
  )
}
