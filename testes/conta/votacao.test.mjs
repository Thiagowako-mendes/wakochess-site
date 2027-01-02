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
  B.sql('select public.abrir_votacao(null,now())');const a=pessoa(),b=pessoa(),c=pessoa(false);
  assert.equal(a.ve().opcoes.length,12);assert.equal(a.ve().meu,null);
  assert.equal(a.vota('gelo').meu,'gelo');assert.equal(a.vota('ceu').meu,'ceu');assert.equal(b.vota('ceu').meu,'ceu');assert.equal(placar(),'ceu|2');
  assert.deepEqual(c.vota('gelo'),{erro:'nao_assina'});assert.equal(c.ve().assina,false);assert.deepEqual(a.vota('agua'),{erro:'mundo'});assert.deepEqual(a.vota('gelo',99),{erro:'fechada'});
  assert.deepEqual(Object.keys(a.ve()).sort(),['aberta','abre_em','agora','assina','desempate','fecha_em','fichas','mais_pedidos','meu','opcoes','parcial','pergunta','resultado_em','rodada','segredo']);assert.deepEqual(a.ve().mais_pedidos,[],'nada antes de fechar');
  const anon=JSON.parse(B.sql('set role anon;select public.votacao()'));assert.equal(anon.meu,null);assert.equal(anon.assina,false);
  assert.throws(()=>B.sql('select public.abrir_votacao(null,now())'),/já existe/);
});
test('o navegador não lê os votos nem mexe na rodada',()=>{
  const p=pessoa();for(const q of['select * from public.votos','select * from public.votacoes','select * from public.placar_da_votacao()','select public.encerrar_votacao()','select public.abrir_votacao()','select public.fechar_votacao(1)','select public.apurar_votacao()'])assert.throws(()=>p.como(q),/permission denied/);
  assert.throws(()=>B.sql("set role anon;select public.votar(1,'gelo')"),/permission denied/);
});
test('pódio ao vivo: só a ordem, a partir de 3 mundos votados, e dá para esconder no último dia',()=>{
  const p=pessoa();assert.deepEqual(p.ve().parcial,[],'só um mundo tem voto');const x=pessoa(),y=pessoa();x.vota('gelo');assert.deepEqual(y.vota('japao').parcial,['ceu','gelo','japao']);
  assert.equal(p.ve().segredo,false);
  const prazo=t=>B.sql(`update public.votacoes set fecha_em=now()+interval '${t}'`);prazo('24 hours 5 seconds');assert.equal(p.ve().parcial.length,3);prazo('24 hours');assert.deepEqual(p.ve().parcial,[],'último dia');assert.equal(p.ve().segredo,true);B.sql("update public.votacoes set sem_podio='0'");assert.equal(p.ve().parcial.length,3);B.sql("update public.votacoes set sem_podio='24 hours'");prazo('6 days');for(const u of[x,y])B.sql(`delete from auth.users where id='${u.id}'`);
});
test('empate em primeiro lugar: mais um dia, só entre os empatados, e a rodada fecha sozinha',()=>{
  const g=pessoa(),j=pessoa();g.vota('gelo');pessoa().vota('gelo');j.vota('japao');pessoa().vota('castelo'); // ceu 2, gelo 2, japao 1, castelo 1
  assert.equal(B.sql('select public.encerrar_votacao()'),'empate, mais um dia entre: ceu, gelo');
  const v=j.ve();assert.equal(v.aberta,true);assert.deepEqual(v.opcoes,['ceu','gelo']);assert.deepEqual(v.parcial,[],'o dia a mais também é segredo');assert.equal(v.meu,null,'o mundo dela saiu da disputa');assert.ok(Math.abs(Date.parse(v.fecha_em)-Date.now()-864e5)<6e4);assert.equal(g.ve().meu,'gelo','quem votou em um empatado já conta');
  assert.deepEqual(j.vota('japao'),{erro:'mundo'});assert.equal(g.vota('ceu').meu,'ceu');assert.equal(g.vota('gelo').meu,'gelo');assert.equal(j.vota('ceu').meu,'ceu');assert.equal(j.vota('gelo').meu,'gelo');
  assert.equal(B.sql('select * from public.placar_da_votacao() where votos>0'),'gelo|2|3\nceu|2|2\ncastelo|1|\njapao|1|');
  B.sql("update public.votacoes set fecha_em=now()-interval '1 minute',resultado_em=now() where fechada_em is null");assert.deepEqual(g.vota('ceu'),{erro:'fechada'});
  const f=JSON.parse(B.sql('set role anon;select public.votacao()'));assert.equal(f.aberta,false,'a primeira visita fecha');assert.deepEqual(f.mais_pedidos,['gelo','ceu','japao'],'o 3º lugar vem dos votos da rodada');assert.deepEqual(j.vota('gelo'),{erro:'fechada'});
});
test('continuou empatado depois do dia a mais: na frente quem chegou primeiro',()=>{
  B.sql('select public.abrir_votacao(null,now())');for(const k of['ceu','castelo','ceu','castelo'])pessoa().vota(k);
  B.sql('select public.encerrar_votacao()');for(const k of['castelo','ceu'])pessoa().vota(k); // 3 a 3, castelo chegou antes
  B.sql("update public.votacoes set fecha_em=now(),resultado_em=now() where fechada_em is null");assert.deepEqual(pessoa().ve().mais_pedidos,['castelo','ceu']);
});
test('sem empate, fecha na hora',()=>{
  B.sql('select public.abrir_votacao(null,now())');for(const k of['ceu','ceu','japao'])pessoa().vota(k);assert.equal(B.sql('select public.encerrar_votacao()'),'fechada: ceu, japao');
});
test('calendário: de sexta 19h a sexta 19h, com o resultado na hora, tudo sozinho',()=>{
  B.sql('select public.abrir_votacao()');const p=pessoa(),v=p.ve(),h=c=>B.sql(`select to_char(${c} at time zone 'America/Sao_Paulo','ID HH24:MI') from public.votacoes where fechada_em is null`);
  assert.deepEqual([h('aberta_em'),h('fecha_em'),h('resultado_em')],['5 19:00','5 19:00','5 19:00']);assert.equal((Date.parse(v.fecha_em)-Date.parse(v.abre_em))/36e5,168);
  assert.equal(v.aberta,false);assert.deepEqual(p.vota('ceu'),{erro:'fechada'},'ainda não abriu');
  const anda=t=>B.sql(`update public.votacoes set aberta_em=aberta_em-interval '${t}',fecha_em=fecha_em-interval '${t}',resultado_em=resultado_em-interval '${t}' where id=(select max(id) from public.votacoes)`);
  const falta=c=>Math.ceil((Date.parse(p.ve()[c])-Date.now())/1000)+1+' seconds';
  anda(falta('abre_em'));assert.equal(p.vota('japao').meu,'japao');B.sql("update public.votacoes set resultado_em=fecha_em+interval '1 hour' where fechada_em is null");anda(falta('fecha_em'));
  const f=p.ve();assert.equal(f.aberta,false);assert.deepEqual(f.mais_pedidos,[],'o pódio só sai na hora marcada');assert.deepEqual(p.vota('gelo'),{erro:'fechada'});
  anda(falta('resultado_em'));assert.deepEqual(p.ve().mais_pedidos,['japao']);
});
test('a rodada seguinte vem sem quem já venceu, e a conta apagada leva o voto',()=>{
  B.sql('select public.abrir_votacao(null,now())');const p=pessoa(),v=p.ve();assert.equal(v.opcoes.length,8);for(const k of['gelo','castelo','ceu','japao'])assert.ok(!v.opcoes.includes(k));assert.equal(v.meu,null);
  assert.throws(()=>B.sql('select public.encerrar_votacao()'),/ninguém votou/);p.vota('deserto');assert.equal(placar(),'deserto|1');B.sql(`delete from auth.users where id='${p.id}'`);assert.equal(placar(),'');
});
test('mundos com os mesmos nomes e textos da página inicial',()=>{
  const ler=f=>fs.readFileSync(new URL('../../'+f,import.meta.url),'utf8'),ini=ler('index.html'),v=ler('votar/votar.js'),sql=ler('supabase/migrations/20270101000000_votacao.sql').match(/todos text\[\] := '{(.+?)}'/)[1].split(',');
  const M=[...v.matchAll(/^\s*\['(\w+)','(?:no|na)',('.*')\]/gm)];assert.deepEqual(M.map(m=>m[1]),sql);
  for(const[,k,resto]of M){const[n,g,t]=JSON.parse('['+resto.replace(/'/g,'"')+']');assert.ok(ini.includes(`['${k}','${n}','${t}','${g}']`),k)}
});
