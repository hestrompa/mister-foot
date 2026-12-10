// Separador Clube: cartão do clube, números das contas, adeptos, direção, estádio e banco.
import type { CSSProperties, ReactNode } from 'react'
import type { Jogo } from '../core/types'
import { forcaClube } from '../core/mundo'
import { nomeDivisao } from '../core/ligas'
import { salariosPorJornada } from '../core/financas'
import { euros, lugares } from '../core/formato'
import { Emblema } from './Emblema'
import { EditarClube } from './EditarClube'
import { PainelAdeptos } from './Imprensa'
import { ObrasBanco } from './ObrasBanco'
import { CabSeccao, Icone, type NomeIcone } from './icones-clube'

function Kpi({ icone, t, v, d, destaque }: { icone: NomeIcone; t: string; v: ReactNode; d: string; destaque?: boolean }) {
  return (
    <div className={`cartao info cl-kpi ${destaque ? 'cl-real' : ''}`}>
      <Icone nome={icone} />
      <span className="info-t">{t}</span>
      <span className="info-v">{v}</span>
      <span className="info-d">{d}</span>
    </div>
  )
}

export function ClubeSeparador({ jogo, atualizar, editando, abrirEditar, fecharEditar }: {
  jogo: Jogo; atualizar: (j: Jogo) => void; editando: boolean; abrirEditar: () => void; fecharEditar: () => void
}) {
  const { mundo } = jogo
  const meu = mundo.clubes[jogo.clubeId]
  return (
    <div className="clube-sep">
      <header className="cartao cl-hero" style={{ '--cor-clube': meu.cores[0] } as CSSProperties}>
        <Emblema clube={meu} tamanho={64} />
        <div className="cl-hero-txt">
          <span className="cl-kicker">{nomeDivisao(mundo, meu.divisao)} · {meu.cidade}</span>
          <span className="cl-nome">{meu.nome}</span>
          <span className="cl-hero-det">
            <span><Icone nome="estadio" />{meu.estadio.nome} · {lugares(meu.estadio.lugares)} lugares</span>
            <span><Icone nome="estrela" />Reputação {meu.reputacao}/100</span>
          </span>
        </div>
        {!editando && (
          <button className="botao cl-editar" onClick={abrirEditar}><Icone nome="lapis" />Editar nome, cores e emblema</button>
        )}
      </header>
      {editando && <EditarClube jogo={jogo} clubeId={meu.id} atualizar={atualizar} fechar={fecharEditar} />}

      <CabSeccao icone="dinheiro" titulo="Contas e plantel" />
      <div className="cl-kpis">
        <Kpi icone="dinheiro" t="Dinheiro" v={euros(meu.dinheiro)} d="em caixa" destaque />
        <div className="cartao info cl-kpi">
          <Icone nome="bilhete" />
          <span className="info-t">Bilhete</span>
          <span className="info-v bilhete-ctl">
            <button className="botao" aria-label="Baixar preço" onClick={() => { meu.bilhete = Math.max(1, meu.bilhete - 1); atualizar(jogo) }}>−</button>
            {euros(meu.bilhete)}
            <button className="botao" aria-label="Subir preço" onClick={() => { meu.bilhete = Math.min(100, meu.bilhete + 1); atualizar(jogo) }}>+</button>
          </span>
          <span className="info-d">mais caro rende mais por adepto, mas vai menos gente</span>
        </div>
        <Kpi icone="carteira" t="Salários" v={euros(salariosPorJornada(mundo, meu.id))} d="por jornada" />
        <Kpi icone="carteira" t="Massa salarial" v={euros(meu.plantel.reduce((s, id) => s + mundo.jogadores[id].salario, 0))} d="por mês" />
        <Kpi icone="camisola" t="Valor do plantel" v={euros(meu.plantel.reduce((s, id) => s + mundo.jogadores[id].valor, 0))} d={`${meu.plantel.length} jogadores`} />
        <Kpi icone="forca" t="Força do onze" v={String(forcaClube(mundo, meu.id))} d="média dos 11 melhores" />
      </div>
      <PainelAdeptos jogo={jogo} />
      <ObrasBanco jogo={jogo} atualizar={atualizar} />
    </div>
  )
}
