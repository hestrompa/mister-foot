// Ecrã inicial: as 3 carreiras guardadas (abrir, apagar).
import { useState } from 'react'
import { apagarEspaco, listarEspacos, trocarPara } from '../jogo/espacos'
import { Icone } from './icones'

function quando(iso: string): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  } catch { return '' }
}

export function Espacos({ aberto, mudou }: { aberto: () => void; mudou: () => void }) {
  const [, refrescar] = useState(0)
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const espacos = listarEspacos()
  return (
    <div className="cartao espacos" aria-label="Carreiras guardadas" role="region">
      <h2><Icone nome="guardadas" />Carreiras guardadas</h2>
      <p className="dica">Até {espacos.length} carreiras neste aparelho. Começar um jogo novo guarda a atual num espaço livre.</p>
      <ul className="espacos-lista">
        {espacos.map((e) => (
          <li key={e.n} className={`espaco ${e.ativo ? 'ativo' : ''} ${e.resumo ? '' : 'vazio'}`} data-testid={`espaco-${e.n}`}>
            <span className="espaco-n">{e.n}</span>
            {e.resumo ? (
              <>
                <span className="espaco-cores" style={{ background: `linear-gradient(135deg, ${e.resumo.cores[0]} 50%, ${e.resumo.cores[1]} 50%)` }} aria-hidden="true" />
                <span className="espaco-info">
                  <strong>{e.resumo.clube}</strong>
                  <span className="dica">
                    {[e.resumo.epoca ? `Época ${e.resumo.epoca}/${String(e.resumo.epoca + 1).slice(2)}` : '', e.resumo.divisao, e.resumo.dificuldade, e.resumo.treinador && `Mister ${e.resumo.treinador}`, quando(e.resumo.gravado)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {e.ativo
                  ? <span className="espaco-tag">Em uso</span>
                  : <button type="button" className="botao" disabled={ocupado} onClick={async () => {
                      setOcupado(true)
                      const msg = await trocarPara(e.n)
                      setOcupado(false)
                      if (msg) setErro(msg)
                      else { setErro(''); aberto() }
                    }}><Icone nome="pasta" />Abrir</button>}
                <button type="button" className="botao fantasma espaco-apagar" aria-label={`Apagar carreira do espaço ${e.n}`} disabled={ocupado} onClick={() => {
                  if (!confirm(`Apagar a carreira de ${e.resumo!.clube} (espaço ${e.n})? Não dá para desfazer.`)) return
                  apagarEspaco(e.n)
                  mudou()
                  refrescar((x) => x + 1)
                }}><Icone nome="apagar" /><span className="espaco-apagar-t">Apagar</span></button>
              </>
            ) : (
              <span className="espaco-info dica">Vazio</span>
            )}
          </li>
        ))}
      </ul>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </div>
  )
}
