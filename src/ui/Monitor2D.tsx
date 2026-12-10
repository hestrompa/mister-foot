// Campo 2D ao vivo e repetições do meu jogo, para os ecrãs da taça e da Europa (o da liga tem a sua versão).
import { Icone } from './IconesVivo'
import { useRef, useState, type ReactNode } from 'react'
import type { Clube, Mundo } from '../core/types'
import type { EventoJogo } from '../core/partida'
import { condicoesDoJogo, estilosDoJogo, lancesDoMinuto, posseDoMinuto, type EstadoJogo } from '../core/motor'
import { cenaDepoisDoAviso, cenaPenaltiAssinalado, criarAmbiente, criarIncidente, criarRepeticao, DURACAO_AMBIENTE, emCampoDe, fimEmCampo, type CenaRepeticao } from '../core/repeticao'
import { Repeticao2D } from './Repeticao2D'
import { gravarModoRep, lerModoRep, MODOS_REP, type ModoRep } from './AoVivo'
import { apito } from './som'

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
}

export function useMonitor2D({ mundo, meu, casa, fora, semente, voltar }: {
  mundo: Mundo; meu: EstadoJogo; casa: Clube; fora: Clube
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

  const emCampo = () => emCampoDe(mundo, meu)

  const revelar = () => {
    const x = esc.current
    if (!x) return
    esc.current = null
    if (x.golo) meu.partida.golos[x.ev.lado === 'casa' ? 0 : 1]++
    setTick((t) => t + 1)
  }

  const aoEvento = (e: EstadoJogo, ev: EventoJogo) => {
    if (e !== meu) return
    // Todos os golos, ocasiões e expulsões ficam guardados para os melhores momentos (também depois de Saltar).
    if ((ev.tipo === 'golo' || ev.tipo === 'oportunidade' || ev.tipo === 'var') && ev.lance) {
      let cena = criarRepeticao(ev, emCampo(), (semente(500 + ev.minuto) ^ (ev.jogadorId ?? 0)) >>> 0)
      if (cena) todas.current.push(cena)
      if (cena && posAviso.current && ev.lance.origem === 'penalti') { cena = cenaDepoisDoAviso(cena); posAviso.current = false }
      const m = modoRepRef.current
      if (cena && !saltando.current && !esc.current && (m === 'tudo' || (m === 'golos' && (ev.tipo === 'golo' || ev.tipo === 'var')))) {
        repPend.current = cena
        esc.current = { ev, golo: ev.tipo === 'golo' }
      }
    }
    if (ev.tipo === 'amarelo' || ev.tipo === 'vermelho' || ev.tipo === 'lesao') {
      const mostrar = !saltando.current && !repPend.current && modoRepRef.current === 'tudo'
      const cena = mostrar || ev.tipo === 'vermelho' ? criarIncidente(ev, emCampo(), (semente(600 + ev.minuto) ^ (ev.jogadorId ?? 0)) >>> 0) : null
      if (cena && ev.tipo === 'vermelho') todas.current.push(cena)
      if (cena && mostrar) repPend.current = cena
    }
    if (ev.tipo === 'golo' || ev.tipo === 'intervalo') pontape.current = true
  }

  const fimDoMinuto = <P extends string>(pausa: P | null): P | 'repeticao' | null => {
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
      {repeticao && rep && (
        <Repeticao2D key={`${rep.minuto}-${rep.rematadorId}`} cena={rep} mundo={mundo} casa={casa} fora={fora} tempo={condicoesDoJogo(mundo, meu).tempo} cond={condicoesDoJogo(mundo, meu)}
          velocidade={vel > 1 ? 1.5 : 1} emDireto={esc.current != null} revelar={revelar}
          fim={() => { revelar(); setRep(null); const f = depoisRep.current; depoisRep.current = null; voltar(f) }} />
      )}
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
  }
}
