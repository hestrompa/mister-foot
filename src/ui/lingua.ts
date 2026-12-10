// Inglês (beta): traduz no ecrã os menus, botões e títulos mais usados, sem mexer nos componentes.
// Um MutationObserver troca os textos que estão no dicionário (ou batem num padrão); o resto
// (notícias, relato, nomes) fica em português. Mudar de língua recarrega a página.

export type Lingua = 'pt' | 'en'
const CHAVE = 'mister-foot:lingua'

export function linguaAtual(): Lingua {
  try { return localStorage.getItem(CHAVE) === 'en' ? 'en' : 'pt' } catch { return 'pt' }
}

export function mudarLingua(l: Lingua): void {
  try { localStorage.setItem(CHAVE, l) } catch { /* ignora */ }
  try { location.reload() } catch { /* ignora */ }
}

export const DIC: Record<string, string> = {
  // Condições, ordens rápidas e partilha
  'Condições do jogo': 'Match conditions',
  'Queimar tempo': 'Waste time',
  'Tudo ao ataque': 'All-out attack',
  'Partilhar o jogo': 'Share the match',
  'Partilhar': 'Share',
  'Guardar imagem': 'Save image',
  'Copiar texto': 'Copy text',
  // Ecrã inicial
  'Só mais uma jornada.': 'Just one more matchday.',
  'Continuar carreira': 'Continue career',
  'Novo jogo': 'New game',
  'O teu nome': 'Your name',
  'Semente do mundo': 'World seed',
  '(opcional: o mesmo número gera o mesmo mundo)': '(optional: the same number generates the same world)',
  'aleatória': 'random',
  'Dificuldade': 'Difficulty',
  'Fácil': 'Easy',
  'Normal': 'Normal',
  'Difícil': 'Hard',
  'Mais dinheiro no arranque e uma direção paciente.': 'More money at the start and a patient board.',
  'O jogo como foi pensado.': 'The game as designed.',
  'Cofre curto e uma direção que não perdoa.': 'Tight budget and an unforgiving board.',
  'Campeonatos estrangeiros': 'Foreign leagues',
  'Gerar mundo': 'Generate world',
  'Carreiras guardadas': 'Saved careers',
  'Vazio': 'Empty',
  'Em uso': 'In use',
  'Abrir': 'Open',
  'Apagar': 'Delete',
  'Novidades': "What's new",
  'Cópia de segurança': 'Backup',
  'Guardar cópia num ficheiro': 'Save backup to a file',
  'Abrir cópia de segurança': 'Open backup',
  'Instalar': 'Install',
  'Instalar o Mister-foot': 'Install Mister-foot',
  'Fica com ícone próprio, abre em ecrã inteiro e joga-se sem internet.': 'Gets its own icon, opens full screen and plays offline.',
  'Instalar no iPhone ou iPad': 'Install on iPhone or iPad',
  'Idioma': 'Language',
  'Português': 'Português',
  'clubes e jogadores fictícios': 'fictional clubs and players',
  'Escolhe o teu clube': 'Choose your club',
  'Assinar contrato': 'Sign contract',
  'Voltar': 'Back',
  // Separadores
  'Jogo': 'Match',
  'Próximo jogo': 'Next match',
  'Competições': 'Competitions',
  'Provas': 'Comps',
  'Plantel': 'Squad',
  'Balneário': 'Dressing room',
  'Staff': 'Staff',
  'Mercado': 'Transfers',
  'Taça': 'Cup',
  'Europa': 'Europe',
  'Classificação': 'Table',
  'Calendário': 'Fixtures',
  'Clube': 'Club',
  'Carreira': 'Career',
  'Divisões': 'Divisions',
  'Imprensa': 'Press',
  'História': 'History',
  'Menu': 'Menu',
  // Jogo e pré-jogo
  'Jogar jornada': 'Play matchday',
  'Jogar a taça': 'Play cup match',
  'Pré-jogo': 'Pre-match',
  'Pré-época': 'Pre-season',
  'Antevisão': 'Preview',
  'Onze inicial': 'Starting XI',
  'Onze': 'XI',
  'Banco e restantes': 'Bench and others',
  'Escalação automática': 'Auto pick',
  'Formação': 'Formation',
  'Tática e adversário': 'Tactics and opponent',
  'Plano de jogo': 'Game plan',
  'Adversário': 'Opponent',
  'Defensiva': 'Defensive',
  'Equilibrada': 'Balanced',
  'Ofensiva': 'Attacking',
  'Meio-campo': 'Midfield',
  'Ataque': 'Attack',
  'Defesa': 'Defence',
  'Posse': 'Possession',
  'Remates': 'Shots',
  'Pausa': 'Pause',
  'Equipa': 'Team',
  'Som': 'Sound',
  'Sem som': 'Muted',
  'Repetições: golos e ocasiões': 'Replays: goals and chances',
  'Repetições: só golos': 'Replays: goals only',
  'Repetições: desligadas': 'Replays: off',
  'Saltar para o fim': 'Skip to the end',
  'Saltar para o resultado final?': 'Skip to the final result?',
  'Sim, saltar': 'Yes, skip',
  'Não': 'No',
  'Sim': 'Yes',
  'Ver outra vez': 'Watch again',
  'Câmara: perto': 'Camera: close',
  'Câmara: campo': 'Camera: pitch',
  'Continuar': 'Continue',
  'Fechar': 'Close',
  'Relato': 'Commentary',
  'Notas ao vivo': 'Live ratings',
  'Classificação ao vivo': 'Live table',
  'Outros resultados': 'Other results',
  'Intervalo': 'Half-time',
  'Segunda parte': 'Second half',
  'Final': 'Full time',
  'Em direto': 'Live',
  'EM DIRETO': 'LIVE',
  'GOLO!': 'GOAL!',
  'Golo': 'Goal',
  'Penálti!': 'Penalty!',
  'Grande defesa!': 'Great save!',
  'Falta!': 'Foul!',
  'Amarelo!': 'Yellow!',
  'Vermelho!': 'Red!',
  'Finta!': 'Skill!',
  'Chapéu!': 'Chip!',
  'Tabelinha!': 'One-two!',
  'Vitória': 'Win',
  'Empate': 'Draw',
  'Derrota': 'Loss',
  'Resultado': 'Result',
  'O árbitro apita para o início.': 'The referee blows for kick-off.',
  // Plantel e tabelas
  'Pos': 'Pos',
  'Pos.': 'Pos.',
  'Nome': 'Name',
  'Força': 'Strength',
  'Idade': 'Age',
  'Forma': 'Form',
  'Moral': 'Morale',
  'Valor': 'Value',
  'Salário': 'Wage',
  'Contrato': 'Contract',
  'Potencial': 'Potential',
  'Nota': 'Rating',
  'Estado': 'Status',
  'Lesionado': 'Injured',
  'Expulso': 'Sent off',
  'Capitão': 'Captain',
  'Pts': 'Pts',
  'DG': 'GD',
  'Jogos': 'Games',
  'Jogadores': 'Players',
  'Época': 'Season',
  'Dinheiro': 'Money',
  'Estádio': 'Stadium',
  'Lugar': 'Place',
  // Carreira, mercado, staff
  'Confiança da direção': 'Board confidence',
  'Objetivos da época': 'Season objectives',
  'Ofertas de outros clubes': 'Offers from other clubs',
  'Mensagens': 'Messages',
  'Histórico': 'History',
  'Aceitar': 'Accept',
  'Recusar': 'Decline',
  'Contratar': 'Sign',
  'Dispensar': 'Release',
  'Renovar': 'Renew',
  'Pôr à venda': 'Transfer list',
  'Retirar': 'Withdraw',
  'Emprestar': 'Loan out',
  'Leilão': 'Auction',
  'Preço': 'Price',
  'Treino': 'Training',
  'Treino individual': 'Individual training',
  'Intensidade': 'Intensity',
  'Departamento médico': 'Medical department',
  'Ambiente': 'Atmosphere',
  'Promessas': 'Promises',
  'Editar': 'Edit',
  'Contas da época': 'Season finances',
  'Receitas': 'Income',
  'Salários': 'Wages',
  'Começar nova época': 'Start new season',
  'Primeiros passos': 'First steps',
  'Esconder todas as dicas': 'Hide all tips',
  'Percebido': 'Got it',
  'Médio': 'Midfielder',
  'Avançado': 'Forward',
  'Defesa central': 'Centre-back',
  'Guarda-redes': 'Goalkeeper',
  '· Época': '· Season',
  'Forte': 'Best',
  'Ponto forte': 'Best attribute',
  'Atributo na tabela': 'Attribute in table',
  'O teu plantel': 'Your squad',
  'O teu clube': 'Your club',
  'A tua carreira': 'Your career',
  'GR': 'GK',
  'MED': 'MID',
  'AV': 'FW',
  'Jogar': 'Play',
  'Adeptos': 'Fans',
  'Notícias': 'News',
  'Saltar': 'Skip',
}

const PADROES: [RegExp, (...m: string[]) => string][] = [
  [/^Época (\d{4})\/(\d{2})$/, (_, a, b) => `Season ${a}/${b}`],
  [/^(\d+)\.ª Divisão$/, (_, n) => `Division ${n}`],
  [/^(\d+)\.ª DIVISÃO · JORNADA (\d+)$/, (_, n, j) => `DIVISION ${n} · MATCHDAY ${j}`],
  [/^(\d+) anos?$/, (_, n) => `${n} year${n === '1' ? '' : 's'}`],
  [/^Jornada (\d+)$/, (_, n) => `Matchday ${n}`],
  [/^Mister (.+)$/, (_, n) => `Manager ${n}`],
  [/^O jogo novo fica no espaço (\d); a carreira atual continua no espaço (\d)\.$/, (_, n, a) => `The new game goes into slot ${n}; your current career stays in slot ${a}.`],
  [/^(.+) \((\d+|!)\)$/, (_, base, n) => DIC[base] ? `${DIC[base]} (${n})` : `${base} (${n})`],
  [/^Dificuldade: (.+)$/, (_, d) => `Difficulty: ${DIC[d] ?? d}`],
]

export function traduzir(texto: string): string {
  const t = texto.trim()
  if (!t || t.length > 140) return texto
  let r = DIC[t]
  if (r === undefined) {
    for (const [re, f] of PADROES) {
      const m = t.match(re)
      if (m) { const x = f(...m); if (x !== t) { r = x; break } }
    }
  }
  if (r === undefined) return texto
  const i = texto.indexOf(t)
  return texto.slice(0, i) + r + texto.slice(i + t.length)
}

function traduzirNo(no: Node): void {
  if (no.nodeType === Node.TEXT_NODE) {
    const v = no.nodeValue ?? ''
    const n = traduzir(v)
    if (n !== v) no.nodeValue = n
    return
  }
  if (no.nodeType !== Node.ELEMENT_NODE) return
  const el = no as Element
  if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return
  for (const a of ['placeholder', 'title']) {
    const v = el.getAttribute(a)
    if (v) { const n = traduzir(v); if (n !== v) el.setAttribute(a, n) }
  }
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  let c: Node | null = w.nextNode()
  while (c) {
    if (c.nodeType === Node.TEXT_NODE) traduzirNo(c)
    else {
      const e = c as Element
      for (const a of ['placeholder', 'title']) {
        const v = e.getAttribute(a)
        if (v) { const n = traduzir(v); if (n !== v) e.setAttribute(a, n) }
      }
    }
    c = w.nextNode()
  }
}

/** Liga a tradução no ecrã (só se a língua escolhida for inglês). */
export function iniciarLingua(): void {
  if (linguaAtual() !== 'en' || typeof document === 'undefined') return
  try {
    document.documentElement.lang = 'en'
    const raiz = document.body
    traduzirNo(raiz)
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') traduzirNo(m.target)
        else if (m.type === 'attributes') traduzirNo(m.target)
        else m.addedNodes.forEach(traduzirNo)
      }
    }).observe(raiz, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title'] })
  } catch { /* fica em português */ }
}
