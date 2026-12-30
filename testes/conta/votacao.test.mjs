// Votação do próximo mundo, no banco de verdade: PGRST=<postgrest> node --test testes/conta/votacao.test.mjs
import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import{randomUUID}from'node:crypto';import{subirBanco}from'./banco-local.mjs';
let B;test.before(async()=>{B=await subirBanco(28700)});test.after(()=>B.fechar());
function pessoa(assina=true){
  const id=randomUUID();B.sql(`insert into auth.users(id) values('${id}')`);if(assina)B.sql(`insert into public.acessos(user_id,cenario,ate,origem) values('${id}','*',now()+interval '1 day','assinatura')`);
  const como=q=>B.sql(`set request.uid='${id}';set role authenticated;${q}`);
  return{id,como,ve:()=>JSON.parse(como('select public.votacao()')||'null'),vota:(k,r)=>JSON.parse(como(`select public.votar(${r??B.sql('select max(id) from public.votacoes')},'${k}')`))};
}
const placar=()=>B.sql('select mundo,votos from public.placar_da_votacao() where votos>0');
test('sem rodada não há votação',()=>assert.equal(pessoa().ve(),null));
test('um voto por assinante, dá para trocar, e nenhuma contagem sai para o navegador',()=>{
  B.sql('select public.abrir_votacao()');const a=pessoa(),b=pessoa(),c=pessoa(false);
  assert.equal(a.ve().opcoes.length,12);assert.equal(a.ve().meu,null);
  assert.equal(a.vota('gelo').meu,'gelo');assert.equal(a.vota('ceu').meu,'ceu');assert.equal(b.vota('ceu').meu,'ceu');assert.equal(placar(),'ceu|2');
  assert.deepEqual(c.vota('gelo'),{erro:'nao_assina'});assert.equal(c.ve().assina,false);assert.deepEqual(a.vota('agua'),{erro:'mundo'});assert.deepEqual(a.vota('gelo',99),{erro:'fechada'});
  assert.deepEqual(Object.keys(a.ve()).sort(),['aberta','assina','mais_pedidos','meu','opcoes','rodada']);assert.deepEqual(a.ve().mais_pedidos,[],'nada antes de fechar');
  const anon=JSON.parse(B.sql('set role anon;select public.votacao()'));assert.equal(anon.meu,null);assert.equal(anon.assina,false);
  assert.throws(()=>B.sql('select public.abrir_votacao()'),/já existe/);
});
test('o navegador não lê os votos nem mexe na rodada',()=>{
  const p=pessoa();for(const q of['select * from public.votos','select * from public.votacoes','select * from public.placar_da_votacao()','select public.encerrar_votacao()','select public.abrir_votacao()'])assert.throws(()=>p.como(q),/permission denied/);
  assert.throws(()=>B.sql("set role anon;select public.votar(1,'gelo')"),/permission denied/);
});
test('fecha com os 3 mais pedidos; empate no primeiro lugar pede a escolha do Wako',()=>{
  for(const k of['gelo','gelo','japao','castelo'])pessoa().vota(k); // ceu 2, gelo 2, japao 1, castelo 1
  assert.throws(()=>B.sql('select public.encerrar_votacao()'),/empate no primeiro lugar: {ceu,gelo}/);assert.throws(()=>B.sql("select public.encerrar_votacao('japao')"),/entre os empatados/);
  assert.equal(B.sql("select public.encerrar_votacao('gelo')"),'{gelo,ceu,japao}');
  const p=pessoa(),v=p.ve();assert.equal(v.aberta,false);assert.deepEqual(v.mais_pedidos,['gelo','ceu','japao']);assert.deepEqual(p.vota('ceu'),{erro:'fechada'});
});
test('a rodada seguinte vem sem quem já venceu, e a conta apagada leva o voto',()=>{
  B.sql('select public.abrir_votacao()');const p=pessoa(),v=p.ve();assert.equal(v.opcoes.length,11);assert.ok(!v.opcoes.includes('gelo'));assert.equal(v.meu,null);
  assert.throws(()=>B.sql('select public.encerrar_votacao()'),/ninguém votou/);p.vota('ceu');assert.equal(placar(),'ceu|1');B.sql(`delete from auth.users where id='${p.id}'`);assert.equal(placar(),'');
});
test('mundos com os mesmos nomes e textos da página inicial',()=>{
  const ler=f=>fs.readFileSync(new URL('../../'+f,import.meta.url),'utf8'),ini=ler('index.html'),v=ler('votar/votar.js'),sql=ler('supabase/migrations/20270101000000_votacao.sql').match(/todos text\[\] := '{(.+?)}'/)[1].split(',');
  const M=[...v.matchAll(/^\s*\['(\w+)','(?:no|na)',('.*')\]/gm)];assert.deepEqual(M.map(m=>m[1]),sql);
  for(const[,k,resto]of M){const[n,g,t]=JSON.parse('['+resto.replace(/'/g,'"')+']');assert.ok(ini.includes(`['${k}','${n}','${t}','${g}']`),k)}
});
