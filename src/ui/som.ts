// Sons do jogo ao vivo, sintetizados com Web Audio (sem ficheiros): apito, golo, oportunidade e público.
// Liga/desliga guardado no aparelho. Tudo em try/catch: sem som nunca pode partir o jogo.

const CHAVE = 'mister-foot:som'

export function somLigado(): boolean {
  try { return localStorage.getItem(CHAVE) !== 'nao' } catch { return true }
}

export function gravarSom(ligado: boolean): void {
  try { localStorage.setItem(CHAVE, ligado ? 'sim' : 'nao') } catch { /* ignora */ }
  if (!ligado) pararPublico()
}

let ctx: AudioContext | null = null
let ruido: AudioBuffer | null = null
let publico: { fonte: AudioBufferSourceNode; ganho: GainNode } | null = null

function contexto(): AudioContext | null {
  if (!somLigado()) return null
  try {
    if (!ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!C) return null
      ctx = new C()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}

/** Ruído rosa (soa a multidão quando filtrado), 2 s, reutilizado. */
function bufferRuido(c: AudioContext): AudioBuffer {
  if (ruido) return ruido
  const n = c.sampleRate * 2
  const b = c.createBuffer(1, n, c.sampleRate)
  const d = b.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99765 * b0 + w * 0.099046
    b1 = 0.963 * b1 + w * 0.2965164
    b2 = 0.57 * b2 + w * 1.0526913
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18
  }
  ruido = b
  return b
}

/** Multidão: ruído filtrado com um envelope (subida, patamar, descida). */
function multidao(c: AudioContext, o: { vol: number; sobe: number; dura: number; desce: number; freq: number; freqFim?: number }): void {
  const t = c.currentTime
  const f = c.createBufferSource()
  f.buffer = bufferRuido(c)
  f.loop = true
  const filtro = c.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.Q.value = 0.7
  filtro.frequency.setValueAtTime(o.freq, t)
  if (o.freqFim) filtro.frequency.linearRampToValueAtTime(o.freqFim, t + o.sobe + o.dura + o.desce)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.vol, t + o.sobe)
  g.gain.setValueAtTime(o.vol, t + o.sobe + o.dura)
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.sobe + o.dura + o.desce)
  f.connect(filtro).connect(g).connect(c.destination)
  f.start(t)
  f.stop(t + o.sobe + o.dura + o.desce + 0.05)
}

/** Apito: tom agudo com o trinado da bolinha. `toques` curtos ou um longo. */
export function apito(toques: number[] = [0.35]): void {
  const c = contexto()
  if (!c) return
  try {
    let t = c.currentTime + 0.02
    for (const dur of toques) {
      const o = c.createOscillator()
      o.type = 'triangle'
      o.frequency.value = 2650
      const trinado = c.createOscillator()
      trinado.frequency.value = 38
      const prof = c.createGain()
      prof.gain.value = 160
      trinado.connect(prof).connect(o.frequency)
      const g = c.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.02)
      g.gain.setValueAtTime(0.09, t + dur - 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      o.connect(g).connect(c.destination)
      o.start(t); trinado.start(t)
      o.stop(t + dur + 0.02); trinado.stop(t + dur + 0.02)
      t += dur + 0.12
    }
  } catch { /* sem som */ }
}

/** Golo: explosão do público (forte se é nosso, um lamento abafado se é do adversário). */
export function somGolo(nosso: boolean): void {
  const c = contexto()
  if (!c) return
  try {
    if (nosso) {
      multidao(c, { vol: 0.5, sobe: 0.25, dura: 2.2, desce: 1.6, freq: 900, freqFim: 650 })
      multidao(c, { vol: 0.25, sobe: 0.4, dura: 1.8, desce: 1.4, freq: 2200 })
    } else {
      multidao(c, { vol: 0.18, sobe: 0.15, dura: 0.5, desce: 1.0, freq: 500, freqFim: 280 })
    }
  } catch { /* sem som */ }
}

/** Oportunidade falhada: o "uuuh" das bancadas. */
export function somOportunidade(): void {
  const c = contexto()
  if (!c) return
  try { multidao(c, { vol: 0.22, sobe: 0.2, dura: 0.35, desce: 0.8, freq: 700, freqFim: 380 }) } catch { /* sem som */ }
}

/**
 * VAR: o murmúrio da espera e a reação à decisão. `contente`: as bancadas gostam da decisão
 * (festejo de alívio); senão, assobios (tom agudo a tremer por cima do ruído).
 */
export function somVar(contente: boolean): void {
  const c = contexto()
  if (!c) return
  try {
    multidao(c, { vol: 0.08, sobe: 0.3, dura: 1.0, desce: 0.4, freq: 450 })
    if (contente) {
      setTimeout(() => { try { multidao(c, { vol: 0.4, sobe: 0.2, dura: 1.4, desce: 1.2, freq: 900, freqFim: 650 }) } catch { /* sem som */ } }, 1500)
      return
    }
    const t = c.currentTime + 1.5
    for (let i = 0; i < 4; i++) {
      const o = c.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(2300 + i * 260, t)
      const lfo = c.createOscillator()
      lfo.frequency.value = 5 + i
      const prof = c.createGain()
      prof.gain.value = 90
      lfo.connect(prof).connect(o.frequency)
      const g = c.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.025, t + 0.25 + i * 0.1)
      g.gain.setValueAtTime(0.025, t + 1.6)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4)
      o.connect(g).connect(c.destination)
      o.start(t); lfo.start(t)
      o.stop(t + 2.5); lfo.stop(t + 2.5)
    }
    multidao(c, { vol: 0.2, sobe: 0.3, dura: 1.2, desce: 1.0, freq: 600, freqFim: 400 })
  } catch { /* sem som */ }
}

/** Ruído de fundo das bancadas enquanto o jogo corre. */
export function publicoFundo(ligar: boolean): void {
  if (!ligar) { pararPublico(); return }
  if (publico) return
  const c = contexto()
  if (!c) return
  try {
    const f = c.createBufferSource()
    f.buffer = bufferRuido(c)
    f.loop = true
    const filtro = c.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.frequency.value = 900
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.06, c.currentTime + 1.2)
    f.connect(filtro).connect(g).connect(c.destination)
    f.start()
    publico = { fonte: f, ganho: g }
  } catch { /* sem som */ }
}

function pararPublico(): void {
  const p = publico
  publico = null
  if (!p || !ctx) return
  try {
    const t = ctx.currentTime
    p.ganho.gain.cancelScheduledValues(t)
    p.ganho.gain.setValueAtTime(Math.max(p.ganho.gain.value, 0.0001), t)
    p.ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    p.fonte.stop(t + 0.55)
  } catch { /* ignora */ }
}
