// Escolha da pré-época no separador Jogo (só antes da 1.ª jornada).
import { useState } from 'react'
import type { Jogo } from '../core/types'
import { escolherPreEpoca, opcoesPreEpoca, preEpocaPendente } from '../core/pre-epoca'
import { euros } from '../core/formato'
import { Icone } from './IconesJogo'
import './conquistas.css'
import './pre-epoca.css'

const ICONE: Record<string, string> = { digressao: 'aviao', estagio: 'sol_praia', casa: 'casa' }

export function PreEpoca({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const [erro, setErro] = useState('')
  if (!preEpocaPendente(jogo)) return null
  return (
    <section className="cartao pre-epoca" aria-label="Pré-época" data-testid="pre-epoca">
      <h3 className="sub-tit pe-tit"><Icone nome="calendario" />Pré-época<span className="pe-quando">escolhe antes da 1.ª jornada</span></h3>
      <div className="pe-opcoes">
        {opcoesPreEpoca(jogo).map((o) => (
          <button key={o.tipo} className={`botao pe-opcao pe-${o.tipo}`} onClick={() => { if (escolherPreEpoca(jogo, o.tipo)) { setErro(''); atualizar(jogo) } else setErro('Não tens dinheiro para isso.') }}>
            <span className="pe-cab"><Icone nome={ICONE[o.tipo] ?? 'calendario'} className="pe-ico" /><b>{o.nome}</b></span>
            <span className="pe-texto">{o.texto}</span>
            <span className="pe-efeito">
              <span className={`pe-chip ${o.dinheiro > 0 ? 'mais' : o.dinheiro < 0 ? 'menos' : ''}`}><Icone nome="moeda" className="pjic-s" />{o.dinheiro ? `${o.dinheiro > 0 ? '+' : '−'}${euros(Math.abs(o.dinheiro))}` : 'sem custos'}</span>
              {o.moral ? <span className={`pe-chip ${o.moral > 0 ? 'mais' : 'menos'}`}><Icone nome="moral" className="pjic-s" />moral {o.moral > 0 ? '+' : ''}{o.moral}</span> : null}
            </span>
          </button>
        ))}
      </div>
      {erro && <p className="erro">{erro}</p>}
    </section>
  )
}
