// Navegação do jogo nos testes: secção (barra) + separador dentro da secção.
const SECCAO = {
  'Próximo jogo': 'jogo', Calendário: 'jogo', Plantel: 'equipa', Balneário: 'equipa', Staff: 'equipa', Mercado: 'equipa',
  Classificação: 'competicoes', Divisões: 'competicoes', Taça: 'competicoes', Europa: 'competicoes',
  Clube: 'clube', Carreira: 'mister', Imprensa: 'mister', História: 'mister', Jogo: 'jogo',
}
const SEP = { 'Próximo jogo': 'jogo', Jogo: 'jogo', Calendário: 'calendario', Plantel: 'plantel', Balneário: 'balneario', Staff: 'staff', Mercado: 'mercado', Classificação: 'classificacao', Divisões: 'divisoes', Taça: 'taca', Europa: 'europa', Clube: 'clube', Carreira: 'carreira', Imprensa: 'noticias', História: 'historia' }
export const SEPARADORES = Object.keys(SEP).filter((n) => n !== 'Próximo jogo')
/** Vai para um separador pelo nome que o jogador vê (ex.: 'Plantel', 'Jogo'). */
export async function irSep(page, nome) {
  const s = SECCAO[nome]; if (!s) throw new Error(`separador desconhecido: ${nome}`)
  const ativo = await page.locator(`.seccoes button[data-sec="${s}"].ativo`).count()
  if (!ativo || nome === 'Jogo') await page.locator(`.seccoes button[data-sec="${s}"]`).click()
  const sub = page.locator(`.sub-nav button[data-sep="${SEP[nome]}"]`)
  if (await sub.count()) await sub.click()
}
