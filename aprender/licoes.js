// Conteúdo do modo Aprender. Cada lição é uma lista de passos.
// Passo de leitura: só titulo + texto. Passo com tarefa: tem "faz":
//   toque   = tocar nas casas de "alvo"
//   estrelas = levar a peça branca até todas as casas de "estrelas" (as pretas não jogam)
//   lance   = jogar um lance aceito por "ok" (lista de lances, ou função que recebe o lance e as posições)
//   mate    = dar xeque-mate
// Posição: "fen" ou "seq" (lances desde o início; o último é animado). "antes" = lance animado ao abrir o passo.
// Visual: "casas" destaca casas, "setas" desenha setas, "mostra" exibe os lances possíveis de uma peça.
// "erro" = texto (ou função) quando o lance não é o pedido; "ilegal" = texto quando o lance não é permitido.
const INICIO='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq';
const LICOES=[
{id:'tabuleiro',grupo:'As peças',nome:'O tabuleiro',resumo:'As casas, os nomes e quem começa',peca:'',passos:[
 {fen:INICIO,titulo:'Dois exércitos, um objetivo',texto:'As brancas ficam embaixo e as pretas em cima. Cada lado joga uma vez, e as brancas sempre começam. Vence quem prender o rei do outro.'},
 {fen:'8/8/8/8/8/8/8/8',casas:['e4'],titulo:'Toda casa tem um nome',texto:'A letra é a coluna e o número é a linha. A casa acesa está na coluna <b>e</b>, linha <b>4</b>. O nome dela é <b>e4</b>.'},
 {fen:'8/8/8/8/8/8/8/8',faz:'toque',alvo:['d5'],titulo:'Sua vez: ache a casa d5',texto:'Procure a letra <b>d</b> embaixo do tabuleiro e suba até a linha <b>5</b>. Toque na casa.',certo:'Isso, essa é a d5.'},
 {fen:'8/8/8/8/8/8/8/8',faz:'toque',alvo:['g2'],titulo:'Mais uma: g2',texto:'Agora toque na casa <b>g2</b>.',certo:'Você já sabe ler o tabuleiro.'},
 {fen:INICIO,casas:['a1','b1','c1','d1','e1','f1','g1','h1'],titulo:'Como as peças começam',texto:'Dos cantos para o meio: torre, cavalo e bispo. No centro ficam a dama e o rei. Os oito peões vão na frente.'},
 {fen:INICIO,faz:'toque',alvo:['e1'],titulo:'Onde está o rei branco?',texto:'A dama branca começa na casa clara d1, e o rei fica ao lado dela. Toque no <b>rei branco</b>.',erro:'Esse não é o rei. Ele está ao lado da dama, na coluna e.',certo:'Esse é o rei, a peça que você precisa proteger.'}
]},
{id:'torre',grupo:'As peças',nome:'A torre',resumo:'Anda em linha reta',peca:'wR',passos:[
 {fen:'8/8/8/8/3R4/8/8/8',mostra:'d4',titulo:'A torre anda reto',texto:'Para a frente, para trás e para os lados, quantas casas quiser.'},
 {fen:'8/8/8/8/8/8/8/R7',faz:'estrelas',estrelas:['a6','f6'],titulo:'Pegue as estrelas',texto:'Toque na torre e depois na casa para onde ela vai.',certo:'A torre atravessa o tabuleiro num lance só.'},
 {fen:'8/8/3P4/8/3R1p2/8/8/8',mostra:'d4',titulo:'Ela não pula ninguém',texto:'Uma peça sua no caminho bloqueia a passagem. Uma peça do adversário pode ser capturada: você entra na casa dela e ela sai do jogo.'},
 {fen:'4b3/8/8/p3n3/8/8/8/R7',faz:'estrelas',estrelas:['a5','e5','e8'],titulo:'Capture as três peças',texto:'Faça uma captura por lance.',certo:'Três capturas em linha reta.'}
]},
{id:'bispo',grupo:'As peças',nome:'O bispo',resumo:'Anda na diagonal',peca:'wB',passos:[
 {fen:'8/8/8/8/3B4/8/8/8',mostra:'d4',titulo:'O bispo anda na diagonal',texto:'Ele vai quantas casas quiser, mas nunca muda de cor. Quem começa na casa escura fica nas escuras até o fim.'},
 {fen:'8/8/8/8/8/8/8/2B5',faz:'estrelas',estrelas:['h6','f8'],titulo:'Pegue as estrelas',texto:'Leve o bispo até as duas estrelas, sempre na diagonal.',certo:'As duas estrelas estavam em casas escuras, como o bispo.'},
 {fen:'8/5p2/8/7n/2p5/8/8/5B2',faz:'estrelas',estrelas:['c4','f7','h5'],titulo:'Capture as três peças',texto:'O bispo captura do mesmo jeito que anda.',certo:'Todas na diagonal, todas em casas claras.'}
]},
{id:'dama',grupo:'As peças',nome:'A dama',resumo:'A peça mais forte',peca:'wQ',passos:[
 {fen:'8/8/8/8/3Q4/8/8/8',mostra:'d4',titulo:'Torre e bispo numa peça só',texto:'A dama, também chamada de rainha, anda reto e na diagonal, quantas casas quiser.'},
 {fen:'8/8/8/8/8/8/8/3Q4',faz:'estrelas',estrelas:['d7','g4','a4'],titulo:'Pegue as três estrelas',texto:'Misture linhas retas e diagonais.',certo:'Nenhuma outra peça alcança tantas casas.'},
 {fen:'1r2n3/8/8/7p/8/8/8/3Q4',faz:'estrelas',estrelas:['h5','e8','b8'],titulo:'Capture as três peças',texto:'Ela captura do mesmo jeito que anda.',certo:'Cuide bem dela: perder a dama cedo costuma custar a partida.'}
]},
{id:'rei',grupo:'As peças',nome:'O rei',resumo:'Um passo por vez',peca:'wK',passos:[
 {fen:'8/8/8/8/3K4/8/8/8',mostra:'d4',titulo:'O rei anda uma casa',texto:'Em qualquer direção, mas só um passo por vez.'},
 {fen:'8/8/8/8/8/8/8/4K3',faz:'estrelas',estrelas:['f2','g3'],titulo:'Pegue as estrelas',texto:'Leve o rei, passo a passo.',certo:'Devagar, mas ele chega.'},
 {fen:'3r4/8/8/8/4K3/8/8/8',mostra:'e4',casas:['d5','d4','d3'],titulo:'Ele nunca entra em perigo',texto:'O rei não pode ir para uma casa atacada. A torre preta domina a coluna <b>d</b>, então esse lado está proibido.'},
 {fen:'8/8/8/1b6/8/3pKp2/8/8',faz:'lance',ok:['e3f3'],titulo:'Qual peão o rei pode capturar?',texto:'Um dos peões está protegido pelo bispo. Capture o outro.',ilegal:'Essa casa está atacada, e o rei não pode entrar nela. Olhe a diagonal do bispo.',erro:'Lance permitido, mas o pedido é capturar o peão que está sem proteção.',certo:'O peão de f3 estava sozinho.'}
]},
{id:'cavalo',grupo:'As peças',nome:'O cavalo',resumo:'Anda em L e pula',peca:'wN',passos:[
 {fen:'8/8/8/8/3N4/8/8/8',mostra:'d4',titulo:'O cavalo anda em L',texto:'Duas casas numa direção e uma para o lado. A cada pulo ele troca de cor de casa.'},
 {fen:'8/8/8/8/8/8/8/1N6',faz:'estrelas',estrelas:['c3','e4','g5'],titulo:'Pegue as estrelas',texto:'Três pulos em L bastam.',certo:'O cavalo parece difícil no começo e logo vira hábito.'},
 {fen:INICIO,faz:'lance',ok:(m,a)=>a.b[m.f]==='N',titulo:'Ele pula por cima das peças',texto:'É a única peça que faz isso. Tire um cavalo de trás dos peões.',erro:'Esse foi um peão. Mova um dos cavalos, em b1 ou g1.',certo:'Ele saltou por cima da linha de peões.'},
 {fen:'8/3p4/8/4p3/8/5p2/8/6N1',faz:'estrelas',estrelas:['f3','e5','d7'],titulo:'Capture os três peões',texto:'Ele captura na casa onde cai, não nas que ele pula.',certo:'Três pulos, três capturas.'}
]},
{id:'peao',grupo:'As peças',nome:'O peão',resumo:'Anda reto e captura torto',peca:'wP',passos:[
 {fen:'8/8/8/8/8/8/4P3/8',mostra:'e2',titulo:'O peão só vai para a frente',texto:'Ele anda uma casa por vez. No primeiro lance dele, pode andar duas. O peão nunca volta.'},
 {fen:INICIO,faz:'lance',ok:['e2e4'],titulo:'Avance duas casas',texto:'Leve o peão de <b>e2</b> até <b>e4</b>. É um dos começos mais jogados do xadrez.',erro:'Lance permitido, mas tente levar o peão de e2 até e4.',certo:'Um peão no centro logo no primeiro lance.'},
 {fen:'8/8/8/3pp3/4P3/8/8/8',faz:'lance',ok:['e4d5'],titulo:'A captura é na diagonal',texto:'O peão anda reto, mas captura uma casa na diagonal, para a frente. O peão em e5 bloqueia o caminho, e o de d5 pode ser capturado.',ilegal:'O peão não captura para a frente. Olhe a diagonal.',certo:'O peão é a única peça que captura diferente de como anda.'},
 {fen:'8/8/8/5r2/4b3/3n4/2P5/8',faz:'estrelas',estrelas:['d3','e4','f5'],titulo:'Capture as três peças',texto:'Uma escada de diagonais.',certo:'Um simples peão derrubou três peças grandes.'}
]},
{id:'capturas',grupo:'O objetivo',nome:'Boas trocas',resumo:'Quanto vale cada peça',peca:'bN',passos:[
 {fen:'8/8/8/8/1PNBRQ2/8/8/8',titulo:'Quanto vale cada peça',texto:'Peão <b>1</b>, cavalo <b>3</b>, bispo <b>3</b>, torre <b>5</b> e dama <b>9</b>. O rei não tem preço: sem ele acaba o jogo. Os pontos não dão a vitória, só ajudam a decidir se uma troca compensa.'},
 {fen:'8/8/4r3/1p3q2/3N4/8/8/8',faz:'lance',ok:['d4f5'],titulo:'Escolha a melhor captura',texto:'O cavalo pode capturar um peão, uma torre ou a dama. Fique com a peça que vale mais.',erro:'Dá para ganhar mais que isso. A dama vale 9.',certo:'Nove pontos por um lance.'},
 {fen:'4k3/3n4/8/8/3R2n1/8/8/6K1',faz:'lance',ok:['d4g4'],titulo:'Veja quem está protegido',texto:'Sua torre pode capturar um dos dois cavalos. Um deles é armadilha. Qual está sem defesa?',erro:(m)=>nomeLance(m)==='d4d7'?'O rei preto captura sua torre em seguida: você ganha 3 e perde 5.':'Procure uma captura de graça para a torre.',certo:'O cavalo de g4 estava sozinho. O de d7 era protegido pelo rei.'},
 {fen:'6k1/1p6/3p4/4N3/8/8/8/6K1',faz:'lance',ok:(m,a,d)=>a.b[m.f]==='N'&&!attacked(d.b,m.t,'b'),titulo:'Salve o seu cavalo',texto:'O peão preto está atacando o seu cavalo. Leve o cavalo para uma casa onde ninguém possa capturá-lo.',setas:[['d6','e5']],erro:(m,a)=>a.b[m.f]==='N'?'Nessa casa ele ainda pode ser capturado. Tente outra.':'O cavalo continua em perigo. Mova ele.',certo:'Antes de cada lance, veja sempre o que o adversário está atacando.'}
]},
{id:'xeque',grupo:'O objetivo',nome:'Xeque',resumo:'Quando o rei é atacado',peca:'wK',passos:[
 {fen:'4r1k1/8/8/8/8/8/8/4K3',setas:[['e8','e1']],casas:['e1'],titulo:'O rei está em xeque',texto:'Xeque é um ataque ao rei. Quem está em xeque precisa sair dele na mesma hora. Existem três jeitos: fugir, bloquear ou capturar.'},
 {fen:'4r1k1/8/8/8/8/8/8/4K3',faz:'lance',ok:(m,a)=>a.b[m.f]==='K',titulo:'Jeito 1: fugir',texto:'Leve o rei para uma casa fora do ataque da torre.',ilegal:'Nessa casa o rei continua em xeque. Saia da coluna e.',certo:'O rei saiu da linha de ataque.'},
 {fen:'6k1/8/8/8/8/3B4/5PPP/3r2K1',faz:'lance',ok:['d3f1'],titulo:'Jeito 2: bloquear',texto:'O rei não tem para onde fugir. Coloque o bispo entre ele e a torre.',ilegal:'Assim o rei continua em xeque. Use o bispo para fechar o caminho em f1.',certo:'O bispo virou escudo.'},
 {fen:'6k1/8/8/8/B7/8/5PPP/3r2K1',faz:'lance',ok:['a4d1'],titulo:'Jeito 3: capturar',texto:'O melhor jeito, quando dá: tire do tabuleiro a peça que está atacando.',ilegal:'Assim o rei continua em xeque. Seu bispo alcança a torre pela diagonal.',certo:'Sem atacante, sem xeque.'},
 {fen:'4k3/8/8/8/8/8/8/R5K1',faz:'lance',ok:(m,a,d)=>inCheck(d),titulo:'Agora é você quem ataca',texto:'Dê xeque no rei preto com a sua torre.',erro:'Esse lance não ataca o rei. A torre precisa ficar na mesma linha ou coluna que ele.',certo:'Xeque! Agora as pretas são obrigadas a responder.'}
]},
{id:'mate',grupo:'O objetivo',nome:'Xeque-mate',resumo:'Como se ganha a partida',peca:'bK',passos:[
 {fen:'R5k1/5ppp/8/8/8/8/8/6K1 b',setas:[['a8','g8']],casas:['g8'],titulo:'Xeque sem saída é mate',texto:'O rei preto está em xeque. Ele não consegue fugir, bloquear nem capturar a torre. Isso é xeque-mate, e a partida acaba. O rei nunca chega a ser capturado.'},
 {fen:'6k1/5ppp/8/8/8/8/8/R5K1',faz:'mate',titulo:'Mate na última linha',texto:'O rei preto está preso atrás dos próprios peões. Dê xeque-mate em um lance.',certo:'Xeque-mate! Esse acontece muito em partidas de verdade.'},
 {fen:'6k1/R7/8/8/8/8/8/1R4K1',faz:'mate',titulo:'Mate da escada',texto:'Uma torre já fecha a linha 7. Use a outra para dar xeque-mate.',certo:'Uma torre fecha a porta e a outra dá o golpe.'},
 {fen:'4k3/8/4K3/8/8/8/8/1Q6',faz:'mate',titulo:'Dama e rei juntos',texto:'Seu rei tira as casas de fuga da frente. Termine com a dama.',certo:'A dama precisa da ajuda do rei para dar mate num rei sozinho.'},
 {fen:'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq',faz:'mate',titulo:'O mate do pastor',texto:'Dama e bispo miram o mesmo ponto fraco, ao lado do rei. Encontre o mate.',setas:[['c4','f7'],['h5','f7']],certo:'O bispo protege a dama, por isso o rei não pode capturá-la. Agora você também sabe se defender desse golpe.'}
]},
{id:'empate',grupo:'O objetivo',nome:'Empate',resumo:'Quando ninguém vence',peca:'bK',passos:[
 {fen:'7k/5Q2/6K1/8/8/8/8/8 b',casas:['g8','g7','h7'],titulo:'Rei afogado é empate',texto:'É a vez das pretas. O rei <b>não</b> está em xeque, mas todas as casas em volta estão atacadas e não há outra peça para mover. Isso se chama afogamento, e a partida empata.'},
 {fen:'7k/8/5K2/8/8/8/8/6Q1',faz:'mate',titulo:'Ganhe sem afogar',texto:'Você está vencendo. Dê xeque-mate, e cuidado para não deixar o rei preto sem lances fora do xeque.',erro:(m,a,d)=>!legal(d).length?'O rei preto ficou sem lance e sem xeque: afogado. Seria empate. Tente de novo.':'Ainda não é mate. Seu rei protege a casa g7. Aproveite isso.',certo:'Xeque-mate, sem afogar.'},
 {fen:'8/8/3k4/8/8/3K4/8/8',titulo:'Outros empates',texto:'A partida também empata quando não há peças para dar mate, como rei contra rei, quando a mesma posição se repete três vezes, ou depois de 50 lances de cada lado sem captura e sem mover peão. Os jogadores também podem combinar o empate.'}
]},
{id:'roque',grupo:'Regras especiais',nome:'O roque',resumo:'Rei seguro, torre no jogo',peca:'wR',passos:[
 {fen:'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq',setas:[['e1','g1',-32],['h1','f1',34]],titulo:'Duas peças num lance só',texto:'No roque, o rei anda duas casas em direção à torre, e a torre passa para o outro lado dele. É o único lance que move duas peças.'},
 {fen:'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq',faz:'lance',ok:['e1g1'],titulo:'Faça o roque pequeno',texto:'Toque no rei e depois na casa <b>g1</b>. A torre vai sozinha.',erro:'Para fazer o roque, mova o rei de e1 para g1.',certo:'O rei ficou protegido atrás dos peões.'},
 {fen:'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq',faz:'lance',ok:['e1c1'],titulo:'Agora o roque grande',texto:'Do outro lado é igual: leve o rei duas casas, até <b>c1</b>.',erro:'Para o roque grande, mova o rei de e1 para c1.',certo:'Esse é o roque grande, para o lado da dama.'},
 {fen:'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/RN2K2R w KQkq',titulo:'Quando pode',texto:'O rei e a torre ainda não se moveram, não há peças entre eles, e o rei não está em xeque, não passa por casa atacada nem termina em uma. Aqui o cavalo em b1 impede o roque grande.',casas:['b1']},
 {fen:'4k3/pppp1ppp/b7/8/8/8/PPPP1PPP/R3K2R w KQ',faz:'lance',ok:['e1c1'],setas:[['a6','f1']],titulo:'Qual roque é permitido?',texto:'O bispo preto ataca a casa f1. Faça o roque que ainda é possível.',ilegal:'Não dá: o rei passaria por f1, que está atacada pelo bispo. Tente o outro lado.',erro:'Faça um roque: mova o rei duas casas para o lado.',certo:'O caminho até c1 estava livre e seguro.'}
]},
{id:'promocao',grupo:'Regras especiais',nome:'A promoção',resumo:'O peão que vira dama',peca:'wQ',passos:[
 {fen:'8/P7/8/8/8/8/8/4K1k1',setas:[['a7','a8']],titulo:'O prêmio de quem atravessa',texto:'O peão que chega à última linha vira outra peça na hora: dama, torre, bispo ou cavalo. Você pode ter mais de uma dama.'},
 {fen:'8/P7/8/8/8/8/8/4K1k1',faz:'lance',ok:['a7a8q'],titulo:'Promova o peão',texto:'Avance até a linha 8 e escolha a peça mais forte.',erro:(m)=>m.pr?'Essa escolha é permitida, mas a dama é mais forte. Tente de novo.':'Avance o peão de a7.',certo:'Um peão de 1 ponto virou uma dama de 9.'},
 {fen:'1nr5/1P6/8/8/8/8/8/4K1k1',faz:'lance',ok:['b7c8q'],titulo:'Capture e promova',texto:'O caminho reto está bloqueado, mas o peão também promove capturando na diagonal.',ilegal:'O cavalo bloqueia o caminho reto. Olhe a diagonal.',erro:(m)=>m.pr?'Funciona, mas escolha a dama, que vale mais.':'Use o peão de b7.',certo:'Ganhou uma torre e uma dama no mesmo lance.'}
]},
{id:'enpassant',grupo:'Regras especiais',nome:'En passant',resumo:'A captura de passagem',peca:'bP',passos:[
 {fen:'4k3/3p4/8/4P3/8/8/8/4K3 b',antes:'d7d5',setas:[['d7','d5']],titulo:'O peão passou ao lado',texto:'O peão preto andou duas casas e parou bem ao lado do seu. Se tivesse andado só uma, você poderia capturá-lo.'},
 {fen:'4k3/3p4/8/4P3/8/8/8/4K3 b',antes:'d7d5',faz:'lance',ok:['e5d6'],titulo:'Capture de passagem',texto:'Nesse caso, a regra deixa você capturar como se ele tivesse andado uma casa só. Leve o seu peão para <b>d6</b>.',erro:'Lance permitido, mas a captura especial é o peão de e5 indo para d6.',ilegal:'O peão captura na diagonal, para a frente: a casa é d6.',certo:'O peão preto saiu do jogo, mesmo não estando em d6.'},
 {fen:'4k3/8/8/3pP3/8/8/8/4K3',mostra:'e5',titulo:'É agora ou nunca',texto:'A captura en passant só vale no lance seguinte ao avanço de duas casas. Se você jogar outra coisa, perde a chance, como nesta posição.'}
]},
{id:'abertura',grupo:'Hora de jogar',nome:'Os primeiros lances',resumo:'Comece bem a partida',peca:'wN',passos:[
 {fen:INICIO,casas:['d4','e4','d5','e5'],titulo:'Três ideias para começar',texto:'Ocupe o centro com um peão, tire cavalos e bispos de casa e proteja o rei com o roque. Vamos jogar isso agora.'},
 {seq:'',faz:'lance',ok:['e2e4'],titulo:'1. Ocupe o centro',texto:'Avance o peão do rei duas casas, de e2 para <b>e4</b>.',erro:'Lance permitido, mas neste treino jogue o peão para e4.',certo:'O peão domina o centro e abre caminho para o bispo e a dama.'},
 {seq:'e2e4 e7e5',faz:'lance',ok:['g1f3'],titulo:'2. Tire o cavalo atacando',texto:'As pretas também foram ao centro. Leve o cavalo de g1 para uma casa em que ele ataque o peão de e5, em direção ao centro.',erro:'Procure o cavalo de g1: em f3 ele ataca o peão de e5.',certo:'O cavalo saiu e já ameaça o peão.'},
 {seq:'e2e4 e7e5 g1f3 b8c6',faz:'lance',ok:['f1c4','f1b5'],titulo:'3. Tire o bispo',texto:'As pretas defenderam o peão. Agora coloque o bispo de f1 numa casa ativa, como <b>c4</b> ou <b>b5</b>.',erro:'Tire o bispo de f1 e leve para c4 ou b5.',certo:'Entre o rei e a torre não há mais ninguém.'},
 {seq:'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5',faz:'lance',ok:['e1g1'],titulo:'4. Proteja o rei',texto:'O caminho está livre. Faça o roque pequeno.',erro:'Bom momento para o roque: mova o rei de e1 para g1.',certo:'Em quatro lances: centro ocupado, duas peças em jogo e rei seguro.'}
]},
{id:'partida',grupo:'Hora de jogar',nome:'Sua primeira partida',resumo:'Três perguntas antes de cada lance',peca:'wK',passos:[
 {seq:'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1 g8f6',titulo:'Pense antes de tocar',texto:'Antes de cada lance, faça três perguntas. Alguma peça minha está em perigo? Posso capturar algo de graça? O meu rei está seguro?'},
 {fen:'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq',titulo:'Você já sabe jogar',texto:'Agora é praticar. No jogo, o nível Fácil é bom para começar, e o botão <b>Dica</b> sugere um lance quando você travar.',fim:true}
]}
];
