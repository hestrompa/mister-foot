// Metas e recompensas no separador Jogo: nível do mister, meta da jornada e do mês, séries,
// e o resumo "o que ganhaste" depois de cada jornada. Balanço da época no fim.
import type { Jogo } from '../core/types'
import { useState } from 'react'
import { estadoMetas, metaAtual, nivelMister, podeTreinar, proximosMarcos, TEXTO_META, usarCartaFolga, usarCartaTreino } from '../core/metas'
import { euros } from '../core/formato'
import './metas.css'
import { Icone } from './icones-clube'

export function BarraNivel({ jogo }: { jogo: Jogo }) {
  const n = nivelMister(estadoMetas(jogo).xp)
  return (
    <div className="mt-nivel" data-testid="nivel-mister">
      <span className="mt-nivel-n" aria-hidden="true">{n.nivel}</span>
      <div className="mt-nivel-txt">
        <b>Nível {n.nivel} · {n.titulo}</b>
        <span className="mt-barra" role="progressbar" aria-valuenow={n.pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${n.pct}%` }} /></span>
        <span className="mt-sub">{n.atual}/{n.proximo} XP para o nível {n.nivel + 1}</span>
      </div>
    </div>
  )
}

export function PainelMetas({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const meta = metaAtual(jogo)
  const st = estadoMetas(jogo)
  const mes = st.mes && st.mes.ano === jogo.epoca.ano && jogo.epoca.jornada >= st.mes.de && jogo.epoca.jornada <= st.mes.ate ? st.mes : undefined
  const adv = meta ? jogo.mundo.clubes[meta.adversarioId] : undefined
  const marcos = proximosMarcos(st)
  return (
    <div className="cartao metas" data-testid="painel-metas">
      <BarraNivel jogo={jogo} />
      <div className="mt-grelha">
        {meta && adv && (
          <div className="mt-meta">
            <span className="mt-t">Meta da jornada {meta.jornada}</span>
            <b>{TEXTO_META[meta.tipo]}</b>
            <span className="mt-sub">{meta.emCasa ? 'Em casa com o' : 'Fora, no'} {adv.nome}</span>
            <span className="mt-premio">+{meta.xp} XP · {euros(meta.dinheiro)}</span>
          </div>
        )}
        {mes && (
          <div className="mt-meta">
            <span className="mt-t">Meta do mês (jornadas {mes.de}-{mes.ate})</span>
            <b>{mes.pontos}/{mes.alvo} pontos</b>
            <span className="mt-barra"><span style={{ width: `${Math.min(100, Math.round((100 * mes.pontos) / mes.alvo))}%` }} /></span>
            <span className="mt-premio">+{mes.xp} XP · {euros(mes.dinheiro)}</span>
          </div>
        )}
        <div className="mt-meta">
          <span className="mt-t">Séries</span>
          <span className="mt-series">
            <span title="Vitórias seguidas"><Icone nome="fogo" /> {st.series.v} V</span>
            <span title="Jogos seguidos sem perder"><Icone nome="escudo" /> {st.series.inv} sem perder</span>
            <span title="Jogos seguidos sem sofrer golos"><Icone nome="luva" /> {st.series.limpas} sem sofrer</span>
          </span>
          {marcos.length > 0
            ? marcos.map((m) => <span key={m.nome} className="mt-sub">Falta{m.falta > 1 ? 'm' : ''} {m.falta} para o prémio de {m.nome}</span>)
            : <span className="mt-sub">Ganha 3 seguidos para o primeiro prémio de série.</span>}
        </div>
      </div>
      <Cartas jogo={jogo} atualizar={atualizar} />
    </div>
  )
}

function Cartas({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const st = estadoMetas(jogo)
  const [escolha, setEscolha] = useState<number | ''>('')
  const [erro, setErro] = useState('')
  const c = st.cartas ?? { treino: 0, folga: 0 }
  if (c.treino <= 0 && c.folga <= 0 && !st.avisoCarta) return null
  const ids = c.treino > 0 ? podeTreinar(jogo) : []
  const j = (id: number) => jogo.mundo.jogadores[id]
  return (
    <div className="mt-cartas" data-testid="cartas-treino">
      <span className="mt-t">Cartas ganhas</span>
      {c.treino > 0 && (
        <div className="mt-carta">
          <span className="mt-carta-txt"><Icone nome="carta" /> <b>{c.treino}</b> de treino: +1 de força a um jogador (uma vez por época cada)</span>
          <span className="mt-carta-acao">
            <select value={escolha} onChange={(e) => setEscolha(e.target.value === '' ? '' : Number(e.target.value))} aria-label="Jogador para a carta de treino">
              <option value="">Escolher jogador</option>
              {ids.map((id) => <option key={id} value={id}>{j(id).curto} ({j(id).posicao}, {j(id).forca})</option>)}
            </select>
            <button className="botao" disabled={escolha === ''} onClick={() => {
              if (escolha === '') return
              setErro(usarCartaTreino(jogo, escolha) ?? '')
              setEscolha('')
              atualizar(jogo)
            }}>Usar</button>
          </span>
        </div>
      )}
      {c.folga > 0 && (
        <div className="mt-carta">
          <span className="mt-carta-txt"><Icone nome="carta" /> <b>{c.folga}</b> de folga: a moral do plantel sobe</span>
          <button className="botao" onClick={() => { setErro(usarCartaFolga(jogo) ?? ''); atualizar(jogo) }}>Dar folga</button>
        </div>
      )}
      {(erro || st.avisoCarta) && <span className="mt-sub" role="status">{erro || st.avisoCarta}</span>}
    </div>
  )
}

export function ResumoGanhos({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const st = estadoMetas(jogo)
  const r = st.ultimo
  if (!r || r.visto) return null
  return (
    <div className={`cartao ganhos ${r.subiuNivel ? 'subiu' : ''}`} role="status" data-testid="resumo-ganhos">
      <div className="gn-cab">
        <b>{r.subiuNivel ? `Subiste ao nível ${r.subiuNivel}!` : `O que ganhaste na jornada ${r.jornada}`}</b>
        <span className="gn-total">+{r.xp} XP{r.dinheiro > 0 ? ` · +${euros(r.dinheiro)}` : ''}</span>
      </div>
      <ul className="gn-linhas">
        {r.linhas.map((l, i) => (
          <li key={i} className={`gn-${l.tipo} ${l.xp === 0 && l.dinheiro === 0 && l.tipo !== 'nivel' ? 'falhou' : ''}`}>
            <span>{l.texto}</span>
            <span className="gn-v">{l.xp > 0 ? `+${l.xp} XP` : ''}{l.dinheiro > 0 ? ` · ${euros(l.dinheiro)}` : ''}</span>
          </li>
        ))}
      </ul>
      <button className="botao" onClick={() => { r.visto = true; atualizar(jogo) }}>Recolher prémios</button>
    </div>
  )
}

export function BalancoMetas({ jogo, ano }: { jogo: Jogo; ano: number }) {
  const ep = estadoMetas(jogo).epoca
  if (!ep || ep.ano !== ano) return null
  return (
    <div className="cartao info" data-testid="fim-metas">
      <span className="info-t">Metas e prémios da época</span>
      <span className="info-v">+{ep.xp} XP · {euros(ep.dinheiro)} em prémios</span>
      <span className="info-d">Metas da jornada: {ep.metasOk}/{ep.metasTotal} · Metas do mês: {ep.mesesOk}/{ep.mesesTotal}</span>
      <span className="info-d">Melhor série: {ep.melhorSerieV} vitórias, {ep.melhorInv} sem perder, {ep.melhorLimpas} sem sofrer</span>
      <BarraNivel jogo={jogo} />
    </div>
  )
}
