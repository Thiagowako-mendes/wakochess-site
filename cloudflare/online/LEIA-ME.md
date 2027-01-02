# Juiz das partidas on-line e das contas na Cloudflare

Mesma lógica das funções `sala` e `conta` do Supabase (os arquivos são compartilhados), rodando em um Worker em `online.wakochess.com.br`. Banco e tempo real continuam no Supabase.

**Por que saiu do Supabase:** lá a cota é de 500 mil chamadas por mês e [conta até as recusadas](https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations). Um limite dentro da função não protege a cota. Na Cloudflare grátis são 100 mil pedidos por dia, renovados à meia-noite UTC (21h de Brasília), e a regra de limite da zona barra o robô antes do Worker.

## Proteções
1. **Regra de limite da zona** (painel, 1 grátis): caminhos `/sala` e `/jogadores`, 40 pedidos em 10 s por IP, bloqueia por 10 s.
2. **Limite no Worker** (`LIMITE`): 200 pedidos por minuto por endereço, antes de tocar no banco. IPv6 conta pelo bloco /64.
3. **30 salas por hora** por endereço, como antes.

Os contadores são por centro de dados da Cloudflare. Vários endereços ao mesmo tempo, ou um robô paciente logo abaixo do limite por muitas horas, ainda conseguem gastar a cota do dia.

O jogo trata a recusa como queda de rede: espera e tenta de novo, sem perder o lance.

## Ligar (precisa do ok do Wako)
1. Cloudflare > Workers > importar este repositório: pasta `cloudflare/online`, comando `npx wrangler deploy`, só a branch `main`.
2. No Worker, criar o segredo `SUPABASE_CHAVE` com a chave secreta do projeto wako-chess. Nunca colocar no repositório.
3. Criar a regra de limite acima na zona `wakochess.com.br`.
4. Testar com o jogo apontado para o juiz e, dando certo, preencher `juiz:'https://online.wakochess.com.br'` em `jogar/online/config.js` e subir a versão do `jogar/sw.js`.
5. **Alguns dias depois, apagar a função `sala` no Supabase.** Enquanto ela existir, o robô pode ir direto nela e a cota antiga continua exposta. Quem estiver com o jogo antigo aberto precisa recarregar.
6. O mesmo vale para a função `conta`: login, perfil e ranking são atendidos em `/jogadores`. Apagar a função no Supabase uns dias depois da troca.

A conferência das partidas contra o computador roda no Durable Object `Conferente` (grátis: 100 mil pedidos por dia, até 30 s de processador cada). Ele não guarda dado nenhum. Ao voltar para uma versão sem ele, a publicação exige a migration `deleted_classes`.

## Testar no computador
`npx wrangler dev --port 8787 --var SUPABASE_URL:http://127.0.0.1:8123 --var SUPABASE_CHAVE:sb_secret_teste` nesta pasta e, na raiz, `JUIZ=http://localhost:8787 node testes/online/dois-jogadores.mjs`. Regras do juiz: `node --test testes/online/juiz.test.mjs`.

## Site de testes
O ramo `teste` abre em `teste.wakochess.com.br` e usa o Worker `wako-online-teste` (`online-teste.wakochess.com.br`), com o banco do projeto Supabase `wako-chess-teste`. Configuração em `wrangler.teste.jsonc`. O Supabase grátis pausa após uma semana sem uso: é só religar no painel. Mudou uma migration? Rodar também no projeto de testes.

## Medição do uso
A cada 5 minutos (30 no site de testes) o Worker pede ao banco os totais da função SQL `uso_do_jogo()` e guarda no Analytics Engine da Cloudflare (dados por 3 meses). Só números somados: nada de nome, e-mail, endereço ou código de sala. Não há página nem endereço público com esses números; lê quem tem acesso à conta da Cloudflare.

Conjunto `uso_jogo` (testes: `uso_jogo_teste`), consultado por SQL em `POST /accounts/{conta}/analytics_engine/sql`:
- `blob1 = 'totais'`: `double1` contas, `double2` contas novas hoje, `double3` pessoas com conta ativas hoje, `double4` ativas em 30 dias, `double5` partidas on-line hoje, `double6` pessoas jogando on-line agora, `double7` salas esperando o amigo, `double8` partidas contra o computador hoje (só de quem tem conta), `double9` as mesmas em 30 dias, `double10` banco em MB.
- `blob1 = 'aviso'`: um por mudança numa partida on-line. Total real: `sum(_sample_interval)`. Vezes 3 dá as mensagens do tempo real.

## Assinatura
Pix (um mês por vez) e cartão (renova sozinho) pelo Mercado Pago: `assinar.js`, página `assinar/`, tabelas em `20261230120000_assinaturas.sql`. O preço mora na função SQL `preco_assinatura()`. Pagamento confirmado grava em `acessos` (cenário `*`, origem `assinatura`), que libera os cenários protegidos e o jogo sem limites. O servidor nunca acredita no navegador nem no aviso: sempre pergunta ao Mercado Pago.

Sem o segredo `MP_TOKEN`, tudo responde `desligado` e nada é cobrado.

Quem assina pode desistir em até 7 dias na própria página: o servidor cancela o cartão e pede a devolução ao Mercado Pago (é preciso ter saldo na conta de lá). Regras para o público: `termos/`.

Para ligar no site de testes (conferido na documentação do Mercado Pago em 30/12/2026):
1. Rodar no Supabase, nesta ordem: `20261230000000_acessos.sql`, `20261230120000_assinaturas.sql`, `20270103000000_desistencia.sql` e `20270105000000_preco_guardiao.sql`.
2. Pix. No Mercado Pago, em Suas integrações, criar a aplicação (Checkout Transparente, API de Orders). Em Credenciais, com o seletor em Teste, copiar o Access Token para o segredo `MP_TOKEN` do Worker `wako-online-teste`. Em Webhooks, modo Teste, endereço `https://online-teste.wakochess.com.br/mercadopago` e evento Order (Mercado Pago); a assinatura secreta vai no segredo `MP_WEBHOOK`.
3. Cartão. Assinaturas não têm chave de teste. É preciso uma conta de teste de vendedor e uma de comprador (menu Contas de teste). Entrar como o vendedor, criar uma aplicação nele e usar as credenciais de PRODUÇÃO dessa conta de mentira: Access Token em `MP_TOKEN_CARTAO`, assinatura secreta em `MP_WEBHOOK_CARTAO` (mesmo endereço; eventos Pagamentos e Planos e assinaturas), Public Key em `mp` no `jogar/online/config.js` (é pública) e o e-mail do comprador de teste em `MP_EMAIL_TESTE_CARTAO`, no `wrangler.teste.jsonc`. Cartões de teste: página "Cartões de teste" da documentação, com o nome APRO.
Testado com o Mercado Pago de verdade, em modo de teste, em 31/12/2026: Pix (pagar, aviso e devolução) e cartão (assinar e cancelar). A devolução do cartão voltou 401 "Unauthorized use of live credentials" na conta de teste: conferir de novo antes de vender.
Segredos: nunca no repositório.

Para ligar no site oficial, só com o ok do Wako: as migrations que faltam lá, da `acessos` em diante (a ordem é a do nome do arquivo); uma chave Pix cadastrada na conta do Mercado Pago (aleatória, para não tirar do banco a chave CNPJ das doações); credenciais de produção da aplicação em `MP_TOKEN` e `MP_WEBHOOK` do Worker `wako-online` (os segredos `_CARTAO` só se for usar outra aplicação), com os três eventos no modo Produção; liberar `/assinar` e `/mercadopago` na regra da Cloudflare; `assinar` e `mp` no config.js, `aVenda:true` em `plano.js` e a versão do `jogar/sw.js`. Nunca pôr `MP_MODO` nem `MP_EMAIL_TESTE` no Worker oficial.

### Em dólar, pela Stripe
Para quem mora fora do Brasil: `stripe.js`, página `en/assinar/` (ligada por `dolar` no config.js) e `20270106000000_assinatura_dolar.sql`. O preço mora na função SQL `preco_exterior()`. A pessoa paga na página da própria Stripe; sem o segredo `STRIPE_CHAVE`, responde `desligado`. Não ocupa vaga de Primeiro Guardião.

Para ligar: rodar a migration; criar os segredos `STRIPE_CHAVE` (chave secreta; no site de testes, só `sk_test_` ou `rk_test_`) e `STRIPE_WEBHOOK` (`whsec_`). O webhook aponta para `/assinar` neste Worker (o cabeçalho `stripe-signature` separa o aviso dos pedidos da página), com os eventos `checkout.session.completed`, `checkout.session.expired`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded` e `charge.dispute.created`. Uma chave restrita precisa de escrita em Checkout Sessions, Subscriptions e Charges and Refunds. `STRIPE_SO` (número ou @apelido) limita quem paga, para uma compra real de conferência. No oficial, `/assinar` liberado na regra da Cloudflare já basta. Cartão de teste: 4242 4242 4242 4242. Testes: `PGRST=<postgrest> node --test testes/online/stripe.test.mjs`.

De tempos em tempos (a mesma rotina da medição) o Worker confere avisos perdidos e cancela o cartão de contas apagadas. Testes: `PGRST=<postgrest> node --test testes/online/assinar.test.mjs`.
