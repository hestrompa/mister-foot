import { euros } from '../core/formato'
import { atributo } from '../core/atributos'
import { personalidadeDe } from '../core/personalidade'
import { useEffect, useRef, useState } from 'react'
import { apito, gravarSom, publicoFundo, somGolo, somLigado, somOportunidade, somVar } from './som'
import { BotoesRevisao, fazerPedido } from './Revisao'
import type { Jogo } from '../core/types'
import { FORMACOES, type EventoJogo, type Formacao, type Lado, type LinhaTabela, type Partida, type Postura } from '../core/partida'
import { escalarIA } from '../core/tatica'
import { efeitoDecisao, registarDecisao } from '../core/decisoes'
import { estilosDoJogo, mudarEstilo, avancarComPenalti, batedorPenaltiAuto, escolherBatedorPenalti, avancarMinuto, cartoesDoJogo, condicoesDoJogo, energiasDoJogo, mudarOrdem, ordemDe, definirAutoSub, lancesDoMinuto, mudarFormacao, notasDoJogo, posseDoMinuto, iniciarJogo, mudarPostura, mudarMarcacao, mudarLinha, mudarFaltaTatica, mudarPosicoes, reporPosicoes, substituir, jogoComVar, pedidosRestantes, type EstadoJogo } from '../core/motor'
import { formacaoPredefinida } from '../core/posicoes'
import { CampoTatico } from './CampoTatico'
import { Cartao, MelhorEmCampo, Nota, NotasEquipa } from './Nota'
import { BolasParadasVivo, EscolhaEstilo, EscolhaLinha, EscolhaMarcacao, InstrucoesIndividuais } from './PlanoJogo'
import { NOME_LINHA } from '../core/plano'
import { NOME_ESTILO } from '../core/plano'
import { concluirJornada, indisponiveisDe, partidasDaJornada, tabela } from '../core/epoca'
import { Emblema } from './Emblema'
import { POSTURAS } from './PreJogo'
import { SaltarJogo, sementeJornada, sorteJogo, TabelaLiga } from './comum'
import { cenaDepoisDoAviso, cenaPenaltiAssinalado, criarAmbiente, criarIncidente, criarRepeticao, DURACAO_AMBIENTE, emCampoDe, fimEmCampo, varDaCena, type CenaRepeticao } from '../core/repeticao'
import { Repeticao2D } from './Repeticao2D'
import { LayoutVivo } from './LayoutVivo'
import { LinhaCondicoes } from './Condicoes'
import { PartilharJogo } from './Partilhar'
import { MelhoresMomentos } from './MelhoresMomentos'
import { dadosPartilha } from '../core/partilhar'
import { condicoesDe } from '../core/condicoes'
import { Icone, IconeEvento } from './IconesVivo'

type Fase = 'jogo' | 'intervalo' | 'lesao' | 'pausa' | 'penalti' | 'resumo' | 'repeticao'

/** Que lances do meu jogo abrem a repetição 2D. */
export type ModoRep = 'tudo' | 'golos' | 'nada'
export const MODOS_REP: Record<ModoRep, string> = { tudo: 'Repetições: golos e ocasiões', golos: 'Repetições: só golos', nada: 'Repetições: desligadas' }
const CHAVE_REP = 'mister-foot-repeticoes'
export function lerModoRep(): ModoRep {
  try {
    const v = localStorage.getItem(CHAVE_REP)
    if (v === 'tudo' || v === 'golos' || v === 'nada') return v
  } catch { /* sem armazenamento */ }
  return 'tudo'
}
export function gravarModoRep(m: ModoRep): void {
  try { localStorage.setItem(CHAVE_REP, m) } catch { /* ignora */ }
}
const MS_MINUTO = 450

interface Resumo {
  minha: Partida
  outras: Partida[]
  antes: Record<number, number>
  depois: LinhaTabela[]
  jornada: number
  /** Repetições dos lances do meu jogo. */
  cenas: CenaRepeticao[]
  /** Repetições dos golos dos outros jogos, por partida. */
  outrasCenas: Record<string, CenaRepeticao[]>
  /** O meu jogo (para as notas com os feitos de cada um). */
  estado: EstadoJogo
}

function clonarLinha(l: LinhaTabela): LinhaTabela {
  return { ...l, forma: [...l.forma] }
}

/** Tabela com os resultados ao vivo somados à tabela de antes da jornada. */
function tabelaAoVivo(base: LinhaTabela[], estados: EstadoJogo[]): LinhaTabela[] {
  const m = new Map(base.map((l) => [l.clubeId, clonarLinha(l)]))
  for (const e of estados) {
    const p = e.partida
    if (e.minuto <= 0) continue
    const [gc, gf] = p.golos
    const c = m.get(p.casaId), f = m.get(p.foraId)
    if (!c || !f) continue
    c.j++; f.j++; c.gm += gc; c.gs += gf; f.gm += gf; f.gs += gc
    if (gc > gf) { c.v++; f.d++; c.pts += 3 } else if (gc < gf) { f.v++; c.d++; f.pts += 3 } else { c.e++; f.e++; c.pts++; f.pts++ }
  }
  return [...m.values()].sort((a, b) => b.pts - a.pts || (b.gm - b.gs) - (a.gm - a.gs) || b.gm - a.gm)
}

export function AoVivo({ jogo, guardar, continuar }: { jogo: Jogo; guardar: () => void; continuar: () => void }) {
  const { mundo, epoca, clubeId } = jogo
  const div = mundo.clubes[clubeId].divisao

  // Cada vez que o jogo começa tira-se uma sorte nova: recomeçar a mesma jornada não repete a partida.
  const [sorte] = useState(sorteJogo)
  const [ini] = useState(() => {
    const partidas = partidasDaJornada(epoca, div)
    const base = tabela(mundo, epoca, div).map(clonarLinha)
    const semente = sementeJornada(jogo, 0, sorte)
    const escDe = (id: number, advId: number, emCasa: boolean) => {
      if (id === clubeId) {
        const ind = indisponiveisDe(mundo, epoca, id)
        return { ...jogo.escalacao, suplentes: jogo.escalacao.suplentes.filter((s) => !ind.has(s)) }
      }
      return escalarIA(mundo, id, advId, emCasa, indisponiveisDe(mundo, epoca, id))
    }
    const estados = partidas.map((p, i) => iniciarJogo(mundo, p, escDe(p.casaId, p.foraId, true), escDe(p.foraId, p.casaId, false), (semente + i * 7919) >>> 0))
    const mi = estados.findIndex((e) => e.partida.casaId === clubeId || e.partida.foraId === clubeId)
    if (mi > 0) estados.unshift(...estados.splice(mi, 1))
    if (estados[0]) definirAutoSub(estados[0], estados[0].partida.casaId === clubeId ? 'casa' : 'fora', false)
    return { estados, base }
  })
  const estados = ini.estados
  const meu = estados[0]
  const meuLado: Lado = meu.partida.casaId === clubeId ? 'casa' : 'fora'

  const [fase, setFase] = useState<Fase>('jogo')
  const [vel, setVel] = useState(1)
  const [, setTick] = useState(0)
  const tickRef = useRef(0)
  const flash = useRef<Record<string, number>>({})
  const feitos = useRef(new Set<string>())
  const concluido = useRef(false)
  const [lesionado, setLesionado] = useState<number | null>(null)
  const [resumo, setResumo] = useState<Resumo | null>(null)
  const [modoRep, setModoRep] = useState<ModoRep>(lerModoRep)
  const [som, setSom] = useState(somLigado)
  const modoRepRef = useRef(modoRep)
  const cenas = useRef<CenaRepeticao[]>([])
  const [rep, setRep] = useState<CenaRepeticao | null>(null)
  /** Jogo da repetição em curso (o meu ou outro). */
  const [repJogo, setRepJogo] = useState<Partida | null>(null)
  const outrasCenas = useRef<Record<string, CenaRepeticao[]>>({})
  const repPend = useRef<CenaRepeticao | null>(null)
  const depoisRep = useRef<Fase | null>(null)
  const saltando = useRef(false)
  /** Campo 2D ao vivo do meu jogo: o minuto de agora e de onde continua o seguinte. */
  const [amb, setAmb] = useState<CenaRepeticao | null>(null)
  /** Painel da equipa aberto com o jogo a correr. */
  const [painel, setPainel] = useState(false)
  const ultimaCena = useRef<CenaRepeticao | null>(null)
  const pontape = useRef(true)
  /** Jogadas de perigo sem remate do meu jogo (só no relato ao vivo; `depois` = quantos eventos havia). */
  const perigos = useRef<{ depois: number; minuto: number; lado: Lado; texto: string }[]>([])
  /** Lance do meu jogo a passar em direto: o golo só conta no marcador e no relato quando a bola entra. */
  const escondido = useRef<{ ev: EventoJogo; golo: boolean } | null>(null)
  /** Penálti a nosso favor: primeiro a falta assinalada (relato e campo), só depois a escolha de quem bate. */
  const [avisoPen, setAvisoPen] = useState<{ ev: EventoJogo | null; cena: CenaRepeticao | null; pronto: boolean } | null>(null)
  const posAviso = useRef(false)
  const revelar = () => {
    const x = escondido.current
    if (!x) return
    escondido.current = null
    if (!saltando.current) { if (x.golo) somGolo(x.ev.lado === meuLado); else if (x.ev.tipo === 'var') somVar(x.ev.lado !== meuLado); else somOportunidade() }
    if (x.golo) {
      meu.partida.golos[x.ev.lado === 'casa' ? 0 : 1]++
      flash.current[meu.partida.id] = tickRef.current
    }
    setTick((t) => t + 1)
  }

  const terminou = (e: EstadoJogo) => e.partida.jogada || feitos.current.has(e.partida.id)

  /** Avança um minuto em todos os jogos. Devolve a pausa pedida, se houver. */
  const passo = (): Fase | null => {
    let pausa: Fase | null = null
    tickRef.current++
    // O meu jogo primeiro: se o árbitro nos der penálti, o minuto fica por jogar e o mister escolhe quem bate.
    for (const e of [meu, ...estados.filter((x) => x !== meu)]) {
      if (terminou(e)) continue
      let evs
      if (e === meu && !saltando.current) {
        const r = avancarComPenalti(mundo, e, meuLado)
        if (r.penalti) {
          apito([0.5])
          const av = r.aviso
          const rep0 = av?.lance && modoRepRef.current !== 'nada'
            ? criarRepeticao(av, emCampoDe(mundo, e), (sementeJornada(jogo, 500 + av.minuto, sorte) ^ av.lance.rematadorId) >>> 0) : null
          const cena = rep0 && av ? cenaPenaltiAssinalado(rep0, av.texto) : null
          setAvisoPen({ ev: av ?? null, cena, pronto: !cena })
          return 'penalti'
        }
        evs = r.evs
        const pg = lancesDoMinuto(e).perigo
        // A falta perto da área já fica no relato (evento): o perigo só serve ao 2D.
        if (pg && pg.tipo !== 'falta') perigos.current.push({ depois: e.partida.eventos.length, minuto: e.minuto, lado: pg.lado, texto: pg.texto })
      } else evs = avancarMinuto(mundo, e)
      for (const ev of evs) {
        if (ev.tipo === 'fim') feitos.current.add(e.partida.id)
        if (ev.tipo === 'golo') flash.current[e.partida.id] = tickRef.current
        if (e !== meu && ev.tipo === 'golo' && ev.lance) {
          const cena = criarRepeticao(ev, emCampoDe(mundo, e), (sementeJornada(jogo, 700 + ev.minuto, sorte) ^ (ev.jogadorId ?? 0) ^ e.partida.casaId * 977) >>> 0)
          if (cena) (outrasCenas.current[e.partida.id] ??= []).push(cena)
        }
        if (e === meu) {
          if ((ev.tipo === 'golo' || ev.tipo === 'oportunidade' || ev.tipo === 'var') && ev.lance) {
            let cena = criarRepeticao(ev, emCampoDe(mundo, e), (sementeJornada(jogo, 500 + ev.minuto, sorte) ^ (ev.jogadorId ?? 0)) >>> 0)
            // Nos melhores momentos o penálti vê-se inteiro; em direto, depois do aviso, começa na marca.
            if (cena) cenas.current.push(cena)
            if (cena && posAviso.current && ev.lance.origem === 'penalti') { cena = cenaDepoisDoAviso(cena); posAviso.current = false }
            if (cena) {
              const m = modoRepRef.current
              if (!saltando.current && (m === 'tudo' || (m === 'golos' && (ev.tipo === 'golo' || ev.tipo === 'var')))) {
                repPend.current = cena
                // Em direto: esconder o desfecho até a jogada acabar.
                if (ev.tipo === 'golo') {
                  meu.partida.golos[ev.lado === 'casa' ? 0 : 1]--
                  delete flash.current[meu.partida.id]
                }
                escondido.current = { ev, golo: ev.tipo === 'golo' }
              }
            }
          }
          if (!saltando.current && escondido.current?.ev !== ev) {
            if (ev.tipo === 'golo') somGolo(ev.lado === meuLado)
            else if (ev.tipo === 'oportunidade') somOportunidade()
            else if (ev.tipo === 'var') { if (ev.lance) somVar(ev.lado !== meuLado); else apito([0.15, 0.15]) }
            else if (ev.tipo === 'amarelo' || ev.tipo === 'vermelho') apito([0.22])
            else if (ev.tipo === 'intervalo') apito([0.3, 0.8])
            else if (ev.tipo === 'fim') apito([0.3, 0.3, 0.9])
          }
          // Cartões e lesões também se veem no campo (só com as repetições todas ligadas).
          if (ev.tipo === 'amarelo' || ev.tipo === 'vermelho' || ev.tipo === 'lesao') {
            const mostrar = !saltando.current && !repPend.current && modoRepRef.current === 'tudo'
            // As expulsões entram nos melhores momentos, mesmo vistas só no relato.
            const cena = mostrar || ev.tipo === 'vermelho' ? criarIncidente(ev, emCampoDe(mundo, e), (sementeJornada(jogo, 600 + ev.minuto, sorte) ^ (ev.jogadorId ?? 0)) >>> 0) : null
            if (cena && ev.tipo === 'vermelho') cenas.current.push(cena)
            if (cena && mostrar) repPend.current = cena
          }
          if (ev.tipo === 'golo' || ev.tipo === 'intervalo') pontape.current = true
          if (ev.tipo === 'intervalo') pausa = 'intervalo'
          if (ev.tipo === 'lesao' && ev.lado === meuLado && meu.subs[meuLado] < 5 && !pausa) {
            pausa = 'lesao'
            setLesionado(ev.jogadorId ?? null)
          }
        }
      }
    }
    if (repPend.current) {
      ultimaCena.current = repPend.current
      if (repPend.current.desfecho !== 'golo') pontape.current = false
      setRep(repPend.current)
      setRepJogo(meu.partida)
      repPend.current = null
      depoisRep.current = pausa
      return 'repeticao'
    }
    if (!saltando.current && !terminou(meu)) {
      const posse = posseDoMinuto(meu)
      if (posse) {
        const ant = ultimaCena.current
        const cena = criarAmbiente({
          emCampo: emCampoDe(mundo, meu),
          posse, minuto: meu.minuto, ...lancesDoMinuto(meu), prol: !!meu.partida.prolongamento,
          posturas: { casa: meu.escalacoes.casa.postura, fora: meu.escalacoes.fora.postura }, ...estilosDoJogo(meu),
          antes: pontape.current || !ant ? undefined : { ...fimEmCampo(ant), posse: ant.ambiente ? ant.atacante : undefined },
          semente: sementeJornada(jogo, 900 + meu.minuto, sorte),
        })
        pontape.current = false
        ultimaCena.current = cena
        setAmb(cena)
      }
    }
    return pausa
  }

  const concluir = () => {
    if (concluido.current) return
    revelar()
    concluido.current = true
    const jornada = epoca.jornada
    const cal = epoca.calendario[div - 1][jornada - 1]
    for (const e of estados) {
      e.partida.jogada = true
      // As notas finais só depois de revelar o último golo escondido.
      e.partida.notas = notasDoJogo(e)
      const i = cal.findIndex((p) => p.id === e.partida.id)
      if (i >= 0) cal[i] = e.partida
    }
    const antes: Record<number, number> = {}
    ini.base.forEach((l, i) => { antes[l.clubeId] = i })
    concluirJornada(mundo, epoca, sementeJornada(jogo, 999, sorte))
    const depois = tabela(mundo, epoca, div)
    guardar()
    setResumo({ minha: meu.partida, outras: estados.slice(1).map((e) => e.partida), antes, depois, jornada, cenas: cenas.current.slice(), outrasCenas: { ...outrasCenas.current }, estado: meu })
    setFase('resumo')
  }

  // Apito inicial e público nas bancadas enquanto o jogo corre.
  useEffect(() => { apito([0.6]) }, [])
  useEffect(() => {
    publicoFundo(som && (fase === 'jogo' || fase === 'repeticao' || fase === 'pausa') && !terminou(meu))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, som, terminou(meu)])
  useEffect(() => () => publicoFundo(false), [])

  useEffect(() => {
    if (fase !== 'jogo') return
    const t = setInterval(() => {
      if (concluido.current) return
      const pausa = passo()
      // Uma pausa (repetição, intervalo) vem antes de fechar a jornada, mesmo no último minuto.
      if (pausa) { setFase(pausa); setTick(tickRef.current); return }
      if (estados.every(terminou)) { clearInterval(t); concluir(); return }
      setTick(tickRef.current)
    }, MS_MINUTO / vel)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, vel])

  /** Pedido de revisão do mister: num golo vê-se outra vez o lance, com o VAR no fim. */
  const rever = (ev: EventoJogo) => {
    const a = fazerPedido(mundo, meu, meuLado, ev)
    if (!a) return
    registarDecisao(meu, meuLado, 'pedido de revisão')
    const cena = ev.lance ? cenas.current.find((c) => c.minuto === ev.minuto && c.rematadorId === ev.lance!.rematadorId && c.desfecho === 'golo') : undefined
    const vr = varDaCena(ev)
    if (cena && vr && modoRepRef.current !== 'nada') {
      cena.var = vr
      cena.texto = a.texto
      aoVar.current = () => somVar(!!ev.rev?.mudou)
      depoisRep.current = fase === 'jogo' ? null : fase
      setRep({ ...cena })
      setRepJogo(meu.partida)
      setFase('repeticao')
    } else if (ev.lance) somVar(!!ev.rev?.mudou)
    setTick((t) => t + 1)
  }
  const aoVar = useRef<(() => void) | null>(null)

  const saltar = () => {
    let guarda = 0
    saltando.current = true
    revelar()
    while (!estados.every(terminou) && guarda++ < 200) passo()
    setRep(null)
    setLesionado(null)
    concluir()
  }

  if (fase === 'resumo' && resumo) return <ResumoJornada jogo={jogo} r={resumo} continuar={continuar} />

  const ao = tabelaAoVivo(ini.base, estados)
  const mp = meu.partida
  // Relato: os eventos do jogo e, entre eles, as jogadas de perigo que não deram remate.
  type Linha = { minuto: number; lado: Lado; texto: string; tipo: string }
  const feed: Linha[] = []
  {
    let k = 0
    const per = perigos.current
    mp.eventos.forEach((ev, i) => {
      while (k < per.length && per[k].depois <= i) { const x = per[k++]; feed.push({ ...x, tipo: 'perigo' }) }
      if (ev !== escondido.current?.ev) feed.push(ev)
    })
    while (k < per.length) { const x = per[k++]; feed.push({ ...x, tipo: 'perigo' }) }
    feed.reverse()
  }
  const casa = mundo.clubes[mp.casaId], fora = mundo.clubes[mp.foraId]
  const recente = (p: Partida) => flash.current[p.id] != null && tickRef.current - flash.current[p.id] < 5 * vel
  const cond = condicoesDoJogo(mundo, meu)

  const painelAberto = (fase === 'jogo' && painel) || fase === 'intervalo' || fase === 'lesao' || fase === 'pausa'
  const placar = (
    <div className={`cartao meu-jogo ${recente(mp) ? 'flash' : ''}`}>
      <div className={`mj-min ${terminou(meu) || fase === 'intervalo' ? '' : 'a-correr'}`}>{!terminou(meu) && fase !== 'intervalo' && <span className={`mj-ponto ${fase === 'jogo' ? '' : 'parado'}`} aria-hidden="true" title={fase === 'jogo' ? undefined : 'Jogo parado'} />}{terminou(meu) ? 'Final' : fase === 'intervalo' ? 'Intervalo' : `${meu.minuto}'`}</div>
      <div className="mj-placar">
        <div className="mj-eq"><Emblema clube={casa} tamanho={40} /><span>{casa.nome}</span></div>
        <div className="mj-golos">{mp.golos[0]}<span>-</span>{mp.golos[1]}</div>
        <div className="mj-eq"><Emblema clube={fora} tamanho={40} /><span>{fora.nome}</span></div>
      </div>
      <LinhaCondicoes c={cond} comVar={jogoComVar(meu)} pedidos={pedidosRestantes(meu, meuLado)} />
      <div className="mj-estat">
        {mp.jogada && <Estat t="Posse" a={`${mp.estat.posse[0]}%`} b={`${mp.estat.posse[1]}%`} pa={mp.estat.posse[0]} pb={mp.estat.posse[1]} />}
        {/* Ímpeto: quem está por cima agora (nasce dos remates e cantos seguidos e esquece-se depressa). */}
        {!mp.jogada && (() => {
          const d = lancesDoMinuto(meu).dominio ?? 0
          const txt = (v: number) => (v > 0.5 ? 'muito por cima' : v > 0.2 ? 'por cima' : '')
          return <Estat t="Ímpeto" a={txt(d)} b={txt(-d)} pa={50 + 50 * d} pb={50 - 50 * d} />
        })()}
        {/* Os mesmos remates que a linha do efeito das decisões usa (contam também os que não chegam ao relato). */}
        {mp.estat.passes && <Estat t="Passes" a={`${mp.estat.passes[0]}`} b={`${mp.estat.passes[1]}`} pa={mp.estat.passes[0]} pb={mp.estat.passes[1]} />}
        {(mp.estat.contras?.[0] || mp.estat.contras?.[1]) ? <Estat t="Contra-ataques" a={`${mp.estat.contras![0]}`} b={`${mp.estat.contras![1]}`} pa={mp.estat.contras![0]} pb={mp.estat.contras![1]} /> : null}
        <Estat t="Remates" a={`${mp.estat.remates[0]} (${mp.estat.rematesBaliza[0]})`} b={`${mp.estat.remates[1]} (${mp.estat.rematesBaliza[1]})`} pa={mp.estat.remates[0]} pb={mp.estat.remates[1]} />
        {mp.estat.faltas && <Estat t="Faltas" a={`${mp.estat.faltas[0]}`} b={`${mp.estat.faltas[1]}`} pa={mp.estat.faltas[0]} pb={mp.estat.faltas[1]} />}
        {(mp.estat.foras?.[0] || mp.estat.foras?.[1]) ? <Estat t="Foras de jogo" a={`${mp.estat.foras![0]}`} b={`${mp.estat.foras![1]}`} pa={mp.estat.foras![0]} pb={mp.estat.foras![1]} /> : null}
      </div>
    </div>
  )

  const controlos = (
    <>
      <div className="controlos">
        {[1, 2, 4].map((v) => (
          <button key={v} className={`botao vel ${vel === v ? 'ativo' : ''}`} aria-pressed={vel === v} title={`Velocidade ${v}x`} onClick={() => setVel(v)}>{v}x</button>
        ))}
        <button className="botao com-ico" disabled={fase !== 'jogo'} onClick={() => setFase('pausa')}><Icone n="pausa" />Pausa</button>
        <button className={`botao com-ico ${painel ? 'ativo' : ''}`} disabled={terminou(meu)} onClick={() => setPainel((v) => !v)}><Icone n="camisola" />Equipa</button>
        <button className={`botao com-ico modo-rep rep-${modoRep}`} title="Muda que lances do teu jogo se veem em caricas" onClick={() => {
          const m: ModoRep = modoRep === 'tudo' ? 'golos' : modoRep === 'golos' ? 'nada' : 'tudo'
          setModoRep(m)
          modoRepRef.current = m
          gravarModoRep(m)
        }}><Icone n="repetir" />{MODOS_REP[modoRep]}</button>
        <button className={`botao com-ico som ${som ? 'ativo' : ''}`} aria-pressed={som} title="Som do jogo" onClick={() => {
          const v = !som
          setSom(v)
          gravarSom(v)
          if (v) apito([0.15])
        }}><Icone n={som ? 'som' : 'mudo'} />{som ? 'Som' : 'Sem som'}</button>
      </div>
      {!terminou(meu) && (
        <div className="controlos ordens" data-testid="ordens">
          {([['queimar', 'Queimar tempo', 'Menos jogo para os dois lados e mais descontos; o árbitro pode mostrar amarelos por antijogo.'],
            ['abafar', 'Tudo ao ataque', 'Mais remates teus, mas mais contra-ataques deles e mais cansaço.']] as const).map(([o, t, d]) => {
            const ativo = ordemDe(meu, meuLado) === o
            return <button key={o} title={d} className={`botao ${ativo ? 'ativo' : ''}`} disabled={fase !== 'jogo' && fase !== 'pausa'}
              onClick={() => { mudarOrdem(mundo, meu, meuLado, ativo ? null : o); registarDecisao(meu, meuLado, ativo ? `fim de ${t}` : t); setTick((t) => t + 1) }}>{t}</button>
          })}
        </div>
      )}
      {!terminou(meu) && <BotoesRevisao estado={meu} lado={meuLado} ativo={fase === 'jogo' || fase === 'pausa' || fase === 'intervalo'} pedir={rever} />}
      {/* Com o painel da equipa aberto (pausa, intervalo, lesão) a linha já aparece lá dentro. */}
      {!terminou(meu) && !painelAberto && <EfeitoDecisaoLinha estado={meu} lado={meuLado} />}
      <SaltarJogo saltar={saltar} />
    </>
  )

  const avisoAVer = fase === 'penalti' && avisoPen?.cena && !avisoPen.pronto ? avisoPen.cena : null
  const palco = (
    <>
      {avisoAVer && (
        <Repeticao2D key={`aviso-${avisoAVer.minuto}`} cena={avisoAVer} mundo={mundo} casa={casa} fora={fora} tempo={cond.tempo} cond={cond}
          velocidade={vel > 1 ? 1.5 : 1} emDireto rotuloFim="Escolher quem bate"
          fim={() => setAvisoPen((a) => (a ? { ...a, pronto: true } : a))} />
      )}
      {!avisoAVer && !(fase === 'repeticao' && rep) && amb && !terminou(meu) && (
        <Repeticao2D cena={amb} mundo={mundo} casa={casa} fora={fora} autoFim={false} fim={() => {}} tempo={cond.tempo} cond={cond}
          velocidade={DURACAO_AMBIENTE / (MS_MINUTO / vel / 1000)} />
      )}
      {fase === 'repeticao' && rep && (
        <Repeticao2D key={`${rep.minuto}-${rep.rematadorId}`} cena={rep} mundo={mundo} tempo={condicoesDe(repJogo ?? mp, mundo).tempo} cond={condicoesDe(repJogo ?? mp, mundo)}
          casa={mundo.clubes[(repJogo ?? mp).casaId]} fora={mundo.clubes[(repJogo ?? mp).foraId]} velocidade={vel > 1 ? 1.5 : 1}
          outroJogo={repJogo != null && repJogo.id !== mp.id ? `${mundo.clubes[repJogo.casaId].sigla} ${repJogo.golos[0]}-${repJogo.golos[1]} ${mundo.clubes[repJogo.foraId].sigla}` : undefined}
          emDireto={escondido.current != null && repJogo?.id === mp.id} revelar={() => { revelar(); aoVar.current?.(); aoVar.current = null }}
          fim={() => { revelar(); setRep(null); setFase(depoisRep.current ?? 'jogo'); depoisRep.current = null }} />
      )}
    </>
  )

  const painelSubs = fase === 'penalti'
    ? (avisoPen && !avisoPen.pronto ? undefined
      : <EscolhaPenalti jogo={jogo} estado={meu} lado={meuLado} escolher={(id) => {
          escolherBatedorPenalti(meu, id)
          posAviso.current = !!avisoPen?.cena
          setAvisoPen(null)
          setFase('jogo')
        }} />)
    : fase === 'jogo' && painel && !terminou(meu)
    ? <PainelSubs jogo={jogo} estado={meu} lado={meuLado} fase={fase} lesionado={null}
        retomar={() => setPainel(false)} atualizar={() => setTick((t) => t + 1)} />
    : (fase === 'intervalo' || fase === 'lesao' || fase === 'pausa')
      ? <PainelSubs jogo={jogo} estado={meu} lado={meuLado} fase={fase} lesionado={lesionado}
          retomar={() => { setLesionado(null); setFase('jogo') }} atualizar={() => setTick((t) => t + 1)} />
      : undefined

  const relato = (
    <>
      {feed.length === 0 && !avisoPen && <p className="dica">O árbitro apita para o início.</p>}
      <ul>
        {fase === 'penalti' && avisoPen?.ev && (
          <li className="ev ev-penalti nosso" data-testid="aviso-penalti"><span className="ev-min">{avisoPen.ev.minuto}'</span><IconeEvento tipo="penalti" /> <span className="ev-txt">{avisoPen.ev.texto}</span></li>
        )}
        {feed.map((ev, i) => (
          <li key={feed.length - i} className={`ev ev-${ev.tipo} ${ev.lado === meuLado ? 'nosso' : ''}`}>
            <span className="ev-min">{ev.minuto}'</span><IconeEvento tipo={ev.tipo} /> <span className="ev-txt">{ev.texto}</span>
          </li>
        ))}
      </ul>
    </>
  )

  const jogos = (
    <ul>
      {estados.map((e) => {
        const p = e.partida
        const golosOutro = outrasCenas.current[p.id]
        const podeVer = e !== meu && golosOutro?.length && fase !== 'repeticao' && fase !== 'resumo'
        return (
          <li key={p.id} className={`placar ${e === meu ? 'meu' : ''} ${recente(p) ? 'flash' : ''}`}>
            <span className="pl-casa"><span className="nm-longo">{mundo.clubes[p.casaId].nome}</span><span className="nm-sigla">{mundo.clubes[p.casaId].sigla}</span></span>
            {podeVer
              ? <button className="pl-golos pl-ver" title="Ver o último golo" onClick={() => {
                  depoisRep.current = fase === 'jogo' ? null : fase
                  setRep(golosOutro[golosOutro.length - 1])
                  setRepJogo(p)
                  setFase('repeticao')
                }}>{p.golos[0]}-{p.golos[1]}</button>
              : <span className="pl-golos">{p.golos[0]}-{p.golos[1]}</span>}
            <span className="pl-fora"><span className="nm-longo">{mundo.clubes[p.foraId].nome}</span><span className="nm-sigla">{mundo.clubes[p.foraId].sigla}</span></span>
            <span className="pl-min">{terminou(e) ? 'F' : `${e.minuto}'`}</span>
          </li>
        )
      })}
    </ul>
  )

  return (
    <LayoutVivo placar={placar} controlos={controlos} palco={palco} painel={painelSubs} relato={relato}
      notas={<NotasEquipa mundo={mundo} partida={mp} lado={meuLado} estado={meu} />}
      tituloJogos={`${mundo.divisoes[div - 1].nome} · Jornada ${epoca.jornada}`} jogos={jogos}
      tabela={<TabelaLiga mundo={mundo} linhas={ao} divisao={div} meuId={clubeId} compacta />} />
  )
}

function Estat({ t, a, b, pa, pb }: { t: string; a: string; b: string; pa: number; pb: number }) {
  const tot = pa + pb || 1
  return (
    <div className="estat">
      <div className="estat-l"><span>{a}</span><span className="dica">{t}</span><span>{b}</span></div>
      <div className="estat-barra"><span style={{ width: `${(pa / tot) * 100}%` }} /></div>
    </div>
  )
}

/** Barra de energia (0 a 100): verde fresco, laranja a perder rendimento, vermelho esgotado. */
export function BarraEnergia({ e }: { e: number | undefined }) {
  if (e == null) return null
  const cls = e < 40 ? 'en-vermelho' : e < 60 ? 'en-laranja' : 'en-verde'
  return (
    <span className={`energia ${cls}`} title={`Energia ${e}%${e < 40 ? ': esgotado, rende muito menos e arrisca lesão' : e < 60 ? ': já perde rendimento' : ''}`} data-testid="energia">
      <span className="energia-barra"><span style={{ width: `${Math.max(3, e)}%` }} /></span>
      <span className="energia-num">{e}%</span>
    </span>
  )
}

export function PainelSubs({ jogo, estado, lado, fase, lesionado, retomar, atualizar }: {
  jogo: Jogo; estado: EstadoJogo; lado: Lado; fase: Fase; lesionado: number | null; retomar: () => void; atualizar: () => void
}) {
  const { mundo } = jogo
  const [sai, setSai] = useState<number | null>(lesionado)
  const [msg, setMsg] = useState('')
  const esc = estado.escalacoes[lado]
  const expulsos = new Set(estado.partida.eventos.filter((e) => e.tipo === 'vermelho').map((e) => e.jogadorId))
  const fora = new Set(estado.fora)
  const restam = 5 - estado.subs[lado]
  const banco = esc.suplentes.filter((id) => !fora.has(id) && !esc.titulares.includes(id))
  const notas = notasDoJogo(estado)
  const cartoes = cartoesDoJogo(estado)
  const energia = energiasDoJogo(mundo, estado)

  const entrar = (id: number) => {
    if (sai == null) return
    const eSai = energia[sai], eEntra = energia[id]
    const ok = substituir(mundo, estado, lado, sai, id)
    if (ok) registarDecisao(estado, lado, `entrada de ${mundo.jogadores[id].curto}`)
    setMsg(ok ? `Sai ${mundo.jogadores[sai].curto}${eSai != null && !fora.has(sai) ? ` (${eSai}% de energia)` : ''}, entra ${mundo.jogadores[id].curto}${eEntra != null ? ` com ${eEntra}%` : ''}.` : 'Substituição não permitida.')
    setSai(null)
    atualizar()
  }

  return (
    <div className="cartao painel-subs">
      <div className="ps-cab">
        <h3>{fase === 'intervalo' ? 'Intervalo' : fase === 'lesao' ? 'Lesão!' : fase === 'jogo' ? 'Equipa (o jogo continua)' : 'Pausa'}</h3>
        <span className="dica">{restam} substituições restantes</span>
      </div>
      <EfeitoDecisaoLinha estado={estado} lado={lado} />
      {fase === 'lesao' && lesionado != null && <p className="aviso-txt">{mundo.jogadores[lesionado].curto} lesionou-se. Escolhe quem entra.</p>}
      <div className="grupo-botoes">
        {POSTURAS.map((x) => (
          <button key={x.v} className={`botao ${esc.postura === x.v ? 'ativo' : ''}`}
            onClick={() => { mudarPostura(estado, lado, x.v as Postura); registarDecisao(estado, lado, `postura ${x.t.toLowerCase()}`); atualizar() }}>{x.t}</button>
        ))}
      </div>
      <EscolhaEstilo valor={esc.plano?.estilo} mudar={(st) => { mudarEstilo(mundo, estado, lado, st); registarDecisao(estado, lado, `estilo ${NOME_ESTILO[st ?? 'misto'].toLowerCase()}`); atualizar() }} />
      <EscolhaMarcacao valor={esc.plano?.marcacao ?? 'zona'} mudar={(m) => { mudarMarcacao(estado, lado, m); registarDecisao(estado, lado, m === 'pressao' ? 'pressão alta' : m === 'homem' ? 'marcação ao homem' : 'marcação à zona'); atualizar() }} />
      <EscolhaLinha valor={esc.plano?.linha} faltaTatica={!!esc.plano?.faltaTatica}
        mudar={(l) => { mudarLinha(estado, lado, l); registarDecisao(estado, lado, `linha ${NOME_LINHA[l].toLowerCase()}`); atualizar() }}
        mudarFalta={(v) => { mudarFaltaTatica(estado, lado, v); registarDecisao(estado, lado, v ? 'faltas táticas' : 'sem faltas táticas'); atualizar() }} />
      <BolasParadasVivo jogo={jogo} esc={esc} mudar={(p, t) => { esc.plano = p; registarDecisao(estado, lado, t); atualizar() }} />
      <InstrucoesIndividuais jogo={jogo} esc={esc} escAdv={estado.escalacoes[lado === 'casa' ? 'fora' : 'casa']}
        set={(p, t) => { esc.plano = p; registarDecisao(estado, lado, t); atualizar() }} />
      <label className="ps-formacao">
        <span className="dica">Formação</span>
        <select value={esc.formacao} onChange={(e) => { mudarFormacao(mundo, estado, lado, e.target.value as Formacao); registarDecisao(estado, lado, `o ${e.target.value}`); setSai(null); atualizar() }}>
          {!formacaoPredefinida(esc.formacao) && <option value={esc.formacao}>{esc.formacao} (à medida)</option>}
          {(Object.keys(FORMACOES) as Formacao[]).map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </label>
      <CampoTatico mundo={mundo} esc={esc} emCasa={lado === 'casa'} bloqueados={fora}
        adversario={estado.escalacoes[lado === 'casa' ? 'fora' : 'casa']}
        mover={(id, pt) => { if (mudarPosicoes(mundo, estado, lado, id, pt)) { setSai(null); atualizar() } }}
        repor={() => { reporPosicoes(estado, lado); atualizar() }} />
      <div className="onze-grelha">
        <ul className="lista-jog">
          {esc.titulares.map((id) => {
            const j = mundo.jogadores[id]
            const off = fora.has(id) && expulsos.has(id)
            const lesao = fora.has(id) && !off
            return (
              <li key={id}>
                <button className={`linha-jog ${sai === id ? 'sel' : ''} ${off ? 'indisp' : ''} ${lesao ? 'lesionado' : ''}`} disabled={off || restam <= 0} onClick={() => setSai(sai === id ? null : id)}>
                  <span className={`pos pos-${j.posicao}`}>{j.posicao}</span><span className="nome-jogador">{j.curto}</span>
                  <Cartao c={cartoes[id]} />
                  {lesao && <span className="baixa baixa-lesao">Lesionado</span>}
                  {off && <span className="baixa baixa-castigo">Expulso</span>}
                  <span className="direita">{!off && !lesao && <BarraEnergia e={energia[id]} />}<Nota n={notas[id]} titulo="Nota provisória neste jogo" /></span>
                  <span className="forca-num">{j.forca}</span>
                </button>
              </li>
            )
          })}
        </ul>
        <ul className="lista-jog">
          {banco.map((id) => {
            const j = mundo.jogadores[id]
            return (
              <li key={id}>
                <button className={`linha-jog ${sai != null ? 'alvo' : ''}`} disabled={sai == null || restam <= 0} onClick={() => entrar(id)}>
                  <span className={`pos pos-${j.posicao}`}>{j.posicao}</span><span className="nome-jogador">{j.curto}</span>
                  <span className="direita"><BarraEnergia e={energia[id]} /></span>
                  <span className="forca-num">{j.forca}</span>
                </button>
              </li>
            )
          })}
          {banco.length === 0 && <li className="dica">Sem suplentes disponíveis.</li>}
        </ul>
      </div>
      {msg && <p className="dica">{msg}</p>}
      <button className="botao principal grande" onClick={retomar}>{fase === 'intervalo' ? 'Segunda parte' : fase === 'jogo' ? 'Fechar' : 'Continuar'}</button>
    </div>
  )
}

function ResumoJornada({ jogo, r, continuar }: { jogo: Jogo; r: Resumo; continuar: () => void }) {
  const { mundo, clubeId } = jogo
  const p = r.minha
  const casa = p.casaId === clubeId
  const [a, b] = casa ? p.golos : [p.golos[1], p.golos[0]]
  const res = a > b ? 'Vitória' : a < b ? 'Derrota' : 'Empate'
  const posAntes = (r.antes[clubeId] ?? 0) + 1
  const posDepois = r.depois.findIndex((l) => l.clubeId === clubeId) + 1
  const div = mundo.clubes[clubeId].divisao
  const golos = p.eventos.filter((e) => e.tipo === 'golo')
  const [outra, setOutra] = useState<{ p: Partida; c: CenaRepeticao } | null>(null)
  return (
    <div className="resumo-jornada">
      <div className={`cartao resumo-meu res-${res[0]}`}>
        <div className="pj-cab">Jornada {r.jornada} · <span className={`res-selo res-selo-${res[0]}`}>{res}</span></div>
        <div className="mj-placar">
          <div className="mj-eq"><Emblema clube={mundo.clubes[p.casaId]} tamanho={40} /><span><span className="nm-longo">{mundo.clubes[p.casaId].nome}</span><span className="nm-sigla">{mundo.clubes[p.casaId].sigla}</span></span></div>
          <div className="mj-golos">{p.golos[0]}<span>-</span>{p.golos[1]}</div>
          <div className="mj-eq"><Emblema clube={mundo.clubes[p.foraId]} tamanho={40} /><span><span className="nm-longo">{mundo.clubes[p.foraId].nome}</span><span className="nm-sigla">{mundo.clubes[p.foraId].sigla}</span></span></div>
        </div>
        {golos.length > 0 && <ul className="golos-lista">{golos.map((g, i) => <li key={i} className={g.lado}><Icone n="bola" />{g.minuto}' {g.jogadorId != null ? mundo.jogadores[g.jogadorId]?.curto : ''}</li>)}</ul>}
        <MelhoresMomentos mundo={mundo} p={p} cenas={r.cenas} />
        {p.porque && <p className="porque">{p.porque}</p>}
        <PartilharJogo dados={dadosPartilha(mundo, p, `${mundo.divisoes.find((d) => d.numero === div)?.nome ?? ''} · Jornada ${r.jornada}`)} ficheiro={`mister-foot-j${r.jornada}`} />
        <MelhorEmCampo mundo={mundo} partida={p} />
        {jogo.epoca.ultimoBalanco?.[clubeId] && (() => {
          const b = jogo.epoca.ultimoBalanco![clubeId]
          return (
            <p className="balanco">
              {b.publico > 0 && <>Público {b.publico.toLocaleString('pt-PT')} · bilheteira {euros(b.bilheteira)} · </>}
              TV e patrocínios {euros(b.fixas)} · salários {euros(b.salarios)} · {b.estadio ? <>estádio {euros(b.estadio)} · </> : null}{b.banco ? <>banco {euros(b.banco)} · </> : null}<b className={b.saldo >= 0 ? 'positivo' : 'negativo'}>saldo {b.saldo >= 0 ? '+' : ''}{euros(b.saldo)}</b>
            </p>
          )
        })()}
        {jogo.epoca.ultimoBalanco?.[clubeId]?.inaugurados ? <p className="balanco">Obras concluídas: o estádio tem mais {jogo.epoca.ultimoBalanco[clubeId].inaugurados!.toLocaleString('pt-PT')} lugares.</p> : null}
        <p className="pos-mudanca">
          Posição: {posAntes}.º → <b>{posDepois}.º</b>
          {posDepois < posAntes && <span className="sobe-seta" title="Subiu"> <Icone n="sobe" />{posAntes - posDepois}</span>}
          {posDepois > posAntes && <span className="desce-seta" title="Desceu"> <Icone n="desce" />{posDepois - posAntes}</span>}
        </p>
      </div>
      <div className="cartao notas-colunas">
        <NotasEquipa mundo={mundo} partida={p} lado="casa" estado={r.estado} titulo={`Notas · ${mundo.clubes[p.casaId].nome}`} />
        <NotasEquipa mundo={mundo} partida={p} lado="fora" estado={r.estado} titulo={`Notas · ${mundo.clubes[p.foraId].nome}`} />
      </div>
      <div className="resumo-grelha">
        <div className="cartao placares">
          <h3 className="sub-tit">Outros resultados</h3>
          <ul>
            {outra && (
              <li className="placar-rep">
                <Repeticao2D key={`${outra.p.id}-${outra.c.minuto}-${outra.c.rematadorId}`} cena={outra.c} mundo={mundo} tempo={condicoesDe(outra.p, mundo).tempo} cond={condicoesDe(outra.p, mundo)}
                  casa={mundo.clubes[outra.p.casaId]} fora={mundo.clubes[outra.p.foraId]} autoFim={false} rotuloFim="Fechar" fim={() => setOutra(null)}
                  outroJogo={`${mundo.clubes[outra.p.casaId].sigla} ${outra.p.golos[0]}-${outra.p.golos[1]} ${mundo.clubes[outra.p.foraId].sigla}`} />
                <div className="rep-lista">
                  {(r.outrasCenas[outra.p.id] ?? []).map((c, i) => (
                    <button key={i} className={`botao ${outra.c === c ? 'ativo' : ''}`} onClick={() => setOutra({ p: outra.p, c })}>
                      {c.minuto}' {mundo.jogadores[c.rematadorId]?.curto}
                    </button>
                  ))}
                </div>
              </li>
            )}
            {r.outras.map((o) => (
              <li key={o.id} className="placar">
                <span className="pl-casa"><span className="nm-longo">{mundo.clubes[o.casaId].nome}</span><span className="nm-sigla">{mundo.clubes[o.casaId].sigla}</span></span>
                {r.outrasCenas[o.id]?.length
                  ? <button className="pl-golos pl-ver" title="Ver os golos" onClick={() => setOutra({ p: o, c: r.outrasCenas[o.id][0] })}>{o.golos[0]}-{o.golos[1]}</button>
                  : <span className="pl-golos">{o.golos[0]}-{o.golos[1]}</span>}
                <span className="pl-fora"><span className="nm-longo">{mundo.clubes[o.foraId].nome}</span><span className="nm-sigla">{mundo.clubes[o.foraId].sigla}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="sub-tit">Classificação</h3>
          <TabelaLiga mundo={mundo} linhas={r.depois} divisao={div} meuId={clubeId} compacta antes={r.antes} />
        </div>
      </div>
      <div className="barra-acao">
        <button className="botao principal grande" onClick={continuar}>Continuar</button>
      </div>
    </div>
  )
}

/** Uma linha com o efeito da última decisão do mister (remates, posse e golos desde então). */
function EfeitoDecisaoLinha({ estado, lado }: { estado: EstadoJogo; lado: Lado }) {
  const ef = efeitoDecisao(estado, lado)
  if (!ef) return null
  return <p className={`efeito-decisao ${ef.veredito}`} data-testid="efeito-decisao">{ef.frase}</p>
}

/** Penálti a nosso favor: o jogo pára e o mister escolhe quem bate. */
export function EscolhaPenalti({ jogo, estado, lado, escolher }: { jogo: Jogo; estado: EstadoJogo; lado: Lado; escolher: (id: number) => void }) {
  const { mundo } = jogo
  const auto = batedorPenaltiAuto(mundo, estado, lado)
  const notas = notasDoJogo(estado)
  const jogs = estado.escalacoes[lado].titulares.filter((id) => !estado.fora.includes(id)).map((id) => mundo.jogadores[id])
    .filter((j) => j && j.posicao !== 'GR')
    .sort((a, b) => atributo(b, 'rem') - atributo(a, 'rem'))
  return (
    <div className="cartao painel-subs escolha-penalti" data-testid="escolha-penalti">
      <div className="ps-cab"><h3><Icone n="penalti" /> Penálti para nós! ({estado.minuto + 1}')</h3></div>
      <p className="aviso-txt">Quem bate? O remate (REM) conta, e os jogadores frios falham menos sob pressão.</p>
      <ul className="lista-jog">
        {jogs.map((j) => (
          <li key={j.id}>
            <button className={`botao linha-jog ${j.id === auto ? 'ativo' : ''}`} onClick={() => escolher(j.id)}>
              <span className={`pos pos-${j.posicao}`}>{j.posicao}</span> {j.curto} · REM {atributo(j, 'rem')}
              {personalidadeDe(j) === 'frio' ? ' · frio' : ''}{notas[j.id] != null ? ` · nota ${notas[j.id].toFixed(1)}` : ''}{j.id === auto ? ' (batedor habitual)' : ''}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
