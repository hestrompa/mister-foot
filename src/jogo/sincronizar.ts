// Passar a carreira para outro aparelho sem servidor: um código de texto (ou ficheiro com esse código)
// que se copia, envia ou partilha, e que o outro aparelho lê. O código tem um controlo (CRC-32) para
// apanhar códigos cortados a meio ao colar.
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import type { Jogo } from '../core/types'
import { desempacotar, exportarTexto, importarTexto } from './gravar'
import { idCarreira, listarEspacos, resumoDe, trocarPara, type Resumo } from './espacos'

const PREFIXO = 'MF1.'

let TABELA: Uint32Array | undefined
function crc32(bytes: Uint8Array): number {
  if (!TABELA) {
    TABELA = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      TABELA[n] = c >>> 0
    }
  }
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = TABELA[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function paraBase64(z: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < z.length; i += 0x8000) bin += String.fromCharCode.apply(null, z.subarray(i, i + 0x8000) as unknown as number[])
  return btoa(bin)
}

function deBase64(s: string): Uint8Array {
  const bin = atob(s)
  const z = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) z[i] = bin.charCodeAt(i)
  return z
}

/** Código da carreira: "MF1." + CRC-32 (8 hex) + "." + JSON comprimido em base64. */
export function codigoDe(jogo: Jogo): string {
  const z = deflateSync(strToU8(exportarTexto(jogo)), { level: 9 })
  return `${PREFIXO}${crc32(z).toString(16).padStart(8, '0')}.${paraBase64(z)}`
}

export function nomeFicheiro(jogo: Jogo): string {
  const clube = jogo.mundo.clubes[jogo.clubeId]
  return `mister-foot-${(clube?.sigla ?? 'carreira').toLowerCase()}-${jogo.mundo.epoca}.txt`
}

export interface Recebida {
  /** Texto que `importarTexto` aceita. */
  texto: string
  resumo: Resumo
  /** Quando foi exportada no outro aparelho (ISO), se se souber. */
  exportado?: string
  /** Espaço deste aparelho que já tem esta mesma carreira (0 se nenhum). */
  mesmoEspaco: number
  /** A cópia neste aparelho foi gravada depois de a recebida ter sido exportada. */
  aquiMaisRecente: boolean
}

const NAO_E = 'Isto não é um código nem uma cópia do Mister-foot.'

/** Lê um código, um ficheiro com o código ou uma cópia antiga (.json). Devolve o que vai entrar, ou uma mensagem de erro. */
export function lerRecebida(entrada: string): Recebida | string {
  let texto = entrada.trim()
  if (!texto) return 'Cola o código ou escolhe o ficheiro.'
  const i = texto.indexOf(PREFIXO)
  if (i >= 0) {
    const corpo = texto.slice(i + PREFIXO.length).replace(/\s+/g, '')
    const m = /^([0-9a-f]{8})\.([A-Za-z0-9+/=]+)$/.exec(corpo)
    if (!m) return 'O código tem caracteres a mais ou a menos. Copia-o outra vez, inteiro.'
    let z: Uint8Array
    try { z = deBase64(m[2]) } catch { return 'O código está incompleto. Copia-o outra vez, inteiro.' }
    if (crc32(z).toString(16).padStart(8, '0') !== m[1]) return 'O código está incompleto ou foi alterado. Copia-o outra vez, inteiro (ou usa o ficheiro).'
    try { texto = strFromU8(inflateSync(z)) } catch { return 'O código está estragado. Copia-o outra vez, inteiro.' }
  } else {
    try { texto = desempacotar(texto) } catch { return NAO_E }
  }
  let d: { app?: string; exportado?: string; jogo?: Jogo }
  try { d = JSON.parse(texto) } catch { return NAO_E }
  const j = d?.app === 'mister-foot' ? d.jogo : (d as unknown as Jogo)
  if (!j?.mundo?.clubes || j.mundo.versao !== 1 || !j.mundo.clubes[j.clubeId]) return NAO_E
  const id = idCarreira(j)
  const igual = listarEspacos().find((e) => e.resumo?.id === id)
  const exportado = d?.app === 'mister-foot' ? d.exportado : undefined
  return {
    texto,
    resumo: resumoDe(j),
    exportado,
    mesmoEspaco: igual?.n ?? 0,
    aquiMaisRecente: !!(igual?.resumo?.gravado && exportado && igual.resumo.gravado > exportado),
  }
}

/**
 * Grava a carreira recebida: por cima da mesma carreira se já existir neste aparelho, senão num espaço
 * livre, senão no lugar da carreira em uso. Devolve uma mensagem de erro, ou null (carregar() abre-a).
 */
export async function receber(r: Recebida, livre: number): Promise<string | null> {
  const alvo = r.mesmoEspaco || livre
  if (alvo) {
    const m = await trocarPara(alvo)
    if (m) return m
  }
  return importarTexto(r.texto)
}
