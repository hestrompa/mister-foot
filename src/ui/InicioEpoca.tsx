// Cartão com o dinheiro de arranque da época (TV, patrocinador, lugares anuais, prémio da Liga).
import type { Jogo } from '../core/types'
import { etiquetaDivisao, nomeDivisao } from '../core/ligas'
import { euros, lugares } from '../core/formato'
import './obras-banco.css'
import './inicio-epoca.css'
import { Icone } from './IconesJogo'
import { PARTE_JORNADA, type EpocaComInicio } from '../core/inicio-epoca'
import { previsaoFimEpoca, type JogoComHistFinancas } from '../core/previsao'
import { BONUS_PATROCINIO, CORTE_DESCIDA, EPOCAS_LONGO, FATOR_LONGO, contratoPatrocinioDe, marcaPatrocinador, patrocinioLongo, patrocinioPorObjetivos, podeEscolherPatrocinio, type EpocaComPatrocinio } from '../core/patrocinio'
import { EPOCAS_NAMING, REPUTACAO_NAMING, namingDe, nomeNaming, propostaNaming, venderNaming } from '../core/naming'
import { CONFIANCA_VERBA, type EpocaComInvestidores } from '../core/investidores'

export function InicioEpoca({ jogo, titulo = 'Dinheiro para a nova época', atualizar }: { jogo: Jogo; titulo?: string; atualizar?: (j: Jogo) => void }) {
  const inj = (jogo.epoca as EpocaComInicio).inicio?.[jogo.clubeId]
  if (!inj) return null
  const po = (jogo.epoca as EpocaComPatrocinio).patrocinioObjetivos
  const k = contratoPatrocinioDe(jogo.mundo.clubes[jogo.clubeId])
  const div = (n?: number) => (n ? nomeDivisao(jogo.mundo, n) : '')
  return (
    <section className="cartao inicio-epoca" data-testid="inicio-epoca" aria-label={titulo}>
      <h3 className="sub-tit">{titulo}</h3>
      <p className="ie-total ie-total-inicio">+{euros(inj.total)} <span>entraram na caixa no arranque da época {jogo.epoca.ano}/{String(jogo.epoca.ano + 1).slice(2)}</span></p>
      <table className="ie-tabela">
        <tbody>
          <tr><td><Icone nome="tv" className="pjic-s ie-ico" />Direitos de TV</td><td className="num">{euros(inj.tv)}</td><td className="ie-d">igual para todos na divisão</td></tr>
          <tr><td><Icone nome="aperto" className="pjic-s ie-ico" />Patrocinador principal</td><td className="num">{euros(inj.patrocinio)}</td><td className="ie-d">{marcaPatrocinador(jogo)} · {po ? `contrato por objetivos: bónus no fim (até ${euros(po.base * BONUS_PATROCINIO.superado)})` : k ? `contrato até ${k.ate}/${String(k.ate + 1).slice(2)} (corta ${Math.round((1 - CORTE_DESCIDA) * 100)}% se descer)` : 'mais nome, contrato maior'}</td></tr>
          {inj.bonusPatrocinio ? <tr><td><Icone nome="aperto" className="pjic-s ie-ico" />Bónus do patrocinador</td><td className="num">{euros(inj.bonusPatrocinio)}</td><td className="ie-d">objetivos da época passada</td></tr> : null}
          <tr><td><Icone nome="cadeira" className="pjic-s ie-ico" />Lugares anuais</td><td className="num">{euros(inj.anuais)}</td><td className="ie-d">{lugares(inj.socios)} sócios com lugar (não pagam bilhete jogo a jogo)</td></tr>
          {inj.confianca !== undefined && <tr><td><Icone nome="diretor" className="pjic-s ie-ico" />Verba da direção</td><td className="num">{euros(inj.direcao ?? 0)}</td><td className="ie-d">confiança da direção {inj.confianca}/100{inj.direcao ? '' : ` (só há verba acima de ${CONFIANCA_VERBA})`}</td></tr>}
          {inj.naming ? <tr><td><Icone nome="estadio" className="pjic-s ie-ico" />Nome do estádio</td><td className="num">{euros(inj.naming)}</td><td className="ie-d">contrato de naming</td></tr> : null}
          <tr><td><Icone nome="trofeu" className="pjic-s ie-ico" />Prémio da Liga</td><td className="num">{euros(inj.premio)}</td><td className="ie-d">{inj.lugarAnterior ? `${inj.lugarAnterior}.º lugar na ${div(inj.divisaoAnterior)}` : 'sem época anterior'}</td></tr>
        </tbody>
      </table>
      {atualizar && podeEscolherPatrocinio(jogo) && (
        <div className="ie-escolha" data-testid="escolha-patrocinio">
          <p className="ie-escolha-tit"><Icone nome="aperto" className="pjic-s" /><b>Contrato do patrocinador ({marcaPatrocinador(jogo)})</b></p>
          <ul className="ie-opcoes">
            <li><b>Fixo</b><span>{euros(inj.patrocinio)}, já pago. Não fazes nada.</span></li>
            <li><b>Por objetivos</b><span>Metade agora e um bónus no fim: {euros(inj.patrocinio * BONUS_PATROCINIO.superado)} se superares o objetivo, {euros(inj.patrocinio * BONUS_PATROCINIO.cumprido)} se o cumprires, {euros(inj.patrocinio * BONUS_PATROCINIO.quase)} se ficares perto, nada se falhares.</span></li>
            <li><b>{EPOCAS_LONGO} épocas</b><span>Mais {Math.round((FATOR_LONGO - 1) * 100)}% já ({euros(Math.round((inj.patrocinio * FATOR_LONGO) / 1000) * 1000)} por época, garantidos), mas se o clube descer o patrocinador corta {Math.round((1 - CORTE_DESCIDA) * 100)}%.</span></li>
          </ul>
          <p className="ie-nota">Só podes escolher antes da 1.ª jornada.</p>
          <div className="grupo-botoes">
            <button className="botao" onClick={() => { if (patrocinioPorObjetivos(jogo)) atualizar(jogo) }}>Arriscar por objetivos</button>
            <button className="botao" data-testid="patrocinio-longo" onClick={() => { if (patrocinioLongo(jogo)) atualizar(jogo) }}>Contrato de {EPOCAS_LONGO} épocas</button>
          </div>
        </div>
      )}
      <p className="ie-nota">Durante a época continuam a entrar {Math.round(PARTE_JORNADA * 100)}% das receitas de TV e publicidade por jornada, mais a bilheteira. Gere bem: este dinheiro tem de pagar salários até maio.</p>
    </section>
  )
}

/** Contas da época até agora: o que entrou e saiu, por rubrica. */
export function ContasDaEpoca({ jogo }: { jogo: Jogo }) {
  const e = jogo.epoca as EpocaComInicio
  const id = jogo.clubeId
  const inj = e.inicio?.[id]
  const c = e.contas?.[id]
  const caixa0 = e.caixaInicio?.[id]
  if (!inj || caixa0 === undefined) return null
  const j = jogo as Jogo & { taca?: { ano?: number; receitas?: Record<number, number> }; europa?: { ano?: number; receitas?: Record<number, number> } }
  const taca = j.taca?.ano === e.ano ? j.taca.receitas?.[id] ?? 0 : 0
  const europa = j.europa?.ano === e.ano ? j.europa.receitas?.[id] ?? 0 : 0
  const linhas: [string, number][] = [
    ['Arranque da época', inj.total],
    ['Bilheteira', c?.bilheteira ?? 0],
    ['TV e publicidade (por jornada)', c?.fixas ?? 0],
    ['Taça', taca],
    ['Europa', europa],
    ['Investidores', ((e as EpocaComInvestidores).investidores ?? []).filter((i) => i.clubeId === id).reduce((t, i) => t + i.valor, 0)],
    ['Salários (plantel e staff)', -(c?.salarios ?? 0)],
    ['Manutenção do estádio', -(c?.estadio ?? 0)],
    ['Banco (prestações)', -(c?.banco ?? 0)],
  ]
  const resultado = jogo.mundo.clubes[id].dinheiro - caixa0
  const conhecido = linhas.reduce((s, [, v]) => s + v, 0)
  linhas.push(['Mercado, obras, empréstimos e outros', resultado - conhecido])
  return (
    <section className="cartao inicio-epoca contas-epoca" data-testid="contas-epoca" aria-label="Contas da época">
      <h3 className="sub-tit">Contas da época · {c?.jogos ?? 0} jornadas</h3>
      <table className="ie-tabela">
        <tbody>
          {linhas.filter(([, v]) => v !== 0).map(([t, v]) => (
            <tr key={t}><td>{t}</td><td className={`num ${v >= 0 ? 'ie-mais' : 'ie-menos'}`}>{v >= 0 ? '+' : '−'}{euros(Math.abs(v))}</td></tr>
          ))}
          <tr className="ie-res"><td>Resultado</td><td className={`num ${resultado >= 0 ? 'ie-mais' : 'ie-menos'}`}>{resultado >= 0 ? '+' : '−'}{euros(Math.abs(resultado))}</td></tr>
        </tbody>
      </table>
    </section>
  )
}

/** Quanto dinheiro haverá no fim da época se nada mudar. */
export function PrevisaoCaixa({ jogo }: { jogo: Jogo }) {
  const p = previsaoFimEpoca(jogo)
  if (!p.jornadasFalta) return null
  const saldo = p.receitaJornada - p.despesaJornada
  return (
    <section className="cartao inicio-epoca previsao" data-testid="previsao" aria-label="Previsão para o fim da época">
      <h3 className="sub-tit">Previsão para o fim da época</h3>
      <p className={`ie-total ${p.caixaFim < 0 ? 'ie-menos' : ''}`}>{p.caixaFim < 0 ? '−' : ''}{euros(Math.abs(p.caixaFim))} <span>em caixa daqui a {p.jornadasFalta} {p.jornadasFalta === 1 ? 'jornada' : 'jornadas'}</span></p>
      <table className="ie-tabela">
        <tbody>
          <tr><td>Receitas por jornada</td><td className="num ie-mais">+{euros(p.receitaJornada)}</td></tr>
          <tr><td>Salários e estádio por jornada</td><td className="num ie-menos">−{euros(p.despesaJornada)}</td></tr>
          {p.banco > 0 && <tr><td>Prestações do banco até ao fim</td><td className="num ie-menos">−{euros(p.banco)}</td></tr>}
          <tr className="ie-res"><td>Saldo por jornada</td><td className={`num ${saldo >= 0 ? 'ie-mais' : 'ie-menos'}`}>{saldo >= 0 ? '+' : '−'}{euros(Math.abs(saldo))}</td></tr>
        </tbody>
      </table>
      <p className="ie-nota">{p.caixaFim < 0 ? 'A este ritmo acabas a época no vermelho: vende, corta salários ou sobe o bilhete.' : 'Sem contar com taça, Europa, transferências e obras.'}</p>
    </section>
  )
}

/** Dinheiro no fim de cada época já jogada. */
export function HistoricoFinancas({ jogo }: { jogo: Jogo }) {
  const h = (jogo as JogoComHistFinancas).histFinancas ?? []
  if (!h.length) return null
  return (
    <section className="cartao inicio-epoca" data-testid="hist-financas" aria-label="Épocas anteriores">
      <h3 className="sub-tit">Épocas anteriores</h3>
      <table className="ie-tabela">
        <thead><tr><th>Época</th><th>Lugar</th><th className="num">Receitas</th><th className="num">Salários</th><th className="num">Caixa no fim</th></tr></thead>
        <tbody>
          {[...h].reverse().map((e) => (
            <tr key={e.ano}>
              <td>{e.ano}/{String(e.ano + 1).slice(2)}</td>
              <td>{e.lugar}.º · {etiquetaDivisao(jogo.mundo, e.divisao)}</td>
              <td className="num">{euros(e.receitas)}</td>
              <td className="num">{euros(e.salarios)}</td>
              <td className={`num ${e.caixaFim >= 0 ? 'ie-mais' : 'ie-menos'}`}>{e.caixaFim < 0 ? '−' : ''}{euros(Math.abs(e.caixaFim))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** Aviso no separador Jogo quando um investidor entra no clube (na jornada que acabou de passar). */
export function AvisoInvestidor({ jogo }: { jogo: Jogo }) {
  const inv = ((jogo.epoca as EpocaComInvestidores).investidores ?? []).filter((i) => i.clubeId === jogo.clubeId && jogo.epoca.jornada - 1 - i.jornada <= 1)
  if (!inv.length) return null
  const i = inv[inv.length - 1]
  return (
    <div className="cartao aviso-investidor" role="status" data-testid="aviso-investidor">
      <b>Entrou um investidor no clube!</b>
      <span>O {i.nome} gostou dos resultados e injetou {euros(i.valor)} na SAD. Usa bem o dinheiro: mercado, obras ou banco.</span>
    </div>
  )
}

/** Vender o nome do estádio a uma marca. */
export function NamingEstadio({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const c = jogo.mundo.clubes[jogo.clubeId]
  const n = namingDe(c)
  const p = propostaNaming(jogo)
  return (
    <section className="cartao inicio-epoca" data-testid="naming" aria-label="Nome do estádio">
      <h3 className="sub-tit">Nome do estádio</h3>
      {n ? (
        <p>O estádio chama-se <b>{c.estadio.nome}</b> até ao fim da época {n.ate}/{String(n.ate + 1).slice(2)}. {n.marca} paga <b>{euros(n.valor)}</b> no arranque de cada época. Depois volta a ser {n.nomeAntigo}.</p>
      ) : (
        <>
          <p><b>{p.marca}</b> quer dar nome ao estádio: <b>{nomeNaming(p.marca)}</b> durante {EPOCAS_NAMING} épocas, a <b>{euros(p.valor)}</b> por época (a primeira paga já).</p>
          <p className="ie-nota">Os adeptos não gostam: a reputação do clube desce {REPUTACAO_NAMING} pontos.</p>
          <button className="botao" onClick={() => { if (venderNaming(jogo)) atualizar(jogo) }}>Vender o nome do estádio</button>
        </>
      )}
    </section>
  )
}

/** Onde o clube fica na divisão em caixa, massa salarial e lotação. */
export function ComparaDivisao({ jogo }: { jogo: Jogo }) {
  const { mundo } = jogo
  const c = mundo.clubes[jogo.clubeId]
  const ids = mundo.divisoes[c.divisao - 1]?.clubes ?? []
  if (ids.length < 2) return null
  const massa = (id: number) => mundo.clubes[id].plantel.reduce((s, j) => s + (mundo.jogadores[j]?.salario ?? 0), 0)
  const linhas: [string, (id: number) => number, (v: number) => string][] = [
    ['Dinheiro em caixa', (id) => mundo.clubes[id].dinheiro, (v) => euros(v)],
    ['Massa salarial (mês)', massa, (v) => euros(v)],
    ['Lugares no estádio', (id) => mundo.clubes[id].estadio.lugares, (v) => lugares(v)],
    ['Reputação', (id) => mundo.clubes[id].reputacao, (v) => String(Math.round(v))],
  ]
  return (
    <section className="cartao inicio-epoca" data-testid="compara-divisao" aria-label="Comparar com a divisão">
      <h3 className="sub-tit">Comparar com a divisão</h3>
      <table className="ie-tabela">
        <thead><tr><th></th><th className="num">Teu</th><th className="num">Média</th><th className="num">Lugar</th></tr></thead>
        <tbody>
          {linhas.map(([t, f, fmt]) => {
            const vals = ids.map((id) => f(id))
            const meu = f(c.id)
            const media = vals.reduce((s, v) => s + v, 0) / vals.length
            const pos = vals.filter((v) => v > meu).length + 1
            return <tr key={t}><td>{t}</td><td className="num">{fmt(meu)}</td><td className="num ie-d">{fmt(Math.round(media))}</td><td className="num">{pos}.º/{ids.length}</td></tr>
          })}
        </tbody>
      </table>
    </section>
  )
}

/** Aviso no separador Jogo quando a previsão diz que a época acaba no vermelho. */
export function AvisoTesouraria({ jogo, abrir }: { jogo: Jogo; abrir: () => void }) {
  const p = previsaoFimEpoca(jogo)
  if (!p.jornadasFalta || p.caixaFim >= 0 || jogo.epoca.jornada < 3) return null
  return (
    <div className="cartao aviso-tesouraria" role="status" data-testid="aviso-tesouraria">
      <span><b>Contas em risco:</b> a este ritmo acabas a época com {euros(p.caixaFim)} em caixa.</span>
      <button className="botao" onClick={abrir}>Ver contas</button>
    </div>
  )
}
