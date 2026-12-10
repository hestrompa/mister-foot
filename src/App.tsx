import { useEffect, useRef, useState } from 'react'
import { forcaClube, gerarMundo } from './core/mundo'
import { divisoesDoPais, nivelDivisao, nomeDivisao, PAISES, PAISES_ESTRANGEIROS, paisDivisao, paisesDoMundo } from './core/ligas'
import { salariosPorJornada } from './core/financas'
import { ObrasBanco } from './ui/ObrasBanco'
import { AbrirCopia, descarregarCopia } from './ui/CopiaSeguranca'
import { AvisoConquistas } from './ui/Conquistas'
import { PainelMetas, ResumoGanhos } from './ui/Metas'
import { avancarMetas, estadoMetas, nivelMister } from './core/metas'
import { Novidades } from './ui/Novidades'
import { PreEpoca } from './ui/PreEpoca'
import { verificarConquistas } from './core/conquistas'
import { avancarInvestidores } from './core/investidores'
import { avancarPremiosJogo } from './core/premios-jogo'
import { avancarTreinadorMes, JORNADAS_MES } from './core/treinador-mes'
import { AvisoInvestidor, AvisoTesouraria } from './ui/InicioEpoca'
import { euros, lugares } from './core/formato'
import type { Jogo, Mundo } from './core/types'
import type { Escalacao } from './core/partida'
import { anunciarReformas } from './core/carreira-noticias'
import { epocaTerminada, fecharEpoca, indisponiveisDe, tabela } from './core/epoca'
import { escalarAuto } from './core/motor'
import { manterPlano } from './core/plano'
import { avancarRumores, textoRumor } from './core/rumores'
import { avancarRivais } from './core/rivalidade-viva'
import { apagar, carregar, gravar, gravarEmBreve, prepararEpoca } from './jogo/gravar'
import { espacoLivre, trocarPara } from './jogo/espacos'
import { aplicarDificuldade, DIFICULDADES, type Dificuldade } from './core/dificuldade'
import { Espacos } from './ui/Espacos'
import { Instalar } from './ui/Instalar'
import { Logotipo } from './ui/Marca'
import { Icone } from './ui/icones'
import './ui/inicio.css'
import { linguaAtual, mudarLingua, type Lingua } from './ui/lingua'
import { Emblema } from './ui/Emblema'
import { Dicas } from './ui/Dicas'
import { Forca, Plantel } from './ui/Plantel'
import { PreJogo } from './ui/PreJogo'
import { AoVivo } from './ui/AoVivo'
import { Calendario } from './ui/Calendario'
import { FimEpoca, type DadosFimEpoca } from './ui/FimEpoca'
import { TabelaLiga } from './ui/comum'
import { Mercado, propostasPendentes } from './ui/Mercado'
import { avancarMercado, chamarJunioresUrgencia } from './core/mercado'
import { avancarTaca, indisponiveisTaca, meuJogoPendente, registarCampeao, type JogoComTaca } from './core/taca'
import { Staff } from './ui/Staff'
import { ESPERA, descobertas, descobertasNovas } from './core/olheiro'
import { AoVivoTaca, TacaSeparador, avisoTaca } from './ui/Taca'
import { avancarEuropa, indisponiveisEuropa, meuJogoEuropa, mundoEuropa, qualificarEuropa, type JogoComEuropa } from './core/europa'
import { AoVivoEuropa, EuropaSeparador, avisoEuropa } from './ui/Europa'

import { avancarDirecao } from './core/direcao'
import { avancarBalneario } from './core/balneario-acoes'
import { avancarSelecao } from './core/selecao'
import { avancarTorneio, jogarTorneio } from './core/torneios'
import { Balneario, conflitosPendentes } from './ui/Balneario'
import { registarFichas } from './core/fichas'
import { avancarImprensa, noticiaExtra, noticiasPorLer } from './core/imprensa'
import { AvisoRival, ConferenciaCartao, GalaCartao, Noticias, PainelAdeptos } from './ui/Imprensa'
import { avancarGala, avancarGalaFinal, noticiasGala } from './core/gala'
import { Historia } from './ui/Historia'
import { EventoCartao } from './ui/Eventos'
import { avancarEventos } from './core/eventos'
import { avancarPanteao } from './core/panteao'
import { avancarDesafios } from './core/desafios'
import { ofertasValidas as ofertasValidasDe } from './core/direcao'
import { EditarClube } from './ui/EditarClube'
import { Navegacao, type Seccao } from './ui/Navegacao'
import { AvisoDirecao, Carreira, Despedido, despedido, ofertasPendentes } from './ui/Carreira'

type Ecra = 'inicio' | 'escolher' | 'jogo'
const SECCAO_DE: Record<Separador, Seccao> = {
  jogo: 'jogo', calendario: 'jogo', plantel: 'equipa', balneario: 'equipa', staff: 'equipa', mercado: 'equipa',
  classificacao: 'competicoes', divisoes: 'competicoes', taca: 'competicoes', europa: 'competicoes',
  clube: 'clube', carreira: 'mister', noticias: 'mister', historia: 'mister',
}
const PRIMEIRO: Record<Seccao, Separador> = { jogo: 'jogo', equipa: 'plantel', competicoes: 'classificacao', clube: 'clube', mister: 'carreira' }
type Separador = 'jogo' | 'plantel' | 'balneario' | 'staff' | 'mercado' | 'taca' | 'europa' | 'classificacao' | 'calendario' | 'clube' | 'carreira' | 'divisoes' | 'noticias' | 'historia'

export default function App() {
  const [jogo, setJogo] = useState<Jogo | null>(() => carregar())
  const [mundoNovo, setMundoNovo] = useState<{ mundo: Mundo; treinador: string; dificuldade: Dificuldade } | null>(null)
  const [ecra, setEcra] = useState<Ecra>(() => (jogo ? 'jogo' : 'inicio'))
  const atualizar = (j: Jogo) => { gravarEmBreve(j); setJogo({ ...j }) }

  if (ecra === 'inicio' || (ecra === 'jogo' && !jogo)) {
    return (
      <Inicio
        temJogo={!!jogo}
        continuar={() => setEcra('jogo')}
        copia={jogo ? () => descarregarCopia(jogo) : undefined}
        aberto={() => { const j = carregar(); setJogo(j); if (j) setEcra('jogo') }}
        mudou={() => setJogo(carregar())}
        novo={(treinador, semente, estrangeiros, dificuldade) => {
          setJogo(null)
          setMundoNovo({ mundo: gerarMundo(semente, { estrangeiros }), treinador, dificuldade })
          setEcra('escolher')
        }}
      />
    )
  }
  if (ecra === 'escolher' && mundoNovo) {
    return (
      <EscolherClube
        mundo={mundoNovo.mundo}
        voltar={() => setEcra('inicio')}
        escolher={(clubeId) => {
          const base = { mundo: mundoNovo.mundo, treinador: mundoNovo.treinador, clubeId, criado: new Date().toISOString(), dificuldade: mundoNovo.dificuldade } as Jogo
          aplicarDificuldade(base)
          const j = prepararEpoca(base)
          gravar(j)
          setJogo(j)
          setMundoNovo(null)
          setEcra('jogo')
        }}
      />
    )
  }
  return <Principal jogo={jogo!} atualizar={atualizar} sair={() => setEcra('inicio')} />
}

function Rodape() {
  return <footer className="rodape">Mister-foot · {__VERSAO__} · clubes e jogadores fictícios</footer>
}

function Inicio({ temJogo, continuar, novo, copia, aberto, mudou }: { temJogo: boolean; continuar: () => void; novo: (t: string, s: number, estrangeiros: string[], dificuldade: Dificuldade) => void; copia?: () => void; aberto: () => void; mudou: () => void }) {
  const livre = temJogo ? espacoLivre() : 0
  const [erro, setErro] = useState('')
  const [treinador, setTreinador] = useState('')
  const [semente, setSemente] = useState('')
  const [dificuldade, setDificuldade] = useState<Dificuldade>('normal')
  const [estrangeiros, setEstrangeiros] = useState(true)
  const [paises, setPaises] = useState<string[]>([...PAISES_ESTRANGEIROS])
  return (
    <div className="ecra inicio">
      <header className="logo inicio-hero">
        <h1><Logotipo grande /></h1>
        <p className="lema">Só mais uma jornada.</p>
        <div className="linguas" role="group" aria-label="Idioma / Language">
          {([['pt', 'Português'], ['en', 'English (beta)']] as [Lingua, string][]).map(([l, t]) => (
            <button key={l} type="button" className={`botao fantasma ${linguaAtual() === l ? 'ativo' : ''}`} aria-pressed={linguaAtual() === l}
              onClick={() => { if (linguaAtual() !== l) mudarLingua(l) }}>{t}</button>
          ))}
        </div>
        {temJogo && (
          <button className="botao principal grande inicio-continuar" onClick={continuar}><Icone nome="jogar" />Continuar carreira</button>
        )}
      </header>
      <form
        className="cartao novo-jogo"
        onSubmit={async (e) => {
          e.preventDefault()
          if (temJogo && livre) {
            const msg = await trocarPara(livre)
            if (msg) { setErro(msg); return }
          } else if (temJogo && !confirm('Os 3 espaços estão ocupados: começar um jogo novo apaga a carreira atual. Continuar?')) return
          apagar()
          const s = semente.trim() ? Number(semente.replace(/\D/g, '')) || 1 : Math.floor(Math.random() * 1e9)
          novo(treinador.trim() || 'Mister', s, estrangeiros ? paises : [], dificuldade)
        }}
      >
        <h2><Icone nome="novo" />Novo jogo</h2>
        <label>
          O teu nome
          <input value={treinador} onChange={(e) => setTreinador(e.target.value)} placeholder="Mister" maxLength={30} />
        </label>
        <label>
          Semente do mundo <span className="dica">(opcional: o mesmo número gera o mesmo mundo)</span>
          <input value={semente} onChange={(e) => setSemente(e.target.value)} inputMode="numeric" placeholder="aleatória" maxLength={10} />
        </label>
        <fieldset className="dificuldade" aria-label="Dificuldade">
          <legend>Dificuldade</legend>
          <div className="dif-opcoes">
            {DIFICULDADES.map((d) => (
              <label key={d.id} className={`dif ${dificuldade === d.id ? 'ativo' : ''}`}>
                <input type="radio" name="dificuldade" value={d.id} checked={dificuldade === d.id} onChange={() => setDificuldade(d.id)} />
                {d.nome}
              </label>
            ))}
          </div>
          <span className="dica">{DIFICULDADES.find((d) => d.id === dificuldade)!.texto}</span>
        </fieldset>
        <label className="chk">
          <input type="checkbox" checked={estrangeiros} onChange={(e) => setEstrangeiros(e.target.checked)} data-testid="estrangeiros" />
          Campeonatos estrangeiros <span className="dica">(2 divisões cada, com subidas e descidas; podes treinar lá e receber convites. Mais países tornam cada jornada um pouco mais lenta)</span>
        </label>
        {estrangeiros && (
          <div className="paises-novo" role="group" aria-label="Países">
            {PAISES_ESTRANGEIROS.map((p) => (
              <label key={p} className="chk">
                <input type="checkbox" data-testid={`pais-${p}`} checked={paises.includes(p)}
                  onChange={(e) => setPaises((ps) => e.target.checked ? PAISES_ESTRANGEIROS.filter((x) => x === p || ps.includes(x)) : ps.filter((x) => x !== p))} />
                <Bandeira pais={p} /> {PAISES[p].nome}
              </label>
            ))}
          </div>
        )}
        {temJogo && <p className="dica">{livre ? `A carreira atual fica guardada no espaço ${livre}.` : 'Os 3 espaços estão ocupados: o jogo novo substitui a carreira atual.'}</p>}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="botao principal" type="submit"><Icone nome="novo" />Gerar mundo</button>
      </form>
      <div className="inicio-lado">
      <Espacos aberto={aberto} mudou={mudou} />
      <Instalar />
      <div className="cartao copia-seguranca">
        <h2><Icone nome="descarregar" />Cópia de segurança</h2>
        <p className="dica">As carreiras ficam gravadas neste browser. Guarda uma cópia da carreira em uso num ficheiro para a passar para outro aparelho ou não a perder se limpares o browser. Abrir uma cópia põe-na num espaço livre.</p>
        <div className="copia-botoes">
          {copia && <button type="button" className="botao" onClick={copia}><Icone nome="descarregar" />Guardar cópia num ficheiro</button>}
          <AbrirCopia temJogo={temJogo} livre={livre} aberto={aberto} />
        </div>
      </div>
      <Novidades />
      </div>
      <Rodape />
    </div>
  )
}

function EscolherClube({ mundo, escolher, voltar }: { mundo: Mundo; escolher: (id: number) => void; voltar: () => void }) {
  const [div, setDiv] = useState(4)
  const [sel, setSel] = useState<number | null>(null)
  const d = mundo.divisoes[div - 1]
  const clubes = d.clubes.map((id) => mundo.clubes[id]).sort((a, b) => forcaClube(mundo, b.id) - forcaClube(mundo, a.id))
  return (
    <div className="ecra escolher">
      <header className="topo escolher-topo">
        <button className="botao fantasma" onClick={voltar}><Icone nome="voltar" />Voltar</button>
        <h2>Escolhe o teu clube</h2>
        <Logotipo />
      </header>
      <p className="nota">Começar na 4.ª Divisão e subir até ao topo é a forma clássica de jogar. Podes começar onde quiseres{paisesDoMundo(mundo).length > 1 ? `, também lá fora: ${paisesDoMundo(mundo).filter((p) => p !== 'PT').map((p) => PAISES[p]?.nome ?? p).join(', ')} (a Taça Nacional é só em Portugal)` : ''}.</p>
      <Divisoes mundo={mundo} div={div} setDiv={(n) => { setDiv(n); setSel(null) }} />
      <div className="grelha-clubes">
        {clubes.map((c) => (
          <button key={c.id} className={`cartao clube ${sel === c.id ? 'sel' : ''}`} onClick={() => setSel(c.id)}>
            <Emblema clube={c} />
            <span className="clube-info">
              <span className="clube-nome">{c.nome}</span>
              <span className="clube-det">{lugares(c.estadio.lugares)} lugares · {euros(c.dinheiro)}</span>
            </span>
            <Forca valor={forcaClube(mundo, c.id)} />
          </button>
        ))}
      </div>
      {sel && (
        <div className="barra-acao">
          <span>{mundo.clubes[sel].nome}</span>
          <button className="botao principal" onClick={() => escolher(sel)}><Icone nome="assinar" />Assinar contrato</button>
        </div>
      )}
      <Rodape />
    </div>
  )
}

function Divisoes({ mundo, div, setDiv }: { mundo: Mundo; div: number; setDiv: (n: number) => void }) {
  const paises = paisesDoMundo(mundo)
  const pais = paisDivisao(mundo.divisoes[div - 1])
  return (
    <>
      {paises.length > 1 && (
        <nav className="separadores paises" aria-label="Países">
          {paises.map((p) => (
            <button key={p} className={pais === p ? 'ativo' : ''} onClick={() => {
              if (p === pais) return
              const ds = divisoesDoPais(mundo, p)
              const nivel = nivelDivisao(mundo.divisoes[div - 1])
              setDiv((ds.find((d) => nivelDivisao(d) === nivel) ?? ds[0]).numero)
            }}><Bandeira pais={p} /> {PAISES[p]?.nome ?? p}</button>
          ))}
        </nav>
      )}
      <nav className="separadores" aria-label="Divisões">
        {divisoesDoPais(mundo, pais).map((d) => (
          <button key={d.numero} className={div === d.numero ? 'ativo' : ''} onClick={() => setDiv(d.numero)}>{d.nome}</button>
        ))}
      </nav>
    </>
  )
}

function Bandeira({ pais }: { pais: string }) {
  const c = PAISES[pais]?.cores ?? ['#888', '#ccc']
  return <span className="bandeira" aria-hidden="true" style={{ background: `linear-gradient(90deg, ${c[0]} 50%, ${c[1]} 50%)` }} />
}

function Principal({ jogo, sair, atualizar }: { jogo: Jogo; sair: () => void; atualizar: (j: Jogo) => void }) {
  const { mundo } = jogo
  const meu = mundo.clubes[jogo.clubeId]
  const [sep, setSep] = useState<Separador>('jogo')
  const [div, setDiv] = useState(meu.divisao)
  const [verClube, setVerClube] = useState<number | null>(null)
  const [editar, setEditar] = useState<number | null>(null)
  const ultimoSep = useRef<Partial<Record<Seccao, Separador>>>({})
  const irPara = (k: Separador) => { ultimoSep.current[SECCAO_DE[k]] = k; setSep(k); setVerClube(null); setEditar(null) }
  const [aoVivo, setAoVivo] = useState<string | null>(null)
  const [tacaVivo, setTacaVivo] = useState<string | null>(null)
  const pendTaca = meuJogoPendente(jogo as JogoComTaca)
  const [euVivo, setEuVivo] = useState<string | null>(null)
  const pendEu = pendTaca ? null : meuJogoEuropa(jogo as JogoComEuropa)
  const [fim, setFim] = useState<DadosFimEpoca | null>(null)

  // Menos de 11 disponíveis para o próximo jogo: sobem juniores de urgência (o jogo nunca fica preso).
  useEffect(() => {
    if (aoVivo || tacaVivo || euVivo || fim || epocaTerminada(jogo.epoca)) return
    const ind = pendTaca ? indisponiveisTaca(jogo as JogoComTaca, jogo.clubeId)
      : pendEu ? indisponiveisEuropa(jogo as JogoComEuropa, jogo.clubeId)
      : indisponiveisDe(mundo, jogo.epoca, jogo.clubeId)
    const nomes = chamarJunioresUrgencia(jogo, ind)
    if (!nomes.length) return
    noticiaExtra(jogo, 'meu', nomes.length > 1 ? `${nomes.length} juniores chamados de urgência` : 'Júnior chamado de urgência',
      `Com tantas baixas não havia onze para o próximo jogo. ${nomes.join(', ')} ${nomes.length > 1 ? 'sobem' : 'sobe'} ao plantel principal com contrato de 1 ano.`)
    atualizar({ ...jogo, escalacao: { ...escalarAuto(mundo, jogo.clubeId, ind, jogo.escalacao.formacao), postura: jogo.escalacao.postura } })
  })

  const mudarEscalacao = (e: Escalacao) => atualizar({ ...jogo, escalacao: e })
  // Depois de um acontecimento (ex.: castigo interno), quem ficou indisponível sai do onze.
  const aposEvento = (j: Jogo) => {
    const ind = indisponiveisDe(j.mundo, j.epoca, j.clubeId)
    if (j.escalacao.titulares.some((id) => ind.has(id))) atualizar({ ...j, escalacao: manterPlano(escalarAuto(j.mundo, j.clubeId, ind, j.escalacao.formacao), j.escalacao) })
    else atualizar(j)
  }
  const avisosJogo = (
    <>
      <Dicas sep={sep} />
      <AvisoDirecao jogo={jogo} abrir={() => setSep('carreira')} />
      <ResumoGanhos jogo={jogo} atualizar={atualizar} />
      <AvisoConquistas jogo={jogo} atualizar={atualizar} />
      <EventoCartao jogo={jogo} atualizar={aposEvento} />
      <AvisoInvestidor jogo={jogo} />
      <AvisoTesouraria jogo={jogo} abrir={() => setSep('clube')} />
      <PreEpoca jogo={jogo} atualizar={atualizar} />
      {!pendTaca && !pendEu && !epocaTerminada(jogo.epoca) && <PainelMetas jogo={jogo} atualizar={atualizar} />}
      {!pendTaca && !pendEu && <><GalaCartao jogo={jogo} /><ConferenciaCartao jogo={jogo} atualizar={atualizar} momento="depois" /><AvisoRival jogo={jogo} /><ConferenciaCartao jogo={jogo} atualizar={atualizar} /></>}
    </>
  )

  const aposJornada = () => {
    setAoVivo(null)
    setSep('jogo')
    registarFichas(jogo)
    avancarMercado(jogo)
    for (const r of avancarRumores(jogo)) {
      if (!r.meu) continue
      const t = textoRumor(mundo, r)
      noticiaExtra(jogo, 'meu', t.titulo, t.texto)
    }
    anunciarReformas(jogo)
    avancarTaca(jogo as JogoComTaca)
    avancarEuropa(jogo as JogoComEuropa)
    avancarBalneario(jogo)
    avancarPremiosJogo(jogo)
    avancarSelecao(jogo)
    {
      const t = avancarTorneio(jogo)
      if (t) {
        const meus = Object.values(t.convocados).flat().filter((id) => mundo.jogadores[id]?.clubeId === jogo.clubeId).map((id) => mundo.jogadores[id].curto)
        noticiaExtra(jogo, 'meu', `Convocatória para o ${t.tipo} ${t.ano}: ${meus.length ? `${meus.length} do clube` : 'nenhum do clube'}`, `${meus.length ? `Convocados: ${meus.join(', ')}. ` : ''}O torneio joga-se no fim da época. Vê a lista no Balneário, em Seleções.`)
      }
    }
    const ofertasAntes = new Set(ofertasValidasDe(jogo).map((o) => o.clubeId))
    avancarDirecao(jogo)
    for (const o of ofertasValidasDe(jogo)) {
      if (ofertasAntes.has(o.clubeId) || despedido(jogo)) continue
      const c = mundo.clubes[o.clubeId]
      if (c) noticiaExtra(jogo, 'meu', `Proposta: o ${c.nome} quer o mister ${jogo.treinador}`, `${o.motivo} A proposta está no separador Carreira${o.ate > jogo.epoca.jornada ? ` e vale até à jornada ${o.ate}` : ''}.`)
    }
    for (const i of avancarInvestidores(mundo, jogo.epoca)) {
      const c = mundo.clubes[i.clubeId]
      noticiaExtra(jogo, i.clubeId === jogo.clubeId ? 'meu' : 'liga', `${c.nome}: ${i.nome} investe ${euros(i.valor)}`, `Os bons resultados na ${nomeDivisao(mundo, c.divisao)} convenceram os investidores. O dinheiro já está na conta do clube.`)
    }
    avancarImprensa(jogo)
    {
      const g = avancarGala(jogo)
      if (g) for (const n of noticiasGala(jogo, g)) noticiaExtra(jogo, n.meu ? 'meu' : 'liga', n.titulo, n.texto)
      const gf = avancarGalaFinal(jogo)
      if (gf) for (const n of noticiasGala(jogo, gf)) noticiaExtra(jogo, n.meu ? 'meu' : 'epoca', n.titulo, n.texto)
    }
    avancarEventos(jogo)
    avancarPanteao(jogo)
    for (const d of descobertas(mundo, jogo.clubeId)) {
      if (d.nova && d.ate - ESPERA === jogo.epoca.jornada - 1) noticiaExtra(jogo, 'meu', `Olheiro: ${d.j.nome}, ${d.j.idade} anos (${d.j.posicao})`, `O olheiro encontrou um talento e quer saber se avançamos. Está à espera no separador Staff durante ${ESPERA} jornadas.`)
    }
    for (const pr of avancarTreinadorMes(jogo)) {
      const meu = pr.clubeId === jogo.clubeId
      if (!meu && pr.divisao !== mundo.clubes[jogo.clubeId].divisao) continue
      noticiaExtra(jogo, meu ? 'meu' : 'liga', meu ? `Mister ${jogo.treinador} é o treinador do mês!` : `Treinador do mês: ${mundo.clubes[pr.clubeId].nome}`, `${pr.pontos} pontos em ${JORNADAS_MES} jornadas na ${nomeDivisao(mundo, pr.divisao)}.${meu ? ' A direção gostou, o plantel ganha moral e o clube recebe um prémio em dinheiro.' : ''}`)
    }
    verificarConquistas(jogo)
    avancarDesafios(jogo)
    avancarMetas(jogo)
    for (const n of avancarRivais(jogo)) noticiaExtra(jogo, 'derbi', n.titulo, n.texto)
    if (!epocaTerminada(jogo.epoca) && despedido(jogo)) { atualizar(jogo); return }
    if (!epocaTerminada(jogo.epoca)) {
      // Lesionados ou castigados no onze: refaz a escalação mantendo formação e postura.
      const ind = indisponiveisDe(mundo, jogo.epoca, jogo.clubeId)
      if (jogo.escalacao.titulares.some((id) => ind.has(id))) {
        atualizar({ ...jogo, escalacao: manterPlano(escalarAuto(mundo, jogo.clubeId, ind, jogo.escalacao.formacao), jogo.escalacao) })
      }
      return
    }
    const divisaoAntes = meu.divisao
    const posicao = tabela(mundo, jogo.epoca, divisaoAntes).findIndex((l) => l.clubeId === meu.id) + 1
    for (const n of jogarTorneio(jogo)) noticiaExtra(jogo, 'epoca', n.titulo, n.texto)
    qualificarEuropa(jogo as JogoComEuropa)
    const resumo = fecharEpoca(mundo, jogo.epoca)
    registarCampeao(jogo as JogoComTaca, resumo.campeoes)
    prepararEpoca(jogo)
    // Ofertas de verão (valem até à 1.ª jornada): aparecem também nas notícias.
    if (!despedido(jogo)) {
      for (const o of ofertasValidasDe(jogo)) {
        const c = mundo.clubes[o.clubeId]
        if (c) noticiaExtra(jogo, 'meu', `Proposta de verão: o ${c.nome} quer o mister ${jogo.treinador}`, `${o.motivo} Decide no separador Carreira antes da 1.ª jornada.`)
      }
    }
    atualizar(jogo)
    setDiv(mundo.clubes[jogo.clubeId].divisao)
    setFim({ resumo, posicao, divisaoAntes, divisaoDepois: mundo.clubes[jogo.clubeId].divisao })
  }

  const cabecalho = (
    <header className="topo clube-topo" style={{ borderColor: meu.cores[0] }}>
      <Emblema clube={meu} tamanho={44} />
      <div className="topo-info">
        <h2>{meu.nome}</h2>
        <span className="topo-det">{nomeDivisao(mundo, meu.divisao)} · Época {mundo.epoca}/{String(mundo.epoca + 1).slice(2)} · Mister {jogo.treinador} · Nível {nivelMister(estadoMetas(jogo).xp).nivel}</span>
      </div>
      <div className="topo-dinheiro" title="Dinheiro em caixa">{euros(meu.dinheiro)}</div>
      <button className="botao fantasma topo-menu" onClick={sair}>Menu</button>
    </header>
  )

  if (fim) {
    return <div className="ecra jogo shell">{cabecalho}<main className="conteudo"><FimEpoca jogo={jogo} d={fim} continuar={() => setFim(null)} /></main></div>
  }
  if (tacaVivo) {
    return (
      <div className="ecra jogo ecra-vivo">
        <AoVivoTaca key={tacaVivo} jogo={jogo as JogoComTaca} guardar={() => atualizar(jogo)} continuar={() => {
          setTacaVivo(null)
          setSep('jogo')
          avancarTaca(jogo as JogoComTaca)
          registarFichas(jogo)
          avancarEuropa(jogo as JogoComEuropa)
          const ind = indisponiveisDe(mundo, jogo.epoca, jogo.clubeId)
          if (jogo.escalacao.titulares.some((id) => ind.has(id))) {
            atualizar({ ...jogo, escalacao: manterPlano(escalarAuto(mundo, jogo.clubeId, ind, jogo.escalacao.formacao), jogo.escalacao) })
          } else atualizar(jogo)
        }} />
      </div>
    )
  }
  if (euVivo) {
    return (
      <div className="ecra jogo ecra-vivo">
        <AoVivoEuropa key={euVivo} jogo={jogo as JogoComEuropa} guardar={() => atualizar(jogo)} continuar={() => {
          setEuVivo(null)
          setSep('jogo')
          avancarEuropa(jogo as JogoComEuropa)
          avancarTaca(jogo as JogoComTaca)
          registarFichas(jogo)
          const ind = indisponiveisDe(mundo, jogo.epoca, jogo.clubeId)
          if (jogo.escalacao.titulares.some((id) => ind.has(id))) {
            atualizar({ ...jogo, escalacao: manterPlano(escalarAuto(mundo, jogo.clubeId, ind, jogo.escalacao.formacao), jogo.escalacao) })
          } else atualizar(jogo)
        }} />
      </div>
    )
  }
  const mudouClube = () => { setSep('jogo'); setVerClube(null); setDiv(mundo.clubes[jogo.clubeId].divisao) }
  if (despedido(jogo) && !aoVivo) {
    return <div className="ecra jogo shell">{cabecalho}<main className="conteudo"><Despedido jogo={jogo} atualizar={atualizar} mudouClube={mudouClube} /><Rodape /></main></div>
  }
  if (aoVivo) {
    return (
      <div className="ecra jogo ecra-vivo">
        <AoVivo key={aoVivo} jogo={jogo} guardar={() => atualizar(jogo)} continuar={aposJornada} />
      </div>
    )
  }

  return (
    <div className="ecra jogo shell" data-sep={sep}>
      {cabecalho}
      <Navegacao<Separador>
        seccoes={[
          { s: 'jogo', subs: [{ k: 'jogo', t: 'Próximo jogo', n: pendTaca || pendEu ? '!' : undefined }, { k: 'calendario', t: 'Calendário' }] },
          { s: 'equipa', subs: [{ k: 'plantel', t: 'Plantel' }, { k: 'balneario', t: 'Balneário', n: conflitosPendentes(jogo) }, { k: 'staff', t: 'Staff', n: descobertasNovas(jogo.mundo, jogo.clubeId) }, { k: 'mercado', t: 'Mercado', n: propostasPendentes(jogo) }] },
          { s: 'competicoes', subs: [{ k: 'classificacao', t: 'Classificação' }, { k: 'divisoes', t: 'Divisões' }, { k: 'taca', t: 'Taça', n: pendTaca ? '!' : undefined }, { k: 'europa', t: 'Europa', n: pendEu ? '!' : undefined }] },
          { s: 'clube', subs: [{ k: 'clube', t: 'Clube' }] },
          { s: 'mister', subs: [{ k: 'carreira', t: 'Carreira', n: ofertasPendentes(jogo) }, { k: 'noticias', t: 'Imprensa', n: noticiasPorLer(jogo) }, { k: 'historia', t: 'História' }] },
        ]}
        seccao={SECCAO_DE[sep]}
        sep={sep}
        irSeccao={(s) => { irPara(s === 'jogo' || s === SECCAO_DE[sep] ? PRIMEIRO[s] : ultimoSep.current[s] ?? PRIMEIRO[s]) }}
        irSep={irPara}
      />

      <main className="conteudo">

      {sep !== 'jogo' && <Dicas sep={sep} />}

      {sep === 'jogo' && (
        <div className="sep-jogo">
          <div className="sep-jogo-main">
            {(pendTaca
          ? <PreJogo key="taca" jogo={jogo} mudar={mudarEscalacao} avisos={avisosJogo} outro={avisoTaca(jogo as JogoComTaca, pendTaca.ronda, pendTaca.partida)} jogar={() => setTacaVivo(`${jogo.epoca.ano}-${pendTaca.partida.id}`)} />
          : pendEu
            ? <PreJogo key="europa" jogo={{ ...jogo, mundo: mundoEuropa(jogo as JogoComEuropa) }} mudar={mudarEscalacao} avisos={avisosJogo} outro={avisoEuropa(jogo as JogoComEuropa, pendEu.comp, pendEu.ronda, pendEu.partida, pendEu.dia)} jogar={() => setEuVivo(`${jogo.epoca.ano}-${pendEu.partida.id}`)} />
            : <PreJogo jogo={jogo} mudar={mudarEscalacao} avisos={avisosJogo} jogar={() => setAoVivo(`${jogo.epoca.ano}-${jogo.epoca.jornada}`)} />)}
          </div>
        </div>
      )}

      {sep === 'taca' && <TacaSeparador jogo={jogo as JogoComTaca} />}

      {sep === 'europa' && <EuropaSeparador jogo={jogo as JogoComEuropa} />}

      {sep === 'classificacao' && (
        <>
          <Divisoes mundo={mundo} div={div} setDiv={setDiv} />
          <TabelaLiga mundo={mundo} linhas={tabela(mundo, jogo.epoca, div)} divisao={div} meuId={meu.id} />
          <p className="nota"><span className="leg sobe">■</span> subida · <span className="leg desce">■</span> descida</p>
        </>
      )}

      {sep === 'calendario' && <Calendario jogo={jogo} />}

      {sep === 'noticias' && <Noticias jogo={jogo} atualizar={atualizar} />}
      {sep === 'historia' && <Historia jogo={jogo} atualizar={atualizar} />}
      {sep === 'carreira' && <Carreira jogo={jogo} atualizar={atualizar} mudouClube={mudouClube} />}

      {sep === 'plantel' && <Plantel mundo={mundo} clubeId={meu.id} epoca={jogo.epoca} />}

      {sep === 'staff' && <Staff jogo={jogo} atualizar={atualizar} />}

      {sep === 'balneario' && <Balneario jogo={jogo} atualizar={atualizar} />}

      {sep === 'mercado' && <Mercado jogo={jogo} atualizar={atualizar} />}

      {sep === 'clube' && (editar === meu.id
        ? <EditarClube jogo={jogo} clubeId={meu.id} atualizar={atualizar} fechar={() => setEditar(null)} />
        : <button className="botao ed-abrir" onClick={() => setEditar(meu.id)}>Editar nome, cores e emblema</button>)}
      {sep === 'clube' && (
        <div className="cartoes-info">
          <Info t="Estádio" v={meu.estadio.nome} d={`${lugares(meu.estadio.lugares)} lugares`} />
          <div className="cartao info">
            <span className="info-t">Bilhete</span>
            <span className="info-v bilhete-ctl">
              <button className="botao" aria-label="Baixar preço" onClick={() => { meu.bilhete = Math.max(1, meu.bilhete - 1); atualizar(jogo) }}>−</button>
              {euros(meu.bilhete)}
              <button className="botao" aria-label="Subir preço" onClick={() => { meu.bilhete = Math.min(100, meu.bilhete + 1); atualizar(jogo) }}>+</button>
            </span>
            <span className="info-d">mais caro rende mais por adepto, mas vai menos gente</span>
          </div>
          <Info t="Salários" v={euros(salariosPorJornada(mundo, meu.id))} d="por jornada" />
          <Info t="Dinheiro" v={euros(meu.dinheiro)} d="em caixa" />
          <Info t="Massa salarial" v={euros(meu.plantel.reduce((s, id) => s + mundo.jogadores[id].salario, 0))} d="por mês" />
          <Info t="Valor do plantel" v={euros(meu.plantel.reduce((s, id) => s + mundo.jogadores[id].valor, 0))} d={`${meu.plantel.length} jogadores`} />
          <Info t="Reputação" v={`${meu.reputacao}/100`} d={meu.cidade} />
          <Info t="Força do onze" v={String(forcaClube(mundo, meu.id))} d="média dos 11 melhores" />
        </div>
      )}
      {sep === 'clube' && <PainelAdeptos jogo={jogo} />}
      {sep === 'clube' && <ObrasBanco jogo={jogo} atualizar={atualizar} />}

      {sep === 'divisoes' && !verClube && (
        <>
          <Divisoes mundo={mundo} div={div} setDiv={setDiv} />
          <p className="nota">Clubes ordenados pela força do onze. Toca num clube para ver o plantel.</p>
          <div className="tabela-wrap">
            <table className="tabela">
              <thead><tr><th>#</th><th>Clube</th><th>Força</th><th className="num esconde-m">Estádio</th><th className="num">Dinheiro</th></tr></thead>
              <tbody>
                {mundo.divisoes[div - 1].clubes
                  .map((id) => mundo.clubes[id])
                  .sort((a, b) => forcaClube(mundo, b.id) - forcaClube(mundo, a.id))
                  .map((c, i) => (
                    <tr key={c.id} className={`clicavel ${c.id === meu.id ? 'meu' : ''}`} onClick={() => setVerClube(c.id)}>
                      <td className="num">{i + 1}</td>
                      <td><span className="clube-linha"><Emblema clube={c} tamanho={22} /> {c.nome}</span></td>
                      <td><Forca valor={forcaClube(mundo, c.id)} /></td>
                      <td className="num esconde-m">{lugares(c.estadio.lugares)}</td>
                      <td className="num">{euros(c.dinheiro)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {sep === 'divisoes' && verClube && (
        <>
          <div className="topo outro-clube">
            <button className="botao fantasma" onClick={() => setVerClube(null)}>Voltar</button>
            <Emblema clube={mundo.clubes[verClube]} tamanho={32} />
            <h3>{mundo.clubes[verClube].nome}</h3>
            {editar !== verClube && <button className="botao fantasma" onClick={() => setEditar(verClube)}>Editar</button>}
          </div>
          {editar === verClube && <EditarClube jogo={jogo} clubeId={verClube} atualizar={atualizar} fechar={() => setEditar(null)} />}
          <Plantel mundo={mundo} clubeId={verClube} epoca={jogo.epoca} />
        </>
      )}
      <Rodape />
      </main>
    </div>
  )
}

function Info({ t, v, d }: { t: string; v: string; d: string }) {
  return (
    <div className="cartao info">
      <span className="info-t">{t}</span>
      <span className="info-v">{v}</span>
      <span className="info-d">{d}</span>
    </div>
  )
}
