// Novidades das últimas versões, no ecrã inicial (acrescentar no topo a cada versão).
import { useState } from 'react'
import { Icone } from './icones'

export const NOVIDADES: { data: string; itens: string[] }[] = [
  {
    data: '10/12',
    itens: [
      'Identidade nova: logótipo do Mister-foot (um "M" desenhado como uma jogada no quadro tático), ecrã inicial com relvado, ícones próprios em vez de emojis nos botões, e um fim de época com o teu lugar em grande e o selo de subida, descida ou título.',
      'Navegação nova: 5 secções (Jogo, Equipa, Competições, Clube, Mister) em vez de 14 separadores. No PC ficam numa linha com os separadores da secção ao lado; no telemóvel há uma barra em baixo com ícones, e os avisos (propostas, notícias, jogo da taça) aparecem na secção. Títulos e marcadores com letra própria.',
      'Aspeto mais limpo: no separador Jogo os nomes do onze já não são cortados (nota e força numa só linha), os cartões do Clube ficam em grelha certa, os separadores no telemóvel mostram que há mais para a direita e acompanham o que escolhes, e todas as listas de escolha têm o mesmo aspeto.',
      'Jogo ao vivo com cara nova: placar de transmissão com o minuto a piscar, botões com ícones (velocidade, pausa, equipa, repetições, som), relato em linha do tempo com um ícone por lance, e o mesmo estilo nas repetições, nos melhores momentos, na ficha do jogo e nas notas.',
      'Teclado e acessibilidade: anel de foco visível ao navegar com Tab e menos animações para quem pediu "reduzir movimento" no sistema.',
    ],
  },
  {
    data: '04/12',
    itens: [
      'VAR na 1.ª divisão, na Europa e na taça com clubes da 1.ª: golos anulados por fora de jogo (com as linhas traçadas no campo 2D e os centímetros), por falta ou mão; penáltis que caem depois de o árbitro ir ao monitor (simulação dá amarelo), penáltis que o árbitro não viu, e vermelhos que passam a amarelo (ou amarelos que eram vermelho). As bancadas assobiam ou festejam e o relato conta tudo.',
      'Pedir revisão: tens 2 pedidos por jogo sem VAR e 1 com VAR, para um golo sofrido, um vermelho teu ou um penálti que pediste (nos 2 minutos seguintes). Se tiveres razão o pedido não se gasta. Os treinadores da IA também pedem, e podem tirar-te um golo. Depois do jogo, a imprensa fala das polémicas (e dos erros que ninguém reviu) e os adeptos reagem.',
      'Árbitros com perfil a sério: o que apita tudo marca mais faltas e parte o jogo, o que deixa jogar dá a vantagem (mais jogo corrido, mais pernas a sofrer), e há árbitros polémicos que erram muito. As faltas de cada equipa contam-se em cada jogo.',
      'Livres e penáltis nascem das faltas: cada falta tem autor e vítima, e uma falta de quem defende à entrada da área dá um livre perigoso, batido no minuto seguinte. No remate direto a bola pode bater na barreira (menos com um bom batedor); no livre lateral cruza-se para a área e só há cabeceamento se alguém ganhar no ar. Os penáltis vêm de uma falta na área (mais com marcação individual, linha baixa e defesas faltosos) e quem a faz pode ver amarelo. Faltas e foras de jogo aparecem nas estatísticas.',
      'Linha defensiva no plano de jogo e ao vivo: alta (bloco curto, a armadilha do fora de jogo apanha muitos avançados, mas uma bola nas costas que passa deixa-os isolados, sobretudo contra avançados rápidos), média ou baixa (quase sem bolas nas costas nem foras de jogo, mas mais remates de fora e livres à entrada da área). No campo 2D vês a linha tracejada e os defesas mais subidos ou recuados.',
      'Faltas táticas: liga-as no plano e os teus jogadores cortam contra-ataques com falta (sofres menos contra-ataques, mas vês mais amarelos e arriscas castigos). Os clubes da IA também escolhem a linha e as faltas táticas.',
      'Tempo e relvado contam a sério: com chuva ou relvado pesado a bola prende e o passe curto sai mal (quem joga em posse sofre, o jogo direto quase nada); com vento, quem o tem nas costas remata de longe com perigo e contra o vento os cruzamentos morrem, e trocam ao intervalo; com calor de 30° ou mais há pausas para beber água e tudo cansa mais. No campo 2D vês a lama, as poças, a geada ou a relva queimada e as rajadas de vento com a seta, e o relato fala do tempo.',
      'Energia de cada jogador: cai minuto a minuto (mais no meio-campo, com pressão alta, calor ou relvado pesado; o físico aguenta mais) e recupera um pouco ao intervalo. Abaixo de 60% o jogador rende menos e abaixo de 40% está esgotado: o relato avisa, arrisca mais lesões e no 2D a carica perde passada, leva um arco de energia e sua. No painel Equipa vês a energia de cada um e do banco: quem entra vem fresco e muda o jogo. Os treinadores da IA também tiram quem está de rastos.',
      'Jogos com períodos: cada remate e cada canto dão ímpeto a quem os faz, e quem está por cima tem mais bola e remata mais, até o ímpeto se perder (um golo baralha tudo, queimar tempo parte o ritmo). Há uma barra de Ímpeto no placar ao vivo, o relato avisa quando uma equipa está por cima e no campo 2D essa equipa joga mais subida e encosta o adversário.',
      'Cantos e recargas a sério: os cantos ganhos batem-se no minuto seguinte e só dão remate se alguém ganhar a bola no ar (físico contra físico), por isso aparecem cantos seguidos. Uma defesa para a frente ou uma bola no poste pode sobrar para uma recarga (ganha quem é mais rápido) ou ser aliviada pela defesa; a repetição mostra os dois remates.',
      'Faltas e cartões nascem do jogo: faz mais faltas quem anda atrás da bola, e quem perde na reta final arrisca mais. Golos por jogo e vantagem de casa iguais em 3000 jogos simulados.',
      'Negociar transferências a sério: primeiro com o clube (oferta, contrapropostas que se vão aproximando, e uma cláusula de revenda de 10, 20 ou 30% que baixa o preço agora em troca de parte da venda futura). O clube tem paciência: ofertas ridículas fecham-lhe a porta nessa jornada. Com o acordo do clube (vale até ao fim da jornada seguinte) ou pagando a cláusula, passas ao empresário.',
      'Empresários: negocias salário, anos de contrato, cláusula de rescisão, prémio de assinatura e comissão. Cada empresário tem feitio (duro, razoável ou flexível) e paciência; recua um pouco a cada contraproposta, mas ofertas insultuosas gastam a paciência e ele rompe. O jogador exige mais quando há outros clubes interessados ou quando é ambicioso e vem para uma equipa mais fraca; os veteranos querem mais anos, os ambiciosos menos. Um prémio de assinatura deixa baixar o salário.',
      'Renovações e jogadores livres também se negociam com o empresário. Nas propostas da IA pelos teus jogadores podes contrapropor: o clube sobe, aceita ou desiste.',
      'Orçamento da direção: em cada época a direção aprova uma verba para transferências (metade do que vendes volta para a verba) e um teto para a massa salarial. Passar os limites gasta a confiança jornada a jornada e conta na avaliação do fim da época; uma época boa aumenta a verba seguinte, uma má encolhe-a. Vês tudo no separador Clube e em Carreira.',
      'Pedidos à direção, uma vez por época cada: mais verba para reforços (a direção põe dinheiro no clube), subir o teto salarial, apoio às obras do estádio (paga metade da próxima obra ou melhoria) e, com o lugar em risco, pedir mais tempo (5 jornadas sem despedimento). A hipótese de dizer que sim depende da confiança e da caixa; uma recusa custa 3 de confiança.',
      'Melhorias do estádio, além dos lugares: bares e restauração, loja do clube (vende mais com os adeptos contentes), camarotes (pagam por jogo em casa) e ecrãs e iluminação (mais público e patrocinador maior). Três níveis cada, pagam-se em cerca de três épocas e têm manutenção.',
      'Patrocinador principal com nome e uma terceira opção no arranque da época: contrato de 3 épocas com mais 15% garantidos, mas com corte de 40% se o clube descer de divisão.',
    ],
  },
  {
    data: '03/12',
    itens: [
      'Dispensar jogadores: quem não se vende nem se empresta pode ser dispensado (rescisão de contrato), no Mercado em Vender ou em Contratos. Pagas uma indemnização de metade dos salários que faltam (menos se ele queria sair) e o jogador fica livre. Dispensar um titular, o craque ou o capitão deixa o balneário em baixo; os colegas da mesma posição ganham confiança. Quem dispensas não volta a assinar contigo nessa época.',
      'Minutos sem lance com mais vida: no campo 2D e no relato aparecem cortes providenciais, carrinhos na área, foras de jogo, saídas do guarda-redes, roubos de bola na pressão alta e livres ensaiados afastados pela defesa. Os cantos seguem o esquema do plano (curto, atrasado para a entrada da área ou ao segundo poste). Em 3000 jogos simulados, os minutos sem nada passaram de 70% para 46%, com os mesmos golos e resultados.',
      'Jogos mais imprevisíveis: quem sofre (e fica a perder por um ou empatado) carrega uns minutos à procura da resposta e deixa espaço atrás; o jogo começa mais estudado e parte-se no fim com o cansaço; quem ganha por muito relaxa; a perder por um nos últimos dez minutos joga-se com o desespero (o público empurra mais a equipa da casa). Os treinadores da IA reagem a uma expulsão (tiram um avançado para fechar) e ao intervalo quando perdem por dois. Mais golos depois dos 80\' (12% para 15%), mesma média de golos.',
      'Corrigido: no penálti a favor, a escolha de quem bate aparecia antes de se ver o penálti. Agora primeiro vê-se a jogada e a falta na área (e a linha «Penálti para...» no relato), e só depois escolhes o batedor; o remate começa já na marca.',
      'Corrigido: nos descontos depois dos 90 minutos as equipas trocavam de lado no campo 2D e atacavam para a baliza errada. Os descontos são da 2.ª parte; só no prolongamento da Taça se volta a trocar.',
      'Estilos de jogo: no plano de jogo (e a meio do jogo, no painel Equipa) escolhes posse de bola, jogo direto, contra-ataque ou misto. Vê-se no campo 2D (bloco baixo, pressão alta a subir, bolas longas, passe curto), nas estatísticas (passes e contra-ataques) e no relato. Os clubes da IA também têm estilo, e a antevisão diz-te qual e como o contrariar.',
      'Melhores momentos: no fim de cada jogo (liga, Taça e Europa) há o resumo com os golos, as expulsões e as melhores ocasiões em caricas. "Ver o resumo" passa-os seguidos, ou escolhes um. Mesmo saltando o jogo, os lances ficam para ver.',
      'Câmara lenta: nas repetições há um botão para ver o lance todo em câmara lenta (fica guardado para as seguintes).',
      'Partilhar o jogo também na Taça, na Supertaça e na Europa, com o cartão do resultado, marcadores e estatísticas.',
      'Penálti a favor no jogo ao vivo (liga, Taça e Europa): o jogo pára e escolhes quem bate, vendo o remate, a nota do jogo e quem é frio sob pressão. Se saltares o jogo, bate o habitual.',
      'Instruções individuais a meio do jogo: no painel Equipa podes mandar um jogador subir, segurar, rematar de longe ou marcar de perto um adversário, e o efeito aparece na linha das decisões.',
      'Corrigido: uma mudança logo nos primeiros minutos do jogo era dada como "a correr pior" mesmo a ganhar (um só remate antes contava como um ritmo enorme).',
      'Corrigido: no jogo ao vivo o placar contava só os remates que saíam no relato, e a linha do efeito das decisões contava todos (podia dizer 2-1 desde a mudança com o placar em 0-1). Agora o placar mostra todos os remates, com os enquadrados entre parênteses.',
      'Jogo ao vivo: cada decisão do mister (substituição, postura, pressão alta, marcação, mudar de sistema, queimar tempo ou tudo ao ataque) fica registada, e uma linha mostra o efeito desde então: remates, posse e golos, e se a equipa está a responder melhor ou pior do que antes. Também aparece no painel da equipa ao intervalo.',
      'Despedimentos pesam mais: cada despedimento na mesma época custa mais reputação (6, 12, 18...). Ao 2.º só aparecem clubes mais pequenos, ao 3.º só o clube mais pequeno da última divisão, e quem foi despedido 2 vezes numa época não recebe convites de clubes maiores até ao fim da época seguinte.',
      'Mais drama na época: lesões graves pedem uma decisão (clínica no estrangeiro, recuperação normal ou acelerar com risco de recaída), estrelas em fim de contrato pedem para renovar já, quem não joga desabafa nos jornais, os líderes do balneário pedem reunião depois de uma derrota, e os jornais falam de balneário dividido quando a moral está em baixo.',
      'Bolas paradas a meio do jogo: no painel da equipa (botão Equipa, intervalo ou lesão) já podes mudar o esquema dos cantos e dos livres e escolher quem bate os livres e os penáltis, sem esperar pelo jogo seguinte.',
      'Cartas de prémio: subir de nível e as séries de 8 ou mais vitórias (ou 15 sem perder) dão cartas de treino (+1 de força a um jogador à escolha, uma vez por época cada), e a meta do mês dá cartas de folga (a moral do plantel sobe). Usam-se no painel de metas do separador Jogo.',
      'Metas e prémios: o mister tem nível e experiência (XP) com barra de progresso e títulos, de Estagiário a Imortal; cada nível dá reputação. Antes de cada jogo há uma meta da jornada (ganhar, não perder, não sofrer, marcar 2...) e uma meta do mês, com prémio em dinheiro. Séries de vitórias, jogos sem perder e jogos sem sofrer pagam prémios nos marcos, e cada conquista nova também. Depois de cada jornada aparece o que ganhaste, e no fim da época o balanço.',
      'Gala da 1.ª volta: a meio do campeonato há prémios na tua divisão (melhor jogador, melhor marcador, revelação até aos 21 anos e campeão de inverno). Os teus premiados ganham moral e valor de mercado e o clube recebe dinheiro; ser campeão de inverno dá reputação ao mister.',
      'Metas intermédias: à passagem da 1.ª volta a direção faz o balanço. Objetivo cumprido ou superado paga um bónus ao clube e sobe a confiança; longe do objetivo, a direção exige reação.',
      'Conferências com risco: quando a confiança da direção está baixa, os jornalistas perguntam se o lugar está em risco. Atacar a direção em público pode dar despedimento no próprio dia. As declarações polémicas contam: à 3.ª da época a direção reage, à 5.ª abre um processo disciplinar.',
      'Na crise podes culpar a direção pelos reforços que não vieram, mas é arriscado. As respostas polémicas (árbitros, provocações, críticas aos jogadores em público) aparecem marcadas.',
      'Treinador do mês passa a dar também moral ao plantel e um prémio em dinheiro ao clube.',
      'Gala do fim da época: melhor jogador, melhor marcador e revelação da época na tua divisão, e treinador da época (o campeão, com reputação e prémio). Os premiados do teu clube ganham moral, valor de mercado e dinheiro para o clube.',
    ],
  },
  {
    data: '02/12',
    itens: [
      'Mais propostas de outros clubes: durante a época há três janelas (jornadas 10, 17 e 24) em que clubes maiores podem chamar-te se a direção estiver contente contigo (confiança 60 ou mais), e cada proposta vale 3 jornadas. No verão, um título, uma subida ou um objetivo superado garantem pelo menos uma proposta. Cada proposta nova sai também nas notícias.',
      'Lances 2D mais variados: ressaltos e recargas (o guarda-redes defende, a bola bate no poste ou num defesa e alguém aparece na sobra), remates desviados que enganam o guarda-redes, bolas que batem no poste e entram, defesas para canto e alívios depois da defesa. Num teste com 960 lances, passou de 58 para 154 sequências diferentes.',
      'Corrigido: na tabelinha o rematador já não corre tão depressa como a bola (havia caricas a saltar).',
      'Mais imprevisto antes do remate: bolas divididas em que a bola ressalta e alguém fica com ela, passes que batem no pé de um defesa e sobram na mesma, e penáltis defendidos (ou ao poste) com recarga do marcador, com todos a entrar na área depois do remate. Agora há 224 sequências diferentes em 960 lances.',
      'Europeu e Mundial de seleções: no fim de cada duas épocas há um grande torneio de 16 seleções (grupos, quartos, meias e final). A convocatória dos 23 sai 4 jornadas antes do fim da época e aparece no Balneário, em Seleções; quem fica à porta perde moral.',
      'Os teus convocados voltam com moral (muita, se forem campeões) e os que brilham valem mais, mas começam a época seguinte cansados e às vezes lesionados. A História guarda o palmarés dos Europeus e Mundiais.',
      'Desafios de carreira (separador Carreira): aceita até 3 metas longas e acompanha o progresso. Do fundo à Europa (levar um clube da 3.ª ou 4.ª Divisão até uma prova europeia, sem sair), Uma vida, um clube (10 épocas seguidas), Escada rolante (3 subidas seguidas), Invencíveis (época sem derrotas), Fortaleza (sem perder em casa), Dobradinha (campeonato e Taça) e Contas de ferro (3 épocas com lucro). Cumprir dá reputação e fica registado; sair do clube faz cair os desafios desse clube.',
      'Panteão do clube (separador História): cada clube tem as suas glórias de outros tempos, e as lendas que a tua carreira criar juntam-se a elas. Com 100 jogos pelo clube podes retirar a camisola (uma homenagem por época), com festa no estádio, adeptos e balneário contentes. Os outros clubes também retiram camisolas.',
      'Lendas que voltam a casa: todas as épocas há antigas glórias que regressam como treinadores aos clubes da liga, e uma glória do teu clube pode pedir para voltar como adjunto (ou embaixador). Ficam na História, em «Lendas que voltaram a casa».',
      'English (beta): no ecrã inicial podes escolher Português ou English. Em inglês ficam traduzidos os menus, os separadores, os botões, os títulos e as tabelas principais; as notícias, o relato e as dicas longas continuam em português por agora.',
      'Rivalidades vivas: cada rival tem uma temperatura (de fria a ódio de estimação) que sobe com jogos apertados, expulsões, eliminatórias, goleadas e transferências entre os dois, e arrefece no verão. A antevisão do dérbi mostra a temperatura, os últimos resultados e a maior vitória e derrota.',
      'Rivalidades novas: uma luta pelo título, uma eliminatória da Taça ou um jogo escaldante com o mesmo clube acumulam tensão (História > A aquecer). Quando chega ao limite nasce uma rivalidade, que passa a encher o estádio e a pesar como um dérbi.',
      'Vender um jogador ao rival é traição: os adeptos ficam furiosos. Ir buscar um ao rival agrada às bancadas.',
      'Sons no jogo ao vivo: apito no início, nos cartões, no intervalo e no fim, explosão das bancadas nos teus golos (e um lamento nos do adversário), o "uuuh" nas oportunidades e o público de fundo. O botão Som, ao lado das repetições, liga e desliga, e a escolha fica gravada.',
      'Instalar como app: no ecrã inicial aparece o botão Instalar (Android e computador) ou a dica para iPhone e iPad (Partilhar, Adicionar ao ecrã principal). Fica com ícone próprio, abre em ecrã inteiro e joga-se sem internet logo a partir da primeira visita.',
      'Rumores de mercado (Mercado > Rumores): os jornais ligam jogadores a clubes. Alguns são verdade e acabam em transferência, outros são desmentidos. Os rumores sobre os teus jogadores podem trazer propostas a sério nas jornadas seguintes.',
      'Jogadores que forçam a saída: quando um clube maior quer um dos teus (sobretudo os ambiciosos), ele pode pedir para sair. No Balneário escolhes deixar sair (chega logo a proposta), dar um aumento para o segurar, conversar ou ignorar.',
      'Guerra de propostas: quando alguém faz uma oferta por um jogador teu, outro clube pode cobrir com mais dinheiro.',
      'Empréstimos: empresta um jogador teu (em Vender) para jogar a titular noutro clube, com ou sem opção de compra; ou pede emprestado um suplente de outro clube (ao abrir o jogador), pagando uma taxa e o salário, e exerce a opção quando quiseres. Os empréstimos acabam no fim da época e a IA também empresta os seus jovens.',
      'Dificuldade no jogo novo: Fácil (mais 60% de dinheiro no arranque e uma direção paciente), Normal, ou Difícil (cofre a 60% e uma direção que despede mais cedo). O motor dos jogos não muda: os resultados continuam a sair da força, da forma e da tática. A dificuldade aparece no separador Carreira e nas carreiras guardadas.',
      'Até 3 carreiras guardadas no mesmo aparelho: o ecrã inicial mostra cada uma (clube, época, divisão, última gravação) com Abrir e Apagar. Começar um jogo novo guarda a carreira atual num espaço livre em vez de a apagar, e abrir uma cópia de segurança também vai para um espaço livre.',
      'Acontecimentos da época: a meio do campeonato caem histórias que pedem uma decisão tua (um jogador apanhado na noite, salários em risco, o capitão lesionado, outro clube a sondar-te, uma casa de apostas que quer a camisola, a claque à porta, polémica com o árbitro, o jovem de quem todos falam, o aniversário do clube). Cada resposta mostra o efeito na moral, na direção, nos adeptos e no dinheiro; se deixares passar duas jornadas, decide o clube por ti. Ficam na História, em «Momentos da carreira».',
      'Campeonatos de Itália, Alemanha e França nos jogos novos, ao lado de Espanha e Inglaterra: 2 divisões de 18 clubes em cada país, com subidas e descidas, jogadores da casa e dérbis regionais. No ecrã inicial escolhes que países entram (mais países tornam cada jornada um pouco mais lenta).',
      'Na Europa entram os 2 primeiros da 1.ª de cada país na Liga Continental e o 3.º e o 4.º na Taça Continental, no lugar dos clubes inventados desses países. Podes ser convidado para treinar em qualquer um deles.',
      'A gravação passa a ser comprimida (fica cerca de 4 vezes mais pequena), para caber no browser mesmo com o mundo todo. As gravações e cópias de segurança antigas continuam a abrir.',
      'Árbitros com fama: 16 árbitros que apitam sempre da mesma maneira. Os rigorosos mostram muitos cartões, os permissivos deixam pressionar, os caseiros ajudam a equipa da casa e há quem marque muitos penáltis. O árbitro de cada jogo aparece na antevisão e no marcador ao vivo.',
      'Tempo e relvado: sol, chuva, temporal, vento, calor, neve e nevoeiro, conforme o mês e o país (em Inglaterra chove mais, em Espanha faz mais calor). Relvado pesado favorece as equipas físicas e cansa mais, bola molhada engana os guarda-redes nos remates de longe, vento estraga cruzamentos, calor cansa e relvado gelado dá mais lesões.',
      'O campo 2D mostra a chuva, a neve e o nevoeiro. A antevisão diz o que as condições mudam no jogo.',
      'Partilhar o jogo: no resumo da jornada há um cartão com o resultado, os marcadores, as estatísticas, o melhor em campo, o tempo e o árbitro. Dá para guardar a imagem, partilhar no telemóvel ou copiar o texto.',
      'Ordens rápidas no jogo ao vivo, sem abrir o painel: Queimar tempo (menos jogo para os dois lados e mais descontos, mas o árbitro pode mostrar amarelos por antijogo) e Tudo ao ataque (mais remates teus, mais contra-ataques deles e mais cansaço). Os treinadores da IA também queimam tempo quando ganham no fim e vão com tudo quando perdem por um.',
    ],
  },
  {
    data: '27/11',
    itens: [
      'Cada jogo é novo: recomeçar a mesma jornada (atualizar a página e voltar a jogar) já não repete a mesma partida lance a lance. Antes a sorte de cada jornada vinha só da semente do mundo; agora tira-se uma sorte nova sempre que o jogo começa.',
      'Staff mais fundo: treinadores de setor opcionais (defesas, médios, avançados) que aceleram a evolução da sua posição e puxam pelo que ela mais pede.',
      'Intensidade do treino (leve, normal, forte): mais evolução ou mais descanso, com o cansaço e o risco de lesão a acompanhar.',
      'Treino individual para até 5 jogadores: puxar um atributo, ou aprender uma posição nova (um médio que aprende a defesa passa de 74% para 94% do rendimento lá).',
      'Olheiro em missão: escolhe a região (Portugal, Brasil, África lusófona, resto da Europa) e a posição, e ele vai encontrando talentos de 16 a 20 anos que se podem contratar durante 6 jornadas.',
      'Campeonatos de Espanha e Inglaterra nos jogos novos: 2 divisões de 18 clubes em cada país, com calendário completo de 34 jornadas, 3 subidas e 3 descidas e todos os jogos simulados pelo mesmo motor. Podes começar lá, ver as divisões e as classificações de cada país (separadores Divisões e Classificação), comprar e vender jogadores entre países e receber convites de clubes estrangeiros.',
      'Na Europa entram os 2 primeiros da 1.ª de Espanha e de Inglaterra na Liga Continental e o 3.º e o 4.º na Taça Continental, no lugar dos clubes inventados desses países. A Taça Nacional continua a ser só de Portugal. As gravações antigas ficam como estavam (só Portugal).',
      'Campo tático: arrasta cada jogador para onde queres que jogue, no pré-jogo e durante o jogo (Pausa, Equipa ou intervalo). Um médio mais recuado defende mais e ataca menos, um mais adiantado o contrário, um avançado que recua ajuda o meio-campo e um lateral que sobe dá saída de bola. Quem passa para outra zona muda de papel e a formação muda com ele (ex.: 4-4-2 para 4-3-3). As formações do menu continuam como atalho.',
      'O motor usa as posições: o ganho depende dos atributos de quem mudas (remate e velocidade para subir, defesa para recuar), e uma forma toda à frente ou toda atrás perde mais do que ganha. As percentagens por baixo do campo mostram logo o que muda no meio-campo, no ataque e na defesa.',
      'O campo 2D mostra as caricas nas posições que escolheste, e os lances nascem no corredor de quem os cria. Cada mudança a meio do jogo fica no relato.',
      'Adeptos com humor (de furiosos a euforia), visível no separador Imprensa e no Clube: sobe e desce com os resultados face ao esperado, pesa mais nos dérbis, castiga bilhetes muito caros e a venda da figura da equipa, e volta devagar ao normal.',
      'Bilheteira ligada aos adeptos: contentes trazem até 20% mais gente ao estádio e compram mais lugares anuais no verão; furiosos tiram até 20%. Títulos e subidas deixam festa para a época seguinte; descidas deixam mágoa.',
      'Pressão das bancadas: com os adeptos furiosos há lenços brancos, assobios que tiram moral em casa e a direção perde confiança jogo a jogo; em euforia o estádio dá moral e a direção agradece.',
      'Conferência de imprensa também depois de cada jogo (vitória, empate, derrota, goleada, dérbi), e novas perguntas antes do jogo sobre os assobios e o preço dos bilhetes. Cada resposta mostra o efeito na moral, na direção e nos adeptos; promessas cumpridas ou falhadas também contam para os adeptos.',
    ],
  },
  {
    data: '25/11',
    itens: [
      'Cartões à vista durante o jogo: quem tem amarelo leva um cartãozinho junto da carica no campo 2D, e as notas ao vivo e o painel Equipa mostram o amarelo, o segundo amarelo e o vermelho ao lado do nome. Tudo vem da mesma conta do árbitro e segue o jogador em substituições, mudanças de formação, prolongamento, taça e Europa.',
      'Nota de 0 a 10 para cada jogador em cada jogo, como nos jornais: golos, assistências, remates, passes para remate, desarmes, defesas, erros, cartões, golos sofridos e o resultado, com pesos por posição. Vê-se ao vivo (para decidir substituições), no resumo com o melhor em campo, na ficha do jogo, e a média da época no plantel, no pré-jogo, no mercado e na carreira de cada jogador.',
      'A nota conta: uma grande exibição sobe a moral e uma má tira; a média da época mexe no valor de mercado (até 15%).',
      'Ecrãs de gestão sem scroll da página: cabeçalho, menu e botão de jogar sempre à vista. No computador o separador Jogo mostra o onze, a tática e o adversário e os avisos lado a lado; no telemóvel ficam em abas (Avisos, Onze, Tática e adversário). Balneário e Staff em colunas, Calendário em duas metades, tabelas mais compactas.',
      'Jogo ao vivo em ecrã inteiro e sem scroll: no computador relato, campo e tabela lado a lado; no tablet e no telemóvel o campo encaixa no espaço livre e o relato, os jogos e a tabela ficam em abas. Com o telemóvel deitado, o campo ocupa a altura toda.',
      'Os outros ecrãs usam a largura toda: menu de separadores sempre visível no topo, pré-jogo em duas colunas e ecrã inicial em duas colunas em ecrãs largos.',
    ],
  },
  {
    data: '24/11',
    itens: [
      'Quem pega numa equipa a meio da época tem 10 jornadas de graça antes de poder ser despedido. Dicas novas para Staff, Carreira, Imprensa e Calendário.',
      'Botão de jogar nunca fica preso: castigados da taça e da Europa saem do onze sozinhos, sobem juniores de urgência se não houver onze, e a IA já não leva por cláusula o teu penúltimo guarda-redes.',
      'Cartões e lesões no campo 2D: a falta, o árbitro a mostrar o cartão (o expulso sai), ou o jogador no chão e a equipa médica a entrar. Nas repetições, o canto curto, ao segundo poste ou à entrada da área, o livre cruzado e a marcação individual aparecem como foram escolhidos no plano de jogo.',
      'Plano de jogo no pré-jogo: marcação (à zona, individual ou pressão alta), cantos ensaiados (à área, curto ou à entrada da área), livres diretos ou cruzados, batedor e instruções individuais (apoiar o ataque, ficar atrás, rematar de longe, marcar de perto um adversário). Tudo pesa conforme os atributos dos jogadores. A marcação também se muda ao intervalo.',
      'Relatório do olheiro sobre o próximo adversário: jogadores-chave, como costumam jogar e ideias que se aplicam com um toque. Quanto melhor o olheiro, mais o relatório diz.',
      'Campo 2D com os atributos: os rápidos correm mais, os bons passadores arriscam o passe longo, os bons defesas desarmam mais, remates mais fortes e guarda-redes melhores a mergulhar. Mais lances ao vivo: desarmes, cortes, lançamentos, alívios, cantos aliviados de cabeça e remates bloqueados ou ao lado.',
      'Carreira dos jogadores: personalidade (profissional, ambicioso, leal, temperamental, líder...), histórico de jogos e golos por época, reformas entre os 33 e os 39 anos e galeria de lendas na História.',
      'Evolução mais natural: jovens com teto alto crescem mais, os minutos contam no potencial e há quem floresça tarde.',
      'Academia de juniores com níveis: investe no separador Mercado > Juniores para juniores melhores.',
      'Taça, Supertaça e Europa com campo 2D ao vivo e repetições, como na liga; corrigido o ecrã que podia ficar preso no fim destes jogos.',
      'Dinheiro no arranque de cada época: direitos de TV, patrocinador, lugares anuais e prémio da Liga pela classificação.',
      'Verba da direção no arranque, ligada à confiança; investidores entram a meio da época em clubes que superam o esperado.',
      'Patrocínio por objetivos (arriscar antes da 1.ª jornada) e venda do nome do estádio.',
      'Separador Clube: contas da época, previsão da caixa até ao fim da época (com aviso se acabar no vermelho), épocas anteriores e comparação com a divisão.',
      'Prémios de jogo no Balneário, contrapropostas no mercado e escolha da pré-época (digressão ou estágio).',
      'Conquistas da carreira, treinador do mês e cópia de segurança da carreira num ficheiro.',
      'Atributos dos jogadores, 2D com mais vida e épocas mais equilibradas.',
    ],
  },
]

export function Novidades() {
  const [aberto, setAberto] = useState(false)
  const [ultima] = NOVIDADES
  const itens = aberto ? ultima.itens : ultima.itens.slice(0, 3)
  return (
    <div className="cartao novidades" aria-label="Novidades">
      <h2><Icone nome="novidades" />Novidades <span className="novidades-data">{ultima.data}</span></h2>
      <ul>{itens.map((t) => <li key={t}>{t}</li>)}</ul>
      {ultima.itens.length > 3 && <button type="button" className="botao fantasma" onClick={() => setAberto(!aberto)}>{aberto ? 'Ver menos' : `Ver todas (${ultima.itens.length})`}</button>}
    </div>
  )
}
