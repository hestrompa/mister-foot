// Panteão do clube (separador História): glórias, camisolas retiradas e lendas que voltaram.
import { useState } from 'react'
import type { Clube, Jogo } from '../core/types'
import { camisolasDe, idolosDoClube, numeroDe, podeRetirar, regressos, retirarCamisola, JOGOS_CAMISOLA } from '../core/panteao'
import './panteao.css'
import { CabSeccao } from './icones-clube'

const ep = (ano: number) => `${ano}/${String(ano + 1).slice(2)}`

/** Camisola desenhada nas cores do clube, com o número. */
export function Camisola({ clube, numero, apagada = false }: { clube: Pick<Clube, 'cores'>; numero: number; apagada?: boolean }) {
  const [a, b] = clube.cores
  return (
    <svg className={`pt-camisola ${apagada ? 'apagada' : ''}`} viewBox="0 0 60 60" width="52" height="52" aria-hidden="true">
      <path d="M18 6 L24 4 Q30 10 36 4 L42 6 L56 16 L50 26 L44 22 L44 56 L16 56 L16 22 L10 26 L4 16 Z" fill={a} stroke={b} strokeWidth="2.5" strokeLinejoin="round" />
      <text x="30" y="43" textAnchor="middle" fontSize="20" fontWeight="800" fill={b} stroke={a} strokeWidth="0.6">{numero}</text>
    </svg>
  )
}

export function Panteao({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const { mundo } = jogo
  const meu = mundo.clubes[jogo.clubeId]
  const idolos = idolosDoClube(mundo, meu.id)
  const retiradas = camisolasDe(meu)
  const [msg, setMsg] = useState('')
  const voltas = regressos(mundo).slice().reverse().slice(0, 10)
  return (
    <>
      <CabSeccao icone="camisola" titulo={`Panteão do ${meu.nome}`} extra={retiradas.length ? `${retiradas.length} camisola${retiradas.length > 1 ? 's' : ''} retirada${retiradas.length > 1 ? 's' : ''}` : undefined} />
      <p className="nota">Glórias do clube. Com {JOGOS_CAMISOLA} ou mais jogos pelo clube, podes retirar a camisola (uma homenagem por época): os adeptos e o balneário adoram.</p>
      {msg && <p className="pt-msg" role="status">{msg}</p>}
      <div className="pt-lista" data-testid="panteao">
        {idolos.map((i) => {
          const ret = retiradas.find((x) => x.chave === i.chave)
          const pode = podeRetirar(jogo, i)
          const numero = ret?.numero ?? numeroDe(meu, i)
          return (
            <div key={i.chave} className={`cartao pt-idolo ${ret ? 'retirada' : ''}`}>
              <Camisola clube={meu} numero={numero} apagada={!ret} />
              <div className="pt-txt">
                <b>{i.nome}</b>
                <span className="nota">{i.posicao} · {i.historico ? `${i.de} a ${i.ate}` : `${ep(i.de)} a ${ep(i.ate)}`} · {i.jogos} jogos, {i.golos} golos</span>
                {ret
                  ? <span className="pt-ret">Camisola n.º {ret.numero} retirada em {ep(ret.ano)}</span>
                  : pode.ok
                    ? <button className="botao pequeno" onClick={() => { const r = retirarCamisola(jogo, i.chave); setMsg(r.texto); atualizar(jogo) }}>Retirar a camisola n.º {numero}</button>
                    : <span className="nota pt-nao">{pode.motivo}</span>}
              </div>
            </div>
          )
        })}
      </div>
      {voltas.length > 0 && (
        <>
          <CabSeccao icone="relogio" titulo="Lendas que voltaram a casa" />
          <ul className="pt-voltas">
            {voltas.map((r) => (
              <li key={`${r.ano}-${r.chave}`} className={r.clubeId === meu.id ? 'meu' : ''}>
                <b>{r.nome}</b> regressou ao {mundo.clubes[r.clubeId]?.nome ?? '?'} como {r.funcao} <span className="nota">({ep(r.ano)})</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
