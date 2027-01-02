// PGRST=<postgrest> node --test testes/conta/conta.test.mjs
import test,{after,before}from'node:test';import assert from'node:assert/strict';import fs from'node:fs';
import*as M from'../../supabase/functions/sala/motor.js';
import{bestMove}from'../../supabase/functions/conta/ia.js';
import{conferirAI,dificilOk,sorteio}from'../../supabase/functions/conta/conferir.js';
import{conferirApelido,avatarOk}from'../../supabase/functions/conta/apelido.js';
import{atender}from'../../supabase/functions/conta/servico.js';
import{subirBanco}from'./banco-local.mjs';
const raiz=new URL('../../',import.meta.url),lt=m=>M.sqName(m.f)+M.sqName(m.t)+(m.pr||'');

test('computador do servidor igual ao do jogo',()=>{
  const a=fs.readFileSync(new URL('jogar/index.html',raiz),'utf8'),b=fs.readFileSync(new URL('supabase/functions/conta/ia.js',raiz),'utf8');
  const t=(s,i,f)=>s.slice(s.indexOf(i),s.indexOf(f,s.indexOf(i)));
  assert.equal(t(b,'function evalW(','export{'),t(a,'function evalW(','function san('));
  assert.equal(t(b,'const VAL=','\n'),t(a,'const VAL=','\n'));assert.equal(t(b,'const PST=','};'),t(a,'const PST=','};'));
  // o sorteio do jogo é a mesma conta
  const j=fs.readFileSync(new URL('jogar/ranque.js',raiz),'utf8'),f=s=>t(s,'function sorteio(','\n}\n');
  assert.equal(f(j),f(fs.readFileSync(new URL('supabase/functions/conta/conferir.js',raiz),'utf8')));
});

// joga uma partida de verdade contra o computador. Quem joga usa a busca do médio; o computador usa a semente.
function jogar(nivel,cor,semente,roubo){
  let pos=M.start();const l=[],ch=[M.key(pos)];
  for(let n=0;n<300;n++){
    if(!M.legal(pos).length||pos.half>=100||M.insufficient(pos.b)||ch.filter(k=>k===ch.at(-1)).length>=3)break;
    const minha=pos.turn===cor,m=minha?bestMove(pos,2,sorteio(semente+7,n)):roubo?roubo(pos,n):bestMove(pos,nivel,sorteio(semente,n));
    l.push(lt(m));pos=M.make(pos,m);ch.push(M.key(pos));
  }
  const mate=!M.legal(pos).length&&M.inCheck(pos);return{lances:l,res:mate?(pos.turn!==cor?'v':'d'):'e'};
}
function ganha(nivel,cor,minimo=30,s0=1){for(let s=s0;s<s0+80;s++){const p=jogar(nivel,cor,s);if(p.res==='v'&&p.lances.length>=minimo)return{...p,semente:s}}throw new Error('sem vitória')}
const FACIL=ganha(1,'w'),FACIL_B=ganha(1,'b');

test('conferência: vitória real vale, partida inventada não',()=>{
  for(const[p,cor]of[[FACIL,'w'],[FACIL_B,'b']]){
    assert.deepEqual(conferirAI({lances:p.lances,nivel:1,cor,semente:p.semente}),{res:'v',motivo:null});
    assert.equal(conferirAI({lances:p.lances,nivel:1,cor,semente:p.semente+1}).motivo,'nao_confere','outra semente');
    assert.equal(conferirAI({lances:p.lances,nivel:2,cor,semente:p.semente}).motivo,'nao_confere','outro nível');
    assert.equal(conferirAI({lances:p.lances,nivel:3,cor,semente:p.semente}).motivo,'nao_confere','fácil passando por difícil');
  }
  assert.equal(conferirAI({lances:'f2f3 e7e5 g2g4 d8h4'.split(' '),nivel:1,cor:'b',semente:1}).motivo,'curta');
  assert.equal(conferirAI({lances:['e2e5'],nivel:1,cor:'w',semente:1}),null);assert.equal(conferirAI({lances:['e2e4'],nivel:1,cor:'w',semente:1}),null);
});
test('conferência no difícil: aceita o lance do computador e recusa os piores',()=>{
  let pos=M.start(),ok=0,ruins=0,pior=0;
  for(let n=0;n<26;n++){
    if(pos.turn==='w'){const x=bestMove(pos,2,sorteio(5,n));if(!x)break;pos=M.make(pos,x);continue}
    const m=bestMove(pos,3);if(!m)break;
    const t=performance.now();assert.ok(dificilOk(pos,m),lt(m));pior=Math.max(pior,performance.now()-t);ok++;
    if(n%6===1)for(const x of M.legal(pos))if(lt(x)!==lt(m)&&x.f%7===n%7){assert.ok(!dificilOk(pos,x),lt(x));ruins++}
    pos=M.make(pos,m);
  }
  assert.ok(ok>=10&&ruins>=3,ok+' '+ruins);console.log('difícil: '+ok+' certos, '+ruins+' errados, pior '+Math.round(pior)+' ms');
});
test('apelido e personagem',()=>{
  for(const s of['Wako_Fã','João','rei-do-mate','Ana2015','Zé.Xadrez','Cristal','Computa'])assert.ok(!conferirApelido(s).erro,s+' '+conferirApelido(s).erro);
  for(const[s,e]of[['ab','apelido_formato'],['a b c','apelido_formato'],['x@y.com','apelido_formato'],['<b>oi</b>','apelido_formato'],['12345','apelido_formato'],['Админ','apelido_formato'],['a'.repeat(17),'apelido_formato'],['ze11999998888','apelido_telefone'],['Wako','apelido_reservado'],['adm1n','apelido_reservado'],['W.a.k.o','apelido_reservado'],['m3rd4','apelido_improprio'],['Pu.ta','apelido_improprio'],['xFUCKx','apelido_improprio']])assert.equal(conferirApelido(s).erro,e,s);
  assert.ok(avatarOk('agua-wB'));for(const a of['agua-wX','lua-wB','../x',null,'agua'])assert.ok(!avatarOk(a));
  const av=new Set(fs.readdirSync(new URL('conta/guerra/',raiz)).filter(f=>f!=="g"));assert.equal(av.size,144);for(const f of av)assert.ok(avatarOk(f.replace('.webp','')),f);
});

let B;const salas=new Map();
before(async()=>{B=await subirBanco(55000+Math.floor(Math.random()*900)*4);B.banco.sala=async c=>salas.has(c)?{estado:salas.get(c)}:null});
after(()=>B&&B.fechar());
let agora=()=>Date.now()+60000; // "agora" 1 min à frente: passa no tempo mínimo
const pede=(quem,acao,d={})=>atender(new Request('http://x',{method:'POST',headers:quem?{authorization:quem.id}:{},body:JSON.stringify({acao,...d})}),{banco:B.banco,usuario:async r=>{const id=r.headers.get('authorization');return id?{id}:null},relogio:()=>agora()}).then(r=>r.json());
let seq=0;async function pessoa(apelido,avatar='agua-wB'){const id=B.sql(`insert into auth.users(email) values('p${++seq}@x') returning id`),p={id,chave:crypto.randomUUID()};if(apelido){const r=await pede(p,'salvar',{apelido,avatar,chave:p.chave});assert.ok(!r.erro,apelido+' '+r.erro)}return p}
async function vence(p,g=FACIL,cor='w',extra={}){const b=await pede(p,'bilhete');B.sql(`update partidas set semente=${g.semente} where id='${b.id}'`);await pede(p,'comecar',{id:b.id,nivel:1,cor});return pede(p,'terminar',{id:b.id,lances:g.lances.join(' '),...extra})}
const lista=async(p,m='online')=>(await fetch(B.api.anon+'rpc/ranking?p='+p+'&m='+m)).json();
// n vitórias já somadas, sem passar pelo limite do dia
const soma=(p,m,v,d=0,t=0)=>B.sql(`insert into placar(user_id,modo,periodo,vitorias,dificeis,ultima_em) select '${p.id}','${m}',periodo_de(x),${v},${d},now()-interval '${t} min' from unnest(array['semana','mes','geral']) x on conflict(user_id,modo,periodo) do update set vitorias=excluded.vitorias`);

test('conta: criar, apelido repetido, trocar personagem, prazo do apelido',async()=>{
  const a=await pessoa('Zé'+'zinho'),b=await pessoa();
  assert.equal((await pede(null,'eu')).erro,'sem_login');assert.equal((await pede(b,'eu')).perfil,null);assert.equal((await pede(b,'bilhete')).erro,'sem_perfil');
  assert.equal((await pede(b,'salvar',{apelido:'zeZINHO',avatar:'gelo-bK'})).erro,'apelido_usado');
  assert.equal((await pede(b,'salvar',{apelido:'Bia',avatar:'nada'})).erro,'avatar_invalido');
  assert.equal((await pede(a,'salvar',{avatar:'cristal-wK'})).perfil.avatar,'cristal-wK');
  assert.equal((await pede(a,'salvar',{apelido:'Outro1'})).perfil.apelido,'Outro1','na primeira hora pode corrigir');
  const antes=agora;agora=()=>Date.now()+2*36e5;assert.equal((await pede(a,'salvar',{apelido:'Outro2'})).erro,'apelido_recente');assert.equal((await pede(a,'salvar',{apelido:'OUTRO1'})).perfil.apelido,'OUTRO1');
  agora=()=>Date.now()+8*864e5;assert.equal((await pede(a,'salvar',{apelido:'Outro2'})).perfil.apelido,'Outro2');agora=antes;
});
test('vitória contra o computador conta nas três listas do computador e em nenhuma do on-line; repetida, com ajuda, rápida e reenvio não somam',async()=>{
  const p=await pessoa('Campeã','cristal-bQ');let r=await vence(p);
  assert.deepEqual([r.conta,r.hoje,r.posicoes.ai.semana.vitorias,r.posicoes.ai.mes.vitorias,r.posicoes.ai.geral.vitorias,r.posicoes.online.geral.vitorias],[true,1,1,1,1,0]);
  assert.deepEqual(r.posicoes.ai.semana,{posicao:null,vitorias:1,minimo:5,faltam:4,alvo:null});assert.deepEqual([r.posicoes.ai.mes.faltam,r.posicoes.ai.geral.faltam,r.posicoes.online.semana.faltam],[9,19,5]);assert.ok(r.bilhete.id);
  assert.equal((await vence(p)).motivo,'partida_repetida');assert.equal((await vence(p,FACIL_B,'b',{ajuda:true})).motivo,'ajuda');
  const antes=agora;agora=()=>Date.now();assert.equal((await vence(p,FACIL_B,'b')).motivo,'rapida');agora=antes;
  const id=B.sql(`select id from partidas where user_id='${p.id}' and conta`);r=await pede(p,'terminar',{id,lances:'x'});assert.equal(r.repetida,true);assert.equal(r.posicoes.ai.geral.vitorias,1);
  for(const[x,m]of[['semana',5],['mes',10],['geral',20]]){soma(p,'ai',m-1);assert.deepEqual(await lista(x,'ai'),[],x+' abaixo do mínimo');soma(p,'ai',m);assert.deepEqual(await lista(x,'ai'),[{posicao:1,apelido:'Campeã',avatar:'cristal-bQ',vitorias:m,total:m}]);assert.deepEqual(await lista(x),[],'on-line separado')}
  const q=await pessoa('Intruso');assert.equal((await pede(q,'terminar',{id,lances:'x'})).erro,'partida_invalida','partida de outra pessoa');
  const b1=await pede(q,'bilhete'),b2=await pede(q,'bilhete');assert.equal(b1.id,b2.id,'não dá para escolher o sorteio');assert.equal((await pede(q,'terminar',{id:b1.id,lances:FACIL.lances.join(' ')})).erro,'partida_invalida','sem começar');
});
test('limite de 10 por dia, mesmo com pedidos ao mesmo tempo',async()=>{
  const p=await pessoa('Veloz');const ids=B.sql(`insert into partidas(user_id,modo,nivel,cor,semente,comecou_em) select '${p.id}','ai',1,'w',1,now() from generate_series(1,14) returning id`).split('\n');
  const rs=await Promise.all(ids.map((id,i)=>B.banco.registrar(id,'v','partida '+i,null,false)));assert.equal(rs.filter(r=>r.conta).length,10);assert.equal(rs.filter(r=>r.motivo==='limite_dia').length,4);
  assert.equal(B.sql(`select vitorias from placar where user_id='${p.id}' and periodo='G'`),'10');
  // o limite de um ranking não gasta o do outro
  const on=B.sql(`insert into partidas(user_id,modo,cor,comecou_em) values('${p.id}','online','w',now()) returning id`);const r=await B.banco.registrar(on,'v','x',null,true);assert.deepEqual([r.conta,r.hoje],[true,1]);
});
test('posição e quantas faltam; desempate; conta escondida',async()=>{
  const[a,b,c]=await Promise.all(['Alfa','Beta','Gama'].map(n=>pessoa(n)));B.sql('delete from placar');
  const e=await pessoa('Delta');for(const[p,v,d,t]of[[a,20,0,1],[b,17,3,1],[c,17,2,9],[e,4,4,1]])soma(p,'online',v,d,t);soma(e,'ai',50);
  assert.deepEqual((await lista('semana')).map(x=>x.apelido),['Alfa','Beta','Gama']);
  const de=async p=>{const{alvo,...r}=(await pede(p,'eu')).posicoes.online.semana;return{...r,alvo:alvo&&alvo.apelido}};
  assert.deepEqual(await de(a),{posicao:1,vitorias:20,minimo:5,faltam:null,alvo:null});assert.deepEqual(await de(b),{posicao:2,vitorias:17,minimo:5,faltam:4,alvo:'Alfa'});assert.deepEqual(await de(c),{posicao:3,vitorias:17,minimo:5,faltam:1,alvo:'Beta'});
  assert.deepEqual(await de(e),{posicao:null,vitorias:4,minimo:5,faltam:1,alvo:null});assert.deepEqual((await lista('semana','ai')).map(x=>[x.apelido,x.total]),[['Delta',50]]);
  B.sql(`update contas set oculta=true where user_id='${a.id}'`);assert.equal((await lista('mes')).length,2);assert.equal((await de(b)).posicao,1);
});
test('pontos: valores, empate, sem limite por dia, regras contra trapaça e cenário aberto aos 300',async()=>{
  const p=await pessoa('Pontuada'),q=await pessoa('Rival'),pts=async()=>(await pede(p,'eu')).pontos;
  const joga=async(modo,nivel,res,m=null,adv=null)=>{const id=B.sql(`insert into partidas(user_id,modo,nivel,cor,comecou_em,adversario) values('${p.id}','${modo}',${nivel},'w',now(),${adv?`'${adv}'`:'null'}) returning id`);return B.banco.registrar(id,res,'jogo '+id,m,false)};
  assert.deepEqual(await pts(),{pontos:0,meta:300,cenario:'selva'});
  for(const[n,v]of[[1,1],[2,2],[3,3]])assert.equal((await joga('ai',n,'v')).ganhou,v);
  assert.equal((await joga('ai',3,'e')).ganhou,.5);assert.equal((await joga('ai',3,'d')).ganhou,0);assert.equal((await joga('ai',3,'v','ajuda')).ganhou,0);assert.equal((await joga('ai',3,'e','curta')).ganhou,0);
  assert.equal((await joga('online',null,'v',null,q.id)).ganhou,3);assert.equal((await joga('online',null,'e',null,q.id)).ganhou,.5);assert.equal((await joga('online',null,'v',null,q.id)).ganhou,0,'terceira do dia contra a mesma pessoa');
  assert.equal((await pts()).pontos,10);
  // passa das 10 vitórias do ranking e continua somando
  let r;for(let i=0;i<12;i++)r=await joga('ai',3,'v');assert.deepEqual([r.motivo,r.conta,r.ganhou],['limite_dia',false,3]);assert.equal((await pts()).pontos,46);
  B.sql(`update partidas set pontos=99 where id in (select id from partidas where user_id='${p.id}' and pontos=0 limit 2)`);B.sql(`update partidas set pontos=99-37.5+16 where id in (select id from partidas where user_id='${p.id}' and pontos=99 limit 1)`);
  const antes=(await pts()).pontos;assert.ok(antes<300);B.sql(`update partidas set pontos=pontos+${297.5-antes-0}-0 where id=(select id from partidas where user_id='${p.id}' and pontos=0 limit 1)`);
  assert.equal((await pts()).pontos,297.5);assert.equal((await joga('ai',2,'v')).abriu,null);r=await joga('ai',1,'v');assert.equal(r.abriu,'selva');
  assert.equal(B.sql(`select cenario||origem||(ate is null) from acessos where user_id='${p.id}'`),'selvapremiotrue');assert.deepEqual(await pts(),{pontos:.5,meta:300,cenario:null});
  assert.equal((await joga('ai',1,'v')).abriu,null);
  assert.ok((await fetch(B.api.anon+'rpc/pontos',{method:'POST',headers:{'Content-Type':'application/json'},body:`{"quem":"${p.id}"}`})).status>=400);
});
test('empate de verdade contra o computador vale meio ponto; inventado ou curto, nada',()=>{
  const v=conferirAI({lances:FACIL.lances,nivel:1,cor:'b',semente:FACIL.semente});assert.deepEqual(v,{res:'d',motivo:null});
  const curto='g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'.split(' ');assert.deepEqual(conferirAI({lances:curto,nivel:1,cor:'w',semente:1}),{res:'e',motivo:'curta'});
  const longo=['a2a3','a7a6','b2b3','b7b6','c2c3','c7c6','d2d3','d7d6','e2e3','e7e6','f2f3','f7f6','g2g3','g7g6','h2h3','h7h6','a3a4','a6a5','b3b4','b6b5','c3c4','c6c5','b1c3','b8c6','c3b1','c6b8','b1c3','b8c6','c3b1','c6b8','b1c3','b8c6'];
  let r=conferirAI({lances:longo,nivel:1,cor:'w',semente:1});while(!r&&longo.length>30){longo.pop();r=conferirAI({lances:longo,nivel:1,cor:'w',semente:1})}
  assert.deepEqual(r,{res:'e',motivo:'nao_confere'});
});
test('semana começa na segunda e o mês vira à meia-noite de Brasília',()=>{
  const s=t=>B.sql(`select periodo_de('semana','${t}')||' '||periodo_de('mes','${t}')`);
  assert.equal(s('2026-12-28T02:59:00Z'),'S2026-12-21 M2026-12');assert.equal(s('2026-12-28T03:00:00Z'),'S2026-12-28 M2026-12');assert.equal(s('2027-01-01T02:59:00Z'),'S2026-12-28 M2026-12');assert.equal(s('2027-01-01T03:00:00Z'),'S2026-12-28 M2027-01');
});
test('on-line: vale com duas contas, 2 por dia contra a mesma pessoa, e mostra o personagem',async()=>{
  const a=await pessoa('LinkA','gelo-wR'),b=await pessoa('LinkB'),h=async t=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))).toString('hex'),g=crypto.randomUUID();
  const poe=async(codigo,w,bb,n=30,fim={t:'desistencia',w:'w'},partida=1)=>salas.set(codigo,{status:fim?'fim':'jogando',jog:{w:await h(w),b:await h(bb)},lances:Array(n).fill('e2e4'),fim,partida});
  await poe('WK-AAAAA',a.chave,b.chave,30,null);assert.equal((await pede(a,'online',{codigo:'WK-AAAAA',chave:a.chave})).erro,'nao_terminou');
  assert.deepEqual(await pede(null,'jogadores',{codigo:'WK-AAAAA',chave:b.chave}),{eu:{apelido:'LinkB',avatar:'agua-wB'},outro:{apelido:'LinkA',avatar:'gelo-wR'}});
  assert.equal((await pede(null,'jogadores',{codigo:'WK-AAAAA',chave:g})).erro,'nao_participa');
  await poe('WK-AAAAA',a.chave,b.chave);
  const[r,q]=await Promise.all([pede(a,'online',{codigo:'WK-AAAAA',chave:a.chave}),pede(b,'online',{codigo:'WK-AAAAA',chave:b.chave})]);
  assert.equal(r.conta,true);assert.equal(r.posicoes.online.geral.vitorias,1);assert.equal(r.posicoes.ai.geral.vitorias,0);assert.equal(q.res,'d');assert.equal(q.conta,false);
  await poe('WK-AAAAA',a.chave,b.chave,40,{t:'tempo',w:'w'},2);assert.equal((await pede(a,'online',{codigo:'WK-AAAAA',chave:a.chave})).conta,true);
  await poe('WK-AAAAA',a.chave,b.chave,40,{t:'tempo',w:'w'},3);assert.equal((await pede(a,'online',{codigo:'WK-AAAAA',chave:a.chave})).motivo,'mesmo_adversario');
  await poe('WK-BBBBB',a.chave,g);assert.equal((await pede(a,'online',{codigo:'WK-BBBBB',chave:a.chave})).motivo,'amigo_sem_conta');
  await poe('WK-CCCCC',a.chave,b.chave,8);assert.equal((await pede(a,'online',{codigo:'WK-CCCCC',chave:a.chave})).motivo,'curta');
  const k=crypto.randomUUID();await pede(a,'eu',{chave:k});await poe('WK-DDDDD',a.chave,k);assert.equal((await pede(a,'online',{codigo:'WK-DDDDD',chave:a.chave})).motivo,'mesma_conta');
});
test('o navegador não lê nem escreve nas tabelas; só a lista pública',async()=>{
  for(const t of['contas','aparelhos','partidas','placar','salas'])assert.ok((await fetch(B.api.anon+t)).status>=400,t);
  assert.ok((await fetch(B.api.anon+'placar',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status>=400);
  for(const f of['posicoes','registrar_partida','periodo_de'])assert.ok((await fetch(B.api.anon+'rpc/'+f,{method:'POST',headers:{'Content-Type':'application/json'},body:f==='posicoes'?`{"quem":"${crypto.randomUUID()}"}`:f==='periodo_de'?'{"p":"mes"}':`{"partida":"${crypto.randomUUID()}","res":"v","txt":"x","motivo_previo":null,"dificil":true}`})).status>=400,f);
  soma(await pessoa('Visivel'),'online',30);const l=await lista('geral');assert.ok(l.length);for(const x of l)assert.deepEqual(Object.keys(x),['posicao','apelido','avatar','vitorias','total']);
  assert.ok((await fetch(B.api.anon+'rpc/minimo_do_ranking?p=mes')).status>=400);
});
test('ao separar os rankings, o placar é refeito das partidas sem perder vitória',async()=>{
  const p=await pessoa('Antiga');B.sql(`insert into partidas(user_id,modo,nivel,comecou_em,fim_em,resultado,conta) values('${p.id}','ai',3,now(),now(),'v',true),('${p.id}','ai',1,now(),now(),'v',true),('${p.id}','ai',1,now(),now()-interval '60 days','v',true),('${p.id}','online',null,now(),now(),'v',true),('${p.id}','ai',1,now(),now(),'v',false)`);
  const m=fs.readFileSync(new URL('supabase/migrations/20261231000000_dois_rankings.sql',raiz),'utf8');B.sql(m.slice(m.indexOf('delete from public.placar'),m.indexOf('-- Vitórias para entrar')));
  const q=(await pede(p,'eu')).posicoes;assert.deepEqual([q.ai.semana.vitorias,q.ai.geral.vitorias,q.ai.total,q.online.semana.vitorias,q.online.total],[2,3,3,1,1]);
  assert.equal(B.sql(`select dificeis from placar where user_id='${p.id}' and modo='ai' and periodo='G'`),'1');
});
test('apagar a conta apaga tudo',async()=>{
  const p=await pessoa('Sumiu');await vence(p);assert.equal((await pede(p,'apagar',{})).erro,'pedido_invalido');assert.equal((await pede(p,'apagar',{confirma:'APAGAR'})).ok,true);
  assert.equal(B.sql(`select (select count(*) from contas where user_id='${p.id}')+(select count(*) from partidas where user_id='${p.id}')+(select count(*) from placar where user_id='${p.id}')`),'0');
});
