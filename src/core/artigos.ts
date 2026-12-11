// Artigos antes do nome de uma equipa: os clubes levam "o" ("do Benfiquinha"), as seleções levam o do país
// ("de Portugal", "da França", "dos Países Baixos").
type Genero = 'm' | 'f' | 'mp' | 'fp' | '-'

const PAISES: Record<string, Genero> = {
  Portugal: '-', Espanha: 'f', França: 'f', Alemanha: 'f', Inglaterra: 'f', Itália: 'f', 'Países Baixos': 'mp', Bélgica: 'f',
  Croácia: 'f', Dinamarca: 'f', Suíça: 'f', Áustria: 'f', Polónia: 'f', Sérvia: 'f', Turquia: 'f', Escócia: 'f', Brasil: 'm',
  Argentina: 'f', Uruguai: 'm', Marrocos: '-', Japão: 'm', 'Estados Unidos': 'mp', México: 'm', Senegal: 'm',
}

const ART: Record<Genero, [string, string]> = { m: ['o', 'do'], f: ['a', 'da'], mp: ['os', 'dos'], fp: ['as', 'das'], '-': ['', 'de'] }

const junta = (a: string, nome: string) => (a ? `${a} ${nome}` : nome)

/** "o Benfiquinha", "a França", "Portugal". */
export function oNome(nome: string): string {
  return junta(ART[PAISES[nome] ?? 'm'][0], nome)
}

/** "O Benfiquinha", "A França", "Portugal" (início de frase). */
export function ONome(nome: string): string {
  const s = oNome(nome)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "do Benfiquinha", "da França", "de Portugal". */
export function doNome(nome: string): string {
  return junta(ART[PAISES[nome] ?? 'm'][1], nome)
}

/** "para o Benfiquinha", "para a França", "para Portugal". */
export function paraNome(nome: string): string {
  return `para ${oNome(nome)}`
}
