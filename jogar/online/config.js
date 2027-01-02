// Endereço do servidor das partidas on-line e das contas (Supabase). A chave "publishable" é pública por natureza:
// ela não dá acesso às tabelas. Sem endereço aqui, o botão on-line não aparece no jogo.
// conta: liga as contas e o ranking para todo mundo (antes disso, só com ?conta=teste no endereço).
// google: Client ID do login com Google, também público. email: true só depois de configurar o envio de e-mail no Supabase.
// juiz: endereço do juiz na Cloudflare (cloudflare/online), que atende as partidas, as contas e o ranking.
window.WAKO_ONLINE={url:'https://qjcjbxnomsjvqklnieln.supabase.co',chave:'sb_publishable_FlDIZ6Pec1-2G5MtgRZF8A_XYv2K2Ru',juiz:'https://online.wakochess.com.br',conta:true,google:'725650723761-tnkh8ketppdp4m2j9vkkg3of4gud26rt.apps.googleusercontent.com',email:false,assinar:'https://online.wakochess.com.br/assinar',oficina:true,cenarios:'https://cenarios.wakochess.com.br/',nitidas:true};
// assinar: endereço da cobrança da assinatura; mp: chave pública do Mercado Pago (Public Key), que só serve para o formulário do cartão.
// Sem "assinar", o botão da página inicial continua "em breve". Sem "mp", só aparece o Pix.
// dolar: true liga a página em inglês, en/assinar/, que cobra em dólar pela Stripe.
// votacao: true mostra a votação do próximo mundo (votar/) e a chamada na página inicial. Ligar só com uma rodada aberta no banco e a assinatura funcionando.
// oficina: true mostra a Oficina dos Mundos (oficina/), onde quem assina envia ideias de mundos e peças.
// Site de testes e prévias dos PRs: servidor separado, para nunca tocar nas partidas e contas de verdade.
// O login do Google só aceita endereços cadastrados: por isso as contas ligam em teste.wakochess.com.br e não nas prévias.
if(/^teste\.wakochess\.com\.br$|\.wakochess-site\.pages\.dev$/.test(location.hostname)){const conta=location.hostname==='teste.wakochess.com.br';window.WAKO_ONLINE={url:'https://ctletoercabiiebbgclh.supabase.co',chave:'sb_publishable_Mw4vB7w0sXlXxxD4J72iaQ_MVtEJcen',juiz:'https://online-teste.wakochess.com.br',conta,google:conta?window.WAKO_ONLINE.google:'',email:false,assinar:conta?'https://online-teste.wakochess.com.br/assinar':'',mp:conta?'APP_USR-452808e7-b7ed-46e4-8bdb-2448f23c3563':'',dolar:conta,votacao:conta,oficina:conta,cenarios:conta?'https://cenarios-teste.wakochess.com.br/':'',nitidas:conta}}
