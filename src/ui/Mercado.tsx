import { etiquetaDivisao, nivelDe, nomeDivisao } from '../core/ligas'
import { Carater } from './CarreiraJogador'
import { NotaEpoca, UltimasNotas } from './Nota'
import { jogosComNota, mediaEpoca } from '../core/notas'
import { NIVEL_MAX_ACADEMIA, NOME_NIVEL_ACADEMIA, bonusAcademia, custoAcademia, efeitoAcademia, manutencaoAcademia, melhorarAcademia, nivelAcademia } from '../core/academia'
import { useMemo, useState, type ReactNode } from 'react'
import type { Jogador, Posicao } from '../core/types'
import { euros, eurosFino } from '../core/formato'
import {
  aceitarProposta, estadoMercado, janelaAberta, listaIA, porAVenda, precoPedido,
  recusaDoJogador, recusarProposta, retirarDaVenda, textoJanela, PLANTEL_MAX, type JogoComMercado, type Resultado,
  dispensarJunior, juniores, promoverJunior,
  CLAUSULAS, clausulaDe, type NivelClausula,
  anosMaximos, recusaDoLivre, livres, pedidoLivre,
} from '../core/mercado'
import { Emblema } from './Emblema'
import { cedidosAMim, cedidosPorMim, emprestar, exercerOpcao, MAX_CEDIDOS, pedirEmprestado, precoOpcao, recusaEmprestimo, taxaEmprestimo } from '../core/cedencias'
import { rumoresVisiveis, textoRumor, type JogoComRumores } from '../core/rumores'
import { Forca } from './Plantel'
import { AtributosJogador, ForcaVista, forcaTexto, PontoForte } from './Atributos'
import { conhecimento, DICA_VIES, faixa, forcaParaOrdenar, NOME_VIES, pedirRelatorio, relatoriosRestantes, vejoClaro, viesOlheiro } from '../core/nevoeiro'
import { ATRIBUTOS, NOME_ATRIBUTO, atributo, type Atributo } from '../core/atributos'
import { estimativaPotencial, nivelDe as nivelStaff } from '../core/staff'

function PotencialJunior({ jogo, id }: { jogo: JogoComMercado; id: number }) {
  const j = jogo.mundo.jogadores[id]
  const e = estimativaPotencial(jogo.mundo, jogo.clubeId, j)
  return <>{j.idade} anos · potencial <b className={`pot pot-${e.texto}`}>{e.texto}</b> ({e.min === e.max ? e.min : `${e.min}–${e.max}`}, segundo o olheiro)</>
}
import { salarioDe } from '../core/mundo'
import {
  REVENDAS, aceitarExigencias, anosPreferidos, bloqueio, clausulaParaAgente, contraporProposta, custoImediato, desistir, exigencias,
  exigenciasExtra, feitioDe, negociacaoDe, nomeFeitio, paciencia, proporAoAgente, proporAoClube, type TipoNegociacao,
} from '../core/negociacao'
import { dispensarJogador, efeitoBalneario, indemnizacao, mesesEmFalta, querSair, recusaDispensa } from '../core/rescisao'
import './mercado.css'

/* Ícones do mercado (traço, 24x24, herdam a cor do texto). */
const ICONES = {
  aberto: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.5-2" /></>,
  fechado: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  dinheiro: <><path d="M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11" /><circle cx="16" cy="13.5" r="1.2" /></>,
  plantel: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2.1.7 3.5 2.8 3.5 5.7" /></>,
  fechar: <path d="M6 6l12 12M18 6L6 18" />,
  seta: <path d="M5 12h14M13 6l6 6-6 6" />,
  procurar: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>,
  lista: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.3" /></>,
  livre: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M19 8v6M16 11h6" /></>,
  junior: <path d="M12 21v-9M12 12c0-4 2.5-6.5 7-6.5 0 4.5-2.5 6.5-7 6.5zM12 14c0-3-2-5-6-5 0 3.5 2 5 6 5z" />,
  proposta: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6.5l8.5 6.5 8.5-6.5" /></>,
  vender: <path d="M17.5 6.5a6.5 6.5 0 1 0 0 11M4 10.5h9M4 13.5h9" />,
  emprestimo: <path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5" />,
  contrato: <><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M8.5 13h7M8.5 17h4" /></>,
  rumor: <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 21l1.9-5.6A8.5 8.5 0 1 1 21 11.5z" />,
  noticia: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 8h10M7 12h4M7 16h4M14 12h3v4h-3z" /></>,
  leilao: <path d="M13 4l7 7M10 7l7 7M11.5 5.5l-4 4 7 7 4-4M9 12l-6 6 2 2 6-6" />,
  saida: <path d="M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4M15 16l4-4-4-4M19 12H9" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  empresario: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12.5h18" /></>,
  clube: <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />,
  academia: <><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v5" /></>,
  menos: <path d="M6 12h12" />,
  mais: <path d="M12 6v12M6 12h12" />,
} satisfies Record<string, ReactNode>
type NomeIcone = keyof typeof ICONES
function Ic({ n, className }: { n: NomeIcone; className?: string }) {
  return <svg className={`ic${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{ICONES[n]}</svg>
}
const ICONE_SUB: Record<Sub, NomeIcone> = {
  lista: 'lista', procurar: 'procurar', livres: 'livre', juniores: 'junior', propostas: 'proposta',
  vender: 'vender', emprestimos: 'emprestimo', contratos: 'contrato', rumores: 'rumor', noticias: 'noticia',
}

type Sub = 'lista' | 'procurar' | 'livres' | 'juniores' | 'propostas' | 'vender' | 'emprestimos' | 'contratos' | 'rumores' | 'noticias'
const POS: (Posicao | 'todas')[] = ['todas', 'GR', 'DEF', 'MED', 'AV']
const MAX_LINHAS = 60

/** Número de propostas pendentes, para o separador. */
export function propostasPendentes(jogo: JogoComMercado): number {
  return estadoMercado(jogo).propostas.length
}

export function Mercado({ jogo, atualizar }: { jogo: JogoComMercado; atualizar: (j: JogoComMercado) => void }) {
  const st = estadoMercado(jogo)
  const [sub, setSub] = useState<Sub>(st.propostas.length ? 'propostas' : 'lista')
  const [msg, setMsg] = useState<Resultado | null>(null)
  const meu = jogo.mundo.clubes[jogo.clubeId]
  const aberta = janelaAberta(jogo.epoca)
  const feito = (r: Resultado) => { setMsg(r); atualizar(jogo) }

  return (
    <div className="mercado">
      <div className={`cartao janela ${aberta ? 'aberta' : 'fechada'}`}>
        <span className="janela-ic"><Ic n={aberta ? 'aberto' : 'fechado'} /></span>
        <span className="janela-info">
          <span className="janela-estado">{aberta ? 'Mercado aberto' : 'Mercado fechado'}</span>
          <span className="janela-txt">{textoJanela(jogo.epoca).replace(/^Mercado fechado: /, '').replace(/^./, (c) => c.toUpperCase())}</span>
        </span>
        <span className="janela-kpis">
          <span className="kpi"><Ic n="dinheiro" /><span className="kpi-t">Dinheiro</span><b>{euros(meu.dinheiro)}</b></span>
          <span className={`kpi ${meu.plantel.length >= PLANTEL_MAX ? 'cheio' : ''}`}><Ic n="plantel" /><span className="kpi-t">Plantel</span><b>{meu.plantel.length}/{PLANTEL_MAX}</b></span>
        </span>
      </div>
      <nav className="separadores sub-sep merc-subs" aria-label="Mercado">
        {([['lista', 'À venda', 0], ['procurar', 'Procurar', 0], ['livres', 'Livres', 0], ['juniores', 'Juniores', juniores(jogo).length], ['propostas', 'Propostas', st.propostas.length], ['vender', 'Vender', 0], ['emprestimos', 'Empréstimos', 0], ['contratos', 'Contratos', aAcabar(jogo)], ['rumores', 'Rumores', 0], ['noticias', 'Notícias', 0]] as [Sub, string, number][]).map(([k, t, n]) => (
          <button key={k} className={sub === k ? 'ativo' : ''} aria-current={sub === k ? 'true' : undefined} onClick={() => { setSub(k); setMsg(null) }}>
            <Ic n={ICONE_SUB[k]} />{t}{n > 0 && <span className={`merc-conta ${k === 'propostas' ? 'quente' : ''}`}>{n}</span>}
          </button>
        ))}
      </nav>
      {msg && <p className={`merc-msg ${msg.ok ? 'msg-ok' : 'erro'}`} role="status"><Ic n={msg.ok ? 'check' : 'fechar'} />{msg.texto}</p>}
      {(sub === 'lista' || sub === 'procurar') && <Comprar key={sub} jogo={jogo} soLista={sub === 'lista'} feito={feito} />}
      {sub === 'livres' && <Livres jogo={jogo} feito={feito} />}
      {sub === 'juniores' && <Juniores jogo={jogo} feito={feito} />}
      {sub === 'contratos' && <Contratos jogo={jogo} feito={feito} />}
      {sub === 'propostas' && <Propostas jogo={jogo} feito={feito} />}
      {sub === 'vender' && <Vender jogo={jogo} feito={feito} />}
      {sub === 'emprestimos' && <Emprestimos jogo={jogo} feito={feito} />}
      {sub === 'rumores' && <Rumores jogo={jogo} />}
      {sub === 'noticias' && <Noticias jogo={jogo} />}
    </div>
  )
}

function ClubeCurto({ jogo, id }: { jogo: JogoComMercado; id: number }) {
  const c = jogo.mundo.clubes[id]
  return <span className="clube-linha"><Emblema clube={c} tamanho={18} /> <span className="nm-longo">{c.nome}</span><span className="nm-sigla">{c.sigla}</span> <span className="div-tag">{etiquetaDivisao(jogo.mundo, c.divisao)}</span></span>
}

/** Escolha da posição: controlo segmentado compacto. */
function SegPos({ pos, setPos }: { pos: Posicao | 'todas'; setPos: (p: Posicao | 'todas') => void }) {
  return (
    <div className="seg-pos" role="group" aria-label="Posição">
      {POS.map((p) => <button key={p} className={`botao ${pos === p ? 'ativo' : ''}`} aria-pressed={pos === p} onClick={() => setPos(p)}>{p === 'todas' ? 'Todas' : p}</button>)}
    </div>
  )
}

function Filtros({ divisoes, pos, setPos, div, setDiv, posso, setPosso, nome, setNome, atr, setAtr }: {
  divisoes: { numero: number; nome: string }[]
  pos: Posicao | 'todas'; setPos: (p: Posicao | 'todas') => void; div: number; setDiv: (d: number) => void
  posso: boolean; setPosso: (b: boolean) => void; nome?: string; setNome?: (s: string) => void
  atr: Atributo | null; setAtr: (a: Atributo | null) => void
}) {
  return (
    <div className="filtros">
      <div className="filtros-linha">
        <SegPos pos={pos} setPos={setPos} />
        <select value={div} onChange={(e) => setDiv(Number(e.target.value))} aria-label="Divisão">
          <option value={0}>Todas as divisões</option>
          {divisoes.map((d) => <option key={d.numero} value={d.numero}>{d.nome}</option>)}
        </select>
        <select value={atr ?? ''} onChange={(e) => setAtr((e.target.value || null) as Atributo | null)} aria-label="Ordenar por atributo">
          <option value="">Ordenar por força</option>
          {ATRIBUTOS.map((a) => <option key={a} value={a}>Ordenar por {NOME_ATRIBUTO[a].toLowerCase()}</option>)}
        </select>
        <label className="chk"><input type="checkbox" checked={posso} onChange={(e) => setPosso(e.target.checked)} /> Só o que posso pagar</label>
        {setNome && <span className="procura-caixa"><Ic n="procurar" /><input className="procura" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do jogador" aria-label="Nome do jogador" /></span>}
      </div>
    </div>
  )
}

function Comprar({ jogo, soLista, feito }: { jogo: JogoComMercado; soLista: boolean; feito: (r: Resultado) => void }) {
  const { mundo } = jogo
  const meu = mundo.clubes[jogo.clubeId]
  const [pos, setPos] = useState<Posicao | 'todas'>('todas')
  const [div, setDiv] = useState(0)
  const [posso, setPosso] = useState(true)
  const [nome, setNome] = useState('')
  const [atr, setAtr] = useState<Atributo | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const st = estadoMercado(jogo)

  const linhas = useMemo(() => {
    const base: { j: Jogador; preco: number; leilao?: boolean }[] = soLista
      ? listaIA(jogo).map((a) => ({ j: mundo.jogadores[a.jogadorId], preco: a.preco, leilao: a.leilao }))
      : Object.values(mundo.jogadores).filter((j) => j.clubeId !== jogo.clubeId && j.clubeId !== 0).map((j) => ({ j, preco: precoPedido(jogo, j.id) }))
    const q = nome.trim().toLowerCase()
    return base
      .filter(({ j, preco }) =>
        (pos === 'todas' || j.posicao === pos) &&
        (!div || mundo.clubes[j.clubeId].divisao === div) &&
        (!posso || preco <= meu.dinheiro) &&
        (!q || j.nome.toLowerCase().includes(q)) &&
        !recusaDoJogador(mundo, j, jogo.clubeId))
      .sort((a, b) => (atr ? faixa(jogo, b.j, atributo(b.j, atr), atr).centro - faixa(jogo, a.j, atributo(a.j, atr), atr).centro : 0) || forcaParaOrdenar(jogo, b.j) - forcaParaOrdenar(jogo, a.j) || a.preco - b.preco)
      .slice(0, MAX_LINHAS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jogo, soLista, pos, div, posso, nome, atr, meu.dinheiro, st.lista.length])

  return (
    <>
      <p className="nota">{soLista
        ? 'Jogadores que os clubes querem vender e que aceitam vir para cá. Pelo preço pedido é quase certo; abaixo, arriscas uma recusa (uma tentativa por jornada).'
        : 'Qualquer jogador de outro clube que aceite vir para cá. Quem não está à venda custa bem mais, e o craque ainda mais.'}</p>
      <Filtros divisoes={mundo.divisoes.map((d) => ({ numero: d.numero, nome: nomeDivisao(mundo, d.numero) }))} pos={pos} setPos={setPos} div={div} setDiv={setDiv} posso={posso} setPosso={setPosso} nome={soLista ? undefined : nome} setNome={soLista ? undefined : setNome} atr={atr} setAtr={setAtr} />
      <Corpo painel={sel != null && mundo.jogadores[sel]?.clubeId !== jogo.clubeId && (
        <Negociar key={sel} jogo={jogo} id={sel!} fechar={() => setSel(null)} feito={(r) => { if (r.ok && mundo.jogadores[sel!]?.clubeId === jogo.clubeId) setSel(null); feito(r) }} />
      )}>
      {linhas.length === 0 ? <p className="nota vazio"><Ic n="procurar" />Nenhum jogador com estes filtros.</p> : (
        <div className="tabela-wrap">
          <table className="tabela mercado-tab">
            <thead><tr><th>Pos</th><th>Nome</th><th className="num">Idade</th><th>Força</th><th className="num" title="Nota média da época">Nota</th><th>{atr ? NOME_ATRIBUTO[atr] : 'Forte'}</th><th className="esconde-m">Clube</th><th className="num">Preço</th></tr></thead>
            <tbody>
              {linhas.map(({ j, preco }) => (
                <tr key={j.id} className={`clicavel ${sel === j.id ? 'meu' : ''}`} onClick={() => setSel(j.id)}>
                  <td><span className={`pos pos-${j.posicao}`}>{j.posicao}</span></td>
                  <td><span className="nome-jogador">{j.curto}</span>{j.craque && <span className="craque">craque</span>}</td>
                  <td className="num">{j.idade}</td>
                  <td><ForcaVista jogo={jogo} j={j} /></td>
                  <td className="num"><NotaEpoca epoca={jogo.epoca} id={j.id} /></td>
                  <td>{atr ? <ForcaVista jogo={jogo} j={j} valor={atributo(j, atr)} chave={atr} /> : <PontoForte j={j} jogo={jogo} />}</td>
                  <td className="esconde-m"><ClubeCurto jogo={jogo} id={j.clubeId} /></td>
                  <td className="num preco">{euros(preco)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </Corpo>
    </>
  )
}

/** Lista e painel do jogador escolhido: lado a lado em ecrãs largos, painel por cima nos estreitos. */
function Corpo({ painel, children }: { painel: ReactNode; children: ReactNode }) {
  return (
    <div className={`merc-corpo ${painel ? 'com-painel' : ''}`}>
      <div className="merc-lista">{children}</div>
      {painel ? <aside className="merc-painel" aria-label="Jogador escolhido">{painel}</aside> : null}
    </div>
  )
}

/** Topo do painel de um jogador: posição, nome, força, nota e fechar. */
function TopoJogador({ j, jogo, fechar, extra }: { j: Jogador; jogo: JogoComMercado; fechar: () => void; extra?: ReactNode }) {
  return (
    <div className="neg-topo">
      <span className={`pos pos-${j.posicao}`}>{j.posicao}</span>
      <span className="neg-nome">{j.nome}{j.craque && <span className="craque">craque</span>}</span>
      {extra}
      <ForcaVista jogo={jogo} j={j} />
      <NotaEpoca epoca={jogo.epoca} id={j.id} />
      <button className="botao fantasma fechar" onClick={fechar} aria-label="Fechar" title="Fechar"><Ic n="fechar" /></button>
    </div>
  )
}

/** Passo de ajuste com botões − e +: 5% do valor de referência, arredondado. */
function passo(ref: number) {
  const b = ref * 0.05
  const m = b >= 100_000 ? 10_000 : b >= 10_000 ? 1_000 : b >= 1_000 ? 100 : 50
  return Math.max(m, Math.round(b / m) * m)
}

function Ajuste({ rotulo, valor, setValor, base, dica }: { rotulo: string; valor: number; setValor: (v: number) => void; base: number; dica: string }) {
  const p = passo(base)
  return (
    <div className="ajuste">
      <span className="info-t">{rotulo}</span>
      <span className="ajuste-ctl">
        <button className="botao" aria-label={`Baixar ${rotulo}`} onClick={() => setValor(Math.max(p, valor - p))}><Ic n="menos" /></button>
        <b>{eurosFino(valor)}</b>
        <button className="botao" aria-label={`Subir ${rotulo}`} onClick={() => setValor(valor + p)}><Ic n="mais" /></button>
      </span>
      <span className="info-d">{dica}</span>
    </div>
  )
}

/** Escolha da cláusula de rescisão ao assinar ou renovar. */
function EscolhaClausula({ nivel, mudar }: { nivel: NivelClausula; mudar: (n: NivelClausula) => void }) {
  const dica: Record<NivelClausula, string> = {
    baixa: 'salário -8%, mas outros clubes podem levá-lo sem negociar',
    normal: 'equilíbrio',
    alta: 'protege o jogador, mas ele pede +10% de salário',
  }
  return (
    <div className="clausula-escolha">
      <span className="info-t">Cláusula de rescisão</span>
      <div className="grupo-botoes">
        {(Object.keys(CLAUSULAS) as NivelClausula[]).map((n) => (
          <button key={n} className={`botao ${nivel === n ? 'ativo' : ''}`} onClick={() => mudar(n)}>{CLAUSULAS[n].nome}</button>
        ))}
      </div>
      <span className="info-d">{dica[nivel]}</span>
    </div>
  )
}


/** O que o olheiro sabe deste jogador e o botão para o mandar observar (o meu plantel vê-se sempre claro). */
function OlheiroJogador({ jogo, j, feito }: { jogo: JogoComMercado; j: Jogador; feito: (r: Resultado) => void }) {
  if (vejoClaro(jogo, j)) return null
  const k = conhecimento(jogo, j)
  if (k >= 0.95) return <p className="nota olheiro-jog">O olheiro conhece-o bem: os números são certos.</p>
  const resta = relatoriosRestantes(jogo)
  const vies = viesOlheiro(jogo)
  const temOlheiro = nivelStaff(jogo.mundo.clubes[jogo.clubeId], 'olheiro') > 0
  return (
    <div className="olheiro-jog" data-testid="olheiro-jogador">
      <p className="nota">
        Conhecimento <b>{Math.round(k * 100)}%</b> · {temOlheiro ? <>olheiro <b title={DICA_VIES[vies]}>{NOME_VIES[vies]}</b></> : 'sem olheiro: só palpites'}
      </p>
      <button className="botao" disabled={resta <= 0} onClick={() => feito(pedirRelatorio(jogo, j.id))}>
        <Ic n="procurar" />Mandar observar ({resta} {resta === 1 ? 'relatório' : 'relatórios'} esta jornada)
      </button>
    </div>
  )
}

function Negociar({ jogo, id, fechar, feito }: { jogo: JogoComMercado; id: number; fechar: () => void; feito: (r: Resultado) => void }) {
  const { mundo } = jogo
  const j = mundo.jogadores[id]
  const pedido = precoPedido(jogo, id)
  const [oferta, setOferta] = useState(pedido)
  const [revenda, setRevenda] = useState(0)
  const clausula = clausulaDe(j)
  const recusa = recusaDoJogador(mundo, j, jogo.clubeId)
  const neg = negociacaoDe(jogo, id)
  const aberta = janelaAberta(jogo.epoca)
  const de = mundo.clubes[j.clubeId]
  const fechada = neg?.fase !== 'agente' && (neg?.fase === 'rompida' || (neg?.jornadaClube === jogo.epoca.jornada && (neg.pacClube ?? 1) <= 0))
  return (
    <div className="cartao negociar" data-testid="negociar">
      <TopoJogador j={j} jogo={jogo} fechar={fechar} />
      <p className="nota neg-clube"><ClubeCurto jogo={jogo} id={j.clubeId} /></p>
      <Factos itens={[['Idade', `${j.idade} anos`], ['Valor', euros(j.valor)], ['Salário', `${euros(j.salario)}/mês`], ['Contrato', `${j.contrato} ${j.contrato === 1 ? 'ano' : 'anos'}`]]} />
      <FormaEpoca jogo={jogo} id={j.id} />
      <AtributosJogador j={j} jogo={jogo} />
      <OlheiroJogador jogo={jogo} j={j} feito={feito} />
      {recusa ? <p className="erro">{recusa}</p> : neg?.fase === 'agente' ? (
        <>
          <Passos fase={2} />
          <p className="neg-acordo" data-testid="acordo-clube">
            <Ic n="check" /><span><b>Clube</b> · {neg.viaClausula ? 'cláusula paga' : `acordo com o ${de.nome}`}: <b>{euros(neg.valor ?? 0)}</b>{neg.revenda ? ` + ${neg.revenda}% de uma futura venda` : ''}. Vale até ao fim da próxima jornada.</span>
          </p>
          <ConversaEmpresario jogo={jogo} j={j} tipo="compra" feito={feito} />
        </>
      ) : (
        <>
          <Passos fase={1} />
          <h4 className="neg-fase"><Ic n="clube" />Negociar com o {de.nome}</h4>
          <div className="neg-ajustes">
            <Ajuste rotulo="Oferta ao clube" valor={oferta} setValor={setOferta} base={pedido} dica={`Pedem ${euros(pedido)}`} />
            <div className="clausula-escolha">
              <span className="info-t">Revenda (parte de uma futura venda)</span>
              <div className="grupo-botoes">
                {REVENDAS.map((r) => <button key={r} className={`botao ${revenda === r ? 'ativo' : ''}`} onClick={() => setRevenda(r)}>{r ? `${r}%` : 'Sem'}</button>)}
              </div>
              <span className="info-d">{revenda ? 'o clube aceita menos agora, mas recebe parte quando o venderes' : 'pagas tudo agora'}</span>
            </div>
          </div>
          {neg?.historico.length ? <Conversa linhas={neg.historico} /> : null}
          <div className="grupo-botoes">
            <button className="botao principal" disabled={!aberta || fechada} data-testid="oferta-clube" onClick={() => feito(proporAoClube(jogo, id, oferta, revenda))}>
              {!aberta ? 'Mercado fechado' : fechada ? 'Fecharam a porta nesta jornada' : 'Fazer oferta'}
            </button>
            {neg?.contraClube && aberta && !fechada && (
              <button className="botao principal" onClick={() => { setOferta(neg.contraClube!); feito(proporAoClube(jogo, id, neg.contraClube!, revenda)) }}>
                Aceitar contraproposta ({euros(neg.contraClube)})
              </button>
            )}
            <button className="botao secundario" disabled={!aberta || neg?.fase === 'rompida'} onClick={() => feito(clausulaParaAgente(jogo, id))}>
              Pagar cláusula ({euros(clausula)})
            </button>
          </div>
          <p className="nota">Depois de acertar com o clube, falta o empresário: salário, anos, cláusula, prémio e comissão.</p>
          <PedirEmprestado jogo={jogo} j={j} feito={feito} />
        </>
      )}
    </div>
  )
}

/** Passos da compra: 1 clube, 2 empresário. */
function Passos({ fase }: { fase: 1 | 2 }) {
  return (
    <ol className="neg-passos" aria-label={`Passo ${fase} de 2`}>
      <li className={fase > 1 ? 'feito' : 'atual'}><span className="neg-num">{fase > 1 ? <Ic n="check" /> : 1}</span>Clube</li>
      <li className={fase === 2 ? 'atual' : ''}><span className="neg-num">2</span>Empresário</li>
    </ol>
  )
}

/** Pequena grelha de factos (rótulo em cima, valor em baixo). */
function Factos({ itens }: { itens: [string, ReactNode][] }) {
  return (
    <dl className="factos">
      {itens.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}
    </dl>
  )
}

function Conversa({ linhas }: { linhas: { quem: string; texto: string }[] }) {
  const nome: Record<string, string> = { eu: 'Tu', clube: 'Clube', agente: 'Empresário', jogador: 'Jogador' }
  return (
    <ul className="neg-conversa" data-testid="conversa">
      {linhas.slice(-6).map((l, k) => <li key={k} className={`neg-${l.quem}`}><b>{nome[l.quem]}:</b> {l.texto}</li>)}
    </ul>
  )
}

/** Conversa com o empresário: salário, anos, cláusula, prémio e comissão. Serve para comprar, assinar livres e renovar. */
function ConversaEmpresario({ jogo, j, tipo, feito }: { jogo: JogoComMercado; j: Jogador; tipo: TipoNegociacao; feito: (r: Resultado) => void }) {
  const [anos, setAnosE] = useState(Math.min(anosPreferidos(j), anosMaximos(j)))
  const [nivel, setNivelE] = useState<NivelClausula>('normal')
  const pede = exigencias(jogo, j, tipo, anos, nivel)
  const [salario, setSalario] = useState(pede.salario)
  const [premio, setPremio] = useState(pede.premio)
  const [comissao, setComissao] = useState(pede.comissao)
  const neg = negociacaoDe(jogo, j.id)
  const pac = paciencia(jogo, j, tipo)
  const extra = exigenciasExtra(jogo, j, tipo).motivos
  const b = bloqueio(jogo, j, tipo)
  const termos = { salario, anos, nivel, premio, comissao }
  const repor = (a: number, n: NivelClausula) => { const p = exigencias(jogo, j, tipo, a, n); setSalario(p.salario); setPremio(p.premio); setComissao(p.comissao) }
  const pref = anosPreferidos(j)
  return (
    <div className="empresario" data-testid="empresario">
      <h4 className="neg-fase"><Ic n="empresario" />Negociar com o empresário</h4>
      <p className="nota">
        Empresário {nomeFeitio(feitioDe(j))} · paciência <span className="paciencia" role="img" aria-label={`paciência ${pac.agora} de ${pac.max}`}>{Array.from({ length: Math.max(pac.max, pac.agora) }, (_, k) => <span key={k} className={k < pac.agora ? 'on' : ''} />)}</span>
        {' '}· {j.curto} prefere {pref} {pref === 1 ? 'ano' : 'anos'} de contrato
      </p>
      {extra.map((m) => <p key={m} className="nota exige">{m}</p>)}
      <p className="neg-pede" data-testid="pede"><span className="info-t">Pede</span> <b>{eurosFino(pede.salario)}</b>/mês · {pede.anos} {pede.anos === 1 ? 'ano' : 'anos'} · cláusula {CLAUSULAS[nivel].nome.toLowerCase()}{pede.premio ? <> · prémio <b>{eurosFino(pede.premio)}</b></> : null} · comissão <b>{eurosFino(pede.comissao)}</b></p>
      {b ? <p className="erro">{b}</p> : (
        <>
          <div className="neg-ajustes">
            <Ajuste rotulo="Salário por mês" valor={salario} setValor={setSalario} base={pede.salario} dica={`Pede ${eurosFino(pede.salario)}`} />
            <Ajuste rotulo="Prémio de assinatura" valor={premio} setValor={(v) => setPremio(Math.max(0, v))} base={Math.max(pede.salario, pede.premio)} dica="pago já; deixa baixar o salário" />
            <Ajuste rotulo="Comissão do empresário" valor={comissao} setValor={setComissao} base={pede.comissao} dica={`Pede ${eurosFino(pede.comissao)}`} />
          </div>
          <div className="clausula-escolha">
            <span className="info-t">Anos de contrato</span>
            <div className="grupo-botoes">
              {Array.from({ length: anosMaximos(j) }, (_, k) => k + 1).map((a) => (
                <button key={a} className={`botao ${anos === a ? 'ativo' : ''}`} onClick={() => { setAnosE(a); repor(a, nivel) }}>{a} {a === 1 ? 'ano' : 'anos'}</button>
              ))}
            </div>
            <span className="info-d">cada ano longe do que ele prefere encarece o salário</span>
          </div>
          <EscolhaClausula nivel={nivel} mudar={(n) => { setNivelE(n); repor(anos, n) }} />
          {neg && neg.tipo === tipo && neg.fase !== 'clube' && neg.historico.length > (tipo === 'compra' ? 2 : 0) ? <Conversa linhas={neg.historico} /> : null}
          <p className="neg-total"><span className="info-t">Pagas agora</span><b>{eurosFino(custoImediato(jogo, j, termos))}</b><span className="info-d">{tipo === 'compra' ? 'transferência, prémio e comissão' : 'prémio e comissão'}</span></p>
          <div className="grupo-botoes">
            <button className="botao principal" data-testid="propor-empresario" onClick={() => feito(proporAoAgente(jogo, j.id, tipo, termos))}>Propor</button>
            <button className="botao secundario" data-testid="aceitar-exigencias" onClick={() => feito(aceitarExigencias(jogo, j.id, tipo, anos, nivel))}>Aceitar o que pede</button>
            {neg && <button className="botao fantasma" onClick={() => { desistir(jogo, j.id); feito({ ok: true, texto: `Desististe de ${j.curto}.` }) }}>Desistir</button>}
          </div>
        </>
      )}
    </div>
  )
}

function Propostas({ jogo, feito }: { jogo: JogoComMercado; feito: (r: Resultado) => void }) {
  const st = estadoMercado(jogo)
  if (!st.propostas.length) {
    return <p className="nota">Sem propostas. Os clubes fazem ofertas durante as janelas, sobretudo pelos jogadores que pões à venda. Uma proposta vale até à jornada seguinte.</p>
  }
  return (
    <div className="propostas">
      {st.propostas.map((p) => <CartaoProposta key={p.id} jogo={jogo} id={p.id} feito={feito} />)}
    </div>
  )
}

function CartaoProposta({ jogo, id, feito }: { jogo: JogoComMercado; id: number; feito: (r: Resultado) => void }) {
  const { mundo } = jogo
  const p = estadoMercado(jogo).propostas.find((x) => x.id === id)!
  const j = mundo.jogadores[p.jogadorId]
  const c = mundo.clubes[p.clubeId]
  const [pedir, setPedir] = useState(Math.round(p.valor * 1.15))
  return (
    <div className="cartao proposta" data-testid="proposta">
      <div className="prop-txt">
        <Emblema clube={c} tamanho={32} />
        <span className="prop-quem">
          <b>{c.nome}</b> <span className="div-tag">{etiquetaDivisao(mundo, c.divisao)}</span>
          <span className="prop-por">quer <span className={`pos pos-${j.posicao}`}>{j.posicao}</span> <b>{j.curto}</b> · força {j.forca} · valor {euros(j.valor)}{p.espontanea && <span className="etiqueta-esp">não estava à venda</span>}</span>
        </span>
        <span className="prop-valor"><span className="info-t">Oferece</span><b>{euros(p.valor)}</b></span>
      </div>
      <div className="grupo-botoes">
        <button className="botao principal" onClick={() => feito(aceitarProposta(jogo, p.id))}>Aceitar</button>
        <button className="botao" onClick={() => { recusarProposta(jogo, p.id); feito({ ok: true, texto: `Recusaste a proposta do ${c.nome}.` }) }}>Recusar</button>
      </div>
      <div className="contrapor">
        <Ajuste rotulo="Contrapropor" valor={pedir} setValor={setPedir} base={p.valor} dica="pedir mais: podem subir, aceitar ou desistir" />
        <button className="botao" data-testid="contrapor" onClick={() => feito(contraporProposta(jogo, p.id, pedir))}>Pedir {euros(pedir)}</button>
      </div>
    </div>
  )
}

function Vender({ jogo, feito }: { jogo: JogoComMercado; feito: (r: Resultado) => void }) {
  const { mundo } = jogo
  const st = estadoMercado(jogo)
  const [sel, setSel] = useState<number | null>(null)
  const anuncios = new Map(st.lista.filter((a) => a.meu).map((a) => [a.jogadorId, a]))
  const plantel = mundo.clubes[jogo.clubeId].plantel.map((id) => mundo.jogadores[id])
    .sort((a, b) => ['GR', 'DEF', 'MED', 'AV'].indexOf(a.posicao) - ['GR', 'DEF', 'MED', 'AV'].indexOf(b.posicao) || b.forca - a.forca)
  return (
    <>
      <p className="nota">Põe jogadores à venda para receber propostas, ou em leilão: na jornada seguinte (com a janela aberta) vai para quem der mais, se alguém chegar ao preço base.</p>
      <Corpo painel={sel != null && mundo.jogadores[sel]?.clubeId === jogo.clubeId && (
        <Anunciar key={sel} jogo={jogo} id={sel!} fechar={() => setSel(null)} feito={(r) => { setSel(null); feito(r) }} />
      )}>
      <div className="tabela-wrap">
        <table className="tabela mercado-tab">
          <thead><tr><th>Pos</th><th>Nome</th><th className="num">Idade</th><th>Força</th><th className="num" title="Nota média da época">Nota</th><th className="num">Valor</th><th>Estado</th></tr></thead>
          <tbody>
            {plantel.map((j) => {
              const a = anuncios.get(j.id)
              return (
                <tr key={j.id} className={`clicavel ${sel === j.id ? 'meu' : ''}`} onClick={() => setSel(j.id)}>
                  <td><span className={`pos pos-${j.posicao}`}>{j.posicao}</span></td>
                  <td><span className="nome-jogador">{j.curto}</span>{j.craque && <span className="craque">craque</span>}</td>
                  <td className="num">{j.idade}</td>
                  <td><Forca valor={j.forca} /></td>
                  <td className="num"><NotaEpoca epoca={jogo.epoca} id={j.id} /></td>
                  <td className="num">{euros(j.valor)}</td>
                  <td>{a ? <span className={`estado-venda ${a.leilao ? 'leilao' : ''}`}><Ic n={a.leilao ? 'leilao' : 'lista'} />{a.leilao ? 'Leilão' : 'À venda'} · {euros(a.preco)}</span> : ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      </Corpo>
    </>
  )
}

function Anunciar({ jogo, id, fechar, feito }: { jogo: JogoComMercado; id: number; fechar: () => void; feito: (r: Resultado) => void }) {
  const j = jogo.mundo.jogadores[id]
  const a = estadoMercado(jogo).lista.find((x) => x.jogadorId === id && x.meu)
  const [preco, setPreco] = useState(a?.preco ?? j.valor)
  return (
    <div className="cartao negociar">
      <TopoJogador j={j} jogo={jogo} fechar={fechar} />
      <Factos itens={[['Idade', `${j.idade} anos`], ['Valor', euros(j.valor)], ['Salário', `${euros(j.salario)}/mês`], ['Contrato', `${j.contrato} ${j.contrato === 1 ? 'ano' : 'anos'}`]]} />
      <FormaEpoca jogo={jogo} id={j.id} />
      <AtributosJogador j={j} jogo={jogo} />
      <h4 className="neg-fase"><Ic n="vender" />Vender</h4>
      <div className="neg-ajustes">
        <Ajuste rotulo="Preço" valor={preco} setValor={setPreco} base={j.valor} dica="pedido à venda, ou base do leilão" />
      </div>
      <div className="grupo-botoes">
        <button className="botao principal" onClick={() => feito(porAVenda(jogo, id, preco, false))}>Pôr à venda</button>
        <button className="botao" onClick={() => feito(porAVenda(jogo, id, preco, true))}>Leilão</button>
        {a && <button className="botao" onClick={() => { retirarDaVenda(jogo, id); feito({ ok: true, texto: `${j.curto} saiu da lista de vendas.` }) }}>Retirar</button>}
      </div>
      {j.cedido ? <p className="nota">{j.curto} está emprestado ao teu clube: volta ao dono no fim da época.</p> : (
        <>
          <h4 className="neg-fase"><Ic n="emprestimo" />Emprestar</h4>
          <p className="nota">Emprestar até ao fim da época: joga a titular noutro clube (que lhe paga o salário) e volta no verão. Com opção de compra, o outro clube pode ficar com ele por {euros(precoOpcao(j))}.</p>
          <div className="grupo-botoes">
            <button className="botao" disabled={!janelaAberta(jogo.epoca)} data-testid="emprestar" onClick={() => feito(emprestar(jogo, id, false))}>Emprestar</button>
            <button className="botao" disabled={!janelaAberta(jogo.epoca)} onClick={() => feito(emprestar(jogo, id, true))}>Emprestar com opção de compra</button>
          </div>
          <Dispensar jogo={jogo} id={id} feito={feito} />
        </>
      )}
    </div>
  )
}

/** Rescindir contrato: para quem não se vende nem se empresta. Pede confirmação antes de pagar. */
function Dispensar({ jogo, id, feito }: { jogo: JogoComMercado; id: number; feito: (r: Resultado) => void }) {
  const [confirmar, setConfirmar] = useState(false)
  const j = jogo.mundo.jogadores[id]
  if (!j || j.clubeId !== jogo.clubeId) return null
  const custo = indemnizacao(jogo, j)
  const efeito = efeitoBalneario(jogo, j)
  const recusa = recusaDispensa(jogo, j)
  const meses = Math.round(mesesEmFalta(jogo, j))
  return (
    <div className="dispensar" data-testid="dispensar">
      <h4 className="neg-fase"><Ic n="saida" />Dispensar</h4>
      <p className="nota">
        Dispensar (rescindir o contrato): {j.curto} sai já e fica livre. Pagas <b>{euros(custo)}</b> de indemnização
        ({querSair(jogo, j) ? 'ele quer sair, por isso aceita menos' : 'metade dos salários em falta'}: faltam cerca de {meses} {meses === 1 ? 'mês' : 'meses'} de contrato).
        {' '}{efeito.equipa < 0 ? <span className="erro-txt">{efeito.motivo} Moral do plantel {efeito.equipa}.</span> : efeito.motivo}
      </p>
      {recusa && <p className="erro">{recusa}</p>}
      {!confirmar ? (
        <div className="grupo-botoes">
          <button className="botao" disabled={!!recusa} data-testid="dispensar-btn" onClick={() => setConfirmar(true)}>Dispensar</button>
        </div>
      ) : (
        <div className="grupo-botoes">
          <button className="botao perigo" data-testid="dispensar-confirmar" onClick={() => { setConfirmar(false); feito(dispensarJogador(jogo, id)) }}>Confirmar rescisão ({euros(custo)})</button>
          <button className="botao" onClick={() => setConfirmar(false)}>Cancelar</button>
        </div>
      )}
    </div>
  )
}

function Noticias({ jogo }: { jogo: JogoComMercado }) {
  const { mundo } = jogo
  const st = estadoMercado(jogo)
  const lista = [...st.noticias].reverse()
  if (!lista.length) return <p className="nota">Ainda não houve transferências nesta época.</p>
  return (
    <ul className="noticias">
      {lista.map((n, i) => {
        const j = mundo.jogadores[n.jogadorId]
        const minha = n.deId === jogo.clubeId || n.paraId === jogo.clubeId
        if (n.tipo === 'saiu') {
          return <li key={i} className={minha ? 'minha' : ''}><span className="jor">J{n.jornada}</span> <span className={`pos pos-${j?.posicao}`}>{j?.posicao}</span> <b>{j?.curto}</b> ({j ? forcaTexto(jogo, j) : ''}) acabou contrato com <ClubeCurto jogo={jogo} id={n.deId} /> e ficou livre</li>
        }
        if (n.tipo === 'dispensado') {
          return <li key={i} className={minha ? 'minha' : ''}><span className="jor">J{n.jornada}</span> <span className={`pos pos-${j?.posicao}`}>{j?.posicao}</span> <b>{j?.curto}</b> ({j ? forcaTexto(jogo, j) : ''}) rescindiu com <ClubeCurto jogo={jogo} id={n.deId} /> e ficou livre · indemnização {euros(n.valor)}</li>
        }
        if (n.tipo === 'livre') {
          return <li key={i} className={minha ? 'minha' : ''}><span className="jor">J{n.jornada}</span> <span className={`pos pos-${j?.posicao}`}>{j?.posicao}</span> <b>{j?.curto}</b> ({j ? forcaTexto(jogo, j) : ''}) assinou pelo <ClubeCurto jogo={jogo} id={n.paraId} /> a custo zero</li>
        }
        if (n.tipo === 'reformou') {
          return <li key={i} className={minha ? 'minha' : ''}><span className="jor">J{n.jornada}</span> <b>{j?.curto}</b> ({j?.idade} anos) terminou a carreira no <ClubeCurto jogo={jogo} id={n.deId} /></li>
        }
        if (n.tipo === 'emprestimo') {
          return <li key={i} className={minha ? 'minha' : ''}><span className="jor">J{n.jornada}</span> <span className={`pos pos-${j?.posicao}`}>{j?.posicao}</span> <b>{j?.curto}</b> ({j ? forcaTexto(jogo, j) : ''}) emprestado: <ClubeCurto jogo={jogo} id={n.deId} /> <Ic n="seta" className="seta" /> <ClubeCurto jogo={jogo} id={n.paraId} />{n.valor ? ` · taxa ${euros(n.valor)}` : ''}</li>
        }
        if (n.tipo === 'regressou') {
          return <li key={i} className={minha ? 'minha' : ''}><span className="jor">J{n.jornada}</span> <b>{j?.curto}</b> voltou do empréstimo no <ClubeCurto jogo={jogo} id={n.deId} /> para o <ClubeCurto jogo={jogo} id={n.paraId} /></li>
        }
        if (n.tipo === 'opcao') {
          return <li key={i} className={minha ? 'minha' : ''}><span className="jor">J{n.jornada}</span> <b>{j?.curto}</b> fica no <ClubeCurto jogo={jogo} id={n.paraId} />: opção de compra exercida ({euros(n.valor)} ao <ClubeCurto jogo={jogo} id={n.deId} />)</li>
        }
        if (n.tipo === 'renovou') {
          return <li key={i} className="minha"><span className="jor">J{n.jornada}</span> <b>{j?.curto}</b> renovou por 1 ano: sem ele o plantel ficava curto.</li>
        }
        if (n.deId === n.paraId) {
          return <li key={i} className="minha"><span className="jor">J{n.jornada}</span> Leilão de <b>{j?.curto}</b> sem lances suficientes: continua no plantel.</li>
        }
        return (
          <li key={i} className={minha ? 'minha' : ''}>
            <span className="jor">J{n.jornada}</span> <span className={`pos pos-${j?.posicao}`}>{j?.posicao}</span> <b>{j?.curto}</b> ({j ? forcaTexto(jogo, j) : ''})
            {' '}<ClubeCurto jogo={jogo} id={n.deId} /> <Ic n="seta" className="seta" /> <ClubeCurto jogo={jogo} id={n.paraId} /> · <b>{euros(n.valor)}</b>{n.leilao ? ' em leilão' : ''}{n.tipo === 'clausula' ? ' (cláusula de rescisão paga)' : ''}
          </li>
        )
      })}
    </ul>
  )
}

/** Quantos jogadores meus acabam contrato no fim desta época. */
function aAcabar(jogo: JogoComMercado): number {
  return jogo.mundo.clubes[jogo.clubeId].plantel.filter((id) => jogo.mundo.jogadores[id].contrato <= 1).length
}

function Contratos({ jogo, feito }: { jogo: JogoComMercado; feito: (r: Resultado) => void }) {
  const { mundo } = jogo
  const [sel, setSel] = useState<number | null>(null)
  const plantel = mundo.clubes[jogo.clubeId].plantel.map((id) => mundo.jogadores[id]).sort((a, b) => a.contrato - b.contrato || b.forca - a.forca)
  const j = sel != null ? mundo.jogadores[sel] : null
  return (
    <>
      <p className="nota">Quem chega ao fim do contrato sai a custo zero no fim da época. Renova a tempo os que queres manter (é possível com 2 anos ou menos de contrato). A moral conta: quem está contente pede menos.</p>
      <Corpo painel={j && j.clubeId === jogo.clubeId && (
        <div className="cartao negociar">
          <TopoJogador j={j} jogo={jogo} fechar={() => setSel(null)} />
          <Factos itens={[['Idade', `${j.idade} anos`], ['Salário', `${euros(j.salario)}/mês`], ['Contrato', `${j.contrato} ${j.contrato === 1 ? 'ano' : 'anos'}`]]} />
          <AtributosJogador j={j} jogo={jogo} />
          {j.contrato > 2 ? <p className="nota">Ainda é cedo para renovar.</p> : (
            <ConversaEmpresario key={j.id} jogo={jogo} j={j} tipo="renovar" feito={(r) => { if (r.ok) setSel(null); feito(r) }} />
          )}
          {!j.cedido && <Dispensar jogo={jogo} id={j.id} feito={(r) => { if (r.ok) setSel(null); feito(r) }} />}
        </div>
      )}>
      <div className="tabela-wrap">
        <table className="tabela mercado-tab">
          <thead><tr><th>Pos</th><th>Nome</th><th className="num">Idade</th><th>Força</th><th>Forte</th><th className="num esconde-m">Salário</th><th className="num">Contrato</th></tr></thead>
          <tbody>
            {plantel.map((x) => (
              <tr key={x.id} className={`clicavel ${sel === x.id ? 'meu' : ''}`} onClick={() => setSel(x.id)}>
                <td><span className={`pos pos-${x.posicao}`}>{x.posicao}</span></td>
                <td><span className="nome-jogador">{x.curto}</span>{x.craque && <span className="craque">craque</span>}</td>
                <td className="num">{x.idade}</td>
                <td><Forca valor={x.forca} /></td>
                <td><PontoForte j={x} /></td>
                <td className="num esconde-m">{euros(x.salario)}</td>
                <td className={`num ${x.contrato <= 1 ? 'acaba' : ''}`}>{x.contrato <= 1 ? 'acaba' : `${x.contrato} anos`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </Corpo>
    </>
  )
}

function Livres({ jogo, feito }: { jogo: JogoComMercado; feito: (r: Resultado) => void }) {
  const { mundo } = jogo
  const [pos, setPos] = useState<Posicao | 'todas'>('todas')
  const [sel, setSel] = useState<number | null>(null)
  const lista = livres(jogo).filter((j) => pos === 'todas' || j.posicao === pos).sort((a, b) => forcaParaOrdenar(jogo, b) - forcaParaOrdenar(jogo, a)).slice(0, MAX_LINHAS)
  const j = sel != null ? mundo.jogadores[sel] : null
  return (
    <>
      <p className="nota">Jogadores sem clube, que acabaram contrato. Não pagas transferência, só o salário e um prémio de assinatura de dois meses.</p>
      <div className="filtros"><div className="filtros-linha"><SegPos pos={pos} setPos={setPos} /></div></div>
      <Corpo painel={j && j.clubeId === 0 && <AssinarLivre key={j.id} jogo={jogo} j={j} fechar={() => setSel(null)} feito={(r) => { if (r.ok) setSel(null); feito(r) }} />}>
      {lista.length === 0 ? <p className="nota vazio">Não há jogadores livres{pos !== 'todas' ? ' nesta posição' : ''}. Aparecem no início de cada época.</p> : (
        <div className="tabela-wrap">
          <table className="tabela mercado-tab">
            <thead><tr><th>Pos</th><th>Nome</th><th className="num">Idade</th><th>Força</th><th>Forte</th><th className="num">Pede</th></tr></thead>
            <tbody>
              {lista.map((x) => (
                <tr key={x.id} className={`clicavel ${sel === x.id ? 'meu' : ''}`} onClick={() => setSel(x.id)}>
                  <td><span className={`pos pos-${x.posicao}`}>{x.posicao}</span></td>
                  <td><span className="nome-jogador">{x.curto}</span>{recusaDoLivre(mundo, x, jogo.clubeId, jogo.epoca.jornada) && <span className="nac" title="Acha que vale mais do que este clube">não vem</span>}</td>
                  <td className="num">{x.idade}</td>
                  <td><ForcaVista jogo={jogo} j={x} /></td>
                  <td><PontoForte j={x} /></td>
                  <td className="num preco">{euros(pedidoLivre(mundo, x, jogo.clubeId))}/mês</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </Corpo>
    </>
  )
}

function AssinarLivre({ jogo, j, fechar, feito }: { jogo: JogoComMercado; j: Jogador; fechar: () => void; feito: (r: Resultado) => void }) {
  return (
    <div className="cartao negociar">
      <TopoJogador j={j} jogo={jogo} fechar={fechar} />
      <Factos itens={[['Idade', `${j.idade} anos`], ['Situação', 'livre'], ['Ganhava', `${euros(j.salario)}/mês`], ['Transferência', 'sem custo']]} />
      <AtributosJogador j={j} jogo={jogo} />
      <OlheiroJogador jogo={jogo} j={j} feito={feito} />
      <ConversaEmpresario jogo={jogo} j={j} tipo="livre" feito={feito} />
    </div>
  )
}

function Juniores({ jogo, feito }: { jogo: JogoComMercado; feito: (r: Resultado) => void }) {
  const lista = juniores(jogo)
  const div = nivelDe(jogo.mundo.clubes[jogo.clubeId])
  return (
    <>
      <Academia jogo={jogo} feito={feito} />
      <p className="nota">Todos os anos a formação do clube dá {lista.length || 'alguns'} juniores. Promove-os ao plantel (contrato de 3 anos) ou dispensa-os. Os que ficarem sem decisão saem livres quando fechar a janela de verão. O potencial é a opinião dos treinadores da formação, não uma certeza.</p>
      {lista.length === 0 ? <p className="nota">Não há juniores à espera. A próxima fornada chega no início da próxima época.</p> : (
        <div className="juniores-grelha">
          {lista.map((j) => (
            <div key={j.id} className="cartao proposta junior">
              <div className="neg-topo">
                <span className={`pos pos-${j.posicao}`}>{j.posicao}</span>
                <span className="neg-nome">{j.nome}</span>
                <Carater j={j} />
                <Forca valor={j.forca} />
              </div>
              <p className="nota"><PotencialJunior jogo={jogo} id={j.id} /> · ganharia {euros(salarioDe(j.forca, div))}/mês</p>
              <AtributosJogador j={j} jogo={jogo} />
              <div className="grupo-botoes">
                <button className="botao principal" onClick={() => feito(promoverJunior(jogo, j.id))}>Promover</button>
                <button className="botao" onClick={() => feito(dispensarJunior(jogo, j.id))}>Dispensar</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function Academia({ jogo, feito }: { jogo: JogoComMercado; feito: (r: Resultado) => void }) {
  const c = jogo.mundo.clubes[jogo.clubeId]
  const n = nivelAcademia(c)
  const b = bonusAcademia(c)
  const ef = efeitoAcademia(c)
  const custo = n < NIVEL_MAX_ACADEMIA ? custoAcademia(c, n + 1) : 0
  const manutDepois = n < NIVEL_MAX_ACADEMIA ? manutencaoAcademia({ ...c, academia: n + 1 } as typeof c) : 0
  return (
    <div className="cartao academia">
      <div className="neg-topo"><Ic n="academia" className="ic-tit" /><span className="neg-nome">Academia: {NOME_NIVEL_ACADEMIA[n]} (nível {n} de {NIVEL_MAX_ACADEMIA})</span></div>
      <div className="academia-nivel" aria-hidden="true">{Array.from({ length: NIVEL_MAX_ACADEMIA }, (_, k) => <span key={k} className={k < n ? 'on' : ''} />)}</div>
      <p className="nota">
        {b > 0
          ? `Acima do normal para um clube desta dimensão: juniores com cerca de +${Math.round(ef.forca)} de força e +${Math.round(ef.potencial)} de potencial, mais pérolas e mais profissionais${ef.extra ? ', e um júnior a mais por época' : ''}. Manutenção: ${euros(manutencaoAcademia(c))} por jornada.`
          : 'O normal para um clube desta dimensão. Investir dá juniores mais fortes, com mais teto e mais pérolas; a partir de dois níveis acima do normal sai um júnior a mais por época.'}
      </p>
      {n < NIVEL_MAX_ACADEMIA ? (
        <div className="academia-acao">
          <button className="botao principal" disabled={c.dinheiro < custo} onClick={() => feito(melhorarAcademia(c))}>Melhorar para nível {n + 1} · {euros(custo)}</button>
          <span className="nota">depois custa {euros(manutDepois)} por jornada</span>
        </div>
      ) : <p className="nota">Nível máximo.</p>}
    </div>
  )
}

/** Forma da época na negociação: média, jogos com nota e últimas notas. */
function FormaEpoca({ jogo, id }: { jogo: JogoComMercado; id: number }) {
  const n = mediaEpoca(jogo.epoca, id)
  if (n == null) return <p className="nota">Ainda sem notas esta época.</p>
  const k = jogosComNota(jogo.epoca, id)
  return <p className="nota">Nota média da época {n.toFixed(1).replace('.', ',')} em {k} {k === 1 ? 'jogo' : 'jogos'} · últimas: <UltimasNotas epoca={jogo.epoca} id={id} /></p>
}

function PedirEmprestado({ jogo, j, feito }: { jogo: JogoComMercado; j: Jogador; feito: (r: Resultado) => void }) {
  const recusa = recusaEmprestimo(jogo, j)
  const aberta = janelaAberta(jogo.epoca)
  return (
    <div className="pedir-emprestado">
      <p className="nota">
        Empréstimo até ao fim da época: pagas {euros(taxaEmprestimo(j))} ao clube e o salário dele; com opção de compra podes ficar com ele por {euros(precoOpcao(j))} a qualquer altura.
        {recusa && <> <span className="erro-txt">{recusa}</span></>}
      </p>
      <div className="grupo-botoes">
        <button className="botao" disabled={!aberta || !!recusa} data-testid="pedir-emprestado" onClick={() => feito(pedirEmprestado(jogo, j.id, false))}>Pedir emprestado</button>
        <button className="botao" disabled={!aberta || !!recusa} onClick={() => feito(pedirEmprestado(jogo, j.id, true))}>Com opção de compra</button>
      </div>
    </div>
  )
}

function Emprestimos({ jogo, feito }: { jogo: JogoComMercado; feito: (r: Resultado) => void }) {
  const dentro = cedidosAMim(jogo)
  const fora = cedidosPorMim(jogo)
  return (
    <div className="emprestimos">
      <p className="nota">Pede emprestado um jogador que não joga noutro clube (no Procurar ou À venda, ao abrir o jogador), ou empresta um dos teus em Vender. Os empréstimos acabam no fim da época. Máximo de {MAX_CEDIDOS} emprestados ao teu clube.</p>
      <h3 className="sub-tit"><Ic n="emprestimo" />Emprestados ao teu clube ({dentro.length}/{MAX_CEDIDOS})</h3>
      {!dentro.length ? <p className="nota">Nenhum.</p> : (
        <ul className="lista-emp">
          {dentro.map((j) => (
            <li key={j.id} className="cartao">
              <span><span className={`pos pos-${j.posicao}`}>{j.posicao}</span> <b>{j.curto}</b> ({j.forca}) · do <ClubeCurto jogo={jogo} id={j.cedido!.deId} /> · {euros(j.salario)}/mês</span>
              {j.cedido!.opcao !== undefined
                ? <button className="botao principal" onClick={() => feito(exercerOpcao(jogo, j.id))}>Exercer opção ({euros(j.cedido!.opcao)})</button>
                : <span className="dica">sem opção de compra</span>}
            </li>
          ))}
        </ul>
      )}
      <h3 className="sub-tit"><Ic n="saida" />Teus jogadores emprestados ({fora.length})</h3>
      {!fora.length ? <p className="nota">Nenhum.</p> : (
        <ul className="lista-emp">
          {fora.map((j) => (
            <li key={j.id} className="cartao">
              <span><span className={`pos pos-${j.posicao}`}>{j.posicao}</span> <b>{j.curto}</b> ({j.forca}) · no <ClubeCurto jogo={jogo} id={j.clubeId} /></span>
              <span className="dica">{j.cedido!.opcao !== undefined ? `opção de compra: ${euros(j.cedido!.opcao)}` : 'volta no fim da época'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Rumores({ jogo }: { jogo: JogoComMercado }) {
  const lista = rumoresVisiveis(jogo as JogoComRumores)
  if (!lista.length) return <p className="nota">Ainda não há rumores nesta época. Os jornais falam mais perto das janelas de mercado.</p>
  return (
    <>
      <p className="nota">O que se diz nos jornais. Alguns rumores são verdade e acabam em transferência (ou numa proposta pelos teus jogadores); outros ficam em nada.</p>
      <ul className="noticias rumores" data-testid="rumores">
        {lista.map((r) => {
          const t = textoRumor(jogo.mundo, r)
          return (
            <li key={r.id} className={`rumor-${r.tipo} ${r.meu ? 'minha' : ''}`}>
              <span className="jor">J{r.jornada}</span> <b>{t.titulo}</b>
              <span className="rumor-txt">{t.texto}</span>
            </li>
          )
        })}
      </ul>
    </>
  )
}
