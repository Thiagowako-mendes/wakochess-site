// Histórico do assinante na conta, no banco de verdade: PGRST=<postgrest> node --test testes/conta/historico.test.mjs
import test from'node:test';import assert from'node:assert/strict';import{randomUUID}from'node:crypto';import{subirBanco}from'./banco-local.mjs';
let B;test.before(async()=>{B=await subirBanco(28500)});test.after(()=>B.fechar());
const T0=1767000000000,J=(n,m={})=>({id:T0+n,mode:'ai',lvl:2,me:'w',board:'agua',u:'e2e4 e7e5 g1f3',res:{t:'mate',w:'w'},...m});
function pessoa(assina=true){
  const id=randomUUID();B.sql(`insert into auth.users(id) values('${id}')`);
  const como=q=>B.sql(`set request.uid='${id}';set role authenticated;${q}`);
  const p={id,como,assina:t=>B.sql(`insert into public.acessos(user_id,cenario,ate,origem) values('${id}','*',now()+interval '${t}','assinatura') on conflict(user_id,cenario,origem) do update set ate=excluded.ate`),
    guarda:l=>+como(`select public.guardar_historico($j$${JSON.stringify(l)}$j$)`),le:a=>{const r=como(`select coalesce(json_agg(h),'[]') from public.meu_historico(${a??'null'}) h`);return JSON.parse(r)}};
  if(assina)p.assina('1 day');return p;
}
test('guarda, lê, atualiza e não duplica',()=>{
  const p=pessoa();assert.equal(p.guarda([J(1),J(2,{res:null})]),2);p.guarda([J(1)]);p.guarda([J(2,{u:'e2e4 e7e5 g1f3 b8c6',res:{t:'50'}})]);
  const l=p.le();assert.deepEqual(l.map(x=>x.id),[T0+2,T0+1]);assert.deepEqual(l[0].jogo,{mode:'ai',lvl:2,me:'w',board:'agua',u:'e2e4 e7e5 g1f3 b8c6',res:{t:'50'}});assert.deepEqual(l[1].jogo.res,{t:'mate',w:'w'});
  p.guarda([J(1,{res:null,u:'e2e4'})]);assert.equal(p.le()[1].jogo.u,'e2e4 e7e5 g1f3','terminada não volta atrás');
});
test('a mesma partida on-line em dois aparelhos é uma só',()=>{
  const p=pessoa();p.guarda([J(10,{mode:'online',sala:'WK-ABCDE#1',res:null})]);p.guarda([J(900,{mode:'online',sala:'WK-ABCDE#1',u:'e2e4 e7e5 g1f3 b8c6'})]);
  const l=p.le();assert.equal(l.length,1);assert.equal(l[0].id,T0+10);assert.ok(l[0].jogo.res);
  p.guarda([J(9e9,{mode:'online',sala:'WK-ABCDE#1'})]);assert.equal(p.le().length,2,'mesmo código meses depois é outra partida');
});
test('cada pessoa só vê o que é dela, e só quem assina',()=>{
  const a=pessoa(),b=pessoa(),c=pessoa(false);a.guarda([J(1)]);assert.deepEqual(b.le(),[]);assert.equal(c.guarda([J(1)]),-1);assert.deepEqual(c.le(),[]);
  a.assina('-1 day');assert.deepEqual(a.le(),[]);assert.equal(a.guarda([J(2)]),-1);a.assina('1 day');assert.equal(a.le().length,1,'voltou a assinar: está tudo lá');
  B.sql(`delete from auth.users where id='${a.id}'`);assert.equal(B.sql(`select count(*) from public.historico where user_id='${a.id}'`),'0');
});
test('partida estranha é ignorada e pedido grande demais é recusado',()=>{
  const p=pessoa();assert.equal(p.guarda([J(1,{u:'<img>'}),J(2,{mode:'x'}),{id:5},'x',null,J(3,{u:'e2e4 '.repeat(2000).trim()}),J(4,{board:'<b>',sala:'<b>',me:'<',lvl:'<',res:{t:'<b>'}})]),1);
  assert.deepEqual(p.le()[0].jogo,{mode:'ai',u:'e2e4 e7e5 g1f3'});assert.throws(()=>p.guarda(Array.from({length:51},(_,i)=>J(i))),/pedido_invalido/);assert.throws(()=>p.guarda({a:1}),/pedido_invalido/);
});
test('páginas de 100 e teto de 10 mil, com as mais novas',()=>{
  const p=pessoa();B.sql(`insert into public.historico select '${p.id}',${T0}+g,'{"mode":"ai","u":"e2e4"}' from generate_series(1,10020) g`);
  p.guarda([J(20000)]);assert.equal(B.sql(`select count(*)||' '||min(id) from public.historico where user_id='${p.id}'`),'10000 '+(T0+22));
  const l=p.le();assert.equal(l.length,100);const m=p.le(l.at(-1).id);assert.equal(m.length,100);assert.ok(m[0].id<l.at(-1).id);
  console.log('tamanho de uma partida de 80 lances:',B.sql(`select pg_column_size(jsonb_build_object('mode','ai','lvl',2,'me','w','board','agua','u',rtrim(repeat('e2e4 ',80)),'res','{"t":"mate","w":"w"}'::jsonb))`),'bytes');
});
test('o navegador não mexe na tabela, e sem login não há histórico',()=>{
  const p=pessoa();for(const q of['select * from public.historico','delete from public.historico','select public.tem_assinatura()'])assert.throws(()=>p.como(q),/permission denied/);
  assert.throws(()=>B.sql(`set role anon;select * from public.meu_historico()`),/permission denied/);assert.throws(()=>B.sql(`set role anon;select public.guardar_historico('[]')`),/permission denied/);
  assert.equal(B.sql(`set role authenticated;select public.guardar_historico('[]')`),'-1');
});
