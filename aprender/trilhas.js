// Trilhas de exercícios por tema. Os exercícios ficam em trilhas/<id>.json, feitos por ferramentas/gerar-trilhas.py
// a partir da base aberta do Lichess (CC0): 12 etapas de 10, da mais fácil para a mais difícil.
// Textos em ['português','inglês'], como em licoes-mais.js. "licao" = lição que explica o tema.
const POR_ETAPA=10,ETAPAS=12;
const N_INI=['Iniciante','Beginner'],N_MED=['Intermediário','Intermediate'],N_AVA=['Avançado','Advanced'];
const TRILHAS=[
{id:'mate1',nivel:N_INI,peca:'bK',licao:'mate',nome:['Mate em 1','Mate in 1'],ideia:['Um lance termina a partida. Olhe todos os xeques antes de escolher.','One move ends the game. Look at every check before you choose.']},
{id:'solta',nivel:N_INI,peca:'bN',licao:'pecas-soltas',nome:['Peças soltas','Loose pieces'],ideia:['Há uma peça sem defesa. Encontre um jeito de ganhá-la.','There is an undefended piece. Find a way to win it.']},
{id:'ultima',nivel:N_INI,peca:'wR',licao:'respiro',nome:['Mate na última linha','Back-rank mate'],ideia:['O rei está preso atrás dos próprios peões. Torre ou dama fazem o resto.','The king is stuck behind his own pawns. A rook or queen does the rest.']},
{id:'garfo',nivel:N_INI,peca:'wN',licao:'garfo-cavalo',nome:['Garfo','Fork'],ideia:['Uma peça ataca duas ao mesmo tempo, e o adversário só salva uma.','One piece attacks two at once, and your opponent can only save one.']},
{id:'cravada',nivel:N_INI,peca:'wB',licao:'cravada',nome:['Cravada','Pin'],ideia:['Uma peça não pode sair porque cobre outra mais valiosa. Aproveite.','A piece can\'t move because it shields a more valuable one. Take advantage.']},
{id:'espeto',nivel:N_INI,peca:'wR',licao:'espeto',nome:['Espeto','Skewer'],ideia:['Ataque a peça da frente. Quando ela sair, leve a de trás.','Attack the piece in front. When it moves, take the one behind.']},
{id:'promocao',nivel:N_INI,peca:'wP',licao:'promocao',nome:['Promoção','Promotion'],ideia:['Leve um peão até o fim. Às vezes é preciso abrir caminho primeiro.','Take a pawn all the way. Sometimes you have to clear the path first.']},
{id:'mate2',nivel:N_INI,peca:'wQ',licao:'xeques-capturas',nome:['Mate em 2','Mate in 2'],ideia:['O primeiro lance tira as saídas do rei. O segundo termina.','The first move takes away the king\'s exits. The second one finishes.']},
{id:'descoberto',nivel:N_MED,peca:'wB',licao:'descoberto',nome:['Ataque descoberto','Discovered attack'],ideia:['Uma peça sai da frente e abre o ataque de outra.','One piece steps aside and opens up another\'s attack.']},
{id:'xequedesc',nivel:N_MED,peca:'wR',licao:'xeque-descoberto',nome:['Xeque descoberto','Discovered check'],ideia:['Quem sai da frente ganha um lance de graça enquanto o rei foge.','The piece that moves away gets a free move while the king runs.']},
{id:'duplo',nivel:N_MED,peca:'wN',licao:'xeque-duplo',nome:['Xeque duplo','Double check'],ideia:['Dois xeques ao mesmo tempo. O rei é obrigado a andar.','Two checks at the same time. The king is forced to move.']},
{id:'sufocado',nivel:N_MED,peca:'bN',licao:'mate-sufocado',nome:['Mate sufocado','Smothered mate'],ideia:['O rei está cercado pelas próprias peças, e o cavalo resolve.','The king is surrounded by his own pieces, and the knight settles it.']},
{id:'padroes',nivel:N_MED,peca:'wB',licao:'mate-arabe',nome:['Mates com nome','Named checkmates'],ideia:['Árabe, Anastásia, ópera, Boden e outros desenhos clássicos de mate.','Arabian, Anastasia, Opera, Boden and other classic mating patterns.']},
{id:'f7',nivel:N_MED,peca:'wQ',licao:'contra-pastor',nome:['Ataque em f7 e f2','Attack on f7 and f2'],ideia:['A casa ao lado do rei só ele protege. É por ali que se entra.','Only the king guards the square next to him. That\'s the way in.']},
{id:'roque',nivel:N_MED,peca:'bK',licao:'mate-h7',nome:['Ataque ao roque','Attacking the castled king'],ideia:['Junte peças perto do rei e derrube a proteção dele.','Gather pieces near the king and break through his cover.']},
{id:'presa',nivel:N_MED,peca:'bB',licao:'peca-presa',nome:['Peça presa','Trapped piece'],ideia:['Uma peça ficou sem casas de fuga. Feche a última saída.','A piece has run out of squares. Close the last exit.']},
{id:'defensor',nivel:N_MED,peca:'bB',licao:'eliminar-defensor',nome:['Eliminar o defensor','Remove the defender'],ideia:['Capture quem protege e depois leve o que ficou sozinho.','Capture the guard, then take what was left alone.']},
{id:'desvio',nivel:N_MED,peca:'bR',licao:'desvio',nome:['Desvio','Deflection'],ideia:['Obrigue uma peça a largar o trabalho dela.','Force a piece to abandon its job.']},
{id:'atracao',nivel:N_MED,peca:'bQ',licao:'atracao',nome:['Atração','Attraction'],ideia:['Entregue algo para puxar o rei ou a dama para uma casa ruim.','Give something up to pull the king or queen onto a bad square.']},
{id:'peoes',nivel:N_MED,peca:'bP',licao:'oposicao',nome:['Finais de peões','Pawn endgames'],ideia:['Só reis e peões. Cada lance conta.','Only kings and pawns. Every move counts.']},
{id:'torres',nivel:N_MED,peca:'bR',licao:'torre-atras',nome:['Finais de torres','Rook endgames'],ideia:['O final mais comum de todos. Torres ativas ganham partidas.','The most common endgame of all. Active rooks win games.']},
{id:'mate3',nivel:N_AVA,peca:'wQ',licao:'xeques-capturas',nome:['Mate em 3','Mate in 3'],ideia:['Calcule a sequência inteira antes de tocar na primeira peça.','Calculate the whole sequence before touching the first piece.']},
{id:'sacrificio',nivel:N_AVA,peca:'wR',licao:'presente-grego',nome:['Sacrifício','Sacrifice'],ideia:['Entregue material agora para ganhar mais depois.','Give up material now to win more later.']},
{id:'raiox',nivel:N_AVA,peca:'wR',licao:'raio-x',nome:['Raio X','X-ray'],ideia:['Uma peça ataca ou defende através de outra.','A piece attacks or defends through another one.']},
{id:'intermezzo',nivel:N_AVA,peca:'wB',licao:'intermediario',nome:['Lance intermediário','In-between move'],ideia:['Antes de recapturar, existe algo mais forte.','Before recapturing, there is something stronger.']},
{id:'linhas',nivel:N_AVA,peca:'bR',licao:'desvio',nome:['Abrir e fechar linhas','Opening and closing lines'],ideia:['Tire uma peça sua do caminho ou coloque uma no caminho do adversário.','Clear your own piece out of the way, or put one in your opponent\'s way.']},
{id:'defesa',nivel:N_AVA,peca:'wK',licao:'melhor-defesa',nome:['Defesa precisa','Precise defense'],ideia:['Você está em perigo. Encontre o lance que segura a posição.','You are in danger. Find the move that holds the position.']},
{id:'silencioso',nivel:N_AVA,peca:'bQ',licao:'o-que-ele-quer',nome:['Lance silencioso','Quiet move'],ideia:['Sem xeque e sem captura, mas a ameaça não tem resposta.','No check, no capture, yet the threat can\'t be answered.']},
{id:'zugzwang',nivel:N_AVA,peca:'bK',licao:'zugzwang',nome:['Zugzwang','Zugzwang'],ideia:['O adversário perde porque é obrigado a jogar.','Your opponent loses because he is forced to move.']},
{id:'mate4',nivel:N_AVA,peca:'bK',licao:'xeques-capturas',nome:['Mate em 4','Mate in 4'],ideia:['Quatro lances seguidos, todos exatos. Só para quem gosta de calcular.','Four moves in a row, all exact. For those who love to calculate.']}
];
for(const t of TRILHAS)for(const k of['nivel','nome','ideia'])t[k]=separa(t[k]);
if(window.WAKO_EN)Object.assign(WAKO_EN.textos,EN_MAIS); // se o inglês ainda não carregou, en.js busca daqui
