import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { limparNevoeiro } from '../core/nevoeiro'
import type { Jogo, Mundo } from '../core/types'
import type { EstadoEpoca, Partida } from '../core/partida'
import { escalarAuto } from '../core/motor'
import { indisponiveisProximoJogo, onzeParaProximoJogo } from '../core/proximo-jogo'
import { manterPlano } from '../core/plano'
import { gestaoIA } from '../core/ia-financas'
import { garantirStaff, staffIA } from '../core/staff-ia'
import { epocaTerminada, fecharEpoca, novaEpoca, tabela } from '../core/epoca'
import { pagarInicioEpoca, type EpocaComInicio } from '../core/inicio-epoca'
import { bonusPatrocinio } from '../core/patrocinio'
import { registarEpocaFinancas } from '../core/previsao'
import { pagarVerbaDirecao } from '../core/investidores'
import { registarCampeao, type JogoComTaca } from '../core/taca'
import { avancarDirecao, iniciarEpocaDirecao } from '../core/direcao'
import { feriasBalneario } from '../core/balneario'
import { registarFichas } from '../core/fichas'
import { garantirRivais } from '../core/rivalidades'
import { avancarImprensa, noticiaExtra } from '../core/imprensa'
import { jogarTorneio, regressoTorneio } from '../core/torneios'
import { torneioPorJogar } from '../core/torneio-vivo'
import { qualificarEuropa, type JogoComEuropa } from '../core/europa'

import { CHAVE_JOGO as CHAVE, esquecerResumoAtivo, registarResumo } from './espacos'
/** Gravações comprimidas (deflate + base64) começam por isto; as antigas são JSON simples. */
const PREFIXO_Z = 'z1:'

/**
 * Texto que vai para o localStorage. Com cinco campeonatos estrangeiros o JSON passa dos 4 MB e o
 * browser só guarda uns 5 MB por site: comprimido fica com cerca de um oitavo.
 */
export function empacotar(json: string): string {
  const z = deflateSync(strToU8(json), { level: 1 })
  let bin = ''
  for (let i = 0; i < z.length; i += 0x8000) bin += String.fromCharCode.apply(null, z.subarray(i, i + 0x8000) as unknown as number[])
  return PREFIXO_Z + btoa(bin)
}

/** O inverso de `empacotar` (aceita também as gravações antigas em JSON simples). */
export function desempacotar(s: string): string {
  if (!s.startsWith(PREFIXO_Z)) return s
  const bin = atob(s.slice(PREFIXO_Z.length))
  const z = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i)
  return strFromU8(inflateSync(z))
}

/**
 * Partidas antigas guardam só os eventos de golo (o relato completo ocupa demasiado).
 * Nos campeonatos dos outros países nem isso: o resultado chega (os marcadores já estão somados na época).
 */
function compactar(epoca: EstadoEpoca, mundo?: Mundo, clubeId?: number): EstadoEpoca {
  const limite = epoca.jornada - 1
  const meuPais = mundo && clubeId !== undefined ? mundo.clubes[clubeId]?.pais ?? 'PT' : 'PT'
  const calendario = epoca.calendario.map((div, d) => {
    const fora = !!mundo && (mundo.divisoes[d]?.pais ?? 'PT') !== meuPais
    return div.map((jornada) =>
      jornada.map((p): Partida =>
        p.jornada < limite && fora && (p.eventos.length || p.onzes || p.notas || p.porque)
          ? { ...p, eventos: [], onzes: undefined, notas: undefined, porque: undefined, publico: undefined, receita: undefined }
          : p.jornada < limite && (p.onzes || p.notas || p.eventos.some((e) => e.tipo !== 'golo'))
            ? { ...p, eventos: p.eventos.filter((e) => e.tipo === 'golo'), onzes: undefined, notas: undefined }
            : p,
      ),
    )
  })
  return { ...epoca, calendario }
}

export function gravar(jogo: Jogo): boolean {
  try {
    const dados = jogo.epoca ? { ...jogo, epoca: compactar(jogo.epoca, jogo.mundo, jogo.clubeId) } : jogo
    localStorage.setItem(CHAVE, empacotar(JSON.stringify(dados)))
    registarResumo(jogo)
    return true
  } catch {
    return false
  }
}

let pendente: Jogo | null = null
let temporizador: ReturnType<typeof setTimeout> | undefined

/** Grava já o que estiver à espera (ao sair da página ou antes de carregar). */
export function gravarPendente(): void {
  if (temporizador !== undefined) { clearTimeout(temporizador); temporizador = undefined }
  const j = pendente
  pendente = null
  if (j) gravar(j)
}

/**
 * Grava pouco depois, fora do clique: comprimir um mundo grande leva umas dezenas de milissegundos e
 * várias mudanças seguidas (tática, plantel) juntam-se numa só gravação. Ao sair da página grava logo.
 */
export function gravarEmBreve(jogo: Jogo): void {
  pendente = jogo
  if (temporizador === undefined) temporizador = setTimeout(gravarPendente, 250)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', gravarPendente)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') gravarPendente() })
}

/** Semente para uma nova época, derivada do mundo. */
export function sementeEpoca(jogo: Pick<Jogo, 'mundo'>): number {
  return ((jogo.mundo.semente * 31 + jogo.mundo.epoca * 7919) >>> 0) || 1
}

/** Cria época e escalação para um jogo novo ou para uma gravação antiga. */
export function prepararEpoca(jogo: Jogo): Jogo {
  // Entre épocas (não num jogo novo), os outros clubes decidem obras e empréstimos.
  garantirRivais(jogo.mundo)
  if (jogo.epoca) { gestaoIA(jogo.mundo, jogo.clubeId); staffIA(jogo.mundo, jogo.clubeId); feriasBalneario(jogo.mundo); limparNevoeiro(jogo) }
  else garantirStaff(jogo.mundo)
  // Tabelas finais da época que acabou (o calendário antigo ainda diz quem jogou em cada divisão).
  const anterior = jogo.epoca
  const anteriores = anterior ? anterior.calendario.map((_, d) => tabela(jogo.mundo, anterior, d + 1)) : []
  jogo.epoca = novaEpoca(jogo.mundo, sementeEpoca(jogo))
  regressoTorneio(jogo)
  pagarInicioEpoca(jogo.mundo, jogo.epoca, anteriores)
  pagarVerbaDirecao(jogo, anteriores)
  if (anterior) {
    const bonus = bonusPatrocinio(jogo, anterior)
    const inj = (jogo.epoca as EpocaComInicio).inicio?.[jogo.clubeId]
    if (bonus && inj) { inj.bonusPatrocinio = bonus; inj.total += bonus; jogo.mundo.clubes[jogo.clubeId].dinheiro += bonus }
  }
  if (anterior) {
    const d = anteriores.findIndex((t) => t.some((l) => l.clubeId === jogo.clubeId))
    if (d >= 0) registarEpocaFinancas(jogo, anterior, d + 1, anteriores[d].findIndex((l) => l.clubeId === jogo.clubeId) + 1)
  }
  jogo.escalacao = manterPlano(escalarAuto(jogo.mundo, jogo.clubeId, indisponiveisProximoJogo(jogo), jogo.escalacao?.formacao), jogo.escalacao)
  iniciarEpocaDirecao(jogo)
  avancarImprensa(jogo)
  return jogo
}

export function carregar(): Jogo | null {
  gravarPendente()
  try {
    const s = localStorage.getItem(CHAVE)
    if (!s) return null
    const j = JSON.parse(desempacotar(s)) as Jogo
    if (j?.mundo?.versao !== 1) return null
    let mudou = false
    if (j.epoca && registarFichas(j)) mudou = true
    if (!j.epoca) { prepararEpoca(j); mudou = true }
    // Europeu/Mundial por jogar ao vivo: a época só fecha quando Portugal sair do torneio (ecrã do jogo).
    else if (epocaTerminada(j.epoca) && !torneioPorJogar(j)) { avancarDirecao(j); avancarImprensa(j); for (const n of jogarTorneio(j)) noticiaExtra(j, 'epoca', n.titulo, n.texto); qualificarEuropa(j as JogoComEuropa); registarCampeao(j as JogoComTaca, fecharEpoca(j.mundo, j.epoca).campeoes); prepararEpoca(j); mudou = true }
    if (garantirStaff(j.mundo)) mudou = true
    if (garantirRivais(j.mundo)) mudou = true
    // Onze em falta, com buracos ou com quem não pode jogar o próximo jogo (liga, taça ou Europa): escala de novo.
    const onze = onzeParaProximoJogo(j)
    if (onze) { j.escalacao = onze; mudou = true }
    if (mudou) gravar(j)
    else registarResumo(j)
    return j
  } catch {
    return null
  }
}

/** Texto da gravação para guardar num ficheiro (cópia de segurança ou passar para outro aparelho). */
export function exportarTexto(jogo: Jogo): string {
  gravarPendente()
  const dados = jogo.epoca ? { ...jogo, epoca: compactar(jogo.epoca, jogo.mundo, jogo.clubeId) } : jogo
  return JSON.stringify({ app: 'mister-foot', exportado: new Date().toISOString(), jogo: dados })
}

/** Lê uma cópia de segurança. Devolve uma mensagem de erro, ou null se ficou gravada (carregar() abre-a). */
export function importarTexto(texto: string): string | null {
  let d: { app?: string; jogo?: Jogo }
  try { d = JSON.parse(desempacotar(texto.trim())) } catch { return 'O ficheiro não é uma gravação do Mister-foot.' }
  const j = d?.app === 'mister-foot' ? d.jogo : (d as unknown as Jogo)
  if (!j?.mundo?.clubes || j.mundo.versao !== 1 || !j.mundo.clubes[j.clubeId]) return 'O ficheiro não é uma gravação do Mister-foot.'
  cancelarPendente()
  try { localStorage.setItem(CHAVE, empacotar(JSON.stringify(j))) } catch { return 'Não foi possível gravar neste aparelho (sem espaço?).' }
  registarResumo(j)
  return null
}

function cancelarPendente(): void {
  pendente = null
  if (temporizador !== undefined) { clearTimeout(temporizador); temporizador = undefined }
}

export function apagar(): void {
  cancelarPendente()
  try { localStorage.removeItem(CHAVE) } catch { /* ignora */ }
  esquecerResumoAtivo()
}
