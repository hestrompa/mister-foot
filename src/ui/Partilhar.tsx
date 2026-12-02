// Cartão do jogo para partilhar: imagem (PNG) desenhada num canvas e texto para colar.
import { useEffect, useRef, useState } from 'react'
import type { DadosPartilha } from '../core/partilhar'
import { textoPartilha } from '../core/partilhar'
import './partilhar.css'

const W = 1200, H = 675

function claro(cor: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(cor)
  if (!m) return false
  const n = parseInt(m[1], 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150
}

/** Desenha o cartão no canvas dado (1200x675). */
export function desenharCartao(cv: HTMLCanvasElement, d: DadosPartilha): void {
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  if (!ctx) return
  // Fundo: relvado escuro com riscas e as cores dos clubes nos lados.
  ctx.fillStyle = '#0f2a17'
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)'
    ctx.fillRect((i * W) / 12, 0, W / 12, H)
  }
  const faixa = (x: number, cores: [string, string]) => {
    ctx.fillStyle = cores[0]
    ctx.fillRect(x, 0, 18, H)
    ctx.fillStyle = cores[1]
    ctx.fillRect(x + (x === 0 ? 18 : -8), 0, 8, H)
  }
  faixa(0, d.casa.cores)
  faixa(W - 18, d.fora.cores)
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(W / 2, 250, 120, 0, Math.PI * 2)
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const fonte = (peso: number, px: number) => `${peso} ${px}px Inter, system-ui, sans-serif`
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.font = fonte(600, 26)
  ctx.fillText(d.titulo.toUpperCase(), W / 2, 50)
  // Emblemas simples: círculo com as cores e a sigla.
  const emblema = (x: number, c: DadosPartilha['casa']) => {
    ctx.beginPath()
    ctx.arc(x, 220, 62, 0, Math.PI * 2)
    ctx.fillStyle = c.cores[0]
    ctx.fill()
    ctx.lineWidth = 8
    ctx.strokeStyle = c.cores[1]
    ctx.stroke()
    ctx.fillStyle = claro(c.cores[0]) ? '#111' : '#fff'
    ctx.font = fonte(800, 34)
    ctx.fillText(c.sigla, x, 222)
    ctx.fillStyle = '#fff'
    ctx.font = fonte(700, 30)
    let nome = c.nome
    while (ctx.measureText(nome).width > 330 && nome.length > 4) nome = nome.slice(0, -2)
    ctx.fillText(nome === c.nome ? nome : nome + '…', x, 320)
  }
  emblema(250, d.casa)
  emblema(W - 250, d.fora)
  ctx.fillStyle = '#fff'
  ctx.font = fonte(900, 140)
  ctx.fillText(`${d.golos[0]}-${d.golos[1]}`, W / 2, 240)
  // Marcadores por baixo de cada equipa.
  ctx.font = fonte(500, 22)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  const lista = (x: number, l: string[]) => l.slice(0, 5).forEach((t, i) => ctx.fillText(`⚽ ${t}`, x, 368 + i * 30))
  lista(250, d.marcadores[0])
  lista(W - 250, d.marcadores[1])
  // Estatísticas ao centro.
  d.estat.forEach((e, i) => {
    const y = 400 + i * 40
    ctx.font = fonte(700, 26)
    ctx.fillStyle = '#fff'
    ctx.fillText(e.casa, W / 2 - 150, y)
    ctx.fillText(e.fora, W / 2 + 150, y)
    ctx.font = fonte(500, 20)
    ctx.fillStyle = 'rgba(255,255,255,0.6)'
    ctx.fillText(e.nome, W / 2, y)
  })
  ctx.font = fonte(600, 24)
  ctx.fillStyle = '#ffd166'
  if (d.melhor) ctx.fillText(`★ Melhor em campo: ${d.melhor}`, W / 2, 575)
  ctx.font = fonte(500, 20)
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.fillText(d.condicoes, W / 2, 612)
  ctx.fillStyle = '#3ddc84'
  ctx.font = fonte(800, 22)
  ctx.fillText('MISTER-FOOT', W / 2, 648)
}

/** Botão "Partilhar" que abre o cartão com as opções. */
export function PartilharJogo({ dados, ficheiro }: { dados: DadosPartilha; ficheiro: string }) {
  const [aberto, setAberto] = useState(false)
  const [msg, setMsg] = useState('')
  const [url, setUrl] = useState('')
  const tela = useRef<HTMLCanvasElement | null>(null)
  const chave = JSON.stringify(dados)
  useEffect(() => {
    if (!aberto) return
    const cv = document.createElement('canvas')
    desenharCartao(cv, dados)
    tela.current = cv
    try { setUrl(cv.toDataURL('image/png')) } catch { setUrl('') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, chave])
  const guardar = () => {
    const a = document.createElement('a')
    a.href = url
    a.download = `${ficheiro}.png`
    a.click()
    setMsg('Imagem guardada.')
  }
  const partilhar = async () => {
    const texto = textoPartilha(dados)
    try {
      const blob: Blob | null = await new Promise((res) => tela.current ? tela.current.toBlob(res, 'image/png') : res(null))
      const f = blob ? new File([blob], `${ficheiro}.png`, { type: 'image/png' }) : null
      if (f && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], text: texto })
      else if ('share' in navigator) await navigator.share({ text: texto })
      else { guardar(); return }
      setMsg('Partilhado.')
    } catch { setMsg('Partilha cancelada.') }
  }
  const copiar = async () => {
    try { await navigator.clipboard.writeText(textoPartilha(dados)); setMsg('Texto copiado.') } catch { setMsg('Não foi possível copiar.') }
  }
  if (!aberto) return <button className="botao partilhar-abrir" onClick={() => setAberto(true)}>Partilhar o jogo</button>
  return (
    <div className="partilhar" data-testid="partilhar">
      {url && <img src={url} alt={`${dados.casa.nome} ${dados.golos[0]}-${dados.golos[1]} ${dados.fora.nome}`} />}
      <div className="partilhar-botoes">
        {typeof navigator !== 'undefined' && 'share' in navigator && <button className="botao principal" onClick={partilhar}>Partilhar</button>}
        <button className="botao" disabled={!url} onClick={guardar}>Guardar imagem</button>
        <button className="botao" onClick={copiar}>Copiar texto</button>
        <button className="botao" onClick={() => { setAberto(false); setMsg('') }}>Fechar</button>
      </div>
      {msg && <p className="dica">{msg}</p>}
    </div>
  )
}
