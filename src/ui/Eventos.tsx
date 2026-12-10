// Eventos da época: o cartão com a escolha (separador Jogo) e a lista de momentos da carreira (História).
import { useState } from 'react'
import type { Jogo } from '../core/types'
import { eventoPendente, momentos, PRAZO, resolverEvento, type OpcaoEvento } from '../core/eventos'
import './imprensa.css'
import './eventos.css'
import { CabSeccao } from './icones-clube'

const ep = (ano: number) => `${ano}/${String(ano + 1).slice(2)}`

function ef(v: number | undefined, nome: string) {
  if (!v) return null
  return <span className={`im-ef ${v > 0 ? 'mais' : 'menos'}`}>{nome} {v > 0 ? '+' : '−'}</span>
}

function mil(v: number) {
  const a = Math.abs(v)
  return a >= 1_000_000 ? `${(a / 1_000_000).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} M€` : `${Math.round(a / 1000)} mil €`
}

function Efeitos({ o }: { o: OpcaoEvento }) {
  return (
    <span className="im-efs">
      {ef(o.moral, 'Moral')}
      {ef(o.moralJogador, 'Moral dele')}
      {ef(o.confianca, 'Direção')}
      {ef(o.adeptos, 'Adeptos')}
      {o.dinheiro ? <span className={`im-ef ${o.dinheiro > 0 ? 'mais' : 'menos'}`}>{o.dinheiro > 0 ? '+' : '−'}{mil(o.dinheiro)}</span> : null}
      {o.castigo ? <span className="im-ef menos">Fora {o.castigo} jogo</span> : null}
      {o.tratamento ? <span className="im-ef mais">Volta {o.tratamento} jogo{o.tratamento > 1 ? 's' : ''} antes</span> : null}
      {o.oferta ? <span className="im-ef promessa">Oferta na Carreira</span> : null}
    </span>
  )
}

/** Cartão do evento pendente. `atualizar` recebe o jogo depois da escolha. */
export function EventoCartao({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const e = eventoPendente(jogo)
  const [aberto, setAberto] = useState(true)
  if (!e) return null
  const falta = Math.max(1, PRAZO - (jogo.epoca.jornada - e.jornada))
  return (
    <section className="cartao im-conf ev-cartao" aria-label="Acontecimento" data-testid="evento">
      <div className="im-conf-topo">
        <span className="im-etq ev">Acontecimento</span>
        <button className="botao fantasma pequeno" onClick={() => setAberto(!aberto)}>{aberto ? 'Depois' : 'Decidir'}</button>
      </div>
      <h4 className="ev-tit">{e.titulo}</h4>
      {aberto && (
        <>
          <p className="ev-texto">{e.texto}</p>
          <div className="im-opcoes">
            {e.opcoes.map((o, i) => (
              <button key={i} className="botao im-opcao" onClick={() => { resolverEvento(jogo, i); atualizar(jogo) }}>
                <span>{o.texto}</span>
                <Efeitos o={o} />
              </button>
            ))}
          </div>
          <p className="nota ev-prazo">Se não decidires {falta === 1 ? 'até ao próximo jogo' : `nas próximas ${falta} jornadas`}, fica «{e.opcoes[e.padrao].texto.toLowerCase()}».</p>
        </>
      )}
    </section>
  )
}

/** Momentos da carreira: os acontecimentos e o que o mister escolheu. */
export function ListaMomentos({ jogo }: { jogo: Jogo }) {
  const ms = momentos(jogo)
  if (!ms.length) return null
  return (
    <>
      <CabSeccao icone="bandeira" titulo="Momentos da carreira" extra={ms.length} />
      <div className="ev-lista">
        {ms.slice(0, 20).map((e) => {
          const o = e.opcoes[e.resposta ?? e.padrao]
          return (
            <div key={`${e.ano}-${e.id}`} className="cartao ev-momento">
              <span className="ev-quando">{ep(e.ano)} · J{e.jornada}</span>
              <b>{e.titulo}</b>
              <span className="ev-escolha">{e.automatico ? 'Deixaste passar: ' : ''}{o.texto}</span>
            </div>
          )
        })}
      </div>
    </>
  )
}
