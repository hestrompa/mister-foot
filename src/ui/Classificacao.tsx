// Classificação e Divisões (Competições): resumo da minha posição, tabela com zonas e lista de clubes por força.
import type { ReactNode } from 'react'
import type { Jogo } from '../core/types'
import { tabela } from '../core/epoca'
import { forcaClube } from '../core/mundo'
import { euros, lugares } from '../core/formato'
import { temAbaixo, temAcima } from '../core/ligas'
import { Emblema } from './Emblema'
import { Forca } from './Plantel'
import { TabelaLiga } from './comum'
import { Icone } from './IconesProvas'
import './classificacao.css'

function Numero({ t, v, d, tom = '' }: { t: string; v: ReactNode; d?: ReactNode; tom?: string }) {
  return (
    <div className={`cl-num ${tom}`}>
      <span className="cl-num-t">{t}</span>
      <span className="cl-num-v">{v}</span>
      {d && <span className="cl-num-d">{d}</span>}
    </div>
  )
}

/** Separador Classificação: seletor de divisão (vem do App), resumo e tabela. */
export function ClassificacaoSep({ jogo, div, seletor }: { jogo: Jogo; div: number; seletor: ReactNode }) {
  const { mundo, clubeId } = jogo
  const linhas = tabela(mundo, jogo.epoca, div)
  const acima = temAcima(mundo, div), abaixo = temAbaixo(mundo, div)
  const i = linhas.findIndex((l) => l.clubeId === clubeId)
  const lider = linhas[0]
  const n = linhas.length
  let resumo: ReactNode = null
  if (i >= 0) {
    const eu = linhas[i]
    const zona = i < 3 && acima ? 'sobe' : i >= n - 3 && abaixo ? 'desce' : i === 0 && !acima ? 'sobe' : ''
    const alvo = acima ? linhas[2] : linhas[0]
    const segura = abaixo ? linhas[n - 4] : undefined
    const dif = (a: number) => (a > 0 ? `+${a}` : String(a))
    resumo = (
      <div className="cl-resumo">
        <Numero t="Posição" v={<>{i + 1}.º<span className="cl-de"> de {n}</span></>} tom={zona} d={zona === 'sobe' ? (acima ? 'zona de subida' : 'na liderança') : zona === 'desce' ? 'zona de descida' : 'meio da tabela'} />
        <Numero t="Pontos" v={eu.pts} d={`${eu.v}V ${eu.e}E ${eu.d}D`} />
        <Numero t={acima ? 'Para a subida' : 'Para o 1.º'} v={i <= (acima ? 2 : 0) ? <Icone nome="certo" titulo="lá dentro" /> : dif(eu.pts - alvo.pts)} d={i <= (acima ? 2 : 0) ? 'lá dentro' : 'pontos'} />
        {segura && <Numero t="Sobre a descida" v={i >= n - 3 ? <Icone nome="errado" titulo="lá dentro" /> : dif(eu.pts - linhas[n - 3].pts)} d={i >= n - 3 ? `a ${segura.pts - eu.pts} da salvação` : 'pontos'} />}
        <Numero t="Golos" v={`${eu.gm}-${eu.gs}`} d={`diferença ${dif(eu.gm - eu.gs)}`} tom="esconde-m" />
      </div>
    )
  } else if (lider && lider.j > 0) {
    const c = mundo.clubes[lider.clubeId]
    resumo = (
      <div className="cl-resumo">
        <Numero t="Líder" v={<span className="cl-lider"><Emblema clube={c} tamanho={22} /> {c.nome}</span>} d={`${lider.pts} pontos em ${lider.j} jogos`} tom="sobe" />
      </div>
    )
  }
  return (
    <div className="cl-ecra">
      <div className="cl-seletor">{seletor}</div>
      {resumo}
      <TabelaLiga mundo={mundo} linhas={linhas} divisao={div} meuId={clubeId} />
      <ul className="cl-legenda" aria-label="Legenda">
        <li><span className="cl-chip sobe" />{acima ? 'Subida' : 'Campeão'}</li>
        {abaixo && <li><span className="cl-chip desce" />Descida</li>}
        <li><span className="cl-chip meu" />O teu clube</li>
        <li className="esconde-m"><span className="forma-p forma-V">V</span><span className="forma-p forma-E">E</span><span className="forma-p forma-D">D</span> últimos 5 jogos</li>
      </ul>
    </div>
  )
}

/** Separador Divisões: os clubes da divisão pela força do onze; tocar abre o plantel. */
export function DivisoesSep({ jogo, div, seletor, ver }: { jogo: Jogo; div: number; seletor: ReactNode; ver: (id: number) => void }) {
  const { mundo, clubeId } = jogo
  const clubes = mundo.divisoes[div - 1].clubes.map((id) => mundo.clubes[id]).map((c) => ({ c, f: forcaClube(mundo, c.id) })).sort((a, b) => b.f - a.f)
  const media = Math.round(clubes.reduce((s, x) => s + x.f, 0) / Math.max(1, clubes.length))
  return (
    <div className="cl-ecra">
      <div className="cl-seletor">{seletor}</div>
      <div className="cl-resumo">
        <Numero t="Clubes" v={clubes.length} />
        <Numero t="Força média" v={media} d="do onze" />
        {clubes[0] && <Numero t="Mais forte" v={<span className="cl-lider"><Emblema clube={clubes[0].c} tamanho={22} /> {clubes[0].c.sigla}</span>} d={`força ${clubes[0].f}`} />}
        <Numero t="Mais rico" v={euros(Math.max(...clubes.map((x) => x.c.dinheiro)))} d={clubes.reduce((a, x) => (x.c.dinheiro > a.c.dinheiro ? x : a), clubes[0]).c.nome} />
      </div>
      <p className="nota">Clubes ordenados pela força do onze. Toca num clube para ver o plantel.</p>
      <div className="tabela-wrap">
        <table className="tabela cl-divisao">
          <thead><tr><th className="num">#</th><th>Clube</th><th>Força</th><th className="num esconde-m">Estádio</th><th className="num">Dinheiro</th></tr></thead>
          <tbody>
            {clubes.map(({ c, f }, i) => (
              <tr key={c.id} className={`clicavel ${c.id === clubeId ? 'meu' : ''}`} onClick={() => ver(c.id)}>
                <td className="num cl-pos">{i + 1}</td>
                <td><span className="clube-linha"><Emblema clube={c} tamanho={22} /> {c.nome}</span></td>
                <td><Forca valor={f} /></td>
                <td className="num esconde-m">{lugares(c.estadio.lugares)}</td>
                <td className="num">{euros(c.dinheiro)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
