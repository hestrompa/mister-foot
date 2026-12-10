// História: campeões (hall of fame), recordes, melhores marcadores de sempre, rivalidades e números do mister.
import type { Clube, Jogo } from '../core/types'
import { ListaConquistas } from './Conquistas'
import { ListaMomentos } from './Eventos'
import { Panteao } from './Panteao'
import { NOMES_DIVISAO } from '../core/mundo'
import { nomeDivisao } from '../core/ligas'
import { estadoRecordes, marcadoresDeSempre, NOME_RECORDE, confronto, type TipoRecorde } from '../core/recordes'
import { regiaoDe, rivaisDe, type Rivalidade } from '../core/rivalidades'
import { LIMIAR_RIVAL, rivaisVivos, tensoes } from '../core/rivalidade-viva'
import { Temperatura, UltimosEncontros } from './Rivais'
import { PalmaresTorneios } from './Torneio'
import type { JogoComTaca } from '../core/taca'
import { Emblema } from './Emblema'
import { CabSeccao, Icone, Vazio } from './icones-clube'
import './imprensa.css'
import './carreira-jogador.css'
import { idolosAtivos, lendas, lendasDoClube, reformas } from '../core/carreira-jogador'

const ep = (ano: number) => `${ano}/${String(ano + 1).slice(2)}`
const ORDEM: TipoRecorde[] = ['maisPontos', 'maiorVitoria', 'maisGolosJogo', 'golosJogador', 'maisGolosEpoca', 'serieVitorias', 'serieInvencivel', 'serieDerrotas']

export function Historia({ jogo, atualizar }: { jogo: Jogo; atualizar: (j: Jogo) => void }) {
  const st = estadoRecordes(jogo)
  const { mundo } = jogo
  const mi = st.mister
  const anos = [...new Set(st.campeoes.map((c) => c.ano))].sort((a, b) => b - a)
  const taca = [...((jogo as JogoComTaca).taca?.historico ?? [])].sort((a, b) => b.ano - a.ano)
  const sempre = marcadoresDeSempre(jogo, 15)
  const vivosLista = rivaisVivos(jogo)
  const vivos = new Map(vivosLista.map((x) => [x.clube.id, x.r]))
  // Rivais de base primeiro (clássico, dérbis), depois os que nasceram em jogo.
  const base = rivaisDe(mundo, jogo.clubeId)
  const rivais: { clube: Clube; r?: Rivalidade }[] = [...base, ...vivosLista.filter((x) => !base.some((b) => b.clube.id === x.clube.id)).map((x) => ({ clube: x.clube }))]
  const quentes = tensoes(jogo)
  const reg = regiaoDe(mundo.clubes[jogo.clubeId])
  const pct = mi.jogos ? Math.round((100 * mi.v) / mi.jogos) : 0
  return (
    <div className="historia">
      <CabSeccao icone="coroa" titulo={`Mister ${jogo.treinador}`} extra="liga" />
      <div className="cl-kpis">
        <div className="cartao info cl-kpi"><Icone nome="bola" /><span className="info-t">Jogos</span><span className="info-v">{mi.jogos}</span><span className="info-d">{mi.v}V {mi.e}E {mi.d}D · {pct}% de vitórias</span></div>
        <div className="cartao info cl-kpi"><Icone nome="alvo" /><span className="info-t">Golos</span><span className="info-v">{mi.gm}-{mi.gs}</span><span className="info-d">marcados e sofridos</span></div>
        <div className="cartao info cl-kpi cl-real"><Icone nome="trofeu" /><span className="info-t">Títulos</span><span className="info-v">{mi.titulos}</span><span className="info-d">{mi.subidas} subida{mi.subidas === 1 ? '' : 's'} de divisão</span></div>
        <div className="cartao info cl-kpi"><Icone nome="fogo" /><span className="info-t">Melhor série</span><span className="info-v">{mi.melhorSerie}</span><span className="info-d">vitórias seguidas{mi.maiorVitoria ? ` · maior vitória ${mi.maiorVitoria.texto}` : ''}</span></div>
      </div>

      <ListaConquistas jogo={jogo} />

      <Panteao jogo={jogo} atualizar={atualizar} />

      <ListaMomentos jogo={jogo} />

      <CabSeccao icone="raio" titulo="Rivais" extra={reg ? `região ${reg.de.replace(/^d[oa] /, '')}` : undefined} />
      <div className="tabela-wrap">
        <table className="tabela rivais-tab">
          <thead><tr><th>Clube</th><th>Jogo</th><th>Temperatura</th><th className="num">V</th><th className="num">E</th><th className="num">D</th><th className="num">Golos</th><th>Últimos</th></tr></thead>
          <tbody>
            {rivais.map(({ clube, r }) => {
              const h = confronto(jogo, jogo.clubeId, clube.id)
              const rv = vivos.get(clube.id)
              return (
                <tr key={clube.id} className={r?.tipo === 'classico' ? 'meu' : ''}>
                  <td>
                    <span className="clube-linha"><Emblema clube={clube} tamanho={22} /> {clube.nome} <span className="dica">{nomeDivisao(mundo, clube.divisao)}</span></span>
                    {rv?.motivo && <span className="rival-motivo">Desde {ep(rv.desde ?? 0)}: {rv.motivo}</span>}
                  </td>
                  <td>{r?.nome ?? 'Rivalidade'}</td>
                  <td>{rv ? <Temperatura calor={rv.calor} /> : ''}</td>
                  <td className="num">{h.v}</td><td className="num">{h.e}</td><td className="num">{h.d}</td>
                  <td className="num">{h.gm}-{h.gs}</td>
                  <td>{rv ? <UltimosEncontros r={rv} /> : ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="nota">Os dérbis enchem o estádio e pesam mais na moral e na direção. O clássico é com o rival destacado. A temperatura sobe com jogos apertados, expulsões, eliminatórias, goleadas e transferências entre os dois, e arrefece no verão. V/E/D e golos contam só o campeonato; os últimos jogos incluem a Taça e a Europa.</p>
      {quentes.length > 0 && (
        <>
          <CabSeccao icone="fogo" titulo="A aquecer" extra={quentes.length} />
          <ul className="noticias">
            {quentes.map((t) => (
              <li key={t.clube.id}><Emblema clube={t.clube} tamanho={20} /> <b>{t.clube.nome}</b> <span className="dica">tensão {t.v}/{LIMIAR_RIVAL}</span> · {t.motivo}</li>
            ))}
          </ul>
          <p className="nota">Quando a tensão chega a {LIMIAR_RIVAL}, nasce uma rivalidade nova: esse jogo passa a contar como dérbi.</p>
        </>
      )}

      <PalmaresTorneios jogo={jogo} />

      <CabSeccao icone="trofeu" titulo="Galeria de campeões" />
      {anos.length || taca.length ? (
        <div className="tabela-wrap">
          <table className="tabela">
            <thead><tr><th>Época</th>{NOMES_DIVISAO.map((n) => <th key={n}>{n}</th>)}<th>Taça</th></tr></thead>
            <tbody>
              {[...new Set([...anos, ...taca.map((t) => t.ano)])].sort((a, b) => b - a).map((ano) => {
                const t = taca.find((x) => x.ano === ano)
                return (
                  <tr key={ano}>
                    <td>{ep(ano)}</td>
                    {NOMES_DIVISAO.map((_, d) => {
                      const c = st.campeoes.find((x) => x.ano === ano && x.divisao === d + 1)
                      return <td key={d} className={c?.meu ? 'hi-meu' : ''}>{c ? `${c.nome} (${c.pontos})` : '·'}</td>
                    })}
                    <td className={t && t.vencedorId === jogo.clubeId ? 'hi-meu' : ''}>{t ? mundo.clubes[t.vencedorId]?.nome ?? '?' : '·'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : <Vazio icone="trofeu">Os campeões aparecem aqui no fim de cada época.</Vazio>}

      <CabSeccao icone="grafico" titulo="Recordes" />
      {ORDEM.some((k) => st.recordes[k]) ? (
        <ul className="hi-recordes">
          {ORDEM.filter((k) => st.recordes[k]).map((k) => {
            const r = st.recordes[k]!
            return (
              <li key={k} className="cartao">
                <span className="info-t"><Icone nome="grafico" />{NOME_RECORDE[k]}</span>
                <span className="hi-valor">{r.valor}</span>
                <span className="info-d">{r.texto}</span>
              </li>
            )
          })}
        </ul>
      ) : <Vazio icone="grafico">Ainda sem recordes. Joga umas jornadas.</Vazio>}

      <CabSeccao icone="bola" titulo="Melhores marcadores de sempre" />
      {sempre.length ? (
        <div className="tabela-wrap">
          <table className="tabela">
            <thead><tr><th className="num">#</th><th>Jogador</th><th>Clube</th><th className="num">Épocas</th><th className="num">Golos</th></tr></thead>
            <tbody>
              {sempre.map((m, i) => (
                <tr key={m.id} className={mundo.jogadores[m.id]?.clubeId === jogo.clubeId ? 'meu' : ''}>
                  <td className="num">{i + 1}</td><td>{m.nome}</td><td>{m.clube}</td><td className="num">{m.epocas}</td><td className="num"><b>{m.golos}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Vazio icone="bola">Ainda ninguém marcou.</Vazio>}

      <Lendas jogo={jogo} />

      {st.goleadores.length > 0 && (
        <>
          <CabSeccao icone="bola" titulo="Melhores marcadores por época" />
          <div className="tabela-wrap">
            <table className="tabela">
              <thead><tr><th>Época</th><th>Divisão</th><th>Jogador</th><th>Clube</th><th className="num">Golos</th></tr></thead>
              <tbody>
                {[...st.goleadores].reverse().map((g) => (
                  <tr key={`${g.ano}-${g.divisao}`}><td>{ep(g.ano)}</td><td>{nomeDivisao(mundo, g.divisao)}</td><td>{g.nome}</td><td>{g.clube}</td><td className="num">{g.golos}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

/** Lendas do clube, galeria de lendas do futebol e reformas recentes. */
function Lendas({ jogo }: { jogo: Jogo }) {
  const { mundo } = jogo
  const doClube = lendasDoClube(mundo, jogo.clubeId)
  const idolos = idolosAtivos(mundo, jogo.clubeId, 5)
  const todas = lendas(mundo).slice(0, 15)
  const ref = reformas(mundo).slice(0, 12)
  const meu = mundo.clubes[jogo.clubeId]
  return (
    <>
      <CabSeccao icone="estrela" titulo={`Lendas e ídolos do ${meu.nome}`} />
      {doClube.length || idolos.length ? (
        <div className="tabela-wrap">
          <table className="tabela lendas-lista">
            <thead><tr><th>Jogador</th><th>Pos</th><th>No clube</th><th className="num">Jogos</th><th className="num">Golos</th></tr></thead>
            <tbody>
              {doClube.map(({ lenda: l, jogos, golos }) => (
                <tr key={`l${l.id}`}><td><b>{l.nome}</b> <span className="craque">lenda</span></td><td>{l.posicao}</td><td>{ep(l.de)} a {ep(l.ate)}</td><td className="num">{jogos}</td><td className="num">{golos}</td></tr>
              ))}
              {idolos.map(({ j, jogos, golos }) => (
                <tr key={`a${j.id}`} className="meu"><td>{j.nome} <span className="dica">no plantel</span></td><td>{j.posicao}</td><td>{j.idade} anos</td><td className="num">{jogos}</td><td className="num">{golos}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Vazio icone="estrela">Os jogos e golos de cada jogador contam a partir desta versão. Os ídolos do clube aparecem aqui ao fim da primeira época.</Vazio>}

      <CabSeccao icone="coroa" titulo="Galeria de lendas" extra={todas.length || undefined} />
      {todas.length ? (
        <div className="tabela-wrap">
          <table className="tabela lendas-lista">
            <thead><tr><th>Jogador</th><th>Pos</th><th>Carreira</th><th>Clubes</th><th className="num">Jogos</th><th className="num">Golos</th><th className="num">Auge</th></tr></thead>
            <tbody>
              {todas.map((l) => (
                <tr key={l.id} className={l.clubes.some((c) => c[0] === jogo.clubeId) ? 'meu' : ''}>
                  <td><b>{l.nome}</b>{l.nacionalidade !== 'PT' && <span className="nac">{l.nacionalidade}</span>}</td>
                  <td>{l.posicao}</td>
                  <td>{ep(l.de)} a {ep(l.ate)}</td>
                  <td><span className="nota">{l.clubes.map((c) => mundo.clubes[c[0]]?.sigla ?? c[1]).join(', ')}</span></td>
                  <td className="num">{l.jogos}</td><td className="num">{l.golos}</td><td className="num">{l.pico}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Vazio icone="coroa">Quem acabar uma grande carreira (muitas épocas a titular nas divisões de cima, ou um craque) entra aqui quando se reformar.</Vazio>}

      {ref.length > 0 && (
        <>
          <CabSeccao icone="relogio" titulo="Reformas recentes" />
          <div className="tabela-wrap">
            <table className="tabela">
              <thead><tr><th>Época</th><th>Jogador</th><th>Último clube</th><th className="num">Idade</th><th className="num">Jogos</th><th className="num">Golos</th></tr></thead>
              <tbody>
                {ref.map((r) => (
                  <tr key={`${r.id}-${r.ano}`} className={r.clubeId === jogo.clubeId ? 'meu' : ''}>
                    <td>{ep(r.ano)}</td><td>{r.nome}{r.lenda && <span className="craque">lenda</span>}</td><td>{r.clube}</td>
                    <td className="num">{r.idade}</td><td className="num">{r.jogos}</td><td className="num">{r.golos}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="nota">Os jogos contam desde que o histórico começou a ser registado.</p>
        </>
      )}
    </>
  )
}
