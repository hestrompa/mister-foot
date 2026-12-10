// Orçamento da direção (verba de transferências, teto salarial), pedidos à direção e melhorias do estádio.
import type { Jogo } from '../core/types'
import { euros } from '../core/formato'
import { estadoCarreira, pedirDirecao, type JogoComCarreira } from '../core/direcao'
import { DESCRICAO_PEDIDO, NOME_PEDIDO, chancePedido, massaSalarial, motivoSemPedido, orcamentoDe, usarApoioObras, verbaLivre, type TipoPedido } from '../core/orcamento'
import { MELHORIAS, NIVEL_MAX, construirMelhoria, custoMelhoria, manutencaoMelhorias, motivoSemMelhoria, nivelMelhoria, rendimentoNivel } from '../core/estadio-melhorias'
import { publicoEsperado } from '../core/financas'
import './obras-banco.css'
import { TitCartao } from './icones-clube'

function Barra({ valor, max, mau }: { valor: number; max: number; mau: boolean }) {
  const p = max > 0 ? Math.max(0, Math.min(100, Math.round((valor / max) * 100))) : 100
  return (
    <div className="ob-barra" role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={valor}>
      <span style={{ width: `${p}%`, background: mau ? 'var(--f-fraca)' : undefined }} />
    </div>
  )
}

const PEDIDOS: TipoPedido[] = ['verba', 'salarios', 'obras', 'tempo']

export function PainelDirecao({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const jc = jogo as JogoComCarreira
  const st = estadoCarreira(jc)
  if (st.despedido) return null
  const o = orcamentoDe(jogo)
  const livre = verbaLivre(o)
  const usado = o.gasto - Math.round(o.vendas * 0.5)
  const massa = massaSalarial(jogo)
  return (
    <section className="cartao ob-cartao direcao-painel" data-testid="direcao" aria-label="Orçamento da direção">
      <TitCartao icone="direcao">Orçamento da direção</TitCartao>
      <div>
        <p>Verba para transferências: <b>{euros(Math.max(0, livre))}</b> livres de {euros(o.verba + Math.round(o.vendas * 0.5))}</p>
        <Barra valor={Math.max(0, usado)} max={o.verba + Math.round(o.vendas * 0.5)} mau={livre < 0} />
        <p className="nota">Gasto em compras e comissões: {euros(o.gasto)} · vendas: {euros(o.vendas)} (metade volta para a verba).</p>
        {livre < 0 && <p className="ob-aviso">Passaste a verba em {euros(-livre)}: a confiança desce em cada jornada até venderes.</p>}
      </div>
      <div>
        <p>Massa salarial: <b>{euros(massa)}</b>/mês de um teto de {euros(o.tetoSalarial)}</p>
        <Barra valor={massa} max={o.tetoSalarial} mau={massa > o.tetoSalarial} />
        {massa > o.tetoSalarial && <p className="ob-aviso">Acima do teto: a direção perde a paciência em cada jornada.</p>}
      </div>
      {o.apoioObras ? <p className="nota">A direção paga metade da próxima obra ou melhoria do estádio (até {euros(o.apoioObras)}).</p> : null}
      <p className="nota">Respeitar o orçamento conta na avaliação do fim da época. Uma época boa aumenta a verba da seguinte; uma má encolhe-a.</p>
      <TitCartao icone="mensagem">Pedidos à direção</TitCartao>
      <ul className="dir-pedidos">
        {PEDIDOS.map((t) => {
          const r = o.pedidos[t]
          const motivo = motivoSemPedido(jogo, t, st.confianca)
          return (
            <li key={t}>
              <div>
                <b>{NOME_PEDIDO[t]}</b>
                <span className="nota">{DESCRICAO_PEDIDO[t]}</span>
                {r ? <span className={r.aceite ? 'cr-t-bem' : 'cr-t-mal'}>{r.texto}</span>
                  : motivo ? <span className="nota">{motivo}</span>
                  : <span className="nota">Hipótese de a direção aceitar: {Math.round(chancePedido(jogo, t, st.confianca) * 100)}%. Uma recusa tira 3 de confiança.</span>}
              </div>
              {!r && <button className="botao" disabled={!!motivo} onClick={() => { if (pedirDirecao(jc, t)) atualizar(jogo) }}>Pedir</button>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function MelhoriasEstadio({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const c = jogo.mundo.clubes[jogo.clubeId]
  // Público médio esperado contra um adversário a meio da tabela (para estimar o rendimento).
  const div = jogo.mundo.divisoes.find((d) => d.numero === c.divisao)
  const outro = div?.clubes.find((id) => id !== c.id)
  const publico = outro !== undefined ? publicoEsperado(c, jogo.mundo.clubes[outro], 8, 18) : Math.round(c.estadio.lugares * 0.5)
  const apoio = orcamentoDe(jogo).apoioObras ?? 0
  const manut = manutencaoMelhorias(c)
  return (
    <section className="cartao ob-cartao" data-testid="melhorias" aria-label="Melhorias do estádio">
      <TitCartao icone="estadio">Melhorias do estádio</TitCartao>
      <p className="nota">Cada nível paga-se em cerca de três épocas e fica pronto para o jogo seguinte. Manutenção: 0,3% do investido por jornada{manut ? ` (hoje ${euros(manut)})` : ''}.</p>
      <ul className="dir-pedidos">
        {MELHORIAS.map((m) => {
          const n = nivelMelhoria(c, m.tipo)
          const custo = n < NIVEL_MAX ? custoMelhoria(c, m.tipo, n + 1) : 0
          const ajuda = Math.min(apoio, Math.round(custo / 2))
          const motivo = motivoSemMelhoria(c, m.tipo)
          const semDinheiro = motivo && n < NIVEL_MAX && c.dinheiro >= custo - ajuda ? null : motivo
          return (
            <li key={m.tipo}>
              <div>
                <b>{m.nome} <span className="dir-nivel" role="img" aria-label={`nível ${n} de ${NIVEL_MAX}`}>{Array.from({ length: NIVEL_MAX }, (_, k) => <i key={k} className={k < n ? 'on' : ''} />)}</span></b>
                <span className="nota">{m.efeito}</span>
                {n < NIVEL_MAX && <span className="nota">Nível {n + 1}: {euros(custo)}{ajuda ? ` (a direção paga ${euros(ajuda)})` : ''} · rende cerca de {euros(rendimentoNivel(c, m.tipo, publico))} por época</span>}
                {semDinheiro && <span className="ob-aviso">{semDinheiro}</span>}
              </div>
              {n < NIVEL_MAX && (
                <button className="botao" disabled={!!semDinheiro} onClick={() => {
                  const paga = usarApoioObras(jogo, custo)
                  if (construirMelhoria(c, m.tipo, paga)) atualizar(jogo)
                }}>Construir</button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
