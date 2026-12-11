// Antevisão do jogo: como a minha tática encaixa na provável tática do adversário, setor a setor.
import { ForcaVista } from './Atributos'
import { faixa, textoFaixa } from '../core/nevoeiro'
import { atributo as atributoDe, NOME_ATRIBUTO as NOME_ATR } from '../core/atributos'
import type { Jogo } from '../core/types'
import type { Escalacao, Partida } from '../core/partida'
import { NOME_ESTILO, type PlanoJogo } from '../core/plano'
import { relatorioAdversario } from '../core/relatorio'
import { nivelDe } from '../core/staff'
import { forcaSetores } from '../core/motor'
import { escalarIA } from '../core/tatica'
import { indisponiveisDe } from '../core/epoca'
import { minhaPartida } from './comum'
import { CartaoCondicoes } from './Condicoes'
import { temVar } from '../core/var'
import { condicoesDe } from '../core/condicoes'
import { Icone } from './IconesJogo'
import './antevisao.css'
import './plano.css'

const NOME_POSTURA = { defensiva: 'à defesa', equilibrada: 'equilibrado', ofensiva: 'ao ataque' } as const

function Duelo({ titulo, icone, meu, deles, dica }: { titulo: string; icone: string; meu: number; deles: number; dica: string }) {
  const pc = Math.round((100 * meu) / (meu + deles || 1))
  const cls = pc >= 54 ? 'bom' : pc <= 46 ? 'mau' : 'igual'
  return (
    <div className={`duelo ${cls}`}>
      <div className="duelo-cab">
        <Icone nome={icone} className="pjic-s" />
        <span className="duelo-tit">{titulo}</span>
        <span className="duelo-pc">{pc}<small>%</small></span>
      </div>
      <div className="duelo-barra" role="img" aria-label={`${titulo}: ${pc}% a teu favor`}><span style={{ width: `${pc}%` }} /></div>
      <div className="duelo-dica">{dica}</div>
    </div>
  )
}

/** Provável escalação (e plano) do adversário no próximo jogo. */
export function escalacaoAdversario(jogo: Jogo, partida?: Partida, indispAdv?: ReadonlySet<number>): Escalacao | null {
  const { mundo, epoca, clubeId } = jogo
  const p = partida ?? minhaPartida(jogo, epoca.jornada)
  if (!p) return null
  const emCasa = p.casaId === clubeId
  const advId = emCasa ? p.foraId : p.casaId
  return escalarIA(mundo, advId, clubeId, !emCasa, indispAdv ?? indisponiveisDe(mundo, epoca, advId))
}

/** JSON com as chaves ordenadas (para comparar planos). */
function estavel(v: unknown): string {
  return JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.entries(x).filter(([, y]) => y !== undefined).sort(([a], [b]) => a.localeCompare(b))) : x))
}

/** Relatório do olheiro: jogadores-chave e ideias que se aplicam ao plano com um toque. */
function RelatorioOlheiro({ jogo, escAdv, aplicar }: { jogo: Jogo; escAdv: Escalacao; aplicar?: (p: PlanoJogo) => void }) {
  const { mundo } = jogo
  const nivel = nivelDe(mundo.clubes[jogo.clubeId], 'olheiro')
  const rel = relatorioAdversario(mundo, jogo.escalacao, escAdv, nivel)
  return (
    <div className="relatorio" data-testid="relatorio">
      <h4 className="rel-tit"><Icone nome="olho" className="pjic-s" />Relatório do olheiro{nivel ? <span className="rel-nivel">nível {nivel}</span> : null}</h4>
      {!nivel && <p className="dica">Sem olheiro o relatório é curto. Contrata um no separador Staff para saberes mais.</p>}
      <ul className="rel-chave">
        {rel.chave.map((c) => {
          const j = mundo.jogadores[c.id]
          const forte = c.atr ? `${NOME_ATR[c.atr]} ${textoFaixa(faixa(jogo, j, atributoDe(j, c.atr), c.atr))}` : c.forte
          return <li key={c.id}><span className={`pos pos-${j.posicao}`}>{j.posicao}</span><b>{j.curto}</b><ForcaVista jogo={jogo} j={j} /><span className="rel-motivo">{c.motivo}{forte ? ` · ${forte}` : ''}</span></li>
        })}
      </ul>
      {rel.habitos && <p className="dica">{rel.habitos}</p>}
      {rel.sugestoes.length > 0 && <h4 className="rel-tit"><Icone nome="ideia" className="pjic-s" />Ideias para este jogo</h4>}
      <ul className="rel-sug">
        {rel.sugestoes.map((s, i) => {
          const novo = s.aplicar?.(jogo.escalacao.plano)
          const feito = !!novo && estavel(novo) === estavel(jogo.escalacao.plano ?? {})
          return (
            <li key={i}>
              <span>{s.texto}</span>
              {s.aplicar && s.rotulo && aplicar && (
                <button className={`botao ${feito ? 'aplicado' : ''}`} disabled={feito} onClick={() => aplicar(novo!)}>{feito ? 'Feito' : s.rotulo}</button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** `partida` e `indispAdv` servem para jogos fora da liga (taça). `aplicar` muda o plano de jogo. */
export function Antevisao({ jogo, partida, indispAdv, aplicar }: { jogo: Jogo; partida?: Partida; indispAdv?: ReadonlySet<number>; aplicar?: (p: PlanoJogo) => void }) {
  const { mundo, epoca, clubeId } = jogo
  const p = partida ?? minhaPartida(jogo, epoca.jornada)
  if (!p || jogo.escalacao.titulares.length !== 11) return null
  const emCasa = p.casaId === clubeId
  const advId = emCasa ? p.foraId : p.casaId
  const escAdv = escalacaoAdversario(jogo, partida, indispAdv)!
  const eu = forcaSetores(mundo, jogo.escalacao, emCasa)
  const ele = forcaSetores(mundo, escAdv, !emCasa)
  const adv = mundo.clubes[advId]
  let conselho = ''
  if (escAdv.postura === 'defensiva') conselho = `${adv.nome} deve fechar-se atrás: atacar compensa, há pouco perigo de contra-ataque.`
  else if (escAdv.postura === 'ofensiva') conselho = `${adv.nome} deve vir ao ataque: jogar mais recuado abre espaço para contra-ataques.`
  const estAdv = escAdv.plano?.estilo
  const CONSELHO_ESTILO = {
    posse: 'Gostam de ter a bola: pressão alta rouba-lha se o passe deles for fraco; esperar atrás e sair em contra-ataque castiga-os quando a perdem.',
    direto: 'Jogam com bolas longas: centrais fortes no ar seguram-nos, e pressionar alto rende pouco porque a bola salta por cima.',
    contra: 'Esperam atrás e saem rápido: não subas as linhas sem cobertura; em posse, com paciência, ou com bolas paradas encontras espaço.',
  }
  const conselhoEstilo = estAdv ? CONSELHO_ESTILO[estAdv] : ''
  return (
    <div className="cartao antevisao">
      <h3 className="sub-tit av-tit"><Icone nome="balanca" />Antevisão</h3>
      <div className="av-adv" aria-label={`Provável tática de ${adv.sigla}`}>
        <span className="av-adv-rot">Provável tática de {adv.sigla}</span>
        <span className="av-chip av-chip-forte">{escAdv.formacao}</span>
        <span className="av-chip">{NOME_POSTURA[escAdv.postura]}</span>
        {estAdv && <span className="av-chip">{NOME_ESTILO[estAdv].toLowerCase()}</span>}
        {escAdv.plano?.marcacao === 'pressao' && <span className="av-chip">pressão alta</span>}
      </div>
      <div className="av-duelos">
        <Duelo titulo="Meio-campo" icone="campo" meu={eu.meio} deles={ele.meio} dica="Quem tem mais bola e mais jogadas." />
        <Duelo titulo="O teu ataque contra a defesa deles" icone="sobe" meu={eu.ataque} deles={ele.defesa} dica="A qualidade das tuas oportunidades." />
        <Duelo titulo="A tua defesa contra o ataque deles" icone="desce" meu={eu.defesa} deles={ele.ataque} dica="Quanto perigo vais sofrer." />
      </div>
      {(conselho || conselhoEstilo) && (
        <div className="av-conselho">
          <Icone nome="ideia" />
          <div>{conselho && <p>{conselho}</p>}{conselhoEstilo && <p>{conselhoEstilo}</p>}</div>
        </div>
      )}
      <CartaoCondicoes c={condicoesDe(p, mundo)} comVar={temVar(p, mundo)} />
      <RelatorioOlheiro jogo={jogo} escAdv={escAdv} aplicar={aplicar} />
    </div>
  )
}
