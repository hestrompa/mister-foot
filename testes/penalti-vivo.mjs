// Teste no browser do penálti ao vivo: joga jornadas até haver um penálti a favor e confirma que
// primeiro aparece o penálti assinalado (relato + campo) e só depois a escolha de quem bate.
// Uso: OUT=dir node testes/penalti-vivo.mjs [url] [jornadas]
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const URL_BASE = process.argv[2] || 'http://localhost:4173/'
const MAX = Number(process.argv[3] || 25)
const OUT = process.env.OUT || 'testes-out'
mkdirSync(OUT, { recursive: true })
const erros = []
const browser = await chromium.launch()
let ok = false
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })
  page.on('pageerror', (e) => erros.push(e.message))
  const foto = (f) => page.screenshot({ path: join(OUT, f) })
  const vis = (sel) => page.locator(sel).first().isVisible().catch(() => false)
  await page.goto(URL_BASE, { waitUntil: 'networkidle' })
  await page.getByPlaceholder('Mister').fill('Teste')
  await page.getByPlaceholder('aleatória').fill(process.env.SEMENTE || '4242')
  await page.getByRole('button', { name: 'Gerar mundo' }).click()
  await page.locator('button.cartao.clube').first().click()
  await page.getByRole('button', { name: 'Assinar contrato' }).click()
  for (let j = 1; j <= MAX && !ok; j++) {
    await page.getByRole('button', { name: 'Jogo', exact: true }).click().catch(() => {})
    const jogar = page.getByRole('button', { name: 'Jogar jornada' })
    await jogar.waitFor({ timeout: 15000 })
    await jogar.click()
    await page.getByRole('button', { name: '4x' }).click()
    const t0 = Date.now()
    while (Date.now() - t0 < 120000) {
      if (await vis('[data-testid=escolha-penalti]')) {
        console.log(`jornada ${j}: escolha sem aviso antes!`)
        await foto('pen-erro.png'); throw new Error('escolha do batedor apareceu sem o aviso do penálti')
      }
      if (await vis('[data-testid=aviso-penalti]')) {
        const txt = await page.getByTestId('aviso-penalti').innerText()
        console.log(`jornada ${j}: ${txt}`)
        if (!(await vis('[data-testid=repeticao]'))) throw new Error('sem a jogada do penálti no campo')
        const esc0 = await vis('[data-testid=escolha-penalti]')
        await page.waitForTimeout(1200)
        await foto('pen-1-assinalado.png')
        if (esc0) throw new Error('escolha visível durante a jogada')
        await page.getByTestId('escolha-penalti').waitFor({ timeout: 15000 })
        esperar(await vis('[data-testid=aviso-penalti]'), 'o aviso saiu do relato durante a escolha')
        await foto('pen-2-escolha.png')
        await page.getByTestId('escolha-penalti').locator('button').last().click()
        await page.getByTestId('repeticao').waitFor({ timeout: 8000 })
        await page.waitForTimeout(700)
        await foto('pen-3-remate.png')
        ok = true
        break
      }
      if (await vis('text=Outros resultados')) break
      for (const nome of ['Continuar', 'Segunda parte']) {
        const b = page.locator('.painel-subs').getByRole('button', { name: nome, exact: true })
        if (await b.isVisible().catch(() => false)) await b.click().catch(() => {})
      }
      await page.waitForTimeout(150)
    }
    if (ok) break
    if (!(await vis('text=Outros resultados'))) {
      await page.getByRole('button', { name: 'Saltar para o fim' }).click()
      await page.getByRole('button', { name: 'Sim, saltar' }).click()
    }
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    // Fecha o que aparecer entre jornadas (conferências, eventos...).
    for (let k = 0; k < 6; k++) {
      if (await page.getByRole('button', { name: 'Jogar jornada' }).isVisible().catch(() => false)) break
      const b = page.getByRole('button', { name: /^(Continuar|Fechar|OK|Seguir|Responder depois)$/ }).first()
      if (await b.isVisible().catch(() => false)) await b.click().catch(() => {})
      await page.waitForTimeout(300)
    }
  }
} finally { await browser.close() }
function esperar(c, m) { if (!c) throw new Error(m) }
console.log(ok ? 'Penálti visto pela ordem certa.' : 'Nenhum penálti a favor nas jornadas jogadas.')
console.log(`erros na consola: ${erros.length}`, erros.slice(0, 3))
process.exit(ok && !erros.length ? 0 : 1)
