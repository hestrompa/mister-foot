// Peças do ecrã do jogo ao vivo, iguais na liga, na taça, na Supertaça e na Europa:
// placar com condições e estatísticas, controlos, relato com ícones e lista dos outros jogos.
import { conversaFeita, conversarIntervalo, DICA_TOM, NOME_TOM, TONS, type ResultadoConversa } from '../core/conversa'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import './conversa.css'
import { avisar, textoAvisoVivo } from './avisos'
import type { Mundo } from '../core/types'
import type { EventoJogo, Lado, Partida } from '../core/partida'
import { condicoesDoJogo, jogoComVar, lancesDoMinuto, mudarOrdem, ordemDe, pedidosRestantes, type EstadoJogo } from '../core/motor'
import { efeitoDecisao, registarDecisao } from '../core/decisoes'
import { aplicarLeitura, lerJogo, textoAcao } from '../core/leitura'
import type { CenaRepeticao } from '../core/repeticao'
import { condicoesDe } from '../core/condicoes'
import { Repeticao2D } from './Repeticao2D'
import { Emblema } from './Emblema'
import { LinhaCondicoes } from './Condicoes'
import { BotoesRevisao } from './Revisao'
import { SaltarJogo } from './comum'
import { Icone, IconeEvento } from './IconesVivo'
import { Icone as IconeProva } from './IconesProvas'

export function Estat({ t, a, b, pa, pb }: { t: string; a: string; b: string; pa: number; pb: number }) {
  const tot = pa + pb || 1
  return (
    <div className="estat">
      <div className="estat-l"><span>{a}</span><span className="dica">{t}</span><span>{b}</span></div>
      <div className="estat-barra"><span style={{ width: `${(pa / tot) * 100}%` }} /></div>
    </div>
  )
}

/** Uma linha com o efeito da última decisão do mister (remates, posse e golos desde então). */
export function EfeitoDecisaoLinha({ estado, lado }: { estado: EstadoJogo; lado: Lado }) {
  const ef = efeitoDecisao(estado, lado)
  if (!ef) return null
  return <p className={`efeito-decisao ${ef.veredito}`} data-testid="efeito-decisao">{ef.frase}</p>
}

/** O adjunto lê o jogo (últimos 15 minutos) e propõe um ajuste, com botão para o fazer já. */
export function LeituraAdjunto({ mundo, estado, lado, atualizar }: { mundo: Mundo; estado: EstadoJogo; lado: Lado; atualizar: () => void }) {
  if (estado.partida.jogada) return null
  const ls = lerJogo(estado, lado)
  const l = ls.find((v) => v.acao) ?? ls[0]
  return (
    <div className="leitura-adjunto" data-testid="leitura-adjunto">
      <span className="dica">O adjunto diz</span>
      <p>{l ? l.texto : estado.minuto < 10 ? 'Ainda é cedo para ler o jogo.' : 'Nada de especial: o jogo está equilibrado.'}</p>
      {l?.acao && (
        <button className="botao" onClick={() => { aplicarLeitura(mundo, estado, lado, l.acao!); registarDecisao(estado, lado, textoAcao(l.acao!).toLowerCase()); atualizar() }}>
          {textoAcao(l.acao)}
        </button>
      )}
    </div>
  )
}

/** Placar de transmissão do meu jogo: minuto, clubes, condições, VAR e estatísticas. */
export function PlacarVivo({ mundo, estado, meuLado, fase, acabou, cabecalho, flash, extra }: {
  mundo: Mundo; estado: EstadoJogo; meuLado: Lado; fase: string
  /** O jogo acabou (e o último golo já se viu). */
  acabou: boolean
  /** Prova e ronda (taça, Europa); a liga não precisa. */
  cabecalho?: string
  flash?: boolean
  /** Linhas por baixo do placar (eliminatória a duas mãos, penáltis). */
  extra?: ReactNode
}) {
  const mp = estado.partida
  const casa = mundo.clubes[mp.casaId], fora = mundo.clubes[mp.foraId]
  const cond = condicoesDoJogo(mundo, estado)
  const corre = !acabou && fase !== 'intervalo'
  // Com o jogo noutra aba (ou a app minimizada): notificação nos golos, nas paragens que esperam por ti e no fim.
  const golosTot = mp.golos[0] + mp.golos[1]
  const antes = useRef({ golos: golosTot, fase, acabou })
  useEffect(() => {
    const a = antes.current
    antes.current = { golos: golosTot, fase, acabou }
    const p = { casa: casa.nome, fora: fora.nome, golos: mp.golos, minuto: estado.minuto }
    const tipo = acabou && !a.acabou ? 'fim' : golosTot > a.golos ? 'golo'
      : fase !== a.fase && (fase === 'intervalo' || fase === 'lesao' || fase === 'penalti') ? fase : null
    if (!tipo) return
    const t = textoAvisoVivo(tipo, p)
    avisar(t.titulo, t.texto)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [golosTot, fase, acabou])
  return (
    <div className={`cartao meu-jogo ${flash ? 'flash' : ''}`}>
      {cabecalho && <div className="pj-cab">{cabecalho}</div>}
      <div className={`mj-min ${corre ? 'a-correr' : ''}`}>
        {corre && <span className={`mj-ponto ${fase === 'jogo' ? '' : 'parado'}`} aria-hidden="true" title={fase === 'jogo' ? undefined : 'Jogo parado'} />}
        {acabou ? 'Final' : fase === 'intervalo' ? 'Intervalo' : `${estado.minuto}'${mp.prolongamento ? ' · prolongamento' : ''}`}
      </div>
      <div className="mj-placar">
        <div className="mj-eq"><Emblema clube={casa} tamanho={40} /><span>{casa.nome}</span></div>
        <div className="mj-golos">{mp.golos[0]}<span>-</span>{mp.golos[1]}</div>
        <div className="mj-eq"><Emblema clube={fora} tamanho={40} /><span>{fora.nome}</span></div>
      </div>
      {extra}
      <LinhaCondicoes c={cond} comVar={jogoComVar(estado)} pedidos={pedidosRestantes(estado, meuLado)} />
      <div className="mj-estat">
        {mp.jogada && <Estat t="Posse" a={`${mp.estat.posse[0]}%`} b={`${mp.estat.posse[1]}%`} pa={mp.estat.posse[0]} pb={mp.estat.posse[1]} />}
        {/* Ímpeto: quem está por cima agora (nasce dos remates e cantos seguidos e esquece-se depressa). */}
        {!mp.jogada && (() => {
          const d = lancesDoMinuto(estado).dominio ?? 0
          const txt = (v: number) => (v > 0.5 ? 'muito por cima' : v > 0.2 ? 'por cima' : '')
          return <Estat t="Ímpeto" a={txt(d)} b={txt(-d)} pa={50 + 50 * d} pb={50 - 50 * d} />
        })()}
        {mp.estat.territorio && <Estat t="Território" a={`${mp.estat.territorio[0]}%`} b={`${mp.estat.territorio[1]}%`} pa={mp.estat.territorio[0]} pb={mp.estat.territorio[1]} />}
        {(mp.estat.recuperacoes?.[0] || mp.estat.recuperacoes?.[1]) ? <Estat t="Bolas roubadas à frente" a={`${mp.estat.recuperacoes![0]}`} b={`${mp.estat.recuperacoes![1]}`} pa={mp.estat.recuperacoes![0]} pb={mp.estat.recuperacoes![1]} /> : null}
        {mp.estat.passes && <Estat t="Passes" a={`${mp.estat.passes[0]}`} b={`${mp.estat.passes[1]}`} pa={mp.estat.passes[0]} pb={mp.estat.passes[1]} />}
        {(mp.estat.contras?.[0] || mp.estat.contras?.[1]) ? <Estat t="Contra-ataques" a={`${mp.estat.contras![0]}`} b={`${mp.estat.contras![1]}`} pa={mp.estat.contras![0]} pb={mp.estat.contras![1]} /> : null}
        <Estat t="Remates" a={`${mp.estat.remates[0]} (${mp.estat.rematesBaliza[0]})`} b={`${mp.estat.remates[1]} (${mp.estat.rematesBaliza[1]})`} pa={mp.estat.remates[0]} pb={mp.estat.remates[1]} />
        {mp.estat.faltas && <Estat t="Faltas" a={`${mp.estat.faltas[0]}`} b={`${mp.estat.faltas[1]}`} pa={mp.estat.faltas[0]} pb={mp.estat.faltas[1]} />}
        {(mp.estat.foras?.[0] || mp.estat.foras?.[1]) ? <Estat t="Foras de jogo" a={`${mp.estat.foras![0]}`} b={`${mp.estat.foras![1]}`} pa={mp.estat.foras![0]} pb={mp.estat.foras![1]} /> : null}
      </div>
    </div>
  )
}

/** Velocidade, pausa, equipa, repetições, som, ordens rápidas, pedidos de revisão e Saltar. */
export function ControlosVivo({ mundo, estado, meuLado, fase, acabou, vel, setVel, pausar, painel, setPainel, botaoModo, som, setSom, painelAberto, rever, atualizar, saltar }: {
  mundo: Mundo; estado: EstadoJogo; meuLado: Lado; fase: string; acabou: boolean
  vel: number; setVel: (v: number) => void; pausar: () => void
  painel: boolean; setPainel: (v: boolean) => void
  botaoModo: ReactNode
  som: boolean; setSom: (v: boolean) => void
  /** O painel da equipa está aberto (a linha do efeito das decisões já aparece lá dentro). */
  painelAberto: boolean
  rever: (ev: EventoJogo) => void
  atualizar: () => void
  saltar: () => void
}) {
  return (
    <>
      <div className="controlos">
        {[1, 2, 4].map((v) => (
          <button key={v} className={`botao vel ${vel === v ? 'ativo' : ''}`} aria-pressed={vel === v} title={`Velocidade ${v}x`} onClick={() => setVel(v)}>{v}x</button>
        ))}
        <button className="botao com-ico" disabled={fase !== 'jogo'} onClick={pausar}><Icone n="pausa" />Pausa</button>
        <button className={`botao com-ico ${painel ? 'ativo' : ''}`} disabled={acabou} onClick={() => setPainel(!painel)}><Icone n="camisola" />Equipa</button>
        {botaoModo}
        <button className={`botao com-ico som ${som ? 'ativo' : ''}`} aria-pressed={som} title="Som do jogo" onClick={() => setSom(!som)}>
          <Icone n={som ? 'som' : 'mudo'} />{som ? 'Som' : 'Sem som'}
        </button>
      </div>
      {!acabou && (
        <div className="controlos ordens" data-testid="ordens">
          {([['queimar', 'Queimar tempo', 'Menos jogo para os dois lados e mais descontos; o árbitro pode mostrar amarelos por antijogo.'],
            ['abafar', 'Tudo ao ataque', 'Mais remates teus, mas mais contra-ataques deles e mais cansaço.']] as const).map(([o, t, d]) => {
            const ativo = ordemDe(estado, meuLado) === o
            return <button key={o} title={d} className={`botao ${ativo ? 'ativo' : ''}`} disabled={fase !== 'jogo' && fase !== 'pausa'}
              onClick={() => { mudarOrdem(mundo, estado, meuLado, ativo ? null : o); registarDecisao(estado, meuLado, ativo ? `fim de ${t}` : t); atualizar() }}>{t}</button>
          })}
        </div>
      )}
      {!acabou && <BotoesRevisao estado={estado} lado={meuLado} ativo={fase === 'jogo' || fase === 'pausa' || fase === 'intervalo'} pedir={rever} />}
      {!acabou && !painelAberto && <EfeitoDecisaoLinha estado={estado} lado={meuLado} />}
      <SaltarJogo saltar={saltar} />
    </>
  )
}

/** Relato do meu jogo: linha do tempo com um ícone por lance. */
export function RelatoVivo({ feed, meuLado, aviso }: {
  feed: { minuto: number; lado: Lado; texto: string; tipo: string }[]
  meuLado: Lado
  /** Penálti assinalado a nosso favor, enquanto o mister escolhe quem bate. */
  aviso?: { minuto: number; texto: string } | null
}) {
  return (
    <>
      {feed.length === 0 && !aviso && <p className="dica">O árbitro apita para o início.</p>}
      <ul>
        {aviso && (
          <li className="ev ev-penalti nosso" data-testid="aviso-penalti"><span className="ev-min">{aviso.minuto}'</span><IconeEvento tipo="penalti" /> <span className="ev-txt">{aviso.texto}</span></li>
        )}
        {feed.map((ev, i) => (
          <li key={feed.length - i} className={`ev ev-${ev.tipo} ${ev.lado === meuLado ? 'nosso' : ''}`}>
            <span className="ev-min">{ev.minuto}'</span><IconeEvento tipo={ev.tipo} /> <span className="ev-txt">{ev.texto}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Resultados dos jogos ao mesmo tempo; num golo de outro jogo pode ver-se o lance em caricas. */
export function JogosVivo({ mundo, estados, meu, terminou, recente, golosDe, ver, classe, vazio }: {
  mundo: Mundo; estados: EstadoJogo[]; meu: EstadoJogo
  terminou: (e: EstadoJogo) => boolean
  recente: (p: Partida) => boolean
  golosDe: (p: Partida) => CenaRepeticao[]
  /** Abre a repetição de um golo de outro jogo (indefinido enquanto não se pode). */
  ver?: (p: Partida, cena: CenaRepeticao) => void
  classe?: (p: Partida) => string
  vazio?: string
}) {
  const outros = estados.filter((e) => e !== meu)
  return (
    <ul>
      {estados.map((e) => {
        const p = e.partida
        const golos = golosDe(p)
        const podeVer = e !== meu && golos.length && ver
        return (
          <li key={p.id} className={`placar ${e === meu ? 'meu' : ''} ${recente(p) ? 'flash' : ''} ${classe?.(p) ?? ''}`}>
            <span className="pl-casa"><span className="nm-longo">{mundo.clubes[p.casaId].nome}</span><span className="nm-sigla">{mundo.clubes[p.casaId].sigla}</span></span>
            {podeVer
              ? <button className="pl-golos pl-ver" title="Ver o último golo" onClick={() => ver(p, golos[golos.length - 1])}>{p.golos[0]}-{p.golos[1]}</button>
              : <span className="pl-golos">{p.golos[0]}-{p.golos[1]}</span>}
            <span className="pl-fora"><span className="nm-longo">{mundo.clubes[p.foraId].nome}</span><span className="nm-sigla">{mundo.clubes[p.foraId].sigla}</span></span>
            <span className="pl-min">{terminou(e) ? 'F' : `${e.minuto}'`}</span>
          </li>
        )
      })}
      {!outros.length && vazio && <li className="dica">{vazio}</li>}
    </ul>
  )
}

/** Marcadores do jogo, com o minuto e uma bola por golo (resumo de todas as provas). */
export function GolosLista({ mundo, p }: { mundo: Mundo; p: Partida }) {
  const golos = p.eventos.filter((e) => e.tipo === 'golo')
  if (!golos.length) return null
  return <ul className="golos-lista">{golos.map((g, i) => <li key={i} className={g.lado}><Icone n="bola" />{g.minuto}' {g.jogadorId != null ? mundo.jogadores[g.jogadorId]?.curto : ''}</li>)}</ul>
}

/** Outros resultados no resumo: carregando no resultado vêem-se os golos em caricas. */
export function OutrosResultados({ mundo, outras, cenas, passa, nota, titulo = 'Outros resultados' }: {
  mundo: Mundo; outras: Partida[]; cenas: Record<string, CenaRepeticao[]>
  /** Texto à direita (penáltis, prolongamento, eliminatória a duas mãos). */
  nota?: (p: Partida) => string
  titulo?: string
  /** Eliminatórias: quem passa fica a verde. */
  passa?: (p: Partida) => number | null
}) {
  const [outra, setOutra] = useState<{ p: Partida; c: CenaRepeticao } | null>(null)
  if (!outras.length) return null
  return (
    <div className="cartao placares">
      <h3 className="sub-tit">{titulo}</h3>
      <ul>
        {outra && (
          <li className="placar-rep">
            <Repeticao2D key={`${outra.p.id}-${outra.c.minuto}-${outra.c.rematadorId}`} cena={outra.c} mundo={mundo} tempo={condicoesDe(outra.p, mundo).tempo} cond={condicoesDe(outra.p, mundo)}
              casa={mundo.clubes[outra.p.casaId]} fora={mundo.clubes[outra.p.foraId]} autoFim={false} rotuloFim="Fechar" fim={() => setOutra(null)}
              outroJogo={`${mundo.clubes[outra.p.casaId].sigla} ${outra.p.golos[0]}-${outra.p.golos[1]} ${mundo.clubes[outra.p.foraId].sigla}`} />
            <div className="rep-lista">
              {(cenas[outra.p.id] ?? []).map((c, i) => (
                <button key={i} className={`botao ${outra.c === c ? 'ativo' : ''}`} onClick={() => setOutra({ p: outra.p, c })}>
                  {c.minuto}' {mundo.jogadores[c.rematadorId]?.curto}
                </button>
              ))}
            </div>
          </li>
        )}
        {outras.map((o) => {
          const v = passa?.(o)
          return (
            <li key={o.id} className="placar">
              <span className={`pl-casa ${v === o.casaId ? 'passa' : ''}`}><span className="nm-longo">{mundo.clubes[o.casaId].nome}</span><span className="nm-sigla">{mundo.clubes[o.casaId].sigla}</span></span>
              {cenas[o.id]?.length
                ? <button className="pl-golos pl-ver" title="Ver os golos" onClick={() => setOutra({ p: o, c: cenas[o.id][0] })}>{o.golos[0]}-{o.golos[1]}</button>
                : <span className="pl-golos">{o.golos[0]}-{o.golos[1]}</span>}
              <span className={`pl-fora ${v === o.foraId ? 'passa' : ''}`}><span className="nm-longo">{mundo.clubes[o.foraId].nome}</span><span className="nm-sigla">{mundo.clubes[o.foraId].sigla}</span></span>
              <span className="pl-min">{nota ? nota(o) : o.penaltis ? `${o.penaltis[0]}-${o.penaltis[1]} gp` : o.prolongamento ? 'a.p.' : ''}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Série de penáltis do desempate, remate a remate (taça, Supertaça, Europa). */
export function SeriePenaltis({ mundo, p }: { mundo: Mundo; p: Partida }) {
  if (!p.penaltis || !p.serie) return null
  return (
    <div className="penaltis">
      <b>Penáltis {p.penaltis[0]}-{p.penaltis[1]}</b>
      {[0, 1].map((l) => (
        <div key={l} className="pen-linha">
          <span className="pen-sigla">{mundo.clubes[l === 0 ? p.casaId : p.foraId]?.sigla}</span>
          {p.serie!.filter((x) => x[0] === l).map((x, i) => <span key={i} className={`pen ${x[2] ? 'marcou' : 'falhou'}`} title={`${mundo.jogadores[x[1]]?.curto ?? ''}: ${x[2] ? 'golo' : 'falhou'}`}><IconeProva nome={x[2] ? 'certo' : 'errado'} /></span>)}
        </div>
      ))}
    </div>
  )
}

/** Conversa no balneário ao intervalo: escolhe-se o tom e vê-se como cada um reagiu (uma vez por jogo). */
export function ConversaIntervalo({ mundo, estado, lado, atualizar }: { mundo: Mundo; estado: EstadoJogo; lado: Lado; atualizar: () => void }) {
  const [res, setRes] = useState<ResultadoConversa | null>(null)
  const feita = conversaFeita(estado, lado)
  if (feita && !res) return <p className="dica conversa-feita">Conversa no balneário feita ({NOME_TOM[feita].toLowerCase()}).</p>
  return (
    <div className="conversa-intervalo" data-testid="conversa-intervalo">
      <h4 className="ci-tit">Conversa no balneário</h4>
      {!res ? (
        <>
          <p className="dica">Como falas com eles? Cada um reage à sua maneira (personalidade, moral e o resultado).</p>
          <div className="ci-tons">
            {TONS.map((t) => (
              <button key={t} className="botao" title={DICA_TOM[t]} onClick={() => {
                const r = conversarIntervalo(mundo, estado, lado, t)
                registarDecisao(estado, lado, `conversa: ${NOME_TOM[t].toLowerCase()}`)
                setRes(r)
                atualizar()
              }}>{NOME_TOM[t]}</button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className={`ci-resumo ${res.media >= 0.005 ? 'bom' : res.media <= -0.005 ? 'mau' : ''}`}>{res.resumo}</p>
          <ul className="ci-reacoes">
            {res.reacoes.slice(0, 4).map((r) => (
              <li key={r.id} className={r.delta >= 0.012 ? 'bom' : r.delta <= -0.012 ? 'mau' : ''}>{r.texto}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
