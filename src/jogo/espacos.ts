// Vários espaços de carreira (3). A carreira em uso fica na chave de sempre ('mister-foot:jogo'),
// sem custo extra ao gravar; as outras ficam comprimidas (gzip) na sua própria chave.
// Um resumo pequeno de cada espaço deixa o ecrã inicial mostrar as carreiras sem as abrir.
import type { Jogo } from '../core/types'
import { nomeDivisao } from '../core/ligas'
import { nomeDificuldade } from '../core/dificuldade'
import { gravarPendente } from './gravar'

export const N_ESPACOS = 3
export const CHAVE_JOGO = 'mister-foot:jogo'
const CHAVE_META = 'mister-foot:espacos'
const chaveEspaco = (n: number) => `mister-foot:espaco:${n}`

export interface Resumo {
  clube: string
  sigla: string
  cores: [string, string]
  treinador: string
  epoca: number
  divisao: string
  gravado: string
  dificuldade?: string
  /** Identifica a carreira (semente do mundo + data em que começou): a mesma carreira noutro aparelho tem o mesmo. */
  id?: string
}

interface Meta { ativo: number; resumos: Record<string, Resumo | undefined> }

function lerMeta(): Meta {
  try {
    const m = JSON.parse(localStorage.getItem(CHAVE_META) ?? 'null') as Meta | null
    if (m && m.ativo >= 1 && m.ativo <= N_ESPACOS && m.resumos) return m
  } catch { /* sem armazenamento */ }
  return { ativo: 1, resumos: {} }
}

function escreverMeta(m: Meta): void {
  try { localStorage.setItem(CHAVE_META, JSON.stringify(m)) } catch { /* ignora */ }
}

export function idCarreira(jogo: Pick<Jogo, 'mundo' | 'criado' | 'treinador'>): string {
  return `${jogo.mundo.semente}:${jogo.criado ?? ''}:${jogo.treinador ?? ''}`
}

export function resumoDe(jogo: Jogo): Resumo {
  const c = jogo.mundo.clubes[jogo.clubeId]
  return {
    clube: c?.nome ?? '?',
    sigla: c?.sigla ?? '?',
    cores: (c?.cores ?? ['#888', '#fff']) as [string, string],
    treinador: jogo.treinador,
    epoca: jogo.mundo.epoca,
    divisao: c ? nomeDivisao(jogo.mundo, c.divisao) : '',
    gravado: new Date().toISOString(),
    dificuldade: jogo.dificuldade && jogo.dificuldade !== 'normal' ? nomeDificuldade(jogo) : undefined,
    id: idCarreira(jogo),
  }
}

/** Chamado a cada gravação da carreira em uso. */
export function registarResumo(jogo: Jogo): void {
  const m = lerMeta()
  m.resumos[m.ativo] = resumoDe(jogo)
  escreverMeta(m)
}

export function esquecerResumoAtivo(): void {
  const m = lerMeta()
  delete m.resumos[m.ativo]
  escreverMeta(m)
}

export function espacoAtivo(): number { return lerMeta().ativo }

export function temJogoAtivo(): boolean {
  try { return !!localStorage.getItem(CHAVE_JOGO) } catch { return false }
}

/** Os resumos dos 3 espaços (índice 0 = espaço 1). */
export function listarEspacos(): { n: number; ativo: boolean; resumo?: Resumo }[] {
  const m = lerMeta()
  const ocupado = (n: number) => {
    try { return !!localStorage.getItem(n === m.ativo ? CHAVE_JOGO : chaveEspaco(n)) } catch { return false }
  }
  return Array.from({ length: N_ESPACOS }, (_, i) => {
    const n = i + 1
    return { n, ativo: n === m.ativo, resumo: ocupado(n) ? m.resumos[n] ?? semResumo() : undefined }
  })
}

function semResumo(): Resumo {
  return { clube: 'Carreira gravada', sigla: '?', cores: ['#888', '#fff'], treinador: '', epoca: 0, divisao: '', gravado: '' }
}

/** Primeiro espaço vazio (que não seja o ativo), ou 0. */
export function espacoLivre(): number {
  return listarEspacos().find((e) => !e.ativo && !e.resumo)?.n ?? 0
}

// --- compressão (texto latin-1: 1 carácter por byte, seguro no localStorage) ---

async function comprimir(texto: string): Promise<string> {
  // A gravação principal já vem comprimida (z1:): fica como está.
  if (texto.startsWith('z1:')) return texto
  const s = new Blob([texto]).stream().pipeThrough(new CompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(s).arrayBuffer())
  let out = ''
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return 'gz1:' + out
}

async function descomprimir(guardado: string): Promise<string> {
  if (!guardado.startsWith('gz1:')) return guardado
  const bin = guardado.slice(4)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return await new Response(s).text()
}

/**
 * Muda a carreira em uso para o espaço n: a atual vai comprimida para o seu espaço e a do espaço n
 * passa para a chave principal (ou fica vazia). Devolve uma mensagem de erro, ou null.
 */
export async function trocarPara(n: number): Promise<string | null> {
  gravarPendente()
  const m = lerMeta()
  if (n === m.ativo || n < 1 || n > N_ESPACOS) return null
  try {
    const atual = localStorage.getItem(CHAVE_JOGO)
    const destino = localStorage.getItem(chaveEspaco(n))
    const destinoTexto = destino ? await descomprimir(destino) : null
    if (atual) localStorage.setItem(chaveEspaco(m.ativo), await comprimir(atual))
    else localStorage.removeItem(chaveEspaco(m.ativo))
    try {
      if (destinoTexto) localStorage.setItem(CHAVE_JOGO, destinoTexto)
      else localStorage.removeItem(CHAVE_JOGO)
    } catch (e) {
      // Sem espaço para abrir a outra: deixa tudo como estava.
      if (atual) localStorage.setItem(CHAVE_JOGO, atual)
      localStorage.removeItem(chaveEspaco(m.ativo))
      throw e
    }
    localStorage.removeItem(chaveEspaco(n))
    m.ativo = n
    escreverMeta(m)
    return null
  } catch {
    return 'Não foi possível trocar de carreira neste aparelho (sem espaço?).'
  }
}

/** Apaga a carreira do espaço n. */
export function apagarEspaco(n: number): void {
  const m = lerMeta()
  try { localStorage.removeItem(n === m.ativo ? CHAVE_JOGO : chaveEspaco(n)) } catch { /* ignora */ }
  delete m.resumos[n]
  escreverMeta(m)
}
