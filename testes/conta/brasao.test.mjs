// Brasão dos Primeiros Guardiões, no banco de verdade: PGRST=<postgrest> node --test testes/conta/brasao.test.mjs
import test from'node:test';import assert from'node:assert/strict';import{randomUUID}from'node:crypto';import{subirBanco}from'./banco-local.mjs';
let B;test.before(async()=>{B=await subirBanco(28900)});test.after(()=>B.fechar());
const pessoa=(nome,guarda)=>{const id=randomUUID();B.sql(`insert into auth.users(id) values('${id}');insert into public.contas(user_id,apelido,apelido_chave,avatar) values('${id}','${nome}','${nome.toLowerCase()}','agua-wN')`);if(guarda)B.sql(`insert into public.fundadores(user_id) values('${id}')`);return id};
const ve=(...n)=>JSON.parse(B.sql(`set role anon;select public.guardioes(array[${n.map(x=>`'${x}'`)}]::text[])`));
test('só responde sobre os apelidos perguntados',()=>{
  const id=pessoa('Ana',true);pessoa('Bia',false);pessoa('Caio',true);
  assert.deepEqual(ve('Ana','Bia','Ninguem'),['Ana']);assert.deepEqual(ve(),[]);assert.deepEqual(JSON.parse(B.sql('set role anon;select public.guardioes(null)')),[]);
  assert.deepEqual(ve(...Array(60).fill('x'),'Caio'),[],'no máximo 60 por pedido');
  B.sql(`delete from auth.users where id='${id}'`);assert.deepEqual(ve('Ana'),[],'conta apagada perde o brasão');
});
test('o navegador não lê a tabela',()=>assert.throws(()=>B.sql('set role anon;select * from public.fundadores'),/permission denied/));
