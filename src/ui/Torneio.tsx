// Grandes torneios de seleções (Europeu, Mundial): convocatória, grupos, eliminatórias e os jogadores do meu clube.
import { useState } from 'react'
import type { Jogador } from '../core/types'
import {
  jornadaConvocatoria, nomeSelecao, tabelaGrupo, torneioAtual, torneioDoVerao, ultimoTorneio, type JogoComTorneios, type Torneio,
} from '../core/torneios'
import { Quadro, type ColunaQuadro } from './Quadro'
import { Icone } from './IconesProvas'
import './torneio.css'

/** Quartos, meias e final em colunas para o quadro. */
function quadroTorneio(t: Torneio): ColunaQuadro[] {
  return [['Quartos de final', 'Quartos'], ['Meias-finais', 'Meias'], ['Final', 'Final']].map(([fase, titulo]) => ({
    titulo,
    elims: t.jogos.filter((x) => x.fase === fase).map((x, i) => ({
      chave: `${fase}-${i}`,
      a: { id: x.a, nome: nomeSelecao(x.a), golos: String(x.golos[0]) },
      b: { id: x.b, nome: nomeSelecao(x.b), golos: String(x.golos[1]) },
      vencedor: x.golos[0] !== x.golos[1] ? (x.golos[0] > x.golos[1] ? x.a : x.b) : x.penaltis ? (x.penaltis[0] > x.penaltis[1] ? x.a : x.b) : undefined,
      nota: x.penaltis ? `${x.penaltis[0]}-${x.penaltis[1]} g.p.` : undefined,
    })),
  }))
}

export function TorneioSelecoes({ jogo }: { jogo: JogoComTorneios }) {
  const [abrir, setAbrir] = useState(false)
  const { mundo } = jogo
  const atual = torneioAtual(jogo)
  const t = atual ?? ultimoTorneio(jogo)
  const proximo = torneioDoVerao(jogo.epoca.ano)
  const meuClube = (id: number) => mundo.jogadores[id]?.clubeId === jogo.clubeId
  if (!t) {
    return (
      <div className="torneio" data-testid="torneio">
        <p className="nota">
          {proximo
            ? `${proximo} ${jogo.epoca.ano + 1} no fim desta época: a convocatória sai depois da jornada ${jornadaConvocatoria(jogo.epoca.totalJornadas)}.`
            : `Próximo grande torneio no fim da época que vem (${torneioDoVerao(jogo.epoca.ano + 1)} ${jogo.epoca.ano + 2}).`}
          {' '}Os convocados ganham moral e valor, mas começam a época seguinte mais cansados.
        </p>
      </div>
    )
  }
  const nomeT = `${t.tipo} ${t.ano}`
  const pt = t.convocados.PT ?? []
  const meus = Object.entries(t.convocados).flatMap(([cod, ids]) => ids.filter(meuClube).map((id) => ({ cod, j: mundo.jogadores[id] as Jogador })))
  const golos = new Map<number, number>()
  for (const x of t.jogos) for (const id of x.marcadores) golos.set(id, (golos.get(id) ?? 0) + 1)
  return (
    <div className="torneio" data-testid="torneio">
      <h4 className="torneio-tit"><Icone nome="taca" /> {nomeT}{t.jogado && t.campeao ? ` · campeã: ${nomeSelecao(t.campeao)}` : t.grupos.length ? ' · a decorrer' : ' · convocatória'}</h4>
      {t.jogado ? (
        <p>
          Portugal: <b>{t.fase.PT ?? '?'}</b>.
          {t.goleador && <> Melhor marcador: <b>{mundo.jogadores[t.goleador.id]?.nome ?? '?'}</b> ({t.goleador.golos}).</>}
          {t.melhor && <> Melhor jogador: <b>{mundo.jogadores[t.melhor]?.nome ?? '?'}</b>.</>}
        </p>
      ) : t.grupos.length ? <p className="nota">Portugal: {t.fase.PT ?? 'em prova'}.</p> : <p className="nota">Joga-se no fim da época. Se algum convocado se lesionar até lá, entra o seguinte da lista.</p>}
      {meus.length ? (
        <ul className="bn-lista">
          {meus.map(({ cod, j }) => (
            <li key={j.id}><b>{j.curto}</b> · {nomeSelecao(cod)}{t.jogado ? ` · ${t.fase[cod]}${golos.get(j.id) ? ` · ${golos.get(j.id)} golo${(golos.get(j.id) ?? 0) > 1 ? 's' : ''}` : ''}` : ''}</li>
          ))}
        </ul>
      ) : <p className="nota">Nenhum jogador teu foi convocado.</p>}
      <button className="botao fantasma" onClick={() => setAbrir(!abrir)}>{abrir ? 'Esconder' : t.grupos.length ? 'Ver o torneio' : 'Ver os 23 de Portugal'}</button>
      {abrir && (
        <div className="torneio-det">
          {t.grupos.length > 0 && (
            <>
              <div className="torneio-grupos">
                {t.grupos.map((_, g) => (
                  <div key={g} className="torneio-grupo-c">
                    <table className="tabela torneio-grupo">
                      <thead><tr><th>Grupo {'ABCD'[g]}</th><th className="num">P</th><th className="num">DG</th></tr></thead>
                      <tbody>
                        {tabelaGrupo(t, g).map(([cod, p, dg], k) => (
                          <tr key={cod} className={`${k < 2 ? 'passa' : ''} ${cod === 'PT' ? 'meu' : ''}`}><td>{nomeSelecao(cod)}</td><td className="num">{p}</td><td className="num">{dg > 0 ? `+${dg}` : dg}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
              <Quadro rotulo={`Quadro do ${nomeT}`} meu="PT" colunas={quadroTorneio(t)} campeao={t.campeao ? <b>{nomeSelecao(t.campeao)}</b> : undefined} />
            </>
          )}
          <h4 className="torneio-tit">Os 23 de Portugal</h4>
          <ul className="bn-conv">
            {pt.map((id) => {
              const j = mundo.jogadores[id]
              if (!j) return null
              return <li key={id} className={meuClube(id) ? 'meu' : ''}><span className={`pos pos-${j.posicao}`}>{j.posicao}</span> {j.curto} <span className="dica">{mundo.clubes[j.clubeId]?.sigla ?? ''} · {j.forca}{golos.get(id) ? ` · ${golos.get(id)} golos` : ''}</span></li>
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Palmarés dos grandes torneios (História). */
export function PalmaresTorneios({ jogo }: { jogo: JogoComTorneios }) {
  const l = (jogo.torneios ?? []).filter((t) => t.jogado)
  if (!l.length) return null
  return (
    <>
      <h3 className="sub-tit">Europeus e Mundiais</h3>
      <ul className="noticias">
        {[...l].reverse().map((t) => (
          <li key={`${t.tipo}${t.ano}`}><b>{t.tipo} {t.ano}</b> · campeã {nomeSelecao(t.campeao ?? '')} · Portugal: {t.fase.PT ?? '?'}{t.goleador ? ` · melhor marcador ${jogo.mundo.jogadores[t.goleador.id]?.curto ?? '?'} (${t.goleador.golos})` : ''}</li>
        ))}
      </ul>
    </>
  )
}
