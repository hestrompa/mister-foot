// Contrato comum do M1: tipos de jogo, eventos e época.
// motor.ts e epoca.ts implementam as funções declaradas nos seus ficheiros;
// a UI só usa o que está aqui e as funções exportadas por esses dois ficheiros.
import type { Revisao } from './var'
import type { Estilo, PlanoJogo } from './plano'

/** Formação "D-M-A". As do menu estão em FORMACOES; outras nascem a arrastar jogadores (ver posicoes.ts). */
export type Formacao = `${number}-${number}-${number}`
export type FormacaoMenu = '4-4-2' | '4-3-3' | '4-5-1' | '3-5-2' | '3-4-3' | '5-3-2' | '5-4-1' | '4-2-4' | '5-0-5'

/** Quantos DEF, MED e AV cada formação do menu usa (o GR é sempre 1). Para qualquer formação, usar posicoes.contagem. */
export const FORMACOES: Record<FormacaoMenu, [number, number, number]> = {
  '4-4-2': [4, 4, 2], '4-3-3': [4, 3, 3], '4-5-1': [4, 5, 1], '3-5-2': [3, 5, 2], '3-4-3': [3, 4, 3],
  '5-3-2': [5, 3, 2], '5-4-1': [5, 4, 1], '4-2-4': [4, 2, 4], '5-0-5': [5, 0, 5],
}

export type Postura = 'defensiva' | 'equilibrada' | 'ofensiva'

export interface Escalacao {
  formacao: Formacao
  postura: Postura
  /** 11 ids: o primeiro é o guarda-redes, depois DEF, MED e AV pela ordem da formação. */
  titulares: number[]
  /** Até 9 suplentes. */
  suplentes: number[]
  /** Marcação, bolas paradas e instruções individuais (ver plano.ts). Sem plano, joga-se o habitual. */
  plano?: PlanoJogo
  /**
   * Onde cada lugar joga, em metros (x da própria baliza, y de 0 a 68), pela ordem de `titulares`.
   * Sem isto, cada um fica na posição base da formação (ver posicoes.ts).
   */
  posicoes?: [number, number][]
}

export type Lado = 'casa' | 'fora'

/** Matéria-prima das futuras repetições 2D: como nasceu e acabou um lance. */
export interface Lance {
  origem: 'jogada' | 'contra' | 'canto' | 'livre' | 'penalti' | 'longe'
  /** Quem fez o último passe (se houve). */
  passadorId?: number
  rematadorId: number
  defensorId?: number
  guardaRedesId?: number
  desfecho: 'golo' | 'defesa' | 'poste' | 'fora'
  /** Lado do campo por onde veio: -1 esquerda, 0 meio, 1 direita. */
  corredor: -1 | 0 | 1
  /** Esquema ensaiado nas bolas paradas (canto/livre) ou remate de fora por instrução. */
  esquema?: 'area' | 'curto' | 'entrada' | 'direto' | 'cruzar'
  /** Quem marcava o rematador de perto (marcação individual), se havia. */
  marcadorId?: number
  /** Lance com a marca do estilo da equipa: jogada de posse, bola longa de cabeça (direto) ou contra-ataque. */
  estilo?: Estilo
  /** Recarga: antes deste remate houve outro (de `rematadorId`, servido por `passadorId`) que o guarda-redes defendeu para a frente ou bateu no poste. */
  recarga?: { rematadorId: number; desfecho: 'defesa' | 'poste'; passadorId?: number }
  /** Livre direto que bateu na barreira. */
  barreira?: boolean
<<<<<<< HEAD
  /** A jogada nasceu de uma bola ganha alta (pressão) no meio-campo do adversário. */
  recuperacao?: boolean
=======
  /** Jogada corrida com bola nas costas da defesa (pesa mais contra uma linha alta). */
  costas?: true
>>>>>>> origin/main
  /** A falta que deu o livre ou o penálti: quem a fez e quem a sofreu. */
  falta?: { faltosoId: number; sofreuId: number }
}

export type TipoEvento =
  | 'golo' | 'oportunidade' | 'amarelo' | 'vermelho' | 'lesao' | 'substituicao'
  | 'intervalo' | 'fim' | 'postura'
  /** Linha de relato sobre o jogo (estilos, padrões); não mexe em nada. */
  | 'relato'
  /** VAR e pedidos de revisão: um golo anulado (o evento do golo passa a 'var') ou o anúncio de uma revisão. */
  | 'var'

export interface EventoJogo {
  minuto: number
  tipo: TipoEvento
  lado: Lado
  /** Marcador, jogador do cartão, lesionado, quem sai. */
  jogadorId?: number
  /** Assistência, ou quem entra numa substituição. */
  outroId?: number
  /** Jogos de baixa numa lesão. */
  duracao?: number
  /** Tipo de lesão (ver lesoes.ts). */
  tipoLesao?: string
  /** Para golos e oportunidades. */
  lance?: Lance
  /** Linha de relato curta em pt-PT (ex.: "Golo! R. Tavares de cabeça."). */
  texto: string
  /** Minuto do prolongamento (91 a 120 da taça), não dos descontos da 2.ª parte. */
  prol?: true
  /** Verdade do lance para o VAR e para os pedidos de revisão (ver var.ts). Jogos antigos não têm. */
  rev?: Revisao
  /** Aviso do adjunto ao mister (leitura do jogo): a UI mostra-o com o botão do ajuste. */
  adjunto?: boolean
}

export interface EstatJogo {
  /** Posse em %, casa e fora (somam 100). */
  posse: [number, number]
  remates: [number, number]
  rematesBaliza: [number, number]
  cantos: [number, number]
  amarelos: [number, number]
  vermelhos: [number, number]
  /** Passes (casa, fora). Jogos antigos não têm. */
  passes?: [number, number]
  /** Remates nascidos de contra-ataques. Jogos antigos não têm. */
  contras?: [number, number]
  /** Faltas assinaladas (casa, fora): dependem do árbitro e de quem corre atrás da bola. Jogos antigos não têm. */
  faltas?: [number, number]
  /** Foras de jogo de quem ataca (casa, fora). Jogos antigos não têm. */
  foras?: [number, number]
  /** Território: % dos minutos com a bola no meio-campo do adversário (casa, fora). */
  territorio?: [number, number]
  /** Bolas ganhas altas, no meio-campo do adversário (pressão), por lado. */
  recuperacoes?: [number, number]
}

export interface Partida {
  id: string
  competicao: 'liga' | 'taca' | 'europa' | 'selecoes'
  /** Na taça é 0. */
  divisao: number
  jornada: number
  casaId: number
  foraId: number
  golos: [number, number]
  eventos: EventoJogo[]
  estat: EstatJogo
  jogada: boolean
  /** Uma linha a explicar o resultado (ex.: "Dominou o meio-campo: 61% de posse."). */
  porque?: string
  /** Espectadores e receita de bilheteira do clube da casa. */
  publico?: number
  receita?: number
  /** Taça: desempate por penáltis (casa, fora) e a série [lado 0/1, jogadorId, marcou]. */
  /** Taça: houve prolongamento (até ao minuto 120). */
  prolongamento?: boolean
  penaltis?: [number, number]
  serie?: [0 | 1, number, boolean][]
  /** Escalações iniciais (casa, fora), para a ficha do jogo. */
  onzes?: [Escalacao, Escalacao]
  /** Nota de cada jogador com nota (0 a 10, uma casa decimal). Ver notas.ts. */
  notas?: Record<number, number>
}

export interface LinhaTabela {
  clubeId: number
  j: number; v: number; e: number; d: number
  gm: number; gs: number; pts: number
  /** Últimos 5 resultados, mais recente no fim. */
  forma: ('V' | 'E' | 'D')[]
}

export interface Indisponivel {
  /** Jogos que ainda falha. */
  jogos: number
  motivo: 'lesao' | 'castigo'
  /** Lesão: tipo (ver lesoes.ts) e duração inicial. */
  tipo?: string
  total?: number
}

export interface EstadoEpoca {
  ano: number
  /** Próxima jornada a jogar (1-based). Quando passa de `totalJornadas`, a época acabou. */
  jornada: number
  totalJornadas: number
  /** calendario[divisao-1][jornada-1] = partidas dessa jornada. */
  calendario: Partida[][][]
  /** Amarelos acumulados por jogador (5 = 1 jogo de castigo, depois volta a 0). */
  amarelos: Record<number, number>
  indisponiveis: Record<number, Indisponivel>
  /** Golos marcados na época por jogador, para a lista de melhores marcadores. */
  marcadores: Record<number, number>
  /** Balanço da última jornada por clube (bilheteira, receitas fixas, salários). */
  ultimoBalanco?: Record<number, import('./financas').Balanco>
  /** Situação líquida (caixa menos capital em dívida) de cada clube no arranque da época, para o imposto sobre o lucro. */
  liquidoInicio?: Record<number, number>
}

export interface ResumoEpoca {
  ano: number
  campeoes: { divisao: number; clubeId: number }[]
  subidas: { divisao: number; clubeIds: number[] }[]
  descidas: { divisao: number; clubeIds: number[] }[]
  melhorMarcador: { jogadorId: number; golos: number } | null
  /** Lucro da época e imposto pago (IRC) por clube, só para quem teve lucro. */
  impostos?: Record<number, { lucro: number; imposto: number }>
}
