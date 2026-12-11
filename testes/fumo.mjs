// Teste de fumo: abre o jogo num browser real e percorre o arranque de uma carreira.
// Uso: node testes/fumo.mjs [url]   (por omissão http://localhost:4173/)
// Capturas de ecrã vão para $OUT.
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { irSep } from './nav.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const URL_BASE = process.argv[2] || 'http://localhost:4173/'
const OUT = process.env.OUT || '/tmp/claude-0/-home-user/85f25e80-5cae-503b-82cb-c955b4446221/scratchpad/fumo'
mkdirSync(OUT, { recursive: true })

const erros = []
let falhas = 0

/** Arrasta a carica n (número na camisola) do campo tático para (x, y) em metros. */
async function arrastarCarica(raiz, num, x, y) {
  const page = raiz.page()
  const svg = raiz.locator('.ct-svg')
  await svg.scrollIntoViewIfNeeded()
  const box = await svg.boundingBox()
  const g = svg.locator('.ct-jog').filter({ has: page.locator(`text.ct-num:text-is("${num}")`) })
  const c = await g.locator('circle.ct-carica').boundingBox()
  const px = (mx) => box.x + ((mx + 2) / 109) * box.width
  const py = (my) => box.y + ((my + 2) / 72) * box.height
  await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
  await page.mouse.down()
  await page.mouse.move(px(x), py(y), { steps: 8 })
  await page.mouse.up()
}

let paginaAtual
async function passo(nome, fn) {
  try {
    await fn()
    console.log(`PASS  ${nome}`)
  } catch (e) {
    falhas++
    console.log(`FAIL  ${nome}\n      ${String(e?.message || e).split('\n')[0]}`)
    // Captura do ecrã no momento da falha (ajuda a ver o que bloqueou).
    await paginaAtual?.screenshot({ path: join(OUT, `falha-${falhas}.png`) }).catch(() => {})
  }
}

function esperar(cond, msg) {
  if (!cond) throw new Error(msg)
}

// WebGL por software (SwiftShader) para a repetição 3D.
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  paginaAtual = page
  page.on('console', (m) => { if (m.type() === 'error') erros.push(`console: ${m.text()}`) })
  page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`))
  // Penálti a nosso favor ao vivo (aleatório): escolhe o batedor habitual e o jogo continua.
  let penaltis = 0
  await page.addLocatorHandler(page.getByTestId('escolha-penalti'), async (el) => {
    penaltis++
    await el.locator('button.linha-jog').first().click()
  })
  const foto = (f) => page.screenshot({ path: join(OUT, f), fullPage: true })
  const saltarJogo = async () => {
    await page.getByRole('button', { name: 'Saltar para o fim' }).click()
    await page.getByRole('button', { name: 'Sim, saltar' }).click()
  }

  await passo('abrir página e título "Mister-foot"', async () => {
    await page.goto(URL_BASE, { waitUntil: 'networkidle' })
    await page.getByRole('heading', { name: 'Mister-foot' }).first().waitFor({ timeout: 10000 })
    await foto('1-inicio.png')
  })

  await passo('preencher nome e semente, gerar mundo', async () => {
    await page.getByPlaceholder('Mister').fill('Hugo')
    await page.getByPlaceholder('aleatória').fill('2027')
    await page.getByRole('button', { name: 'Gerar mundo' }).click()
    await page.getByText('Escolhe o teu clube').first().waitFor({ timeout: 10000 })
    await foto('2-escolher.png')
  })

  await passo('escolher clube e assinar contrato', async () => {
    await page.locator('button.cartao.clube').first().click()
    await page.getByRole('button', { name: 'Assinar contrato' }).click()
    await page.getByRole('button', { name: 'Jogar jornada' }).waitFor({ timeout: 10000 })
    await page.getByRole('region', { name: 'Pré-época' }).waitFor({ timeout: 5000 })
    await foto('3a-jogo.png')
    await irSep(page, 'Plantel')
    await page.locator('table.plantel').first().waitFor({ timeout: 10000 })
  })

  await passo('plantel com 24 jogadores', async () => {
    const n = await page.locator('table.plantel tbody tr').count()
    esperar(n === 24, `esperava 24 linhas, encontrei ${n}`)
    await foto('3-plantel.png')
  })

  await passo('plantel: atributos do jogador ao carregar na linha e ordenar por atributo', async () => {
    await page.locator('table.plantel tbody tr').nth(5).click()
    await page.locator('table.plantel .atributos').waitFor({ timeout: 5000 })
    const n = await page.locator('table.plantel .atr').count()
    esperar(n >= 4, `esperava pelo menos 4 atributos, encontrei ${n}`)
    await page.locator('table.plantel .carreira-jog').waitFor({ timeout: 5000 })
    await page.getByLabel('Atributo na tabela').selectOption('vel')
    await foto('3b-plantel-atributos.png')
    await page.getByLabel('Atributo na tabela').selectOption('forte')
    await page.locator('table.plantel tbody tr.meu').click()
  })

  await passo('separador Clube mostra "Estádio"', async () => {
    await irSep(page, 'Clube')
    await page.getByText('Estádio').first().waitFor({ timeout: 5000 })
  })

  await passo('arranque da época mostra o dinheiro de TV, patrocínio, sócios e prémio', async () => {
    const r = page.getByRole('region', { name: 'Arranque da época' })
    await r.waitFor({ timeout: 5000 })
    await r.getByText('Direitos de TV').waitFor({ timeout: 5000 })
    await r.getByText('Lugares anuais').waitFor({ timeout: 5000 })
    await page.getByRole('region', { name: 'Previsão para o fim da época' }).waitFor({ timeout: 5000 })
    const escolha = r.getByRole('button', { name: 'Arriscar por objetivos' })
    if (await escolha.count()) {
      await escolha.click()
      await r.getByText(/contrato por objetivos/).waitFor({ timeout: 5000 })
    }
    await page.getByRole('region', { name: 'Comparar com a divisão' }).getByText('Massa salarial (mês)').waitFor({ timeout: 5000 })
    const naming = page.getByRole('region', { name: 'Nome do estádio' })
    await naming.getByRole('button', { name: 'Vender o nome do estádio' }).click()
    await naming.getByText(/Arena até ao fim da época/).waitFor({ timeout: 5000 })
  })

  await passo('orçamento da direção, pedido e melhorias do estádio', async () => {
    const d = page.getByTestId('direcao')
    await d.getByText('Verba para transferências').waitFor({ timeout: 5000 })
    await d.getByText(/^Massa salarial:/).waitFor({ timeout: 5000 })
    const pedir = d.getByRole('listitem').filter({ hasText: 'Subir o teto salarial' }).getByRole('button', { name: 'Pedir' })
    if (await pedir.isEnabled()) {
      await pedir.click()
      await d.getByText(/A direção (aceitou|recusou)/).first().waitFor({ timeout: 5000 })
    }
    const m = page.getByTestId('melhorias')
    const bares = m.getByRole('listitem').filter({ hasText: 'Bares e restauração' })
    const b = bares.getByRole('button', { name: 'Construir' })
    if (await b.isEnabled()) {
      await b.click()
      await bares.getByText('Nível 2').waitFor({ timeout: 5000 })
    }
    await foto('3a-direcao-melhorias.png')
  })

  await passo('obras no estádio e empréstimo ao banco', async () => {
    await page.getByRole('region', { name: 'Obras no estádio' }).waitFor({ timeout: 5000 })
    const banco = page.getByRole('region', { name: 'Banco' })
    const antes = await page.locator('.topo-dinheiro').innerText()
    await banco.getByRole('button', { name: 'Pedir empréstimo' }).click()
    await banco.getByRole('button', { name: /Liquidar/ }).waitFor({ timeout: 5000 })
    const depois = await page.locator('.topo-dinheiro').innerText()
    esperar(antes !== depois, `o dinheiro não mudou (${antes})`)
    await page.getByRole('region', { name: 'Obras no estádio' }).getByRole('radio').first().click()
    await page.getByRole('button', { name: 'Começar obra' }).click()
    await page.getByText(/Faltam \d+ jornadas/).waitFor({ timeout: 5000 })
    await foto('3b-obras-banco.png')
  })

  await passo('editar nome, sigla e emblema do clube', async () => {
    await irSep(page, 'Clube')
    await page.getByRole('button', { name: 'Editar nome, cores e emblema' }).click()
    const f = page.locator('.ed-clube')
    await f.getByLabel('Nome do clube').fill('Mister Futebol Clube')
    await f.getByLabel('Sigla').fill('MFC')
    await f.getByRole('button', { name: 'Redondo' }).click()
    await f.getByRole('button', { name: 'Riscas' }).click()
    await foto('4b-editar-clube.png')
    await f.getByRole('button', { name: 'Guardar' }).click()
    await page.getByRole('heading', { name: 'Mister Futebol Clube' }).waitFor({ timeout: 3000 })
    esperar(await page.locator('.ed-clube').count() === 0, 'o editor não fechou depois de guardar')
  })

  await passo('separador Divisões com 18 linhas', async () => {
    await irSep(page, 'Divisões')
    await page.locator('table tbody tr').first().waitFor({ timeout: 5000 })
    const n = await page.locator('table tbody tr').count()
    esperar(n === 18, `esperava 18 linhas, encontrei ${n}`)
    await foto('4-divisoes.png')
  })

  await passo('campeonatos de Espanha e Inglaterra: divisões e classificação', async () => {
    await page.locator('nav[aria-label="Países"] button', { hasText: 'Espanha' }).click()
    await page.locator('nav[aria-label="Divisões"] button').nth(1).click()
    await page.locator('table tbody tr').first().waitFor({ timeout: 5000 })
    const n = await page.locator('table tbody tr').count()
    esperar(n === 18, `Espanha 2.ª: esperava 18 clubes, encontrei ${n}`)
    await foto('4c-espanha.png')
    await irSep(page, 'Classificação')
    await page.locator('nav[aria-label="Países"] button', { hasText: 'Inglaterra' }).click()
    await page.locator('table.classificacao tbody tr').first().waitFor({ timeout: 5000 })
    const m = await page.locator('table.classificacao tbody tr').count()
    esperar(m === 18, `Inglaterra: esperava 18 linhas na classificação, encontrei ${m}`)
    const desce = await page.locator('table.classificacao tbody tr.desce').count()
    esperar(desce === 0 || desce === 3, `zona de descida estranha: ${desce}`)
    await foto('4d-inglaterra.png')
    await page.locator('nav[aria-label="Países"] button', { hasText: 'Portugal' }).click()
  })

  await passo('separador Carreira: confiança, objetivos e histórico', async () => {
    await irSep(page, 'Carreira')
    await page.getByText('Confiança da direção').first().waitFor({ timeout: 5000 })
    await page.getByText(/Liga: /).first().waitFor({ timeout: 5000 })
    await page.getByText('Dificuldade: Normal').waitFor({ timeout: 3000 })
    const n = await page.locator('.carreira table tbody tr').count()
    esperar(n >= 1, `histórico vazio`)
    await foto('4b-carreira.png')
  })

  await passo('mercado: fazer oferta e pôr um jogador em leilão', async () => {
    await irSep(page, 'Mercado')
    await page.getByText('Mercado aberto').first().waitFor({ timeout: 5000 })
    await page.getByLabel('Divisão').selectOption('4')
    await page.getByLabel('Ordenar por atributo').selectOption('rem')
    await page.locator('table.mercado-tab tbody tr').first().click()
    await page.locator('.negociar .atributos').waitFor({ timeout: 5000 })
    // Nevoeiro: de outros clubes vê-se um intervalo (ex.: 58–70), e o olheiro pode ir observar.
    esperar(/\d+–\d+/.test(await page.locator('table.mercado-tab tbody tr').first().innerText()), 'a força de outros clubes devia aparecer como intervalo')
    const olh = page.getByTestId('olheiro-jogador')
    if (await olh.count()) {
      await olh.getByRole('button', { name: /Mandar observar/ }).click()
      await page.locator('[role=status]').getByText(/estimativa ficou mais apertada|já não tem tempo|já viu tudo/).first().waitFor({ timeout: 3000 })
    }
    await foto('4b-mercado-nevoeiro.png')
    await page.getByTestId('oferta-clube').click()
    await page.locator('[role=status]').first().waitFor({ timeout: 5000 })
    await foto('4b-mercado.png')
    // Se o clube aceitou, negocia com o empresário: uma proposta baixa (contraproposta) e depois aceita o que pede.
    if (await page.getByTestId('acordo-clube').count()) {
      await page.getByTestId('empresario').waitFor({ timeout: 5000 })
      await page.getByRole('button', { name: 'Baixar Salário por mês' }).click()
      await page.getByRole('button', { name: 'Baixar Salário por mês' }).click()
      await page.getByTestId('propor-empresario').click()
      await page.locator('[role=status]').first().waitFor({ timeout: 5000 })
      await foto('4b-empresario.png')
      if (await page.getByTestId('aceitar-exigencias').count()) {
        await page.getByTestId('aceitar-exigencias').click()
        await page.locator('[role=status]').first().waitFor({ timeout: 5000 })
      }
    }
    await page.getByRole('button', { name: 'Vender', exact: true }).click()
    await page.locator('table.mercado-tab tbody tr').nth(20).click()
    await page.getByRole('button', { name: 'Leilão', exact: true }).click()
    await page.getByText(/vai a leilão/).waitFor({ timeout: 5000 })
    await page.locator('table.mercado-tab tbody tr').nth(22).click()
    await page.getByTestId('emprestar').click()
    await page.locator('[role=status]').first().waitFor({ timeout: 5000 })
    // Dispensar (rescisão): o último do plantel na lista de vendas, com confirmação.
    await page.locator('table.mercado-tab tbody tr').last().click()
    await page.getByTestId('dispensar').waitFor({ timeout: 5000 })
    await page.getByTestId('dispensar-btn').click()
    await page.getByTestId('dispensar-confirmar').click()
    await page.getByText(/foi dispensado\. Indemnização/).waitFor({ timeout: 5000 })
    await foto('4b-dispensar.png')
    await page.getByRole('button', { name: 'Empréstimos', exact: true }).click()
    await page.locator('.emprestimos').waitFor({ timeout: 5000 })
    await foto('4b-emprestimos.png')
    await page.getByRole('button', { name: 'Rumores', exact: true }).click()
    await page.getByText(/rumores|jornais/i).first().waitFor({ timeout: 5000 })
    await page.getByRole('button', { name: 'Notícias', exact: true }).click()
    await page.getByRole('button', { name: 'Procurar', exact: true }).click()
    await page.getByPlaceholder('Nome do jogador').waitFor({ timeout: 5000 })
    await foto('4c-procurar.png')
    await page.getByRole('button', { name: /^Contratos/ }).click()
    await page.locator('table.mercado-tab tbody tr').first().click()
    await page.getByTestId('empresario').waitFor({ timeout: 5000 })
    await page.getByTestId('aceitar-exigencias').click()
    await page.getByText(/renovou por|desmotivado|ambicioso|dinheiro/).first().waitFor({ timeout: 5000 })
    await foto('4d-contratos.png')
    await page.getByRole('button', { name: 'Livres', exact: true }).click()
    await page.getByText(/Jogadores sem clube/).waitFor({ timeout: 5000 })
    await page.getByRole('button', { name: /^Juniores/ }).click()
    await page.locator('.academia').waitFor({ timeout: 5000 })
    await foto('4e-juniores.png')
    await page.getByRole('button', { name: 'Promover', exact: true }).first().click()
    await page.getByText(/sobe ao plantel principal/).waitFor({ timeout: 5000 })
  })

  await passo('separador Staff: treino, foco e contratar', async () => {
    await irSep(page, 'Staff')
    await page.getByRole('region', { name: 'Treinador adjunto' }).waitFor({ timeout: 5000 })
    await page.getByRole('radio', { name: 'Médios' }).click()
    await page.getByText(/médios evoluem mais depressa/).waitFor({ timeout: 5000 })
    await page.getByRole('radiogroup', { name: 'Treino específico' }).getByRole('radio', { name: 'Velocidade' }).click()
    await page.getByText(/Treinam-no/).waitFor({ timeout: 5000 })
    const adj = page.getByRole('region', { name: 'Olheiro' })
    await adj.getByRole('button', { name: /^(Trocar|Contratar)$/ }).click()
    await adj.locator('.st-candidatos li').first().getByRole('button', { name: 'Contratar' }).click()
    await page.getByText(/é o novo olheiro/).waitFor({ timeout: 5000 })
    await page.getByRole('radiogroup', { name: 'Intensidade do treino' }).getByRole('radio', { name: 'Forte' }).click()
    await page.getByText(/acumulam cansaço/).waitFor({ timeout: 5000 })
    await page.getByRole('radiogroup', { name: 'Sessão da semana' }).getByRole('radio', { name: 'Bolas paradas' }).click()
    await page.getByText(/Cantos e livres ensaiados/).waitFor({ timeout: 5000 })
    await page.getByTestId('vies-olheiro').getByText(/O teu olheiro é/).waitFor({ timeout: 5000 })
    await page.getByRole('radiogroup', { name: 'Região da missão' }).getByRole('radio', { name: 'Brasil' }).click()
    await page.getByText(/O olheiro parte em missão/).waitFor({ timeout: 5000 })
    const ind = page.getByRole('region', { name: 'Treino individual' })
    const sel = ind.getByRole('combobox', { name: 'Jogador' })
    const valor = await sel.locator('option').nth(3).getAttribute('value')
    await sel.selectOption(valor)
    await ind.getByRole('combobox', { name: 'Plano' }).waitFor({ timeout: 5000 })
    await ind.getByRole('button', { name: 'Começar' }).click()
    await page.getByText(/começa a aprender|tem treino individual/).waitFor({ timeout: 5000 })
    await foto('4f-staff.png')
  })

  await passo('separador Balneário: ambiente, capitão, promessa e médico', async () => {
    await irSep(page, 'Balneário')
    await page.getByRole('region', { name: 'Ambiente' }).waitFor({ timeout: 5000 })
    await page.getByRole('region', { name: 'Departamento médico' }).waitFor({ timeout: 5000 })
    await page.locator('.bn-tabela').getByRole('button', { name: 'Prometer' }).last().click()
    await page.getByText(/Prometeste a .+ jogos a titular/).first().waitFor({ timeout: 5000 })
    const premios = page.getByRole('region', { name: 'Prémios de jogo' })
    await premios.getByRole('radio', { name: /Prémio normal/ }).click()
    esperar(await premios.getByRole('radio', { name: /Prémio normal/ }).getAttribute('aria-checked') === 'true', 'o prémio normal não ficou escolhido')
    await foto('4g-balneario.png')
  })

  await passo('recarregar mantém a carreira', async () => {
    await page.reload({ waitUntil: 'networkidle' })
    await page.locator('.seccoes').waitFor({ timeout: 10000 })
    if (!(await page.locator('table.plantel').count())) await irSep(page, 'Plantel')
    await page.locator('table.plantel').first().waitFor({ timeout: 5000 })
  })

  await passo('conferência de imprensa antes da 1.ª jornada', async () => {
    await irSep(page, 'Jogo')
    const conf = page.locator('.im-conf')
    await conf.waitFor({ timeout: 5000 })
    await foto('5c-conferencia.png')
    await conf.locator('.im-opcao').nth(1).click()
    esperar(await page.locator('.im-conf').count() === 0, 'a conferência não fechou depois de responder')
  })

  await passo('metas: nível do mister, meta da jornada e séries', async () => {
    const pm = page.getByTestId('painel-metas')
    await pm.waitFor({ timeout: 5000 })
    const t = await pm.innerText()
    esperar(/Nível 1/.test(t), `nível do mister no painel (vi ${t.slice(0, 80)})`)
    esperar(/Meta da jornada 1/i.test(t), 'meta da jornada 1 no painel')
    await pm.screenshot({ path: `${OUT}/5d-metas.png` })
  })

  await passo('plano de jogo e relatório do olheiro no pré-jogo', async () => {
    await irSep(page, 'Jogo')
    const plano = page.getByTestId('plano-jogo')
    await plano.waitFor({ timeout: 5000 })
    await page.getByTestId('relatorio').waitFor({ timeout: 5000 })
    await page.getByTestId('condicoes-antevisao').waitFor({ timeout: 5000 })
    esperar(/Árbitro:/.test(await page.getByTestId('condicoes-antevisao').textContent() ?? ''), 'a antevisão não mostra o árbitro')
    await plano.getByTestId('estilo').getByRole('button', { name: 'Posse de bola' }).click()
    esperar(/Bola no chão/.test(await plano.getByTestId('estilo').textContent() ?? ''), 'o estilo de jogo não mostra a dica da posse')
    await plano.getByRole('button', { name: 'Pressão alta' }).click()
    await plano.getByRole('button', { name: 'Canto curto' }).click()
    await plano.getByRole('button', { name: /Instruções individuais/ }).click()
    const sel = plano.locator('.plano-jog select').first()
    await sel.selectOption('marcar')
    await plano.locator('label.campo', { hasText: 'marca de perto' }).locator('select').selectOption({ index: 1 })
    esperar(await plano.getByRole('button', { name: 'Pressão alta' }).evaluate((b) => b.classList.contains('ativo')), 'a pressão alta não ficou escolhida')
    await plano.scrollIntoViewIfNeeded()
    await foto('5d-plano-jogo.png')
    await page.getByTestId('relatorio').scrollIntoViewIfNeeded()
    await foto('5e-relatorio.png')
  })

  await passo('campo tático: arrastar um médio para trás e para a frente', async () => {
    await irSep(page, 'Jogo')
    const ct = page.locator('.campo-tatico').first()
    await ct.waitFor({ timeout: 5000 })
    const form = await ct.locator('.ct-form').textContent()
    // O 7 é um médio no 4-4-2 (e no 4-3-3): recuado fica médio, a formação não muda.
    await arrastarCarica(ct, 7, 33, 30)
    const defesa = await ct.locator('.ct-setor').nth(2).locator('b').textContent()
    esperar(/^\+\d+%$/.test(defesa.trim()) && defesa.trim() !== '+0%', `a defesa devia subir com o médio recuado (vi ${defesa})`)
    esperar((await ct.locator('.ct-form').textContent()) === form, 'a formação mudou com um médio recuado')
    await foto('5f-campo-tatico.png')
    await ct.getByRole('button', { name: 'Repor posições' }).click()
    esperar((await ct.locator('.ct-setor').nth(2).locator('b').textContent()).trim() === '0%', 'repor posições não voltou à base')
  })

  await passo('jogar jornada ao vivo a 2x', async () => {
    await irSep(page, 'Jogo')
    await page.getByRole('button', { name: 'Jogar jornada' }).click()
    await page.getByRole('button', { name: '2x' }).click()
    await page.getByTestId('campo-vivo').or(page.getByTestId('repeticao')).first().waitFor({ timeout: 8000 })
    await page.getByTestId('condicoes').first().waitFor({ timeout: 5000 })
    const queimar = page.getByTestId('ordens').getByRole('button', { name: 'Queimar tempo' })
    await queimar.click()
    esperar(await queimar.evaluate((b) => b.classList.contains('ativo')), 'a ordem queimar tempo não ficou ativa')
    await queimar.click()
    await page.waitForTimeout(5000)
    await foto('6-ao-vivo.png')
    const n = await page.locator('.placares li').count()
    esperar(n === 9, `esperava 9 jogos, encontrei ${n}`)
    const { sh, ih } = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight }))
    esperar(sh <= ih + 1, `o jogo ao vivo faz scroll vertical: ${sh} > ${ih}`)
  })

  await passo('botão de som ao vivo liga e desliga (e fica gravado)', async () => {
    const bt = page.locator('button.som')
    await bt.waitFor({ timeout: 5000 })
    const antes = await bt.textContent()
    await bt.click()
    esperar((await bt.textContent()) !== antes, 'o botão de som não mudou')
    const gravado = await page.evaluate(() => localStorage.getItem('mister-foot:som'))
    esperar(gravado === (antes === 'Som' ? 'nao' : 'sim'), `som gravado: ${gravado}`)
    await bt.click()
  })

  await passo('repetição 2D em caricas de um lance do meu jogo', async () => {
    const rep = page.getByTestId('repeticao')
    await rep.waitFor({ timeout: 45000 })
    await page.waitForTimeout(1800)
    await foto('6b-repeticao.png')
    const desenhado = await rep.locator('canvas').evaluate((c) => c.width > 100 && c.height > 60)
    esperar(desenhado, 'o canvas da repetição não tem tamanho')
    // A mesma jogada em 3D (teste): carrega à parte, desenha e volta ao 2D.
    await rep.getByTestId('rep-3d-botao').click()
    await rep.locator('[data-testid="rep-3d"][data-estado="pronto"]').waitFor({ timeout: 30000 })
    await page.waitForTimeout(1500)
    await foto('6c-repeticao-3d.png')
    await rep.getByTestId('rep-3d-botao').click()
    esperar((await rep.getByTestId('rep-3d').count()) === 0, 'o 3D não fechou')
    await rep.getByRole('button', { name: 'Continuar' }).click()
    await rep.waitFor({ state: 'detached', timeout: 5000 })
  })

  await passo('mexer na equipa sem parar: formação e substituição', async () => {
    await page.getByTestId('repeticao').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {})
    await page.getByRole('button', { name: 'Equipa', exact: true }).click()
    const painel = page.locator('.painel-subs')
    await painel.getByText('o jogo continua').waitFor({ timeout: 8000 })
    await painel.locator('.ps-formacao select').selectOption('4-3-3')
    await painel.getByTestId('efeito-decisao').getByText(/Desde o 4-3-3/).waitFor({ timeout: 3000 })
    await painel.getByTestId('bolas-paradas-vivo').waitFor({ timeout: 3000 })
    await painel.getByTestId('estilo').getByRole('button', { name: 'Contra-ataque' }).click()
    await painel.getByTestId('efeito-decisao').getByText(/estilo contra-ataque/).waitFor({ timeout: 3000 })
    await painel.getByTestId('instrucoes-individuais').getByRole('button', { name: /Instruções individuais/ }).click()
    await painel.getByTestId('instrucoes-individuais').locator('select').first().selectOption('subir')
    await painel.getByTestId('efeito-decisao').getByText(/apoiar o ataque/).waitFor({ timeout: 3000 })
    await painel.getByTestId('instrucoes-individuais').getByRole('button', { name: /Esconder/ }).click()
    await painel.locator('.lista-jog').first().locator('button').nth(10).click()
    await painel.locator('.lista-jog').nth(1).locator('button').first().click()
    await painel.getByText(/Sai .*, entra/).waitFor({ timeout: 3000 })
    await foto('6a-equipa-ao-vivo.png')
    // As notas só aparecem depois de cada jogador entrar no jogo: com a sorte nova a cada jogo, pode demorar uns minutos.
    let notasVivo = 0
    for (let t = 0; t < 40 && notasVivo < 10; t++) {
      notasVivo = await page.locator('[data-testid=notas-ao-vivo] .nota-jogo').count()
      if (notasVivo < 10) await page.waitForTimeout(500)
    }
    esperar(notasVivo >= 10, `notas ao vivo da minha equipa (vi ${notasVivo})`)
    await painel.getByRole('button', { name: 'Fechar', exact: true }).click()
    await page.locator('.relato').getByText(/muda para 4-3-3/).waitFor({ timeout: 5000 })
  })

  await passo('ao vivo: arrastar um médio para o ataque no campo tático', async () => {
    await page.getByTestId('repeticao').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {})
    await page.getByRole('button', { name: 'Pausa', exact: true }).click()
    const painel = page.locator('.painel-subs')
    await painel.getByText('Pausa', { exact: true }).waitFor({ timeout: 8000 })
    // 4-3-3: o 6 é médio; vai para a frente e passa a avançado (4-2-4).
    await arrastarCarica(painel, 6, 60, 20)
    await painel.locator('.ct-form', { hasText: '4-2-4' }).waitFor({ timeout: 3000 })
    await foto('6c-campo-tatico-vivo.png')
    await painel.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.locator('.relato').getByText(/passa a jogar a avançado/).waitFor({ timeout: 5000 })
  })

  await passo('conversa no balneário ao intervalo', async () => {
    const vels = page.locator('button.vel')
    await vels.last().click()
    const painel = page.locator('.painel-subs')
    // Repetições de golos podem atrasar: dá tempo até ao intervalo.
    await painel.getByText('Intervalo', { exact: true }).waitFor({ timeout: 90000 })
    const conv = page.getByTestId('conversa-intervalo')
    await conv.waitFor({ timeout: 3000 })
    await conv.getByRole('button', { name: 'Exigir mais' }).click()
    await conv.locator('.ci-reacoes li').first().waitFor({ timeout: 3000 })
    await foto('6d-conversa-intervalo.png')
    await painel.getByRole('button', { name: 'Segunda parte' }).click()
    await page.locator('.relato').getByText(/Conversa no balneário/).waitFor({ timeout: 5000 })
  })

  await passo('saltar e ver o resumo', async () => {
    await saltarJogo()
    await page.getByText('Outros resultados').waitFor({ timeout: 10000 })
    await foto('7-resumo.png')
    const analise = page.locator('.analise-jogo')
    esperar(await analise.count() === 1, 'o resumo devia ter a análise "Porque perdemos?"')
    esperar(/Porque (ganhámos|perdemos|empatámos)\?/.test(await analise.innerText()), 'a análise devia ter o título do resultado')
    esperar(await analise.locator('.an-causas li').count() >= 1, 'a análise devia ter pelo menos uma causa')
    await analise.scrollIntoViewIfNeeded()
    await foto('7-resumo-analise.png')
    const aplicarSug = analise.locator('.an-sugestao button')
    if (await aplicarSug.count()) {
      await aplicarSug.click()
      await analise.getByText('Feito: fica no plano de jogo').waitFor({ timeout: 3000 })
    }
    await page.getByText(/Melhor em campo/).waitFor({ timeout: 3000 })
    const notas = await page.locator('.notas-colunas .nota-jogo').count()
    esperar(notas >= 22, `notas das duas equipas no resumo (vi ${notas})`)
    await page.locator('.notas-colunas').scrollIntoViewIfNeeded()
    await foto('7a-resumo-notas.png')
    await page.getByRole('button', { name: 'Partilhar o jogo' }).click()
    await page.getByTestId('partilhar').locator('img').waitFor({ timeout: 5000 })
    await page.getByTestId('partilhar').scrollIntoViewIfNeeded()
    await foto('7a2-partilhar.png')
    await page.getByTestId('partilhar').getByRole('button', { name: 'Fechar' }).click()
    // Melhores momentos: o resumo seguido passa os lances um atrás do outro.
    await page.getByTestId('ver-resumo').click()
    await page.getByText(/^Resumo 1\/\d+$/).waitFor({ timeout: 5000 })
    const lenta = page.getByTestId('rep-lenta')
    await lenta.click()
    esperar((await lenta.getAttribute('aria-pressed')) === 'true', 'o botão da câmara lenta não ligou')
    await page.waitForTimeout(1500)
    await page.getByTestId('repeticao').scrollIntoViewIfNeeded()
    await foto('7a3-resumo-momentos.png')
    await lenta.click()
    await page.getByTestId('ver-resumo').click()
    await page.getByTestId('repeticao').waitFor({ state: 'detached', timeout: 3000 })
    await page.locator('.resumo-meu').scrollIntoViewIfNeeded()
    await page.locator('.rep-lista .botao').first().click()
    await page.getByTestId('repeticao').waitFor({ timeout: 5000 })
    await page.waitForTimeout(2500)
    await foto('7b-resumo-repeticao.png')
    // Câmara: perto (segue a bola) e campo inteiro, com o público na bancada.
    const cam = page.getByTestId('rep-camara')
    const antes = await cam.textContent()
    await cam.click()
    esperar((await cam.textContent()) !== antes, 'o botão da câmara não mudou')
    await page.waitForTimeout(600)
    await foto('7b2-repeticao-campo.png')
    await cam.click()
    await page.getByRole('button', { name: 'Fechar', exact: true }).click()
    await page.locator('.placares .pl-ver').first().click()
    await page.getByText(/Noutro jogo/).waitFor({ timeout: 5000 })
    await page.waitForTimeout(2500)
    await foto('7c-resumo-outro-jogo.png')
    await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  })

  await passo('continuar e ver a jornada 2', async () => {
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByText(/Jornada 2 de/).waitFor({ timeout: 5000 })
    const ganhos = page.getByTestId('resumo-ganhos')
    await ganhos.waitFor({ timeout: 5000 })
    esperar(/jornada 1|Subiste/.test(await ganhos.innerText()), 'resumo do que ganhei na jornada 1')
    await ganhos.screenshot({ path: `${OUT}/8b-ganhos.png` })
    await ganhos.getByRole('button', { name: 'Recolher prémios' }).click()
    esperar(await page.getByTestId('resumo-ganhos').count() === 0, 'o resumo de ganhos não fechou')
    esperar(/Meta da jornada 2/i.test(await page.getByTestId('painel-metas').innerText()), 'meta da jornada 2 no painel')
    const formas = await page.locator('.pj-eq .forma').count()
    esperar(formas === 2, `forma recente nas duas equipas do próximo jogo (vi ${formas})`)
    const flash = page.locator('.im-flash')
    await flash.waitFor({ timeout: 5000 })
    await foto('8a-conferencia-depois.png')
    await flash.locator('.im-opcao').first().click()
    esperar(await page.locator('.im-flash').count() === 0, 'a conferência depois do jogo não fechou')
    await irSep(page, 'Classificação')
    await foto('8-classificacao.png')
    await irSep(page, 'Calendário')
    await page.locator('.res-V, .res-E, .res-D').first().waitFor({ timeout: 5000 })
    await irSep(page, 'Jogo')
  })

  await passo('ficha do jogo 1: táticas e onzes das duas equipas', async () => {
    await irSep(page, 'Calendário')
    await page.locator('.calendario tr.clicavel').first().click()
    await page.locator('.ficha').waitFor({ timeout: 5000 })
    const onzes = await page.locator('.fi-onze .fi-lista:not(.fi-sup) li').count()
    esperar(onzes === 22, `22 titulares na ficha (vi ${onzes})`)
    esperar(await page.locator('.fi-tatica').count() === 2, 'falta a tática de uma das equipas')
    await foto('8b-ficha-jogo.png')
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    await irSep(page, 'Jogo')
  })

  await passo('notícias da jornada e história (recordes, rivais)', async () => {
    await irSep(page, 'Imprensa')
    await page.locator('.im-noticia').first().waitFor({ timeout: 5000 })
    const n = await page.locator('.im-noticia').count()
    esperar(n >= 2, `esperava notícias da jornada e da conferência (vi ${n})`)
    await page.getByTestId('adeptos').waitFor({ timeout: 5000 })
    await foto('8c-noticias.png')
    await irSep(page, 'História')
    await page.locator('.historia').waitFor({ timeout: 5000 })
    const rivais = await page.locator('.historia table').first().locator('tbody tr').count()
    esperar(rivais >= 4, `esperava os rivais da região (vi ${rivais})`)
    const cq = await page.locator('.lista-conquistas .conquista').count()
    esperar(cq >= 15, `esperava a lista de conquistas (vi ${cq})`)
    await foto('8d-historia.png')
    await irSep(page, 'Jogo')
  })

  await passo('dicas de primeiros passos fecham-se', async () => {
    const dica = page.locator('.dica-cartao')
    esperar(await dica.count() === 1, 'falta a dica no separador Jogo')
    await dica.getByRole('button', { name: 'Percebido' }).click()
    esperar(await page.locator('.dica-cartao').count() === 0, 'a dica não fechou')
  })

  await passo('telemóvel 390x844 sem scroll horizontal', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(300)
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
    await foto('5-telemovel.png')
    esperar(sw <= iw + 1, `scrollWidth ${sw} > innerWidth ${iw}`)
  })

  await passo('telemóvel: jornada ao vivo sem scroll horizontal', async () => {
    await page.getByRole('button', { name: 'Jogar jornada' }).click()
    await page.getByRole('button', { name: '4x' }).click()
    await page.waitForTimeout(3000)
    await foto('9-ao-vivo-telemovel.png')
    const { sw, iw, sh, ih } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, sh: document.documentElement.scrollHeight, ih: window.innerHeight }))
    esperar(sw <= iw + 1, `scrollWidth ${sw} > innerWidth ${iw}`)
    esperar(sh <= ih + 1, `o jogo ao vivo faz scroll vertical no telemóvel: ${sh} > ${ih}`)
    await saltarJogo()
    await page.getByText('Outros resultados').waitFor({ timeout: 10000 })
    await foto('10-resumo-telemovel.png')
  })

  await passo('telemóvel: todos os separadores sem scroll horizontal', async () => {
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByText(/Jornada 3 de/).waitFor({ timeout: 5000 })
    const seps = ['Plantel', 'Balneário', 'Staff', 'Mercado', 'Taça', 'Europa', 'Classificação', 'Calendário', 'Clube', 'Carreira', 'Divisões', 'Imprensa', 'História', 'Jogo']
    const largos = []
    for (const [i, nome] of seps.entries()) {
      await irSep(page, nome)
      await page.waitForTimeout(150)
      await foto(`11-${i + 1}-telemovel-${nome.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}.png`)
      const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
      if (sw > iw + 1) largos.push(`${nome} ${sw}`)
    }
    esperar(largos.length === 0, `scroll horizontal em: ${largos.join(', ')}`)
  })

  await passo('taça: jornada 3, depois a eliminatória da taça a meio da semana', async () => {
    await page.getByRole('button', { name: 'Jogar jornada' }).click()
    await saltarJogo()
    await page.getByText('Outros resultados').waitFor({ timeout: 10000 })
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    const botao = page.getByRole('button', { name: 'Jogar a taça' })
    await botao.or(page.getByText(/Jornada 4 de/)).first().waitFor({ timeout: 5000 })
    if (await botao.count()) {
      await foto('12a-pre-taca.png')
      await botao.click()
      await page.getByRole('button', { name: '4x' }).click()
      await page.waitForTimeout(1500)
      await foto('12b-taca-ao-vivo.png')
      const campos = await page.locator('canvas').count()
      esperar(campos > 0, 'a taça ao vivo devia ter o campo 2D')
      await saltarJogo()
      // Empate depois do prolongamento: a série de penáltis aparece remate a remate antes do resumo.
      const pen = page.getByTestId('penaltis-vivo')
      await pen.or(page.locator('.taca-titulo')).first().waitFor({ timeout: 10000 })
      if (await pen.count()) {
        await foto('12b2-taca-penaltis.png')
        await page.getByRole('button', { name: 'Saltar os penáltis' }).click()
        await page.getByRole('button', { name: 'Ver o resumo' }).click()
      }
      await page.locator('.taca-titulo').waitFor({ timeout: 10000 })
      await foto('12c-taca-resumo.png')
      esperar(await page.locator('.analise-jogo').count() === 1, 'o resumo da taça devia ter a análise do jogo')
      esperar(await page.getByRole('button', { name: 'Partilhar o jogo' }).count() === 1, 'a taça devia ter o botão Partilhar o jogo')
      if (await page.getByTestId('ver-resumo').count()) {
        await page.getByTestId('ver-resumo').click()
        await page.getByTestId('repeticao').waitFor({ timeout: 5000 })
        await page.waitForTimeout(1200)
        await foto('12c2-taca-momentos.png')
        await page.getByTestId('ver-resumo').click()
      }
      await page.getByRole('button', { name: 'Continuar', exact: true }).click()
      await page.getByText(/Jornada 4 de/).waitFor({ timeout: 5000 })
    }
    await irSep(page, 'Taça')
    await page.getByText('Notícias da taça').waitFor({ timeout: 5000 })
    const jogados = await page.locator('.taca-jogo').count()
    esperar(jogados >= 8, `esperava jogos da taça no quadro, vi ${jogados}`)
    await foto('12d-taca-separador.png')
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
    esperar(sw <= iw + 1, `scrollWidth ${sw} > innerWidth ${iw}`)
    await page.setViewportSize({ width: 1280, height: 800 })
    await foto('12e-taca-separador-pc.png')
  })

  await passo('Europa: grupos das duas provas, jornadas já jogadas e notícias', async () => {
    await irSep(page, 'Europa')
    await page.getByText('Notícias da Europa').waitFor({ timeout: 5000 })
    const grupos = await page.locator('.eu-grupo').count()
    esperar(grupos === 4, `esperava 4 grupos, vi ${grupos}`)
    await foto('13a-europa-pc.png')
    await page.getByRole('button', { name: 'Taça Continental' }).click()
    await page.waitForTimeout(150)
    const jogos = await page.locator('.taca-jogo').count()
    esperar(jogos >= 8, `esperava 8 jogos da jornada europeia, vi ${jogos}`)
    await page.setViewportSize({ width: 390, height: 844 })
    await foto('13b-europa-telemovel.png')
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
    esperar(sw <= iw + 1, `scrollWidth ${sw} > innerWidth ${iw}`)
    await irSep(page, 'Calendário')
    await foto('13c-calendario-telemovel.png')
  })

  await passo('acontecimento da época: escolher e ver nos momentos da carreira', async () => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.evaluate(async () => {
      // A gravação vem comprimida (z1: + deflate em base64); volta a ir como JSON simples, que também se lê.
      let s = localStorage.getItem('mister-foot:jogo')
      if (s.startsWith('z1:')) {
        const bytes = Uint8Array.from(atob(s.slice(3)), (c) => c.charCodeAt(0))
        s = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
      }
      const j = JSON.parse(s)
      j.eventos ??= { seq: 0, historico: [], usados: {} }
      j.eventos.pendente = {
        id: 99, ano: j.epoca.ano, jornada: j.epoca.jornada, tipo: 'apostas', titulo: 'Casa de apostas quer a camisola',
        texto: 'Teste do fumo.', padrao: 1,
        opcoes: [
          { texto: 'Aceitar o dinheiro', dinheiro: 50000, adeptos: -7, manchete: 'Casa de apostas na camisola: adeptos protestam' },
          { texto: 'Recusar', adeptos: 4, manchete: 'Clube recusa' },
        ],
      }
      localStorage.setItem('mister-foot:jogo', JSON.stringify(j))
    })
    await page.reload()
    const ev = page.getByTestId('evento')
    await ev.waitFor({ timeout: 5000 })
    await foto('14a-acontecimento.png')
    await ev.getByRole('button', { name: /Aceitar o dinheiro/ }).click()
    await ev.waitFor({ state: 'detached', timeout: 5000 })
    await irSep(page, 'História')
    await page.getByText('Momentos da carreira').waitFor({ timeout: 5000 })
    await foto('14b-momentos.png')
    const pt = page.getByTestId('panteao')
    await pt.scrollIntoViewIfNeeded()
    const glorias = await pt.locator('.pt-idolo').count()
    esperar(glorias >= 2, `esperava as glórias do clube no panteão (vi ${glorias})`)
    await pt.getByRole('button', { name: /Retirar a camisola/ }).first().click()
    await pt.getByText(/retirada em/).waitFor({ timeout: 3000 })
    await foto('14c-panteao.png')
    await irSep(page, 'Carreira')
    const ds = page.getByTestId('desafios')
    await ds.scrollIntoViewIfNeeded()
    await ds.locator('.ds-livre', { hasText: 'Invencíveis' }).getByRole('button', { name: 'Aceitar desafio' }).click()
    await ds.locator('.ds-ativo', { hasText: 'Invencíveis' }).waitFor({ timeout: 3000 })
    await foto('14d-desafios.png')
  })

  await passo('cartas ganhas: carta de treino num jogador e folga ao plantel', async () => {
    // Sair para o menu grava o que estiver pendente (senão a gravação do jogo apaga a injeção).
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.waitForTimeout(2500)
    await page.evaluate(async () => {
      let s = localStorage.getItem('mister-foot:jogo')
      if (s.startsWith('z1:')) {
        const bytes = Uint8Array.from(atob(s.slice(3)), (c) => c.charCodeAt(0))
        s = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
      }
      const j = JSON.parse(s)
      j.metas ??= { xp: 0, feito: '', series: { v: 0, inv: 0, limpas: 0 }, marcos: [], conquistasPagas: {} }
      j.metas.cartas = { treino: 1, folga: 1 }
      localStorage.setItem('mister-foot:jogo', JSON.stringify(j))
    })
    await page.reload()
    await irSep(page, 'Jogo')
    const ct = page.getByTestId('cartas-treino')
    await ct.waitFor({ timeout: 5000 }).catch(async (e) => { await page.screenshot({ path: `${OUT}/14e-erro.png`, fullPage: true }); throw e })
    await ct.scrollIntoViewIfNeeded()
    await ct.screenshot({ path: `${OUT}/14e-cartas.png` })
    const sel = ct.locator('select')
    const val = await sel.locator('option').nth(1).getAttribute('value')
    await sel.selectOption(val)
    await ct.getByRole('button', { name: 'Usar' }).click()
    await ct.getByText(/treinou à parte/).waitFor({ timeout: 3000 })
    await ct.getByRole('button', { name: 'Dar folga' }).click()
    await ct.getByText(/Dia de folga/).waitFor({ timeout: 3000 })
    esperar(await ct.getByRole('button').count() === 0, 'as cartas gastas ainda têm botões')
  })

  await passo('passar para outro aparelho: ficheiro, código colado e mesma carreira', async () => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.getByRole('button', { name: 'Menu' }).click()
    const passar = page.getByRole('region', { name: 'Passar para outro aparelho' })
    const [dl] = await Promise.all([page.waitForEvent('download'), passar.getByRole('button', { name: 'Guardar ficheiro' }).click()])
    const caminho = await dl.path()
    esperar(/^mister-foot-.*\.txt$/.test(dl.suggestedFilename()), `nome estranho: ${dl.suggestedFilename()}`)
    const codigo = (await import('node:fs')).readFileSync(caminho, 'utf8')
    esperar(codigo.startsWith('MF1.'), 'o ficheiro não tem o código')
    // Código cortado ao colar: avisa e não abre nada.
    await passar.getByRole('button', { name: 'Colar código' }).click()
    await passar.getByLabel('Código da carreira').fill(codigo.slice(0, codigo.length - 30))
    await passar.getByRole('button', { name: 'Ler código' }).click()
    await passar.getByText(/incompleto|caracteres a mais/).waitFor({ timeout: 3000 })
    // Código inteiro: é a mesma carreira, por isso atualiza o espaço 1 em vez de ocupar outro.
    await passar.getByLabel('Código da carreira').fill(codigo)
    await passar.getByRole('button', { name: 'Ler código' }).click()
    await passar.getByText('Atualiza a mesma carreira no espaço 1.').waitFor({ timeout: 3000 })
    await foto('14-passar-aparelho.png')
    await passar.getByRole('button', { name: 'Cancelar' }).click()
    // Abrir o ficheiro de uma carreira diferente (sem id igual) vai para o espaço 2.
    const outra = JSON.parse((await import('node:zlib')).inflateRawSync(Buffer.from(codigo.split('.')[2], 'base64')).toString('utf8'))
    outra.jogo.criado = 'outro-aparelho'
    const caminho2 = caminho + '-outra.json'
    ;(await import('node:fs')).writeFileSync(caminho2, JSON.stringify(outra))
    await page.getByLabel('Ficheiro da cópia de segurança').setInputFiles(caminho2)
    await passar.getByText('Vai para o espaço 2; a carreira atual fica guardada.').waitFor({ timeout: 3000 })
    await passar.getByRole('button', { name: 'Receber e jogar' }).click()
    await page.locator('.topo-dinheiro').waitFor({ timeout: 5000 })
  })

  await passo('carreiras guardadas: jogo novo no espaço 3, voltar ao 1 e apagar o 3', async () => {
    const clube = (await page.locator('.topo-info h2').textContent())?.trim()
    await page.getByRole('button', { name: 'Menu' }).click()
    const espacos = page.getByRole('region', { name: 'Carreiras guardadas' })
    await espacos.waitFor({ timeout: 5000 })
    esperar((await espacos.getByTestId('espaco-1').textContent()).includes(clube), 'espaço 1 sem a carreira')
    esperar((await espacos.getByTestId('espaco-2').textContent()).includes('Em uso'), 'espaço 2 não está em uso')
    await page.getByText('O jogo novo fica no espaço 3; a carreira atual continua no espaço 2.').waitFor({ timeout: 3000 })
    await page.getByPlaceholder('Mister').fill('Outro')
    await page.getByPlaceholder('aleatória').fill('4242')
    await page.locator('label.dif').filter({ hasText: 'Difícil' }).click()
    await page.getByText('Cofre curto').waitFor({ timeout: 3000 })
    await page.getByRole('button', { name: 'Gerar mundo' }).click()
    await page.getByText('Escolhe o teu clube').first().waitFor({ timeout: 10000 })
    await page.locator('button.cartao.clube').nth(2).click()
    await page.getByRole('button', { name: 'Assinar contrato' }).click()
    await page.getByRole('button', { name: 'Jogar jornada' }).waitFor({ timeout: 10000 })
    const novo = (await page.locator('.topo-info h2').textContent())?.trim()
    await page.getByRole('button', { name: 'Menu' }).click()
    esperar((await espacos.getByTestId('espaco-3').textContent()).includes(novo), 'espaço 3 sem o jogo novo')
    esperar((await espacos.getByTestId('espaco-3').textContent()).includes('Difícil'), 'espaço 3 sem a dificuldade')
    await page.getByText('Os 3 espaços estão ocupados').first().waitFor({ timeout: 3000 })
    await foto('15-carreiras.png')
    await espacos.getByTestId('espaco-1').getByRole('button', { name: 'Abrir' }).click()
    await page.locator('.topo-dinheiro').waitFor({ timeout: 5000 })
    esperar((await page.locator('.topo-info h2').textContent())?.trim() === clube, 'não abriu a carreira do espaço 1')
    await page.reload({ waitUntil: 'networkidle' })
    esperar((await page.locator('.topo-info h2').textContent())?.trim() === clube, 'recarregar não manteve o espaço 1')
    await page.getByRole('button', { name: 'Menu' }).click()
    page.once('dialog', (d) => d.accept())
    await espacos.getByRole('button', { name: 'Apagar carreira do espaço 3' }).click()
    await page.waitForTimeout(200)
    esperar((await espacos.getByTestId('espaco-3').textContent()).includes('Vazio'), 'espaço 3 não ficou vazio')
  })

  await ctx.close()

  await passo('inglês (beta): ecrã inicial, escolher clube e separadores', async () => {
    const c3 = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const p3 = await c3.newPage()
    p3.on('pageerror', (e) => erros.push(`pageerror (inglês): ${e.message}`))
    await p3.goto(URL_BASE, { waitUntil: 'networkidle' })
    await p3.getByRole('button', { name: 'English (beta)' }).click()
    await p3.getByRole('heading', { name: 'New game' }).waitFor({ timeout: 10000 })
    await p3.getByRole('button', { name: 'Generate world' }).click()
    await p3.getByText('Choose your club').first().waitFor({ timeout: 10000 })
    await p3.locator('button.cartao.clube').first().click()
    await p3.getByRole('button', { name: 'Sign contract' }).click()
    await p3.getByRole('button', { name: 'Play matchday' }).waitFor({ timeout: 10000 })
    await irSep(p3, 'Plantel')
    await p3.getByRole('button', { name: 'Squad', exact: true }).waitFor({ timeout: 5000 })
    await p3.waitForTimeout(300)
    await p3.screenshot({ path: join(OUT, '17-ingles.png') })
    await p3.getByRole('button', { name: 'Menu' }).click()
    await p3.getByRole('button', { name: 'Português' }).click()
    await p3.getByRole('button', { name: 'Jogar jornada' }).waitFor({ timeout: 10000 })
    await c3.close()
  })

  await passo('app instalável: manifesto, abre e joga sem rede (letras incluídas), aviso de rede', async () => {
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const p2 = await c2.newPage()
    p2.on('pageerror', (e) => erros.push(`pageerror (offline): ${e.message}`))
    await p2.goto(URL_BASE, { waitUntil: 'networkidle' })
    const man = await p2.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json())
    esperar(man.display === 'standalone' && man.icons.some((i) => i.purpose === 'maskable'), 'manifesto incompleto')
    await p2.evaluate(() => navigator.serviceWorker.ready)
    await p2.waitForFunction(async () => (await caches.keys()).length > 0 && (await (await caches.open((await caches.keys())[0])).keys()).some((r) => /assets\/.*\.js/.test(r.url)), null, { timeout: 10000 })
    // As letras (woff2 pedidas pelo css) também ficam guardadas, e o rodapé diz que está pronto.
    await p2.waitForFunction(async () => (await (await caches.open((await caches.keys())[0])).keys()).some((r) => /\.woff2$/.test(r.url)), null, { timeout: 10000 })
    await p2.reload({ waitUntil: 'networkidle' })
    await p2.getByTestId('pronto-offline').waitFor({ timeout: 10000 })
    await c2.setOffline(true)
    await p2.reload({ waitUntil: 'load' })
    await p2.getByRole('heading', { name: 'Mister-foot' }).first().waitFor({ timeout: 10000 })
    await p2.getByTestId('sem-rede').waitFor({ timeout: 5000 })
    // Sem rede joga-se uma carreira inteira: criar, assinar e jogar uma jornada.
    await p2.getByPlaceholder('Mister').fill('Sem rede')
    await p2.getByRole('button', { name: 'Gerar mundo' }).click()
    await p2.locator('button.cartao.clube').first().click()
    await p2.getByRole('button', { name: 'Assinar contrato' }).click()
    await p2.getByRole('button', { name: 'Jogar jornada' }).click()
    await p2.getByRole('button', { name: 'Saltar para o fim' }).click()
    await p2.getByRole('button', { name: 'Sim, saltar' }).click()
    await p2.screenshot({ path: join(OUT, '16-sem-rede.png') })
    esperar(await p2.evaluate(() => document.fonts.check('700 20px "Barlow Condensed"')), 'letra de títulos não carregou sem rede')
    await c2.setOffline(false)
    await p2.evaluate(() => window.dispatchEvent(new Event('online')))
    await p2.getByTestId('sem-rede').waitFor({ state: 'detached', timeout: 5000 })
    await c2.close()
  })
  await passo('avisos: ligar, golo/intervalo com o jogo escondido (sem parar nas repetições), número no ícone', async () => {
    const c4 = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['notifications'] })
    await c4.addInitScript(() => {
      window.__avisos = []
      // O Chromium sem ecrã nega sempre as notificações: finge que o utilizador deixou.
      Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' })
      Notification.requestPermission = () => Promise.resolve('granted')
      Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => (window.__escondido ? 'hidden' : 'visible') })
      if (self.ServiceWorkerRegistration) ServiceWorkerRegistration.prototype.showNotification = function (t) { window.__avisos.push(t); return Promise.resolve() }
      navigator.setAppBadge = (n) => { window.__icone = n; return Promise.resolve() }
      navigator.clearAppBadge = () => { window.__icone = 0; return Promise.resolve() }
    })
    const p4 = await c4.newPage()
    p4.on('pageerror', (e) => erros.push(`pageerror (avisos): ${e.message}`))
    await p4.goto(URL_BASE, { waitUntil: 'networkidle' })
    await p4.evaluate(() => navigator.serviceWorker.ready)
    const av = p4.getByRole('region', { name: 'Avisos' })
    await av.getByRole('button', { name: 'Ligar avisos' }).click()
    await av.getByRole('button', { name: 'Desligar avisos' }).waitFor({ timeout: 5000 })
    await p4.getByPlaceholder('Mister').fill('Avisos')
    await p4.getByRole('button', { name: 'Gerar mundo' }).click()
    await p4.locator('button.cartao.clube').first().click()
    await p4.getByRole('button', { name: 'Assinar contrato' }).click()
    // Com o jogo escondido as repetições não o param: só o intervalo espera pelo mister.
    await p4.evaluate(() => { window.__escondido = true })
    await p4.getByRole('button', { name: 'Jogar jornada' }).click()
    await p4.getByRole('button', { name: '4x' }).click()
    // Para à espera do mister no intervalo (ou antes, numa lesão ou num penálti): tem de haver aviso.
    await p4.waitForFunction(() => window.__avisos.some((t) => /^(Intervalo|Lesão|Penálti)/.test(t)), null, { timeout: 90000 })
    const avisos = await p4.evaluate(() => window.__avisos)
    esperar(avisos.every((t) => /^(Golo!|Intervalo|Lesão|Penálti)/.test(t)), `avisos estranhos: ${avisos.join(' | ')}`)
    esperar(await p4.evaluate(() => typeof window.__icone === 'number'), 'o número no ícone da app não foi atualizado')
    await c4.close()
  })
} finally {
  await browser.close()
}

await passo('sem erros na consola', async () => {
  esperar(erros.length === 0, erros.join(' | '))
})

console.log(falhas ? `\n${falhas} passo(s) falharam` : '\nTudo bem.')
console.log(`Capturas em ${OUT}`)
process.exit(falhas ? 1 : 0)
