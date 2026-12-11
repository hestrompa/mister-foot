// Europeu e Mundial ao vivo: o mister orienta Portugal no torneio, com o mesmo jogo das outras provas
// (placar, controlos, relato, campo 2D, outros jogos da ronda, prolongamento e penáltis remate a remate).
import { useEffect, useRef, useState } from 'react'
import type { Jogo } from '../core/types'
import type { Escalacao, Lado, Partida } from '../core/partida'
import { definirAutoSub, escolherBatedorPenalti, iniciarJogo, notasDoJogo, type EstadoJogo } from '../core/motor'
import { depoisDoMinuto, novaRondaViva, passoRonda, rondaAcabou, saltarRonda, terminouVivo, type PausaVivo } from '../core/ao-vivo'
import { precisaProlongamento, prolongar } from '../core/taca'
import {
  RONDAS_TORNEIO, jogarRondaTorneio, jogoDePortugal, jogosDaRonda, nomeSelecao, tabelaGrupo, torneioAtual,
  type JogoComTorneios, type Torneio,
} from '../core/torneios'
import {
  baixasDoJogo, escalacaoPortugal, escalacaoSelecao, fecharJogoVivo, idSelecao, mundoTorneio, partidaTorneio,
} from '../core/torneio-vivo'
import type { CenaRepeticao } from '../core/repeticao'
import { useMonitor2D } from './Monitor2D'
import { MelhorEmCampo, NotasEquipa } from './Nota'
import { EscolhaPenalti, PainelSubs } from './AoVivo'
import { LayoutVivo } from './LayoutVivo'
import { ControlosVivo, GolosLista, JogosVivo, OutrosResultados, PlacarVivo, RelatoVivo, SeriePenaltis } from './VivoPartes'
import { sementeJornada, sorteJogo } from './comum'
import { MelhoresMomentos } from './MelhoresMomentos'
import { PenaltisVivo } from './PenaltisVivo'
import { AnaliseJogo } from './AnaliseJogo'
import { analisarJogo, type AnaliseJogo as AnaliseDoJogo } from '../core/analise'
import { PreJogo } from './PreJogo'
import { Emblema } from './Emblema'
import { Icone } from './IconesProvas'
import './torneio.css'

const MS_MINUTO = 450
type FaseVivo = PausaVivo | 'jogo' | 'resumo' | 'repeticao'

function nomeRonda(t: Torneio, fase?: string): string {
  const r = t.ronda ?? 0
  return `${t.tipo} ${t.ano} · ${fase && r < 3 ? `${fase}, ${RONDAS_TORNEIO[r]}` : RONDAS_TORNEIO[r] ?? ''}`
}

/** O jogo como Portugal o vê: Jogo com o mundo do torneio, Portugal como clube e o onze do mister. */
function jogoDaSelecao(jogo: Jogo, t: Torneio, m: Jogo['mundo']): Jogo {
  return { ...jogo, mundo: m, clubeId: idSelecao('PT'), escalacao: escalacaoPortugal(jogo, t, m) }
}

/** Classificação de um grupo, com Portugal em destaque. */
function TabelaGrupo({ t, g }: { t: Torneio; g: number }) {
  return (
    <table className="tabela torneio-grupo">
      <thead><tr><th>Grupo {'ABCD'[g]}</th><th className="num">J</th><th className="num">P</th><th className="num">DG</th></tr></thead>
      <tbody>
        {tabelaGrupo(t, g).map(([cod, p, dg], k) => (
          <tr key={cod} className={`${k < 2 ? 'passa' : ''} ${cod === 'PT' ? 'meu' : ''}`}>
            <td>{nomeSelecao(cod)}</td>
            <td className="num">{t.jogos.filter((x) => x.fase === `Grupo ${'ABCD'[g]}` && (x.a === cod || x.b === cod)).length}</td>
            <td className="num">{p}</td><td className="num">{dg > 0 ? `+${dg}` : dg}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Cartão de aviso no pré-jogo: o que está em jogo e o botão para simular o resto. */
function AvisoTorneio({ t, simular }: { t: Torneio; simular: () => void }) {
  const g = t.grupos.findIndex((gr) => gr.includes('PT'))
  const r = t.ronda ?? 0
  return (
    <div className="cartao torneio-aviso" data-testid="torneio-aviso">
      <h3 className="torneio-tit"><Icone nome="bandeira" /> {t.tipo} {t.ano}: o mister orienta Portugal</h3>
      <p>A Federação entregou-te a seleção para o torneio, com os 23 da convocatória. Escolhe o onze e a tática como no clube.
        {r >= 3 ? ' A eliminar: empate dá prolongamento e, se for preciso, penáltis.' : ' Passam os dois primeiros de cada grupo.'}</p>
      {r < 3 && g >= 0 && <TabelaGrupo t={t} g={g} />}
      {(t.baixas ?? []).length > 0 && <p className="dica">Falham este jogo (expulsos ou lesionados no anterior): {(t.baixas ?? []).length}.</p>}
      <button className="botao fantasma" data-testid="torneio-simular" onClick={simular}>Simular o resto do torneio</button>
    </div>
  )
}

/** Pré-jogo de Portugal no torneio (o mesmo ecrã da liga, com os 23 da seleção). */
export function PreJogoTorneio({ jogo, atualizar, jogar, simular }: { jogo: JogoComTorneios; atualizar: () => void; jogar: () => void; simular: () => void }) {
  const t = torneioAtual(jogo)
  const [m] = useState(() => (t ? mundoTorneio(jogo, t) : jogo.mundo))
  if (!t) return null
  const prox = jogoDePortugal(t)
  if (!prox) return null
  const [fase, x, y] = prox
  const jt = jogoDaSelecao(jogo, t, m)
  const p = partidaTorneio(t, 'PT', x === 'PT' ? y : x)
  const mudar = (e: Escalacao) => { t.escalacao = e; atualizar() }
  return (
    <PreJogo key={`torneio-${t.ronda}`} jogo={jt} mudar={mudar} jogar={jogar}
      avisos={<AvisoTorneio t={t} simular={simular} />}
      outro={{ partida: p, titulo: nomeRonda(t, fase), indisp: new Set(t.baixas ?? []), indispAdv: new Set(), botao: 'Jogar pela seleção' }} />
  )
}

interface ResumoT { minha: Partida; outras: Partida[]; ronda: number; fase: string; cenas: CenaRepeticao[]; outrasCenas: Record<string, CenaRepeticao[]>; analise: AnaliseDoJogo | null }

/** Ronda do torneio ao vivo: o jogo de Portugal com relato e substituições, os outros da ronda no quadro. */
export function AoVivoTorneio({ jogo, guardar, continuar }: { jogo: JogoComTorneios; guardar: () => void; continuar: () => void }) {
  const t = torneioAtual(jogo)!
  const [m] = useState(() => mundoTorneio(jogo, t))
  const [jt] = useState(() => jogoDaSelecao(jogo, t, m))
  const ptId = idSelecao('PT')
  const [ronda] = useState(() => t.ronda ?? 0)
  const eliminar = ronda >= 3
  const [fase0] = useState(() => jogoDePortugal(t)?.[0] ?? '')
  const [sorte] = useState(sorteJogo)
  const [ini] = useState(() => {
    const semente = sementeJornada(jogo, 9000 + ronda, sorte)
    const lista = jogosDaRonda(t)
    const estados = lista.map(([, x, y], i) => {
      // Portugal sempre à esquerda (campo neutro).
      const [a, b] = y === 'PT' ? [y, x] : [x, y]
      const casa = a === 'PT' ? jt.escalacao : escalacaoSelecao(m, a, b, true)
      const fora = escalacaoSelecao(m, b, a, false)
      return iniciarJogo(m, partidaTorneio(t, a, b), casa, fora, (semente + i * 7919) >>> 0)
    })
    const mi = estados.findIndex((e) => e.partida.casaId === ptId || e.partida.foraId === ptId)
    if (mi > 0) estados.unshift(...estados.splice(mi, 1))
    if (estados[0]) definirAutoSub(estados[0], estados[0].partida.casaId === ptId ? 'casa' : 'fora', false)
    return estados
  })
  const estados = ini
  const meu = estados[0]
  const [rv] = useState(() => novaRondaViva(estados, ptId, eliminar ? (e) => {
    if (!precisaProlongamento(e)) return false
    prolongar(e)
    return true
  } : undefined))
  const meuLado: Lado = rv.meuLado
  const [fase, setFase] = useState<FaseVivo>('jogo')
  const [vel, setVel] = useState(1)
  const [, setTick] = useState(0)
  const concluido = useRef(false)
  const [lesionado, setLesionado] = useState<number | null>(null)
  const [resumo, setResumo] = useState<ResumoT | null>(null)
  const terminou = (e: EstadoJogo) => terminouVivo(rv, e)
  const [painel, setPainel] = useState(false)
  const mon = useMonitor2D({
    mundo: m, meu, meuLado, casa: m.clubes[meu.partida.casaId], fora: m.clubes[meu.partida.foraId],
    somAtivo: (fase === 'jogo' || fase === 'repeticao' || fase === 'pausa') && !terminou(meu),
    semente: (x) => sementeJornada(jogo, 9100 + ronda * 1000 + x, sorte),
    voltar: (f) => setFase((f as FaseVivo | null) ?? 'jogo'),
  })

  const passo = (): FaseVivo | null => {
    const r = passoRonda(m, rv, mon.aoEvento)
    if (r.pausa === 'lesao') setLesionado(r.lesionado ?? null)
    if (r.pausa === 'penalti') mon.avisarPenalti(r.aviso)
    return mon.fimDoMinuto(r.pausa)
  }

  const concluir = () => {
    if (concluido.current) return
    mon.revelar()
    concluido.current = true
    const fechados = estados.map((e) => fecharJogoVivo(m, t, e, eliminar))
    const minha = { ...fechados[0].partida, notas: notasDoJogo(meu) }
    t.baixas = baixasDoJogo(meu, meuLado).filter((id) => m.jogadores[id])
    t.escalacao = { ...meu.partida.onzes?.[meuLado === 'casa' ? 0 : 1] ?? jt.escalacao }
    jogarRondaTorneio(jogo, fechados.map((f) => f.jogo))
    guardar()
    setResumo({ minha, outras: fechados.slice(1).map((f) => f.partida), ronda, fase: fase0, cenas: mon.cenas(), outrasCenas: mon.outras(), analise: analisarJogo(m, meu, meuLado) })
    setFase('resumo')
  }

  useEffect(() => {
    if (fase !== 'jogo') return
    const h = setInterval(() => {
      if (concluido.current) return
      const d = depoisDoMinuto(passo(), rondaAcabou(rv))
      if (d.tipo === 'pausa') { clearInterval(h); setFase(d.pausa); return }
      if (d.tipo === 'fechar') { clearInterval(h); concluir(); return }
      setTick((x) => x + 1)
    }, MS_MINUTO / vel)
    return () => clearInterval(h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, vel])

  const saltar = () => {
    mon.saltar()
    saltarRonda(m, rv, mon.aoEvento)
    setLesionado(null)
    concluir()
  }

  if (fase === 'resumo' && resumo) return <ResumoTorneio t={t} m={m} r={resumo} continuar={continuar} guardar={guardar} />

  const mp = meu.partida
  const acabou = terminou(meu) && !mon.escondido()
  const avisoPen = fase === 'penalti' ? mon.avisoPenalti() : null
  const painelAberto = (fase === 'jogo' && painel) || fase === 'intervalo' || fase === 'lesao' || fase === 'pausa'
  const painelSubs = fase === 'penalti'
    ? (!mon.penaltiPronto() ? undefined : <EscolhaPenalti jogo={jt} estado={meu} lado={meuLado} escolher={(id) => { escolherBatedorPenalti(meu, id); mon.penaltiEscolhido(); setFase('jogo') }} />)
    : fase === 'jogo' && painel && !terminou(meu)
      ? <PainelSubs jogo={jt} estado={meu} lado={meuLado} fase={fase} lesionado={null} retomar={() => setPainel(false)} atualizar={() => setTick((x) => x + 1)} />
      : (fase === 'intervalo' || fase === 'lesao' || fase === 'pausa')
        ? <PainelSubs jogo={jt} estado={meu} lado={meuLado} fase={fase} lesionado={lesionado}
            retomar={() => { setLesionado(null); setFase('jogo') }} atualizar={() => setTick((x) => x + 1)} />
        : undefined
  return (
    <LayoutVivo
      placar={<PlacarVivo mundo={m} estado={meu} meuLado={meuLado} fase={fase} acabou={acabou} flash={mon.recente(mp)}
        cabecalho={`${t.tipo} ${t.ano} · ${ronda < 3 ? `${fase0} · ${RONDAS_TORNEIO[ronda]}` : RONDAS_TORNEIO[ronda]}`}
        extra={acabou && mp.prolongamento && mp.golos[0] === mp.golos[1] ? <p className="dica">Empate depois do prolongamento: decide-se nos penáltis.</p> : undefined} />}
      controlos={<ControlosVivo mundo={m} estado={meu} meuLado={meuLado} fase={fase} acabou={terminou(meu)} vel={vel} setVel={setVel}
        pausar={() => setFase('pausa')} painel={painel} setPainel={setPainel} painelAberto={painelAberto} botaoModo={mon.botaoModo}
        som={mon.som} setSom={mon.setSom} rever={(ev) => { if (mon.rever(ev, fase)) setFase('repeticao'); else setTick((x) => x + 1) }}
        atualizar={() => setTick((x) => x + 1)} saltar={saltar} />}
      palco={mon.campo({ repeticao: fase === 'repeticao', acabou: terminou(meu), vel })}
      painel={painelSubs}
      relato={<RelatoVivo feed={mon.feed()} meuLado={meuLado} aviso={avisoPen} />}
      notas={<NotasEquipa mundo={m} partida={mp} lado={meuLado} estado={meu} />}
      tituloJogos={`${RONDAS_TORNEIO[ronda]} · outros jogos`}
      jogos={<JogosVivo mundo={m} estados={estados} meu={meu} terminou={terminou} recente={mon.recente} golosDe={mon.golosDe}
        ver={fase !== 'repeticao' && fase !== 'resumo' ? (p, c) => { mon.verOutro(p, c, fase); setFase('repeticao') } : undefined}
        vazio="É o único jogo desta ronda." />}
    />
  )
}

function ResumoTorneio({ t, m, r, continuar, guardar }: { t: Torneio; m: Jogo['mundo']; r: ResumoT; continuar: () => void; guardar: () => void }) {
  const p = r.minha
  const ptId = idSelecao('PT')
  const meuLado: Lado = p.casaId === ptId ? 'casa' : 'fora'
  const [gm, gs] = meuLado === 'casa' ? p.golos : [p.golos[1], p.golos[0]]
  const pen = p.penaltis ? (meuLado === 'casa' ? p.penaltis : [p.penaltis[1], p.penaltis[0]]) : null
  const ganhou = gm > gs || (gm === gs && !!pen && pen[0] > pen[1])
  const perdeu = gm < gs || (gm === gs && !!pen && pen[0] < pen[1])
  const elim = r.ronda >= 3
  const nomeT = `${t.tipo} ${t.ano}`
  const fora = t.fase.PT && t.fase.PT !== 'campeão'
  const titulo = t.fase.PT === 'campeão' ? (t.tipo === 'Mundial' ? 'Portugal é campeão do mundo!' : 'Portugal é campeão da Europa!')
    : fora ? (r.ronda < 3 ? 'Portugal fica pela fase de grupos' : `Portugal eliminado nos ${t.fase.PT}`)
      : elim ? 'Portugal segue em frente!' : ganhou ? 'Vitória de Portugal!' : perdeu ? 'Derrota de Portugal' : 'Empate de Portugal'
  const g = t.grupos.findIndex((gr) => gr.includes('PT'))
  const prox = jogoDePortugal(t)
  const cab = `${nomeT} · ${r.ronda < 3 ? `${r.fase} · ${RONDAS_TORNEIO[r.ronda]}` : RONDAS_TORNEIO[r.ronda]}`
  // Penáltis: primeiro vê-se a série remate a remate, só depois o resumo.
  const [verPen, setVerPen] = useState(() => !!(p.penaltis && p.serie?.length))
  if (verPen) return <PenaltisVivo mundo={m} p={p} cab={cab} fim={() => setVerPen(false)} />
  return (
    <div className="resumo-jornada" data-testid="resumo-torneio">
      <div className={`cartao resumo-meu res-${ganhou ? 'V' : perdeu ? 'D' : 'E'}`}>
        <div className="pj-cab">{cab}</div>
        <h2 className="taca-titulo">{titulo}</h2>
        <div className="mj-placar">
          <div className="mj-eq"><Emblema clube={m.clubes[p.casaId]} tamanho={40} /><span>{m.clubes[p.casaId].nome}</span></div>
          <div className="mj-golos">{p.golos[0]}<span>-</span>{p.golos[1]}</div>
          <div className="mj-eq"><Emblema clube={m.clubes[p.foraId]} tamanho={40} /><span>{m.clubes[p.foraId].nome}</span></div>
        </div>
        {p.prolongamento && !p.penaltis && <p className="dica">Decidido no prolongamento.</p>}
        <SeriePenaltis mundo={m} p={p} />
        <GolosLista mundo={m} p={p} />
        <MelhoresMomentos mundo={m} p={p} cenas={r.cenas} />
        <MelhorEmCampo mundo={m} partida={p} />
        <AnaliseJogo analise={r.analise} porque={p.porque} plano={t.escalacao?.plano} aplicar={(pl) => { if (t.escalacao) t.escalacao = { ...t.escalacao, plano: pl }; guardar() }} />
        {r.ronda < 3 && g >= 0 && <TabelaGrupo t={t} g={g} />}
        {prox
          ? <p className="pos-mudanca">A seguir: {RONDAS_TORNEIO[t.ronda ?? 0]} contra {nomeSelecao(prox[1] === 'PT' ? prox[2] : prox[1])}.</p>
          : t.fase.PT !== 'campeão' && <p className="pos-mudanca">O resto do {nomeT} joga-se sem Portugal. Vês o quadro final no Balneário, em Seleções.</p>}
        {(t.baixas ?? []).length > 0 && prox && <p className="dica">{t.baixas!.map((id) => m.jogadores[id]?.curto).filter(Boolean).join(', ')} {t.baixas!.length > 1 ? 'falham' : 'falha'} o próximo jogo.</p>}
      </div>
      {p.notas && (
        <div className="cartao notas-colunas">
          <NotasEquipa mundo={m} partida={p} lado="casa" titulo={`Notas · ${m.clubes[p.casaId].nome}`} />
          <NotasEquipa mundo={m} partida={p} lado="fora" titulo={`Notas · ${m.clubes[p.foraId].nome}`} />
        </div>
      )}
      <OutrosResultados mundo={m} outras={r.outras} cenas={r.outrasCenas} passa={elim ? (o) => (o.penaltis ? (o.penaltis[0] > o.penaltis[1] ? o.casaId : o.foraId) : o.golos[0] > o.golos[1] ? o.casaId : o.foraId) : undefined} />
      <div className="barra-acao">
        <button className="botao principal grande" data-testid="torneio-continuar" onClick={continuar}>Continuar</button>
      </div>
    </div>
  )
}
