# Juiz das partidas on-line na Cloudflare

Mesma lógica da função `sala` do Supabase (os arquivos são compartilhados), rodando em um Worker em `online.wakochess.com.br`. Banco e tempo real continuam no Supabase.

**Por que saiu do Supabase:** lá a cota é de 500 mil chamadas por mês e [conta até as recusadas](https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations). Um limite dentro da função não protege a cota. Na Cloudflare grátis são 100 mil pedidos por dia, renovados à meia-noite UTC (21h de Brasília), e a regra de limite da zona barra o robô antes do Worker.

## Proteções
1. **Regra de limite da zona** (painel, 1 grátis): caminho `/sala`, 40 pedidos em 10 s por IP, bloqueia por 10 s.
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
6. A função `conta` usa a mesma cota: exigir login já na entrada (Verify JWT), conferindo antes se o login novo funciona com isso. A única ação aberta dela, `jogadores`, já é atendida aqui.

Voltar atrás, antes do passo 5: deixar `juiz:''`.

## Testar no computador
`npx wrangler dev --port 8787 --var SUPABASE_URL:http://127.0.0.1:8123 --var SUPABASE_CHAVE:sb_secret_teste` nesta pasta e, na raiz, `JUIZ=http://localhost:8787 node testes/online/dois-jogadores.mjs`. Regras do juiz: `node --test testes/online/juiz.test.mjs`.

## Site de testes
O ramo `teste` abre em `teste.wakochess.com.br` e usa o Worker `wako-online-teste` (`online-teste.wakochess.com.br`), com o banco do projeto Supabase `wako-chess-teste`. Configuração em `wrangler.teste.jsonc`. O Supabase grátis pausa após uma semana sem uso: é só religar no painel. Mudou uma migration? Rodar também no projeto de testes.
