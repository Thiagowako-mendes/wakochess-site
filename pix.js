// Chave Pix do bloco "Feito por uma pessoa só" da página inicial.
// Para ligar o botão "Apoiar com Pix", escreva a chave entre as aspas.
// Esta chave fica pública no site: use a chave aleatória ou o CNPJ da empresa, nunca CPF ou celular pessoal.
// Enquanto a chave estiver vazia, o botão aparece como "em breve".
window.WAKO_PIX = {
  chave: '70.519.859/0001-97',
  nome: 'WAKO CHESS', // até 25 letras
  cidade: 'BRASIL'    // até 15 letras
};
// No site de testes o Pix fica desligado, para ninguém pagar por engano.
if (/^teste\.wakochess\.com\.br$|\.wakochess-site\.pages\.dev$/.test(location.hostname)) window.WAKO_PIX.chave = '';
