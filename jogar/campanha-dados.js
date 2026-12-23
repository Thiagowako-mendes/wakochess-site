// Campanha do Wako Chess: em cada cenário, cinco rivais e um chefão, do mais fraco ao mais forte.
// rivais: [nome, frase], na ordem Peão, Cavalo, Bispo, Torre, Dama.
// Para trocar a imagem provisória de um chefão: salve em boards/<cenario>/chefao.webp (vertical, 4:5) e ponha arte:true nele.
// A campanha de um cenário aparece sozinha quando ele entra em ../liberados.js.
window.WAKO_CAMPANHA = {
  agua: { rivais: [
    ['Sentinela do Recife', 'Ninguém passa pelo coral sem me enfrentar.'],
    ['Cavaleiro das Correntes', 'A maré muda rápido. Você acompanha?'],
    ['Oráculo das Conchas', 'Ouvi a sua derrota no fundo de uma concha.'],
    ['Colosso Afundado', 'Estou aqui desde antes do mar. Sei esperar.'],
    ['Dama do Abismo', 'Quanto mais fundo você vem, menos luz sobra.'],
  ], chefao: { nome: 'Rei das Águas Profundas', fala: 'O oceano inteiro já se ajoelhou. Falta você.', arte: false } },
  castelo: { rivais: [
    ['Guarda do Portão', 'Alto lá! Quem chega ao castelo?'],
    ['Cavaleiro do Pátio', 'Minha lança não erra duas vezes.'],
    ['Conselheiro do Castelo', 'Aconselho que desista enquanto é cedo.'],
    ['Muralha Viva', 'Mil cercos. Nenhuma rachadura.'],
    ['Dama do Trono', 'Na minha corte, só eu dou xeque.'],
  ], chefao: { nome: 'Usurpador do Castelo', fala: 'Tomei esta coroa à força. Venha tentar o mesmo.', arte: false } },
  ceu: { rivais: [
    ['Vigia das Nuvens', 'Cuidado onde pisa. O chão é longe.'],
    ['Cavaleiro do Vento', 'Eu chego antes do trovão.'],
    ['Profeta da Aurora', 'O amanhecer já me contou como isto termina.'],
    ['Torre Suspensa', 'Nada me derruba, nem o céu.'],
    ['Dama dos Relâmpagos', 'Um clarão, e a partida acaba.'],
  ], chefao: { nome: 'Senhor dos Céus', fala: 'Você subiu até aqui só para cair.', arte: false } },
  coliseu: { rivais: [
    ['Recruta da Arena', 'É a minha primeira luta. E a sua última!'],
    ['Cavaleiro da Areia', 'A torcida quer espetáculo.'],
    ['Juiz da Arena', 'Já baixei o polegar para gente melhor.'],
    ['Gigante do Coliseu', 'Cada marca em mim é um rival a menos.'],
    ['Dama dos Gladiadores', 'Ninguém sai pela porta por onde entrou.'],
  ], chefao: { nome: 'Imperador do Coliseu', fala: 'Que o povo veja: aqui, só eu saio vivo.', arte: false } },
  cristal: { rivais: [
    ['Minerador Perdido', 'Eu achei o brilho. Ele é meu!'],
    ['Cavaleiro Prisma', 'De que lado eu venho? De todos.'],
    ['Vidente do Quartzo', 'Vejo a sua próxima jogada refletida.'],
    ['Golem de Ametista', 'Pode bater. Eu só fico mais afiado.'],
    ['Dama dos Reflexos', 'Você luta comigo ou com você?'],
  ], chefao: { nome: 'Coração da Caverna de Cristal', fala: 'Cada derrotado vira mais uma pedra na minha caverna.', arte: false } },
  deserto: { rivais: [
    ['Batedor das Dunas', 'Já vi você chegando faz três dias.'],
    ['Cavaleiro da Miragem', 'Tem certeza de que eu estou aqui?'],
    ['Sábio do Oásis', 'Beba um pouco. A partida será longa.'],
    ['Torre Soterrada', 'A areia me cobriu. Não me venceu.'],
    ['Dama do Sol', 'Ao meio-dia, ninguém tem sombra para se esconder.'],
  ], chefao: { nome: 'Senhor do Deserto', fala: 'O deserto engole reinos. Um jogador é só um grão.', arte: false } },
  egito: { rivais: [
    ['Guardião do Templo', 'Só os dignos passam por esta porta.'],
    ['Cavaleiro do Nilo', 'O rio sempre corre a meu favor.'],
    ['Sacerdote dos Hieróglifos', 'O seu nome já está escrito na parede.'],
    ['Obelisco Vivo', 'Três mil anos de pé. E contando.'],
    ['Dama da Serpente', 'Um passo em falso, um só veneno.'],
  ], chefao: { nome: 'Faraó Eterno do Egito', fala: 'Eu venci a morte. Vencer você será descanso.', arte: false } },
  floresta: { rivais: [
    ['Vigia da Trilha', 'Você pisou no galho errado.'],
    ['Centauro da Clareira', 'A mata inteira abre caminho para mim.'],
    ['Druida do Musgo', 'As raízes me contam tudo o que você planeja.'],
    ['Colosso de Raízes', 'Dormi cem anos. Você me acordou.'],
    ['Dama dos Espinhos', 'Toda flor bonita daqui machuca.'],
  ], chefao: { nome: 'Guardião da Floresta', fala: 'Quem corta uma árvore minha não volta para casa.', arte: false } },
  fortaleza: { rivais: [
    ['Soldado da Brasa', 'Está calor? Isso ainda é o portão.'],
    ['Cavaleiro das Cinzas', 'Por onde eu passo, nada cresce.'],
    ['Pregador do Fogo', 'Toda estratégia queima.'],
    ['Golem de Magma', 'Eu não quebro. Eu derreto e volto.'],
    ['Dama das Chamas', 'Chegue mais perto. Se tiver coragem.'],
  ], chefao: { nome: 'Tirano da Fortaleza de Lava', fala: 'Esta fortaleza foi erguida sobre os que tentaram.', arte: false } },
  gelo: { rivais: [
    ['Sentinela da Neve', 'Suas pegadas entregaram você.'],
    ['Cavaleiro da Nevasca', 'Quando você me vir, já será tarde.'],
    ['Monge do Inverno', 'O silêncio também dá xeque.'],
    ['Torre Congelada', 'Paciência. O frio faz o trabalho.'],
    ['Dama da Geada', 'Um toque, e o seu exército para.'],
  ], chefao: { nome: 'Soberano do Gelo', fala: 'Aqui o inverno nunca acabou. Eu não deixei.', arte: false } },
  industria: { rivais: [
    ['Aprendiz da Oficina', 'Ainda estou calibrando. Mas já funciono.'],
    ['Cavaleiro a Vapor', 'Pressão máxima. Saia da frente!'],
    ['Engenheiro-Chefe', 'Calculei a sua derrota em doze etapas.'],
    ['Autômato de Ferro', 'Erro não consta no meu manual.'],
    ['Dama das Engrenagens', 'Você é só mais uma peça na minha máquina.'],
  ], chefao: { nome: 'Barão da Indústria a Vapor', fala: 'As máquinas não dormem, não cansam e não perdem.', arte: false } },
  selva: { rivais: [
    ['Rastreador do Cipó', 'Eu sigo você desde o rio.'],
    ['Cavaleiro Onça', 'Você só ouve o rugido depois do bote.'],
    ['Xamã da Lua', 'Os espíritos apostaram em mim.'],
    ['Ídolo do Templo Verde', 'Trouxe oferenda? Então serve você.'],
    ['Dama das Orquídeas', 'Linda e venenosa, como toda a selva.'],
  ], chefao: { nome: 'Deus Esquecido da Selva', fala: 'Meu templo caiu. A minha fome, não.', arte: false } },
};
