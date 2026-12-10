// Plano de jogo no pré-jogo: marcação, bolas paradas, batedor e instruções individuais.
import { useState } from 'react'
import type { Jogo } from '../core/types'
import type { Escalacao } from '../core/partida'
import { atributo } from '../core/atributos'
import {
  comInstrucao, DICA_FALTA_TATICA, DICA_LINHA, LINHAS, NOME_LINHA, type LinhaDefensiva, DICA_ESTILO, ESTILOS, NOME_ESTILO, type Estilo, DICA_CANTO, DICA_INSTRUCAO, DICA_MARCACAO, NOME_CANTO, NOME_INSTRUCAO, NOME_LIVRE, NOME_MARCACAO,
  type EsquemaCanto, type EsquemaLivre, type Instrucao, type Marcacao, type PlanoJogo,
} from '../core/plano'
import { Icone } from './IconesJogo'
import './plano.css'

const MARCACOES: Marcacao[] = ['zona', 'homem', 'pressao']
const CANTOS: EsquemaCanto[] = ['area', 'curto', 'entrada']
const LIVRES: EsquemaLivre[] = ['direto', 'cruzar']
const INSTRUCOES: Instrucao[] = ['subir', 'segurar', 'rematar', 'marcar']

/** Escolha do estilo de jogo (também a meio do jogo). undefined = misto. */
export function EscolhaEstilo({ valor, mudar }: { valor: Estilo | undefined; mudar: (e: Estilo | undefined) => void }) {
  const opcoes: (Estilo | undefined)[] = [undefined, ...ESTILOS]
  return (
    <div className="campo" data-testid="estilo">Estilo de jogo
      <div className="grupo-botoes">
        {opcoes.map((e) => (
          <button key={e ?? 'misto'} className={`botao ${valor === e ? 'ativo' : ''}`} onClick={() => mudar(e)}>{NOME_ESTILO[e ?? 'misto']}</button>
        ))}
      </div>
      <span className="plano-dica">{DICA_ESTILO[valor ?? 'misto']}</span>
    </div>
  )
}

/** Escolha de marcação (também usada ao intervalo). */
export function EscolhaMarcacao({ valor, mudar }: { valor: Marcacao; mudar: (m: Marcacao) => void }) {
  return (
    <div className="campo">Marcação
      <div className="grupo-botoes">
        {MARCACOES.map((m) => (
          <button key={m} className={`botao ${valor === m ? 'ativo' : ''}`} onClick={() => mudar(m)}>{NOME_MARCACAO[m]}</button>
        ))}
      </div>
      <span className="plano-dica">{DICA_MARCACAO[valor]}</span>
    </div>
  )
}

/** Linha defensiva e faltas táticas (pré-jogo e ao vivo). undefined = média. */
export function EscolhaLinha({ valor, faltaTatica, mudar, mudarFalta }: { valor: LinhaDefensiva | undefined; faltaTatica: boolean; mudar: (l: LinhaDefensiva) => void; mudarFalta: (v: boolean) => void }) {
  const atual = valor ?? 'media'
  return (
    <div className="campo" data-testid="linha-defensiva">Linha defensiva
      <div className="grupo-botoes">
        {LINHAS.map((l) => (
          <button key={l} className={`botao ${atual === l ? 'ativo' : ''}`} onClick={() => mudar(l)}>{NOME_LINHA[l]}</button>
        ))}
        <button className={`botao ${faltaTatica ? 'ativo' : ''}`} data-testid="falta-tatica" onClick={() => mudarFalta(!faltaTatica)}>
          {faltaTatica ? 'Faltas táticas: sim' : 'Faltas táticas: não'}
        </button>
      </div>
      <span className="plano-dica">{DICA_LINHA[atual]}{faltaTatica ? ` ${DICA_FALTA_TATICA}` : ''}</span>
    </div>
  )
}

export function PlanoJogoCartao({ jogo, mudar, escAdv }: { jogo: Jogo; mudar: (e: Escalacao) => void; escAdv?: Escalacao }) {
  const { mundo } = jogo
  const esc = jogo.escalacao
  const plano: PlanoJogo = esc.plano ?? {}
  const set = (p: PlanoJogo) => mudar({ ...esc, plano: p })
  const campo = esc.titulares.map((id) => mundo.jogadores[id]).filter((j) => j && j.posicao !== 'GR')
  const porRemate = campo.slice().sort((a, b) => atributo(b, 'rem') - atributo(a, 'rem'))
  const batedorEmCampo = plano.batedor != null && esc.titulares.includes(plano.batedor)

  return (
    <div className="cartao plano-jogo" data-testid="plano-jogo">
      <h3 className="sub-tit plano-tit"><Icone nome="prancheta" />Plano de jogo</h3>
      <div className="plano-grupo" role="group" aria-label="Com e sem bola">
      <h4 className="plano-grupo-tit">Com e sem bola</h4>
      <EscolhaEstilo valor={plano.estilo} mudar={(e) => { const p = { ...plano }; if (e) p.estilo = e; else delete p.estilo; set(p) }} />
      <EscolhaMarcacao valor={plano.marcacao ?? 'zona'} mudar={(m) => set({ ...plano, marcacao: m })} />
      <EscolhaLinha valor={plano.linha} faltaTatica={!!plano.faltaTatica}
        mudar={(l) => { const p = { ...plano }; if (l === 'media') delete p.linha; else p.linha = l; set(p) }}
        mudarFalta={(v) => { const p = { ...plano }; if (v) p.faltaTatica = true; else delete p.faltaTatica; set(p) }} />
      </div>
      <div className="plano-grupo" role="group" aria-label="Bolas paradas">
      <h4 className="plano-grupo-tit">Bolas paradas</h4>
      <div className="campo">Cantos
        <div className="grupo-botoes">
          {CANTOS.map((c) => (
            <button key={c} className={`botao ${(plano.canto ?? 'area') === c ? 'ativo' : ''}`} onClick={() => set({ ...plano, canto: c })}>{NOME_CANTO[c]}</button>
          ))}
        </div>
        <span className="plano-dica">{DICA_CANTO[plano.canto ?? 'area']}</span>
      </div>
      <div className="plano-linha">
        <div className="campo">Livres
          <div className="grupo-botoes">
            {LIVRES.map((l) => (
              <button key={l} className={`botao ${(plano.livre ?? 'direto') === l ? 'ativo' : ''}`} onClick={() => set({ ...plano, livre: l })}>{NOME_LIVRE[l]}</button>
            ))}
          </div>
        </div>
        <label className="campo">Batedor (livres e penáltis)
          <select value={batedorEmCampo ? plano.batedor : ''} onChange={(e) => {
            const v = e.target.value
            const p = { ...plano }
            if (v === '') delete p.batedor
            else p.batedor = Number(v)
            set(p)
          }}>
            <option value="">Automático (melhor remate)</option>
            {porRemate.map((j) => <option key={j.id} value={j.id}>{j.curto} · REM {atributo(j, 'rem')}</option>)}
          </select>
        </label>
      </div>
      </div>

      <InstrucoesIndividuais jogo={jogo} esc={esc} escAdv={escAdv} set={(p) => set(p)} />
    </div>
  )
}

/** Bolas paradas a meio do jogo (painel da equipa): esquema dos cantos e livres e quem bate livres e penáltis. */
export function BolasParadasVivo({ jogo, esc, mudar }: { jogo: Jogo; esc: Escalacao; mudar: (p: PlanoJogo, texto: string) => void }) {
  const { mundo } = jogo
  const plano = esc.plano ?? {}
  const campo = esc.titulares.map((id) => mundo.jogadores[id]).filter((j) => j && j.posicao !== 'GR')
  const porRemate = campo.slice().sort((a, b) => atributo(b, 'rem') - atributo(a, 'rem'))
  const batedorEmCampo = plano.batedor != null && esc.titulares.includes(plano.batedor)
  return (
    <div className="bolas-paradas-vivo" data-testid="bolas-paradas-vivo">
      <div className="campo">Cantos
        <div className="grupo-botoes">
          {CANTOS.map((c) => (
            <button key={c} title={DICA_CANTO[c]} className={`botao ${(plano.canto ?? 'area') === c ? 'ativo' : ''}`}
              onClick={() => mudar({ ...plano, canto: c }, `cantos: ${NOME_CANTO[c].toLowerCase()}`)}>{NOME_CANTO[c]}</button>
          ))}
        </div>
      </div>
      <div className="plano-linha">
        <div className="campo">Livres
          <div className="grupo-botoes">
            {LIVRES.map((l) => (
              <button key={l} className={`botao ${(plano.livre ?? 'direto') === l ? 'ativo' : ''}`}
                onClick={() => mudar({ ...plano, livre: l }, `livres: ${NOME_LIVRE[l].toLowerCase()}`)}>{NOME_LIVRE[l]}</button>
            ))}
          </div>
        </div>
        <label className="campo">Batedor (livres e penáltis)
          <select value={batedorEmCampo ? plano.batedor : ''} onChange={(e) => {
            const v = e.target.value
            const p = { ...plano }
            if (v === '') delete p.batedor
            else p.batedor = Number(v)
            mudar(p, v === '' ? 'batedor automático' : `${mundo.jogadores[Number(v)].curto} a bater`)
          }}>
            <option value="">Automático (melhor remate)</option>
            {porRemate.map((j) => <option key={j.id} value={j.id}>{j.curto} · REM {atributo(j, 'rem')}</option>)}
          </select>
        </label>
      </div>
    </div>
  )
}

/** Instruções individuais (pré-jogo e a meio do jogo). `set` recebe o plano novo e uma descrição curta da mudança. */
export function InstrucoesIndividuais({ jogo, esc, escAdv, set, abertoIni = false }: {
  jogo: Jogo; esc: Escalacao; escAdv?: Escalacao; set: (p: PlanoJogo, texto: string) => void; abertoIni?: boolean
}) {
  const { mundo } = jogo
  const plano: PlanoJogo = esc.plano ?? {}
  const [aberto, setAberto] = useState(abertoIni)
  const campo = esc.titulares.map((id) => mundo.jogadores[id]).filter((j) => j && j.posicao !== 'GR')
  const instrucoes = plano.instrucoes ?? {}
  const nInst = esc.titulares.filter((id) => instrucoes[id]).length
  const marcador = esc.titulares.find((id) => instrucoes[id] === 'marcar')
  const alvos = (escAdv?.titulares ?? []).map((id) => mundo.jogadores[id]).filter((j) => j && j.posicao !== 'GR')
    .sort((a, b) => b.forca - a.forca)
  return (
    <div className="plano-inst-bloco" data-testid="instrucoes-individuais">
      <button className="botao plano-abrir" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
        <Icone nome="seta" className="pjic-s plano-seta" />
        {aberto ? 'Esconder instruções individuais' : `Instruções individuais${nInst ? ` (${nInst})` : ''}`}
      </button>
      {aberto && (
        <div className="plano-inst">
          {campo.map((j) => {
            const v = instrucoes[j.id]
            return (
              <div key={j.id} className="plano-jog">
                <span className={`pos pos-${j.posicao}`}>{j.posicao}</span>
                <span className="nome-jogador">{j.curto}</span>
                <span className="plano-attr">REM {atributo(j, 'rem')} · VEL {atributo(j, 'vel')} · DEF {atributo(j, 'def')}</span>
                <select aria-label={`Instrução para ${j.curto}`} value={v ?? ''} onChange={(e) => set(comInstrucao(plano, j.id, (e.target.value || undefined) as Instrucao | undefined), e.target.value ? `${j.curto}: ${NOME_INSTRUCAO[e.target.value as Instrucao].toLowerCase()}` : `${j.curto} volta ao normal`)}>
                  <option value="">Normal</option>
                  {INSTRUCOES.map((i) => <option key={i} value={i}>{NOME_INSTRUCAO[i]}</option>)}
                </select>
              </div>
            )
          })}
          {marcador != null && (
            <label className="campo">{mundo.jogadores[marcador].curto} marca de perto
              <select value={plano.alvo ?? ''} onChange={(e) => set({ ...plano, alvo: e.target.value ? Number(e.target.value) : undefined }, e.target.value ? `${mundo.jogadores[marcador].curto} marca ${mundo.jogadores[Number(e.target.value)].curto}` : 'marcação individual sem alvo')}>
                <option value="">Escolhe o adversário</option>
                {alvos.map((j) => <option key={j.id} value={j.id}>{j.curto} ({j.posicao}, {j.forca}){j.craque ? ' · craque' : ''}</option>)}
              </select>
            </label>
          )}
          <ul className="plano-legenda">
            {INSTRUCOES.map((i) => <li key={i}><b>{NOME_INSTRUCAO[i]}:</b> {DICA_INSTRUCAO[i]}</li>)}
          </ul>
        </div>
      )}
    </div>
  )
}
