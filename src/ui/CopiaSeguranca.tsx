// Passar a carreira para outro aparelho (telemóvel <-> PC) sem conta nem servidor: código de texto,
// ficheiro ou partilha do sistema. Também serve de cópia de segurança.
import { useRef, useState } from 'react'
import type { Jogo } from '../core/types'
import { codigoDe, lerRecebida, nomeFicheiro, receber, type Recebida } from '../jogo/sincronizar'
import { Icone } from './icones'

function quando(iso?: string): string {
  if (!iso) return ''
  try { return new Date(iso).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch { return '' }
}

function mil(n: number): string {
  return n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.', ',')} milhões de` : `${Math.max(1, Math.round(n / 1000))} mil`
}

function ficheiroDe(jogo: Jogo, codigo: string): File {
  return new File([codigo], nomeFicheiro(jogo), { type: 'text/plain' })
}

function descarregar(f: File): void {
  try {
    const url = URL.createObjectURL(f)
    const a = document.createElement('a')
    a.href = url
    a.download = f.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  } catch { /* sem descarga neste browser */ }
}

function podePartilhar(f: File): boolean {
  try { return typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [f] }) } catch { return false }
}

export function PassarAparelho({ jogo, temJogo, livre, aberto }: { jogo?: Jogo | null; temJogo: boolean; livre: number; aberto: () => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')
  const [colar, setColar] = useState(false)
  const [texto, setTexto] = useState('')
  const [rec, setRec] = useState<Recebida | null>(null)
  const [arrastar, setArrastar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const cache = useRef<{ jogo: Jogo; codigo: string } | null>(null)
  const codigo = () => {
    if (!jogo) return ''
    if (cache.current?.jogo !== jogo) cache.current = { jogo, codigo: codigoDe(jogo) }
    return cache.current.codigo
  }

  const ler = (t: string) => {
    const r = lerRecebida(t)
    if (typeof r === 'string') { setErro(r); setRec(null) } else { setErro(''); setRec(r); setColar(false); setTexto('') }
  }
  const lerFicheiro = async (f?: File | null) => {
    if (!f) return
    setMsg('')
    try { ler(await f.text()) } catch { setErro('Não foi possível ler o ficheiro.') }
  }

  const destino = rec
    ? rec.mesmoEspaco
      ? `Atualiza a mesma carreira no espaço ${rec.mesmoEspaco}.`
      : !temJogo ? 'Fica como a tua carreira em uso.'
        : livre ? `Vai para o espaço ${livre}; a carreira atual fica guardada.`
          : 'Os 3 espaços estão ocupados: substitui a carreira em uso.'
    : ''

  return (
    <div className={`cartao copia-seguranca ${arrastar ? 'arrastar' : ''}`} role="region" aria-label="Passar para outro aparelho"
      onDragOver={(e) => { e.preventDefault(); setArrastar(true) }}
      onDragLeave={() => setArrastar(false)}
      onDrop={(e) => { e.preventDefault(); setArrastar(false); void lerFicheiro(e.dataTransfer.files?.[0]) }}>
      <h2><Icone nome="sincronizar" />Passar para outro aparelho</h2>
      <p className="dica">As carreiras ficam neste browser, sem conta. Para continuar no telemóvel ou no PC, envia a carreira em uso (código ou ficheiro) e recebe-a no outro aparelho. Também serve de cópia de segurança.</p>

      {jogo && (
        <div className="copia-grupo">
          <h3>Enviar a carreira em uso</h3>
          <div className="copia-botoes">
            {(() => {
              const f = ficheiroDe(jogo, codigo())
              return podePartilhar(f) && (
                <button type="button" className="botao principal" onClick={async () => {
                  try { await navigator.share({ files: [f], title: 'Mister-foot', text: 'Carreira do Mister-foot: abre no outro aparelho em "Receber carreira".' }); setMsg('Enviada. No outro aparelho: Receber carreira, Abrir ficheiro.') }
                  catch { /* cancelado */ }
                }}><Icone nome="partilhar" />Enviar…</button>
              )
            })()}
            <button type="button" className="botao" onClick={async () => {
              const c = codigo()
              try { await navigator.clipboard.writeText(c); setMsg(`Código copiado (${mil(c.length)} caracteres). Cola-o numa nota, email ou Drive e depois em "Colar código" no outro aparelho.`) }
              catch { setMsg('Este browser não deixou copiar: usa "Guardar ficheiro".') }
            }}><Icone nome="copiar" />Copiar código</button>
            <button type="button" className="botao" onClick={() => { descarregar(ficheiroDe(jogo, codigo())); setMsg('Ficheiro guardado. Abre-o no outro aparelho em "Receber carreira".') }}>
              <Icone nome="descarregar" />Guardar ficheiro</button>
          </div>
          {msg && <p className="dica copia-ok" role="status">{msg}</p>}
        </div>
      )}

      <div className="copia-grupo">
        <h3>Receber carreira</h3>
        {!rec && (
          <div className="copia-botoes">
            <button type="button" className="botao" onClick={() => ref.current?.click()}><Icone nome="carregar" />Abrir ficheiro</button>
            <button type="button" className="botao" aria-expanded={colar} onClick={() => { setColar((c) => !c); setErro('') }}><Icone nome="colar" />Colar código</button>
            <input ref={ref} type="file" accept=".txt,.json,text/plain,application/json" hidden aria-label="Ficheiro da cópia de segurança"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void lerFicheiro(f) }} />
          </div>
        )}
        {colar && !rec && (
          <div className="copia-colar">
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="MF1.…" rows={3} aria-label="Código da carreira" spellCheck={false} />
            <button type="button" className="botao principal" disabled={!texto.trim()} onClick={() => ler(texto)}>Ler código</button>
          </div>
        )}
        {rec && (
          <div className="copia-recebida" data-testid="carreira-recebida">
            <span className="espaco-cores" style={{ background: `linear-gradient(135deg, ${rec.resumo.cores[0]} 50%, ${rec.resumo.cores[1]} 50%)` }} aria-hidden="true" />
            <div>
              <strong>{rec.resumo.clube}</strong>
              <p className="dica">{[rec.resumo.epoca && `Época ${rec.resumo.epoca}/${String(rec.resumo.epoca + 1).slice(2)}`, rec.resumo.divisao, rec.resumo.treinador && `Mister ${rec.resumo.treinador}`, rec.exportado && `enviada a ${quando(rec.exportado)}`].filter(Boolean).join(' · ')}</p>
              <p className="dica">{destino}</p>
              {rec.aquiMaisRecente && <p className="aviso-recente" role="alert">Atenção: a cópia deste aparelho é mais recente do que esta. Receber volta atrás no tempo.</p>}
              <div className="copia-botoes">
                <button type="button" className="botao principal" disabled={ocupado} onClick={async () => {
                  if (temJogo && !rec.mesmoEspaco && !livre && !confirm('Os 3 espaços estão ocupados: receber esta carreira substitui a carreira em uso. Continuar?')) return
                  setOcupado(true)
                  const m = await receber(rec, temJogo ? livre : 0)
                  setOcupado(false)
                  if (m) setErro(m)
                  else { setRec(null); setErro(''); aberto() }
                }}><Icone nome="carregar" />Receber e jogar</button>
                <button type="button" className="botao fantasma" onClick={() => setRec(null)}>Cancelar</button>
              </div>
            </div>
          </div>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
      </div>
    </div>
  )
}
