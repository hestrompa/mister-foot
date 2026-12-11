// Repetição 3D (protótipo): lê a MESMA cena da repetição 2D (quadros das caricas e bola com altura)
// e diz, para cada instante, onde está cada jogador, para onde está virado e que animações toca.
// Não inventa movimento: a posição é sempre a de caricasEm/bolaEm; aqui só se escolhe a pose.
// Sem Three.js (corre nos testes); o desenho está em src/ui/Repeticao3D.tsx.
import { bolaEm, caricasEm, COMPRIMENTO, LARGURA, type CenaRepeticao } from './repeticao'

/** Clipes do jogador 3D (public/3d/jogador.glb, ver tools/3d/exportar.mjs) e duração em segundos. */
export const DURACAO_CLIPE = {
  parado: 4, andar: 1.03, trote: 0.8, correr: 0.73, sprint: 0.67, recuar: 0.8,
  chuto: 1.2, chuto_corrida: 1.23, passe: 0.5, cabeca: 2.3,
  gr_parado: 4.6, gr_mergulho: 3.37, gr_mergulho_m: 3.37, gr_agarra: 1.2,
  carrinho: 1.7, queda: 1.57, deitado: 1.5, festa: 4, vitoria: 4.47, zangado: 2.17,
} as const
export type Clipe = keyof typeof DURACAO_CLIPE
/** Clipes que repetem (os outros param na última pose). */
export const CLIPE_EM_CICLO: ReadonlySet<Clipe> = new Set<Clipe>(['parado', 'andar', 'trote', 'correr', 'sprint', 'recuar', 'gr_parado', 'deitado', 'festa'])

/** Instante (s dentro do clipe) em que o pé (ou a cabeça, ou o corpo) toca na bola. */
export const CONTACTO: Partial<Record<Clipe, number>> = {
  chuto: 0.7, chuto_corrida: 0.65, passe: 0.27, cabeca: 0.95, carrinho: 0.55, gr_mergulho: 0.75, gr_mergulho_m: 0.75, gr_agarra: 0.45,
}

/** Passada (m por ciclo) de cada clipe de deslocação, para os pés acompanharem a velocidade. */
const PASSADA: Partial<Record<Clipe, number>> = { andar: 1.5, trote: 2.9, correr: 4.4, sprint: 5.2, recuar: 2.2 }

/** Uma animação a tocar: o clipe, o tempo dentro dele e o peso (0 a 1). */
export interface Camada { clipe: Clipe; tempo: number; peso: number }

/** Estado 3D de um jogador num instante. x/y em metros do campo, já virados como no desenho 2D. */
export interface Pose3D { x: number; y: number; rumo: number; camadas: Camada[] }

/** Animação de um momento (chuto, mergulho, queda...): começa em t0 e acaba em t1 (ou fica até ao fim). */
interface Momento { clipe: Clipe; t0: number; t1: number; depois?: Clipe }

export interface Preparada3D {
  cena: CenaRepeticao
  /** Por quadro e jogador: velocidade (m/s), rumo suavizado (rad) e fase da passada. */
  vel: number[][]
  rumo: number[][]
  fase: number[][]
  momentos: Momento[][]
  gr: boolean[]
}

/** Posição do campo (m) como aparece no desenho: rodada 180° quando a cena é espelhada. */
export function noDesenho(cena: CenaRepeticao, x: number, y: number): [number, number] {
  return cena.espelhar ? [COMPRIMENTO - x, LARGURA - y] : [x, y]
}

/** Posições dos 22 jogadores no instante t (as mesmas do 2D, viradas como no desenho). */
export function jogadores3D(cena: CenaRepeticao, t: number): [number, number][] {
  return caricasEm(cena, t).map(([x, y]) => noDesenho(cena, x, y))
}

/** Bola no instante t: x/y no desenho e altura z (m). */
export function bola3D(cena: CenaRepeticao, t: number): { x: number; y: number; z: number } {
  const b = bolaEm(cena, t)
  const [x, y] = noDesenho(cena, b.x, b.y)
  return { x, y, z: b.z }
}

const angDif = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const suave = (a: number, b: number, x: number) => { const f = Math.min(1, Math.max(0, (x - a) / (b - a))); return f * f * (3 - 2 * f) }

/** Prepara a cena: velocidades, rumos e os momentos de cada jogador (toques na bola, mergulhos, quedas, festejos). */
export function preparar3D(cena: CenaRepeticao): Preparada3D {
  const n = cena.caricas.length, nq = cena.quadros.length
  const q = cena.quadros.map((f) => f.map(([x, y]) => noDesenho(cena, x, y)))
  const cortes = cena.cortes ?? []
  const atravessaCorte = (k0: number, k1: number) => cortes.some((c) => c > k0 * cena.dt && c <= k1 * cena.dt + 1e-6)
  const vel: number[][] = [], rumo: number[][] = [], fase: number[][] = []
  const gr = cena.caricas.map((c) => c.pos === 'GR')
  // Velocidade média numa janela de ±0.25 s (sem atravessar cortes de plano).
  const vx: number[][] = [], vy: number[][] = []
  const w = Math.max(1, Math.round(0.25 / cena.dt))
  for (let k = 0; k < nq; k++) {
    const a = Math.max(0, k - w), b = Math.min(nq - 1, k + w)
    let ka = a, kb = b
    while (ka < k && atravessaCorte(ka, k)) ka++
    while (kb > k && atravessaCorte(k, kb)) kb--
    const dtj = (kb - ka) * cena.dt
    vx.push(q[k].map((_, i) => (dtj > 0 ? (q[kb][i][0] - q[ka][i][0]) / dtj : 0)))
    vy.push(q[k].map((_, i) => (dtj > 0 ? (q[kb][i][1] - q[ka][i][1]) / dtj : 0)))
  }
  // Rumo: para onde corre (depressa) ou para a bola (parado); roda no máximo 9 rad/s; salta nos cortes.
  const r0: number[] = []
  for (let k = 0; k < nq; k++) {
    const t = k * cena.dt
    const b = bola3D(cena, t)
    const vk: number[] = [], rk: number[] = [], fk: number[] = []
    for (let i = 0; i < n; i++) {
      const s = Math.hypot(vx[k][i], vy[k][i])
      vk.push(s)
      const [px, py] = q[k][i]
      const paraBola = Math.atan2(b.y - py, b.x - px)
      const aCorrer = Math.atan2(vy[k][i], vx[k][i])
      const pBola = Math.hypot(b.x - px, b.y - py) < 0.4 ? 0 : 1 - suave(1.2, 3.2, s)
      // A recuar (defesa de frente para a bola a andar para trás): continua virado para a bola.
      const deCostas = s > 0.8 && s < 4.5 && Math.cos(angDif(aCorrer, paraBola)) < -0.45
      const alvo = deCostas ? paraBola : pBola >= 0.999 ? paraBola : pBola <= 0.001 ? aCorrer : aCorrer + angDif(aCorrer, paraBola) * pBola
      if (k === 0 || (k > 0 && atravessaCorte(k - 1, k))) r0[i] = alvo
      else r0[i] += Math.max(-0.9, Math.min(0.9, angDif(r0[i], alvo)))
      rk.push(r0[i])
      // Fase da passada (ciclos), somada pelo caminho percorrido.
      const ant = k > 0 && !atravessaCorte(k - 1, k) ? Math.hypot(q[k][i][0] - q[k - 1][i][0], q[k][i][1] - q[k - 1][i][1]) : 0
      const pas = s < 3 ? PASSADA.andar! + (PASSADA.trote! - PASSADA.andar!) * suave(1.5, 3.5, s) : PASSADA.trote! + (PASSADA.correr! - PASSADA.trote!) * suave(3.5, 6.5, s)
      fk.push((k > 0 ? fase[k - 1][i] : (i * 0.37) % 1) + ant / pas)
    }
    vel.push(vk); rumo.push(rk); fase.push(fk)
  }
  return { cena, vel, rumo, fase, momentos: momentosDe(cena, q, vel, gr), gr }
}

function momentosDe(cena: CenaRepeticao, q: [number, number][][], vel: number[][], gr: boolean[]): Momento[][] {
  const n = cena.caricas.length
  const mom: Momento[][] = Array.from({ length: n }, () => [])
  const idx = (id: number | undefined) => (id == null ? -1 : cena.caricas.findIndex((c) => c.id === id))
  const posEm = (i: number, t: number) => q[Math.min(q.length - 1, Math.max(0, Math.round(t / cena.dt)))][i]
  const ocupado = (i: number, t0: number, t1: number) => mom[i].some((m) => t0 < m.t1 && t1 > m.t0)
  const juntar = (i: number, m: Momento) => { if (i >= 0 && !ocupado(i, m.t0, m.t1)) mom[i].push(m) }
  const atac = cena.atacante
  // 1) Carrinhos, faltas e lesões (dos lances 2D).
  for (const a of cena.acoes ?? []) {
    const iv = idx(a.vitimaId), ia = idx(a.autorId)
    if (a.tipo === 'finta' || a.tipo === 'desarme') juntar(a.tipo === 'finta' ? iv : ia, { clipe: 'carrinho', t0: a.t - CONTACTO.carrinho!, t1: a.t - CONTACTO.carrinho! + DURACAO_CLIPE.carrinho })
    else if (a.tipo === 'falta') juntar(iv, { clipe: 'queda', t0: a.t, t1: (cena.cortes?.[0] ?? a.t + 3), depois: 'deitado' })
    else if (a.tipo === 'joelhos') juntar(ia, { clipe: 'carrinho', t0: a.t - 0.2, t1: a.t + 1.6 })
  }
  if (cena.incidente?.tipo === 'lesao') juntar(idx(cena.incidente.jogadorId), { clipe: 'queda', t0: cena.incidente.t - 0.6, t1: cena.duracao + 1, depois: 'deitado' })
  // 2) Toques na bola: onde a bola muda de velocidade de repente, perto de um jogador.
  const bola = cena.bola
  let ultimoToque = -9
  for (let j = 1; j < bola.length - 1; j++) {
    const p = bola[j], a = bola[j - 1], b = bola[j + 1]
    const dta = p.t - a.t, dtb = b.t - p.t
    if (dta <= 0 || dtb <= 0) continue
    const v0 = [(p.x - a.x) / dta, (p.y - a.y) / dta], v1 = [(b.x - p.x) / dtb, (b.y - p.y) / dtb]
    const s1 = Math.hypot(v1[0], v1[1])
    if (Math.hypot(v1[0] - v0[0], v1[1] - v0[1]) < 4 || s1 < 5) continue
    if (cena.cortes?.some((c) => Math.abs(c - p.t) < 0.15)) continue
    const [bx, by] = noDesenho(cena, p.x, p.y)
    let mi = -1, md = 2.2
    for (let i = 0; i < cena.caricas.length; i++) {
      const [x, y] = posEm(i, p.t)
      const d = Math.hypot(x - bx, y - by)
      if (d < md) { md = d; mi = i }
    }
    if (mi < 0 || p.t - ultimoToque < 0.35) continue
    ultimoToque = p.t
    const c = cena.caricas[mi]
    const remate = c.id === cena.rematadorId && Math.abs(p.t - cena.tRemate) < 0.3
    let clipe: Clipe
    if (gr[mi] && c.lado !== atac) clipe = 'gr_agarra'
    else if (p.z > 1.2) clipe = 'cabeca'
    else if (remate) clipe = (vel[Math.round(p.t / cena.dt)]?.[mi] ?? 0) > 3 ? 'chuto_corrida' : 'chuto'
    else clipe = 'passe'
    const t0 = p.t - (CONTACTO[clipe] ?? 0.3)
    const dur = clipe === 'cabeca' ? 1.6 : clipe === 'chuto' || clipe === 'chuto_corrida' ? 1.1 : clipe === 'gr_agarra' ? 1.2 : DURACAO_CLIPE[clipe]
    juntar(mi, { clipe, t0, t1: t0 + dur })
  }
  // 3) Guarda-redes que defende: mergulha para o lado para onde a carica se mexe depois do remate.
  for (let i = 0; i < n; i++) {
    if (!gr[i] || cena.caricas[i].lado === atac) continue
    const ta = cena.tRemate, tb = Math.min(cena.duracao, cena.tRemate + 0.9)
    const pa = posEm(i, ta), pb = posEm(i, tb)
    const dy = pb[1] - pa[1]
    if (Math.abs(dy) < 1.1) continue
    // O guarda-redes olha para o meio-campo: com o desenho normal está na baliza da direita (olha para -x).
    const olhaMenosX = pa[0] > COMPRIMENTO / 2
    const paraDireitaDele = olhaMenosX ? dy < 0 : dy > 0
    const clipe: Clipe = paraDireitaDele ? 'gr_mergulho' : 'gr_mergulho_m'
    const tb2 = cena.tFim
    mom[i] = mom[i].filter((m) => m.t1 < ta - 0.2)
    mom[i].push({ clipe, t0: tb2 - CONTACTO[clipe]!, t1: cena.duracao + 1 })
  }
  // 4) Festejo do golo: o marcador e quem está perto; quem falha leva as mãos à cabeça.
  const ir = idx(cena.rematadorId)
  if (cena.festa && ir >= 0) {
    for (let i = 0; i < n; i++) {
      if (cena.caricas[i].lado !== atac || gr[i]) continue
      const t0 = i === ir ? Math.max(cena.festa.t, cena.tFim + 0.6) : cena.festa.t + 0.8
      juntar(i, { clipe: i === ir ? 'festa' : 'vitoria', t0, t1: cena.duracao + 2 })
    }
  } else if (ir >= 0 && cena.desfecho !== 'golo' && !cena.ambiente && !cena.incidente) {
    juntar(ir, { clipe: 'zangado', t0: cena.tFim + 0.3, t1: cena.tFim + 0.3 + DURACAO_CLIPE.zangado })
  }
  for (const m of mom) m.sort((a, b) => a.t0 - b.t0)
  return mom
}

/** Pose do jogador i no instante t. */
export function pose3D(p: Preparada3D, i: number, t: number): Pose3D {
  const cena = p.cena
  const [x, y] = jogadores3D(cena, t)[i]
  const kf = Math.min(p.vel.length - 1, Math.max(0, t / cena.dt))
  const k0 = Math.floor(kf), k1 = Math.min(p.vel.length - 1, k0 + 1), f = kf - k0
  const s = p.vel[k0][i] * (1 - f) + p.vel[k1][i] * f
  const rumo = p.rumo[k0][i] + angDif(p.rumo[k0][i], p.rumo[k1][i]) * f
  const fase = p.fase[k0][i] * (1 - f) + p.fase[k1][i] * f
  const camadas: Camada[] = []
  // Deslocação: dois clipes vizinhos misturados pela velocidade, com a mesma fase da passada.
  const ciclo = (c: Clipe, peso: number) => { if (peso > 0.001) camadas.push({ clipe: c, tempo: (((fase % 1) + 1) % 1) * DURACAO_CLIPE[c], peso }) }
  const parado: Clipe = p.gr[i] ? 'gr_parado' : 'parado'
  const tParado = (t + i * 0.83) % DURACAO_CLIPE[parado]
  const b = bola3D(cena, t)
  const paraBola = Math.atan2(b.y - y, b.x - x)
  const vx = Math.cos(rumo), vy = Math.sin(rumo)
  // A recuar: o corpo olha para a bola mas o movimento é para trás.
  const recua = s > 0.8 && s < 4.5 && Math.cos(angDif(rumo, paraBola)) > 0.7 && (() => {
    const k = Math.round(kf), ka = Math.max(0, k - 1), kb = Math.min(cena.quadros.length - 1, k + 1)
    const qa = jogadores3D(cena, ka * cena.dt)[i], qb = jogadores3D(cena, kb * cena.dt)[i]
    return (qb[0] - qa[0]) * vx + (qb[1] - qa[1]) * vy < -0.05
  })()
  const loc: [Clipe, number][] = []
  if (recua) loc.push(['recuar', 1])
  else if (s < 0.4) loc.push([parado, 1])
  else if (s < 2) { const w = suave(0.4, 2, s); loc.push([parado, 1 - w], ['andar', w]) }
  else if (s < 4) { const w = suave(2, 4, s); loc.push(['andar', 1 - w], ['trote', w]) }
  else if (s < 6.5) { const w = suave(4, 6.5, s); loc.push(['trote', 1 - w], ['correr', w]) }
  else { const w = suave(6.5, 8.5, s); loc.push(['correr', 1 - w], ['sprint', w]) }
  // Momento por cima da deslocação (entra e sai em 0.15 s).
  let pm = 0
  for (const m of p.momentos[i]) {
    if (t < m.t0 - 0.15 || t > m.t1 + 0.2) continue
    const entra = suave(m.t0 - 0.15, m.t0, t)
    const sai = 1 - suave(m.t1, m.t1 + 0.2, t)
    const w = Math.min(entra, sai) * (1 - pm)
    if (w <= 0.001) continue
    const dur = DURACAO_CLIPE[m.clipe]
    const tc = Math.max(0, t - m.t0)
    if (m.depois && tc > dur) camadas.push({ clipe: m.depois, tempo: (tc - dur) % DURACAO_CLIPE[m.depois], peso: w })
    else camadas.push({ clipe: m.clipe, tempo: CLIPE_EM_CICLO.has(m.clipe) ? tc % dur : Math.min(tc, dur - 0.001), peso: w })
    pm += w
  }
  for (const [c, w] of loc) {
    if (c === parado) { if (w * (1 - pm) > 0.001) camadas.push({ clipe: c, tempo: tParado, peso: w * (1 - pm) }) }
    else ciclo(c, w * (1 - pm))
  }
  return { x, y, rumo, camadas }
}
