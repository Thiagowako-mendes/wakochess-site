// Oficina dos Mundos, no banco de verdade: PGRST=<postgrest> node --test testes/conta/oficina.test.mjs
import test from'node:test';import assert from'node:assert/strict';import{randomUUID}from'node:crypto';import{subirBanco}from'./banco-local.mjs';
let B;test.before(async()=>{B=await subirBanco(28900)});test.after(()=>B.fechar());
const J=o=>JSON.stringify(o).replace(/'/g,"''"),MUNDO={tipo:'mundo',nome:'Vulcão Submerso',g1:'Lagosta',g2:'Moreia',clima:'fogo',texto:"Fogo d'água.",mostrar:'apelido',aceite:true},PECA={tipo:'peca',nome:'Cavaleiro',mundo:'agua',peca:'N',texto:'Do fundo.',mostrar:'outro',autor:'Zé',aceite:true};
function pessoa(assina=true,apelido){
  const id=randomUUID();B.sql(`insert into auth.users(id) values('${id}')`);if(assina)B.sql(`insert into public.acessos(user_id,cenario,ate,origem) values('${id}','*',now()+interval '1 day','assinatura')`);
  if(apelido)B.sql(`insert into public.contas(user_id,apelido,apelido_chave,avatar) values('${id}','${apelido}','${apelido.toLowerCase()}','agua-wN')`);
  const como=q=>B.sql(`set request.uid='${id}';set role authenticated;${q}`);
  return{id,como,ve:()=>JSON.parse(como('select public.minhas_ideias()')),manda:(o,m)=>JSON.parse(como(`select public.enviar_ideia('${J({...o,...m})}')`)),apaga:n=>JSON.parse(como(`select public.apagar_ideia(${n})`))};
}
test('só assinante envia, com aceite, e cada um vê só as suas',()=>{
  const a=pessoa(true,'Ana'),b=pessoa(),c=pessoa(false);assert.deepEqual(c.manda(MUNDO),{erro:'nao_assina'});assert.deepEqual(a.manda(MUNDO,{aceite:false}),{erro:'aceite'});assert.deepEqual(a.manda(MUNDO,{aceite:'true'}),{erro:'aceite'});
  const r=a.manda(MUNDO,{nome:'  Vulcão \n Submerso '});assert.equal(r.ideias[0].nome,'Vulcão Submerso');assert.equal(r.ideias[0].estado,'oficina');assert.equal(b.manda(PECA).ideias.length,1);assert.equal(a.ve().ideias.length,1);
  assert.deepEqual(b.apaga(r.ideias[0].id).ideias.length,1);assert.equal(a.ve().ideias.length,1,'ninguém apaga a ideia do outro');
  assert.match(B.sql('select autor from public.ideias_da_oficina()'),/^Zé\nAna$/);
});
test('campos conferidos no servidor',()=>{
  const p=pessoa();for(const m of[{nome:'x'},{nome:'x'.repeat(29)},{g1:''},{clima:'lua'},{texto:'a'.repeat(281)},{tipo:'outro'},{mostrar:'tudo'},{mostrar:'outro',autor:' '},{nome:null}])assert.deepEqual(p.manda(MUNDO,m),{erro:'campos'},JSON.stringify(m));
  assert.deepEqual(p.manda(PECA,{mundo:'lua'}),{erro:'campos'});assert.deepEqual(p.manda(PECA,{peca:'X'}),{erro:'campos'});assert.equal(p.ve().ideias.length,0);
});
test('até 5 esperando; apagar abre lugar',()=>{
  const p=pessoa();for(let i=0;i<5;i++)assert.ok(!p.manda(MUNDO).erro);assert.deepEqual(p.manda(MUNDO),{erro:'muitas'});assert.equal(p.apaga(p.ve().ideias[0].id).ideias.length,4);assert.equal(p.manda(PECA).ideias.length,5);
});
test('o navegador não lê a tabela nem marca ideias; quem não entrou não envia',()=>{
  const p=pessoa();for(const q of['select * from public.ideias','select * from public.ideias_da_oficina()',"select public.marcar_ideia(1,'jogo')"])assert.throws(()=>p.como(q),/permission denied/);
  for(const q of['select public.minhas_ideias()',"select public.enviar_ideia('{}')",'select public.apagar_ideia(1)'])assert.throws(()=>B.sql('set role anon;'+q),/permission denied/);
});
test('escolhida não pode ser apagada; conta apagada leva só as que não foram escolhidas',()=>{
  const p=pessoa(true,'Bia'),n=p.manda(MUNDO).ideias[0].id;p.manda(PECA);B.sql(`select public.marcar_ideia(${n},'votacao')`);assert.equal(p.apaga(n).ideias.length,2);
  B.sql(`delete from auth.users where id='${p.id}'`);assert.equal(B.sql(`select id||autor||estado from public.ideias where user_id is null`),n+'Biavotacao');
});
