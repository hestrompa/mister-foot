// Atributos do jogador: barras (fichas de mercado, contratos, plantel) e o ponto forte (tabelas).
import type { Jogador } from '../core/types'
import { ATRIBUTOS, DICA_ATRIBUTO, NOME_ATRIBUTO, PESOS, SIGLA_ATRIBUTO, atributosDe, pontosFortes, type Atributo } from '../core/atributos'
import { corForca, Forca } from './Plantel'
import type { Jogo } from '../core/types'
import { faixa, textoFaixa, type Faixa } from '../core/nevoeiro'
import { IconeEq } from './IconesEquipa'
import './atributos.css'

/** Atributos que se mostram: os de campo para os de campo, os de baliza para os guarda-redes. */
export function atributosVisiveis(j: Jogador): Atributo[] {
  return j.posicao === 'GR' ? ['gr', 'vel', 'pas', 'fis'] : ATRIBUTOS.filter((a) => a !== 'gr')
}

/**
 * Barras dos atributos. Com `jogo`, um jogador de outro clube aparece como o olheiro o vê
 * (intervalo em vez de número, ver nevoeiro.ts); o meu plantel vê-se sempre claro.
 */
export function AtributosJogador({ j, jogo }: { j: Jogador; jogo?: Jogo }) {
  const at = atributosDe(j)
  const vistas = atributosVisiveis(j).map((a) => [a, jogo ? faixa(jogo, j, at[a], a) : { min: at[a], max: at[a], centro: at[a], exato: true }] as [Atributo, Faixa])
  // Pontos fortes: os que o olheiro vê mais altos (não os verdadeiros).
  const forte = vistas.slice().sort((x, y) => y[1].centro - x[1].centro)[0]?.[0]
  const fortes = new Set(jogo ? [forte] : pontosFortes(j, 1))
  const nevoeiro = vistas.some(([, f]) => !f.exato)
  return (
    <div className={`atributos ${nevoeiro ? 'atr-nevoeiro' : ''}`} aria-label="Atributos">
      {vistas.map(([a, f]) => {
        const conta = (PESOS[j.posicao][a] ?? 0) > 0
        const c = corForca(f.centro)
        return (
          <div key={a} className={`atr ${conta ? '' : 'atr-fora'} ${fortes.has(a) ? 'atr-forte' : ''}`} title={`${DICA_ATRIBUTO[a]}${conta ? '' : ' Pouco conta na posição dele.'}${f.exato ? '' : ' Estimativa do olheiro.'}`}>
            <span className="atr-nome">{fortes.has(a) && <IconeEq n="estrela" className="atr-estrela" titulo="Ponto forte" />}{NOME_ATRIBUTO[a]}</span>
            <span className="atr-barra">
              {f.exato
                ? <span style={{ width: `${f.min}%`, background: c }} />
                : <><span style={{ width: `${f.min}%`, background: c }} /><span className="atr-incerto" style={{ left: `${f.min}%`, width: `${f.max - f.min}%`, background: c }} /></>}
            </span>
            <span className="atr-num" style={{ color: c }}>{textoFaixa(f)}</span>
          </div>
        )
      })}
      {nevoeiro && <p className="atr-nota">Intervalos: o que o teu olheiro estima. Fica mais certo com jogos contra ele e relatórios.</p>}
    </div>
  )
}

/** Força como o meu clube a vê: certa para o meu plantel, intervalo do olheiro para os outros. */
export function ForcaVista({ jogo, j, valor, chave = 'forca' }: { jogo: Jogo; j: Jogador; valor?: number; chave?: string }) {
  const f = faixa(jogo, j, valor ?? j.forca, chave)
  if (f.exato) return <Forca valor={f.min} />
  const c = corForca(f.centro)
  return (
    <span className="forca forca-faixa" title="Estimativa do olheiro">
      <span className="forca-num" style={{ color: c }}>{textoFaixa(f)}</span>
      <span className="forca-barra"><span style={{ marginLeft: `${f.min}%`, width: `${f.max - f.min}%`, background: c }} /></span>
    </span>
  )
}

/** Texto curto da força vista (para frases: "(62–70)"). */
export function forcaTexto(jogo: Jogo, j: Jogador): string {
  return textoFaixa(faixa(jogo, j, j.forca))
}

/** O ponto forte do jogador, curto (ex.: "REM 81"). */
export function PontoForte({ j, jogo }: { j: Jogador; jogo?: Jogo }) {
  const at = atributosDe(j)
  if (jogo) {
    const vs = atributosVisiveis(j).map((a) => [a, faixa(jogo, j, at[a], a)] as [Atributo, Faixa]).sort((x, y) => y[1].centro - x[1].centro)
    const [a, f] = vs[0]
    return <span className="ponto-forte" title={`Ponto forte: ${NOME_ATRIBUTO[a].toLowerCase()}${f.exato ? '' : ' (estimativa do olheiro)'}`}>{SIGLA_ATRIBUTO[a]} {textoFaixa(f)}</span>
  }
  const [a] = pontosFortes(j, 1)
  return <span className="ponto-forte" title={`Ponto forte: ${NOME_ATRIBUTO[a].toLowerCase()}`}>{SIGLA_ATRIBUTO[a]} {at[a]}</span>
}
