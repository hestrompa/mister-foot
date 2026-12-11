// Campo 2D ao vivo, repetições, sons e relato do meu jogo, para os ecrãs da taça e da Europa
// (o da liga tem a sua versão, com o mesmo comportamento).
import { Icone } from './IconesVivo'
import { modoRepVisivel } from './avisos'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Clube, Mundo } from '../core/types'
import type { EventoJogo, Lado, Partida } from '../core/partida'
import { condicoesDoJogo, estilosDoJogo, lancesDoMinuto, posseDoMinuto, type EstadoJogo } from '../core/motor'
import { cenaDepoisDoAviso, cenaPenaltiAssinalado, criarAmbiente, criarIncidente, criarRepeticao, DURACAO_AMBIENTE, emCampoDe, fimEmCampo, varDaCena, type CenaRepeticao } from '../core/repeticao'
import { Repeticao2D } from './Repeticao2D'
import { gravarModoRep, lerModoRep, MODOS_REP, type ModoRep } from './AoVivo'
import { apito, gravarSom, publicoFundo, somGolo, somLigado, somOportunidade, somVar } from './som'
import { condicoesDe } from '../core/condicoes'
import { fazerPedido } from './Revisao'
import { registarDecisao } from '../core/decisoes'

const MS_MINUTO = 450

export interface Monitor2D {
  /** Chamar para cada evento de cada jogo durante o minuto. */
  aoEvento: (e: EstadoJogo, ev: EventoJogo) => void
  /** No fim do minuto: se há uma repetição para ver, devolve 'repeticao' (a pausa do minuto fica para depois dela). */
  fimDoMinuto: <P extends string>(pausa: P | null) => P | 'repeticao' | null
  /** Mostra no marcador o golo escondido durante o lance em direto. */
  revelar: () => void
  /** A partir daqui já não há campo nem repetições (botão Saltar). */
  saltar: () => void
  /** Evento que ainda não deve aparecer no relato. */
  escondido: () => EventoJogo | null
  /** Repetições de todos os lances do meu jogo (para o resumo com os melhores momentos). */
  cenas: () => CenaRepeticao[]
  campo: (aVer: { repeticao: boolean; acabou: boolean; vel: number }) => ReactNode
  botaoModo: ReactNode
  /** Penálti a meu favor: mostra primeiro a falta assinalada (relato e campo), só depois a escolha do batedor. */
  avisarPenalti: (aviso?: EventoJogo) => void
  /** A falta do penálti já se viu: pode aparecer a escolha de quem bate. */
  penaltiPronto: () => boolean
  /** Linha do relato do penálti assinalado (enquanto o mister escolhe). */
  avisoPenalti: () => EventoJogo | null
  /** O mister escolheu quem bate: a repetição do penálti começa na marcação. */
  penaltiEscolhido: () => void
  /** Relato do meu jogo: eventos e jogadas de perigo sem remate, do mais recente para o mais antigo. */
  feed: () => LinhaRelato[]
  /** Golo há pouco neste jogo (o placar pisca). */
  recente: (p: Partida) => boolean
  /** Golos de outro jogo que se podem ver em caricas. */
  golosDe: (p: Partida) => CenaRepeticao[]
  /** Golos de todos os outros jogos (para o resumo). */
  outras: () => Record<string, CenaRepeticao[]>
  /** Ver em caricas um golo de outro jogo (a fase atual fica guardada para depois). */
  verOutro: (p: Partida, cena: CenaRepeticao, fase: string) => void
  /** Pedido de revisão do mister: num golo vê-se outra vez o lance com o VAR no fim. Devolve true se abriu a repetição. */
  rever: (ev: EventoJogo, fase: string) => boolean
  /** Som do jogo (público, apitos, golos) e o botão para o ligar e desligar. */
  som: boolean
  setSom: (v: boolean) => void
}

export type LinhaRelato = { minuto: number; lado: Lado; texto: string; tipo: string }

export function useMonitor2D({ mundo, meu, meuLado, casa, fora, semente, voltar, somAtivo }: {
  mundo: Mundo; meu: EstadoJogo; meuLado: Lado; casa: Clube; fora: Clube
  /** Há público a ouvir-se (jogo a correr, não acabou). */
  somAtivo: boolean
  /** Semente para cada lance (sempre a mesma jogada dá a mesma repetição). */
  semente: (extra: number) => number
  /** Fim da repetição: volta à fase guardada (ou ao jogo). */
  voltar: (fase: string | null) => void
}): Monitor2D {
  const [modoRep, setModoRep] = useState<ModoRep>(lerModoRep)
  const modoRepRef = useRef(modoRep)
  const [rep, setRep] = useState<CenaRepeticao | null>(null)
  const [amb, setAmb] = useState<CenaRepeticao | null>(null)
  const repPend = useRef<CenaRepeticao | null>(null)
  const depoisRep = useRef<string | null>(null)
  const ultimaCena = useRef<CenaRepeticao | null>(null)
  const pontape = useRef(true)
  const saltando = useRef(false)
  const esc = useRef<{ ev: EventoJogo; golo: boolean } | null>(null)
  const [, setTick] = useState(0)
  const todas = useRef<CenaRepeticao[]>([])
  const [aviso, setAviso] = useState<{ ev: EventoJogo | null; cena: CenaRepeticao | null; pronto: boolean } | null>(null)
  const posAviso = useRef(false)
  const [som, setSom] = useState(somLigado)
  const perigos = useRef<{ depois: number; minuto: number; lado: Lado; texto: string }[]>([])
  const ultimoPerigo = useRef(-1)
  const tick = useRef(0)
  const flash = useRef<Record<string, number>>({})
  const outras = useRef<Record<string, CenaRepeticao[]>>({})
  const repJogo = useRef<Partida | null>(null)
  const aoVar = useRef<(() => void) | null>(null)

  // Apito inicial e público nas bancadas enquanto o jogo corre (como na liga).
  useEffect(() => { apito([0.6]) }, [])
  useEffect(() => { publicoFundo(som && somAtivo) }, [som, somAtivo])
  useEffect(() => () => publicoFundo(false), [])

  const emCampo = () => emCampoDe(mundo, meu)

  const revelar = () => {
    const x = esc.current
    if (!x) return
    esc.current = null
    if (!saltando.current) { if (x.golo) somGolo(x.ev.lado === meuLado); else if (x.ev.tipo === 'var') somVar(x.ev.lado !== meuLado); else somOportunidade() }
    if (x.golo) { meu.partida.golos[x.ev.lado === 'casa' ? 0 : 1]++; flash.current[meu.partida.id] = tick.current }
    setTick((t) => t + 1)
  }

  const aoEvento = (e: EstadoJogo, ev: EventoJogo) => {
    if (ev.tipo === 'golo') flash.current[e.partida.id] = tick.current
    if (e !== meu) {
      // Golos dos outros jogos: podem ver-se em caricas carregando no resultado.
      if (ev.tipo === 'golo' && ev.lance && !saltando.current) {
        const cena = criarRepeticao(ev, emCampoDe(mundo, e), (semente(700 + ev.minuto) ^ (ev.jogadorId ?? 0) ^ e.partida.casaId * 977) >>> 0)
        if (cena) (outras.current[e.partida.id] ??= []).push(cena)
      }
      return
    }
    // Todos os golos, ocasiões e expulsões ficam guardados para os melhores momentos (também depois de Saltar).
    if ((ev.tipo === 'golo' || ev.tipo === 'oportunidade' || ev.tipo === 'var') && ev.lance) {
      let cena = criarRepeticao(ev, emCampo(), (semente(500 + ev.minuto) ^ (ev.jogadorId ?? 0)) >>> 0)
      if (cena) todas.current.push(cena)
      if (cena && posAviso.current && ev.lance.origem === 'penalti') { cena = cenaDepoisDoAviso(cena); posAviso.current = false }
      const m = modoRepVisivel(modoRepRef.current)
      if (cena && !saltando.current && !esc.current && (m === 'tudo' || (m === 'golos' && (ev.tipo === 'golo' || ev.tipo === 'var')))) {
        repPend.current = cena
        esc.current = { ev, golo: ev.tipo === 'golo' }
        if (ev.tipo === 'golo') delete flash.current[meu.partida.id]
      }
    }
    if (!saltando.current && esc.current?.ev !== ev) {
      if (ev.tipo === 'golo') somGolo(ev.lado === meuLado)
      else if (ev.tipo === 'oportunidade') somOportunidade()
      else if (ev.tipo === 'var') { if (ev.lance) somVar(ev.lado !== meuLado); else apito([0.15, 0.15]) }
      else if (ev.tipo === 'amarelo' || ev.tipo === 'vermelho') apito([0.22])
      else if (ev.tipo === 'intervalo') apito([0.3, 0.8])
      else if (ev.tipo === 'fim') apito([0.3, 0.3, 0.9])
    }
    if (ev.tipo === 'amarelo' || ev.tipo === 'vermelho' || ev.tipo === 'lesao') {
      const mostrar = !saltando.current && !repPend.current && modoRepVisivel(modoRepRef.current) === 'tudo'
      const cena = mostrar || ev.tipo === 'vermelho' ? criarIncidente(ev, emCampo(), (semente(600 + ev.minuto) ^ (ev.jogadorId ?? 0)) >>> 0) : null
      if (cena && ev.tipo === 'vermelho') todas.current.push(cena)
      if (cena && mostrar) repPend.current = cena
    }
    if (ev.tipo === 'golo' || ev.tipo === 'intervalo') pontape.current = true
  }

  const fimDoMinuto = <P extends string>(pausa: P | null): P | 'repeticao' | null => {
    tick.current++
    // Jogadas de perigo sem remate do meu jogo (só no relato; a falta perto da área já é um evento).
    if (pausa !== 'penalti' && !saltando.current && meu.minuto !== ultimoPerigo.current) {
      ultimoPerigo.current = meu.minuto
      const pg = lancesDoMinuto(meu).perigo
      if (pg && pg.tipo !== 'falta') perigos.current.push({ depois: meu.partida.eventos.length, minuto: meu.minuto, lado: pg.lado, texto: pg.texto })
    }
    if (saltando.current || pausa === 'penalti') return pausa
    if (repPend.current) {
      const c = repPend.current
      repPend.current = null
      // Em direto: o golo só conta no marcador quando a bola entra. Tira-se só no fim do minuto,
      // depois de o motor decidir com o resultado verdadeiro se há prolongamento.
      const x = esc.current
      if (x?.golo) meu.partida.golos[x.ev.lado === 'casa' ? 0 : 1]--
      ultimaCena.current = c
      if (c.desfecho !== 'golo') pontape.current = false
      repJogo.current = null
      setRep(c)
      depoisRep.current = pausa
      return 'repeticao'
    }
    if (meu.partida.jogada) return pausa
    const posse = posseDoMinuto(meu)
    if (posse) {
      const ant = ultimaCena.current
      const cena = criarAmbiente({
        emCampo: emCampo(), posse, minuto: meu.minuto, ...lancesDoMinuto(meu), prol: !!meu.partida.prolongamento,
        posturas: { casa: meu.escalacoes.casa.postura, fora: meu.escalacoes.fora.postura }, ...estilosDoJogo(meu),
        antes: pontape.current || !ant ? undefined : { ...fimEmCampo(ant), posse: ant.ambiente ? ant.atacante : undefined },
        semente: semente(900 + meu.minuto),
      })
      pontape.current = false
      ultimaCena.current = cena
      setAmb(cena)
    }
    return pausa
  }

  const avisarPenalti = (ev?: EventoJogo) => {
    apito([0.5])
    if (!ev?.lance || saltando.current || modoRepRef.current === 'nada') { setAviso({ ev: ev ?? null, cena: null, pronto: true }); return }
    const rep0 = criarRepeticao(ev, emCampo(), (semente(500 + ev.minuto) ^ ev.lance.rematadorId) >>> 0)
    const cena = rep0 ? cenaPenaltiAssinalado(rep0, ev.texto) : null
    setAviso({ ev, cena, pronto: !cena })
  }

  const avisoAVer = aviso?.cena && !aviso.pronto ? aviso.cena : null
  const campo = ({ repeticao, acabou, vel }: { repeticao: boolean; acabou: boolean; vel: number }) => (
    <>
      {avisoAVer && (
        <Repeticao2D key={`aviso-${avisoAVer.minuto}`} cena={avisoAVer} mundo={mundo} casa={casa} fora={fora} tempo={condicoesDoJogo(mundo, meu).tempo} cond={condicoesDoJogo(mundo, meu)}
          velocidade={vel > 1 ? 1.5 : 1} emDireto rotuloFim="Escolher quem bate"
          fim={() => setAviso((a) => (a ? { ...a, pronto: true } : a))} />
      )}
      {!avisoAVer && !(repeticao && rep) && amb && !acabou && (
        <Repeticao2D cena={amb} mundo={mundo} casa={casa} fora={fora} autoFim={false} fim={() => {}} tempo={condicoesDoJogo(mundo, meu).tempo} cond={condicoesDoJogo(mundo, meu)}
          velocidade={DURACAO_AMBIENTE / (MS_MINUTO / vel / 1000)} />
      )}
      {repeticao && rep && (() => {
        const o = repJogo.current
        const cond = o ? condicoesDe(o, mundo) : condicoesDoJogo(mundo, meu)
        return (
          <Repeticao2D key={`${o?.id ?? ''}${rep.minuto}-${rep.rematadorId}`} cena={rep} mundo={mundo} casa={o ? mundo.clubes[o.casaId] : casa} fora={o ? mundo.clubes[o.foraId] : fora} tempo={cond.tempo} cond={cond}
            velocidade={vel > 1 ? 1.5 : 1} emDireto={!o && esc.current != null} revelar={() => { revelar(); aoVar.current?.(); aoVar.current = null }}
            outroJogo={o ? `${mundo.clubes[o.casaId].sigla} ${o.golos[0]}-${o.golos[1]} ${mundo.clubes[o.foraId].sigla}` : undefined}
            fim={() => { revelar(); setRep(null); repJogo.current = null; const f = depoisRep.current; depoisRep.current = null; voltar(f) }} />
        )
      })()}
    </>
  )

  const botaoModo = (
    <button className={`botao com-ico modo-rep rep-${modoRep}`} title="Muda que lances do teu jogo se veem em caricas" onClick={() => {
      const m: ModoRep = modoRep === 'tudo' ? 'golos' : modoRep === 'golos' ? 'nada' : 'tudo'
      setModoRep(m)
      modoRepRef.current = m
      gravarModoRep(m)
    }}><Icone n="repetir" />{MODOS_REP[modoRep]}</button>
  )

  return {
    aoEvento, fimDoMinuto, revelar, campo, botaoModo,
    saltar: () => { saltando.current = true; repPend.current = null; setRep(null); revelar() },
    escondido: () => esc.current?.ev ?? null,
    cenas: () => todas.current.slice(),
    avisarPenalti,
    penaltiPronto: () => !aviso || aviso.pronto,
    avisoPenalti: () => aviso?.ev ?? null,
    penaltiEscolhido: () => { posAviso.current = !!aviso?.cena; setAviso(null) },
    feed: () => {
      const out: LinhaRelato[] = []
      let k = 0
      const per = perigos.current
      const escondido = esc.current?.ev
      meu.partida.eventos.forEach((ev, i) => {
        while (k < per.length && per[k].depois <= i) out.push({ ...per[k++], tipo: 'perigo' })
        if (ev !== escondido) out.push(ev.adjunto ? { ...ev, tipo: 'adjunto' } : ev)
      })
      while (k < per.length) out.push({ ...per[k++], tipo: 'perigo' })
      return out.reverse()
    },
    recente: (p) => flash.current[p.id] != null && tick.current - flash.current[p.id] < 5,
    golosDe: (p) => outras.current[p.id] ?? [],
    outras: () => ({ ...outras.current }),
    verOutro: (p, cena, fase) => { depoisRep.current = fase === 'jogo' ? null : fase; repJogo.current = p; setRep(cena) },
    rever: (ev, fase) => {
      const a = fazerPedido(mundo, meu, meuLado, ev)
      if (!a) return false
      registarDecisao(meu, meuLado, 'pedido de revisão')
      const cena = ev.lance ? todas.current.find((c) => c.minuto === ev.minuto && c.rematadorId === ev.lance!.rematadorId && c.desfecho === 'golo') : undefined
      const vr = varDaCena(ev)
      if (cena && vr && modoRepRef.current !== 'nada') {
        cena.var = vr
        cena.texto = a.texto
        aoVar.current = () => somVar(!!ev.rev?.mudou)
        depoisRep.current = fase === 'jogo' ? null : fase
        repJogo.current = null
        setRep({ ...cena })
        return true
      }
      if (ev.lance) somVar(!!ev.rev?.mudou)
      setTick((t) => t + 1)
      return false
    },
    som, setSom: (v) => { setSom(v); gravarSom(v); if (v) apito([0.15]) },
  }
}
