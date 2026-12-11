// "Porque perdemos?": análise pós-jogo do meu jogo, feita com os números que o motor juntou durante o jogo
// (meio-campo, golos esperados, energia, de onde vieram os golos). Diz as causas que mais pesaram e dá uma
// sugestão concreta (algumas aplicam-se ao plano com um botão). Não mexe no jogo: só lê.
import type { Mundo } from './types'
import type { Lado, Partida, EventoJogo } from './partida'
import type { AcumAnalise, EstadoJogo } from './motor'
import { atributo } from './atributos'
import { comInstrucao, type PlanoJogo } from './plano'
import { contagem } from './posicoes'
import type { Sugestao } from './relatorio'

export type TipoCausa = 'meio' | 'linha' | 'cansaco' | 'bolas' | 'eficacia' | 'sorte' | 'expulsao' | 'forca' | 'pressao' | 'ataque' | 'contra' | 'defesa'

export interface CausaJogo {
  tipo: TipoCausa
  texto: string
  /** Quanto pesou (para ordenar). */
  peso: number
  /** A nosso favor (true) ou contra (false). */
  bom: boolean
  sugestao?: Sugestao
}

export interface AnaliseJogo {
  resultado: 'V' | 'E' | 'D'
  titulo: string
  /** As causas que mais pesaram (até 3), pela ordem do peso. */
  causas: CausaJogo[]
  /** O que fazer no próximo jogo (vem da causa contra mais pesada que tem sugestão). */
  sugestao?: Sugestao
  numeros: {
    posse: [number, number]
    /** Posse por parte, do meu lado. */
    posseParte: [number, number]
    xg: [number, number]
    remates: [number, number]
    /** Energia média dos jogadores de campo na última meia hora (0 a 100), ou undefined se não se chegou lá. */
    energia?: [number, number]
  }
}

const r1 = (v: number) => Math.round(v * 10) / 10
const virg = (v: number) => r1(v).toFixed(1).replace('.', ',')

function golosDe(p: Partida, lado: Lado): EventoJogo[] {
  return p.eventos.filter((e) => e.tipo === 'golo' && e.lado === lado)
}

/** Análise do jogo visto do lado `lado`. Devolve null se o jogo não tiver os números (gravações antigas). */
export function analisarJogo(mundo: Mundo, estado: EstadoJogo, lado: Lado): AnaliseJogo | null {
  const an = estado.analise as AcumAnalise | undefined
  const p = estado.partida
  if (!an || an.min[0] + an.min[1] < 10) return null
  const eu = lado === 'casa' ? 0 : 1, ele = 1 - eu
  const adv: Lado = lado === 'casa' ? 'fora' : 'casa'
  const par = <T,>(t: [T, T]): [T, T] => [t[eu], t[ele]]
  const gol = par(p.golos)
  const resultado = gol[0] > gol[1] ? 'V' : gol[0] < gol[1] ? 'D' : 'E'
  const titulo = resultado === 'V' ? 'Porque ganhámos?' : resultado === 'D' ? 'Porque perdemos?' : 'Porque empatámos?'
  const nomeAdv = mundo.clubes[lado === 'casa' ? p.foraId : p.casaId]?.nome ?? 'o adversário'

  const minTot = an.min[0] + an.min[1]
  const posseCasa = (an.posse[0] + an.posse[1]) / minTot
  const posse: [number, number] = eu === 0 ? [Math.round(100 * posseCasa), 100 - Math.round(100 * posseCasa)] : [100 - Math.round(100 * posseCasa), Math.round(100 * posseCasa)]
  const posseParteCasa = [an.min[0] ? an.posse[0] / an.min[0] : 0.5, an.min[1] ? an.posse[1] / an.min[1] : 0.5]
  const posseParte: [number, number] = [0, 1].map((k) => Math.round(100 * (eu === 0 ? posseParteCasa[k] : 1 - posseParteCasa[k]))) as [number, number]
  const xg: [number, number] = [an.xg[eu] + an.xg[2 + eu], an.xg[ele] + an.xg[2 + ele]]
  const remates = par(p.estat.remates)
  const energia: [number, number] | undefined = an.nEnergia >= 10 ? [Math.round(an.energia[eu] / an.nEnergia), Math.round(an.energia[ele] / an.nEnergia)] : undefined
  const meio = an.meio[eu] / Math.max(1e-6, an.meio[ele])
  const forcaEu = an.meio[eu] + an.ataque[eu] + an.defesa[eu]
  const forcaEle = an.meio[ele] + an.ataque[ele] + an.defesa[ele]
  const forca = forcaEle / Math.max(1e-6, forcaEu)

  const esc = estado.escalacoes[lado]
  const escAdv = estado.escalacoes[adv]
  const plano = esc.plano
  const planoAdv = escAdv.plano
  const jogs = (ids: number[]) => ids.map((id) => mundo.jogadores[id]).filter(Boolean)
  const meus = jogs(esc.titulares.filter((id) => !estado.fora.includes(id)))
  const deles = jogs(escAdv.titulares.filter((id) => !estado.fora.includes(id)))
  const media = (js: typeof meus, a: Parameters<typeof atributo>[1]) => (js.length ? js.reduce((s, j) => s + atributo(j, a), 0) / js.length : 0)
  const meusAV = meus.filter((j) => j.posicao === 'AV'), meusDEF = meus.filter((j) => j.posicao === 'DEF')
  const delesAV = deles.filter((j) => j.posicao === 'AV')
  const [, nMed] = contagem(esc.formacao)

  const sofridos = golosDe(p, adv)
  const marcados = golosDe(p, lado)
  const bolaParada = (e: EventoJogo) => e.lance?.origem === 'canto' || e.lance?.origem === 'livre'
  const causas: CausaJogo[] = []
  const add = (c: CausaJogo) => causas.push(c)

  // 1. Meio-campo.
  if (posse[0] <= 43 && plano?.estilo !== 'contra') {
    const sug: Sugestao = nMed < 4
      ? { texto: `Joga com mais um médio (por exemplo 4-5-1 ou 3-5-2): com ${nMed} no meio, ${nomeAdv} teve sempre mais gente para tocar a bola.` }
      : media(meusAV, 'vel') >= media(meus, 'vel') + 1
        ? { texto: 'Se o meio não dá para mandar, aproveita a velocidade lá da frente: joga ao contra-ataque.', rotulo: 'Jogar ao contra-ataque', aplicar: (pl) => ({ ...(pl ?? {}), estilo: 'contra' }) }
        : { texto: 'Põe no meio os médios com melhor passe (vê o atributo Passe no plantel): é o passe que segura a bola.' }
    add({ tipo: 'meio', bom: false, peso: (50 - posse[0]) / 4 + Math.max(0, 1 - meio) * 12, texto: `O meio-campo foi de ${nomeAdv}: só ${posse[0]}% de bola.${meio < 0.95 ? ` O meio-campo deles valia ${Math.round(100 / meio) - 100}% mais do que o nosso.` : ' A bola não parava nos nossos pés.'}`, sugestao: sug })
  } else if (posse[0] >= 57) {
    add({ tipo: 'meio', bom: true, peso: (posse[0] - 50) / 4, texto: `Mandámos no meio-campo: ${posse[0]}% de posse.` })
  }

  // 2. Linha alta castigada (bolas nas costas ou contra-ataques).
  const nasCostas = sofridos.filter((e) => e.lance?.costas || e.lance?.origem === 'contra')
  if (plano?.linha === 'alta' && nasCostas.length > 0) {
    const velAV = media(delesAV, 'vel'), velDEF = media(meusDEF, 'vel')
    add({
      tipo: 'linha', bom: false, peso: 4 + 3 * nasCostas.length,
      texto: `A linha alta pagou-se caro: ${nasCostas.length === 1 ? 'um golo' : `${nasCostas.length} golos`} com a bola nas costas da defesa${velAV > velDEF + 1 ? ` (os avançados deles têm velocidade ${Math.round(velAV)}, os nossos centrais ${Math.round(velDEF)})` : ''}.`,
      sugestao: { texto: 'Baixa a linha para média: perde-se um pouco de meio-campo, mas fecha-se o espaço nas costas.', rotulo: 'Linha média', aplicar: (pl) => ({ ...(pl ?? {}), linha: 'media' }) },
    })
  } else if (nasCostas.length >= 2 && plano?.linha !== 'baixa') {
    add({
      tipo: 'contra', bom: false, peso: 3 + 2.5 * nasCostas.length,
      texto: `${nasCostas.length} golos sofridos em saídas rápidas e bolas nas costas.`,
      sugestao: plano?.faltaTatica
        ? { texto: 'Baixa a linha: com a defesa junto à área quase não há bolas nas costas.', rotulo: 'Linha baixa', aplicar: (pl) => ({ ...(pl ?? {}), linha: 'baixa' }) }
        : { texto: 'Corta os contra-ataques com falta tática (mais amarelos, menos saídas deles).', rotulo: 'Falta tática', aplicar: (pl) => ({ ...(pl ?? {}), faltaTatica: true }) },
    })
  }

  // 3. Cansaço: pernas na última meia hora e o que aconteceu depois da hora de jogo.
  if (energia) {
    const sofridosFim = sofridos.filter((e) => e.minuto > 60).length
    const quebra = posseParte[0] - posseParte[1]
    if (energia[0] < 66 && energia[0] < energia[1] - 3 && (sofridosFim > 0 || quebra >= 5)) {
      add({
        tipo: 'cansaco', bom: false, peso: (energia[1] - energia[0]) / 3 + 3 * sofridosFim + Math.max(0, quebra) / 3,
        texto: `Faltaram pernas: na última meia hora os nossos tinham ${energia[0]}% de energia, os deles ${energia[1]}%${sofridosFim ? `, e sofremos ${sofridosFim === 1 ? 'um golo' : `${sofridosFim} golos`} depois dos 60'` : `, e a posse caiu de ${posseParte[0]}% para ${posseParte[1]}%`}.`,
        sugestao: plano?.marcacao === 'pressao'
          ? { texto: 'A pressão alta gasta as pernas mais depressa. Marca à zona e guarda a pressão para quando estiveres a perder.', rotulo: 'Marcar à zona', aplicar: (pl) => ({ ...(pl ?? {}), marcacao: 'zona' }) }
          : { texto: 'Faz as trocas mais cedo (por volta dos 60\') e poupa quem chega cansado: no plantel vês a fadiga de cada um.' },
      })
    } else if (energia[0] > energia[1] + 6 && marcados.some((e) => e.minuto > 60)) {
      add({ tipo: 'cansaco', bom: true, peso: (energia[0] - energia[1]) / 3 + 2, texto: `Acabámos mais frescos (${energia[0]}% contra ${energia[1]}% de energia) e decidimos no fim.` })
    }
  }

  // 4. Bolas paradas.
  const spSofridos = sofridos.filter(bolaParada).length
  const spMarcados = marcados.filter(bolaParada).length
  if (spSofridos > 0) {
    add({
      tipo: 'bolas', bom: false, peso: 3.5 * spSofridos + (resultado === 'D' ? 1 : 0),
      texto: `${spSofridos === 1 ? 'Um golo sofrido' : `${spSofridos} golos sofridos`} de bola parada (cantos e livres).`,
      sugestao: plano?.marcacao === 'homem'
        ? { texto: 'Nos cantos, a marcação individual deixa espaços: à zona cada um guarda a sua parte da área.', rotulo: 'Marcar à zona', aplicar: (pl) => ({ ...(pl ?? {}), marcacao: 'zona' }) }
        : { texto: 'Põe na defesa quem tem mais Físico (é o que ganha as bolas no ar) e treina bolas paradas esta semana.' },
    })
  }
  if (spMarcados > 0) add({ tipo: 'bolas', bom: true, peso: 3 * spMarcados, texto: `${spMarcados === 1 ? 'Um golo' : `${spMarcados} golos`} de bola parada: o esquema ensaiado resultou.` })

  // 5. Eficácia e sorte: golos esperados contra golos marcados.
  const faltou = xg[0] - gol[0]
  const sobrou = gol[1] - xg[1]
  if (faltou >= 0.9 && resultado !== 'V') {
    const rem = meus.filter((j) => j.posicao !== 'GR').sort((a, b) => atributo(b, 'rem') - atributo(a, 'rem'))[0]
    add({
      tipo: 'eficacia', bom: false, peso: 3 * faltou,
      texto: `Faltou pontaria: as nossas ocasiões valiam ${virg(xg[0])} golos e marcámos ${gol[0]}. O plano criou perigo.`,
      sugestao: rem && !plano?.instrucoes?.[rem.id]
        ? { texto: `Mantém o plano. ${rem.curto} é quem remata melhor: manda-o aparecer mais na área.`, rotulo: `${rem.curto} a apoiar o ataque`, aplicar: (pl) => comInstrucao(pl, rem.id, 'subir') as PlanoJogo }
        : { texto: 'Mantém o plano: a criar assim, os golos acabam por aparecer.' },
    })
  }
  if (sobrou >= 0.9 && resultado !== 'V') {
    add({ tipo: 'sorte', bom: false, peso: 2.5 * sobrou, texto: `${nomeAdv} marcou quase tudo o que teve: ${gol[1]} golos em ocasiões que valiam ${virg(xg[1])}.` })
  }
  if (resultado === 'V' && gol[0] - xg[0] >= 0.9) add({ tipo: 'eficacia', bom: true, peso: 2.5 * (gol[0] - xg[0]), texto: `Eficácia máxima: ${gol[0]} golos em ocasiões que valiam ${virg(xg[0])}.` })
  if (resultado !== 'D' && xg[1] - gol[1] >= 1) add({ tipo: 'defesa', bom: true, peso: 2.5 * (xg[1] - gol[1]), texto: `O guarda-redes e a defesa seguraram: as ocasiões deles valiam ${virg(xg[1])} golos.` })

  // 6. Expulsões.
  const verm = par(p.estat.vermelhos)
  if (verm[0] > verm[1]) add({ tipo: 'expulsao', bom: false, peso: 6, texto: 'Ficámos com menos um: a expulsão mudou o jogo.', sugestao: plano?.faltaTatica ? { texto: 'A falta tática dá muitos amarelos: desliga-a se tiveres jogadores nervosos.', rotulo: 'Sem falta tática', aplicar: (pl) => ({ ...(pl ?? {}), faltaTatica: false }) } : undefined })
  else if (verm[1] > verm[0]) add({ tipo: 'expulsao', bom: true, peso: 5, texto: `${nomeAdv} ficou com menos um e aproveitámos.` })

  // 7. Pressão alta deles contra a nossa posse.
  if (plano?.estilo === 'posse' && planoAdv?.marcacao === 'pressao' && posse[0] < 50) {
    add({
      tipo: 'pressao', bom: false, peso: 4 + (50 - posse[0]) / 4,
      texto: `A pressão alta de ${nomeAdv} roubou-nos a saída de bola: a posse não pegou.`,
      sugestao: { texto: 'Contra quem pressiona alto, a bola longa salta por cima da pressão.', rotulo: 'Jogo direto', aplicar: (pl) => ({ ...(pl ?? {}), estilo: 'direto' }) },
    })
  }

  // 8. Muita bola, pouca baliza.
  if (posse[0] >= 52 && xg[0] < 0.9 && gol[0] <= 1) {
    const med = meus.filter((j) => j.posicao === 'MED').sort((a, b) => atributo(b, 'rem') - atributo(a, 'rem'))[0]
    add({
      tipo: 'ataque', bom: false, peso: 3 + (posse[0] - 50) / 5,
      texto: `Muita bola e pouco perigo: ${posse[0]}% de posse, mas as nossas ocasiões só valiam ${virg(xg[0])} golos.`,
      sugestao: med && !plano?.instrucoes?.[med.id]
        ? { texto: `Falta gente na área. Pede a ${med.curto} (o médio que remata melhor) para apoiar o ataque.`, rotulo: `${med.curto} a apoiar o ataque`, aplicar: (pl) => comInstrucao(pl, med.id, 'subir') as PlanoJogo }
        : { texto: 'Falta gente na área: experimenta um avançado a mais ou a postura ofensiva.' },
    })
  }

  // 9. Diferença de qualidade.
  if (forca >= 1.12 && resultado === 'D') {
    add({
      tipo: 'forca', bom: false, peso: (forca - 1) * 25,
      texto: `${nomeAdv} tinha mais qualidade em campo (cerca de ${Math.round((forca - 1) * 100)}% mais força somada).`,
      sugestao: plano?.estilo === 'contra' ? { texto: 'Contra os mais fortes, fecha-te: postura defensiva e linha baixa.', rotulo: 'Linha baixa', aplicar: (pl) => ({ ...(pl ?? {}), linha: 'baixa' }) } : { texto: 'Contra os mais fortes, deixa-lhes a bola e sai rápido.', rotulo: 'Jogar ao contra-ataque', aplicar: (pl) => ({ ...(pl ?? {}), estilo: 'contra' }) },
    })
  } else if (forca <= 1 / 1.12 && resultado === 'V') {
    add({ tipo: 'forca', bom: true, peso: (1 / forca - 1) * 15, texto: 'Fomos mais fortes em todas as linhas e o resultado mostrou-o.' })
  }

  // Ordena: numa derrota primeiro o que correu mal, numa vitória o que correu bem; no empate pesa só o peso.
  const prefere = (c: CausaJogo) => (resultado === 'D' ? (c.bom ? 0 : 10) : resultado === 'V' ? (c.bom ? 10 : 0) : 0)
  causas.sort((a, b) => prefere(b) + b.peso - (prefere(a) + a.peso))
  // Uma derrota tem sempre pelo menos uma razão contra: se nada se destacou, foram os detalhes.
  if (resultado === 'D' && !causas.some((c) => !c.bom)) {
    const primeiro = sofridos[0]
    causas.unshift({
      tipo: 'defesa', bom: false, peso: 1,
      texto: `Perdemos nos detalhes: ocasiões que valiam ${virg(xg[0])} contra ${virg(xg[1])}${primeiro ? `, e o golo deles aos ${primeiro.minuto}' mudou o jogo` : ''}.`,
    })
  }
  const top = causas.slice(0, 3)
  if (!top.length) {
    top.push({
      tipo: 'meio', bom: resultado !== 'D', peso: 0,
      texto: resultado === 'E' ? `Jogo equilibrado: ${posse[0]}% de posse e ocasiões que valiam ${virg(xg[0])} contra ${virg(xg[1])}.` : resultado === 'V' ? `Ganhámos nos detalhes: ocasiões que valiam ${virg(xg[0])} contra ${virg(xg[1])}.` : `Perdemos nos detalhes: ocasiões que valiam ${virg(xg[0])} contra ${virg(xg[1])}.`,
    })
  }
  const contra = causas.filter((c) => !c.bom && c.sugestao).sort((a, b) => b.peso - a.peso)[0]
  let sugestao = contra?.sugestao
  if (!sugestao && resultado === 'D') {
    sugestao = xg[1] > xg[0] + 0.3 && plano?.linha !== 'baixa'
      ? { texto: `${nomeAdv} criou mais do que nós. Num jogo assim, a linha baixa fecha a área e obriga-os a rematar de longe.`, rotulo: 'Linha baixa', aplicar: (pl) => ({ ...(pl ?? {}), linha: 'baixa' }) }
      : { texto: 'O plano não esteve mal: mantém-no e muda pouco. Um jogo perdido nos detalhes não pede uma revolução.' }
  }
  return { resultado, titulo, causas: top, sugestao, numeros: { posse, posseParte, xg: [r1(xg[0]), r1(xg[1])], remates, energia } }
}
