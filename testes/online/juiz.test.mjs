// O juiz na Cloudflare: limite de pedidos e ligação com o banco. node --test testes/online/juiz.test.mjs
import test from'node:test';import assert from'node:assert/strict';
import juiz,{endereco,TOTAIS,Conferente}from'../../cloudflare/online/index.js';
function ambiente(max=300){
  const usos=new Map(),salas=new Map(),idas=[],conferidas=[];
  globalThis.fetch=async(u,o={})=>{
    u=new URL(u);const m=o.method||'GET',q=u.searchParams,J=(x,s=200)=>new Response(JSON.stringify(x),{status:s});idas.push(m+' '+u.pathname);
    assert.equal(o.headers.apikey,'sb_secret_x');
    if(u.pathname==='/auth/v1/user')return o.headers.Authorization==='Bearer a.b.c'?J({id:'u1'}):J({},401);
    if(u.pathname==='/rest/v1/contas')return J([{apelido:'Zeca',avatar:'agua-wK',criada_em:'2026-12-01',apelido_em:'2026-12-01'}]);
    if(u.pathname==='/rest/v1/partidas'&&m==='GET')return J([{id:A,semente:5,nivel:1,cor:'b',modo:'ai',comecou_em:'2026-12-01'}]);
    if(u.pathname==='/rest/v1/rpc/registrar_partida'){const b=JSON.parse(o.body);return J({conta:!b.motivo_previo,motivo:b.motivo_previo})}
    if(/rpc\/(posicoes|pontos)$/.test(u.pathname))return J({});
    if(u.pathname==='/rest/v1/aparelhos'&&m!=='GET')return new Response(null,{status:201});
    if(u.pathname.endsWith('/broadcast'))return J({},202);
    if(u.pathname==='/rest/v1/aparelhos')return J([]);
    if(u.pathname==='/rest/v1/rpc/uso_do_jogo')return J({contas:7,banco_mb:26.3});
    const c=(q.get('codigo')||'').slice(3);
    if(m==='POST'){const b=JSON.parse(o.body);if(salas.has(b.codigo))return J({},409);salas.set(b.codigo,{versao:1,...b});return new Response(null,{status:201})}
    if(m==='DELETE')return new Response(null,{status:204});
    if(q.has('origem'))return J([...salas.values()].filter(s=>'eq.'+s.origem===q.get('origem')));
    if(m==='PATCH'){const s=salas.get(c);if('eq.'+s.versao!==q.get('versao'))return J([]);Object.assign(s,JSON.parse(o.body));return J([{versao:s.versao}])}
    return J(salas.has(c)?[salas.get(c)]:[]);
  };
  const env={SUPABASE_URL:'https://x.supabase.co',SUPABASE_CHAVE:'sb_secret\n_x\n',CONFERENTE:{idFromName:x=>x,get:x=>({fetch:(u,o)=>(conferidas.push(x),new Conferente().fetch(new Request(u,o)))})},LIMITE:{async limit({key}){const n=(usos.get(key)||0)+1;usos.set(key,n);return{success:n<=max}}}};
  const p=async(ip,d,cam='/sala',op={})=>{const r=await juiz.fetch(new Request('https://online.wakochess.com.br'+cam,{method:'POST',body:JSON.stringify(d),...op,headers:{'cf-connecting-ip':ip,...op.headers}}),env);return{s:r.status,cors:r.headers.get('access-control-allow-origin'),...(await r.json().catch(()=>({})))}};
  return{p,idas,salas,env,conferidas};
}
const A=crypto.randomUUID(),B=crypto.randomUUID(),NOVA={acao:'criar',chave:A,ritmo:'5+0',cor:'w',cenario:'agua'};
test('partida pelo juiz: criar, entrar, lance e quem joga',async()=>{
  const{p}=ambiente(),o=await p('1.1.1.1',NOVA);assert.match(o.codigo,/^WK-/);
  assert.equal((await p('2.2.2.2',{acao:'entrar',chave:B,codigo:o.codigo})).status,'jogando');
  assert.deepEqual((await p('1.1.1.1',{acao:'lance',chave:A,codigo:o.codigo,lance:'e2e4',n:0,partida:1})).lances,['e2e4']);
  assert.equal((await p('1.1.1.1',{acao:'lance',chave:A,codigo:o.codigo,lance:'e7e5',n:1,partida:1})).erro,'fora_de_vez');
  const q=await p('1.1.1.1',{acao:'jogadores',chave:A,codigo:o.codigo},'/jogadores');assert.equal(q.s,200);assert.equal(q.outro,null);
  assert.equal((await p('1.1.1.1',{acao:'apagar',confirma:'APAGAR'},'/jogadores')).s,401);
});
test('conta pelo juiz: só com login, e a partida é conferida à parte',async()=>{
  const{p,idas,conferidas}=ambiente(),L={headers:{authorization:'Bearer a.b.c'}};
  assert.equal((await p('1.1.1.1',{acao:'eu'},'/jogadores')).s,401);assert.equal((await p('1.1.1.1',{acao:'eu'},'/jogadores',{headers:{authorization:'Bearer x.y.z'}})).s,401);
  assert.ok(!idas.some(i=>i.includes('/contas')),'sem login não chega ao banco');
  assert.equal((await p('1.1.1.1',{acao:'eu',chave:A},'/jogadores',L)).perfil.apelido,'Zeca');
  const r=await p('1.1.1.1',{acao:'terminar',id:A,lances:'f2f3 e7e5 g2g4 d8h4'},'/jogadores',L);assert.equal(r.s,200);assert.equal(r.motivo,'curta');assert.deepEqual(conferidas,['5']);
  assert.equal((await p('1.1.1.1',{acao:'terminar',id:A,lances:'e2e5'},'/jogadores',L)).erro,'partida_invalida');
  assert.notEqual((await p('1.1.1.1',{acao:'terminar',id:A,lances:'e2e4 '.repeat(1500).trim()},'/jogadores',L)).s,413,'partida longa cabe');
  assert.equal((await p('1.1.1.1',{x:'a'.repeat(9000)},'/jogadores',L)).erro,'pedido_invalido');
});
test('excesso é recusado sem tocar no banco, e só para aquele endereço',async()=>{
  const{p,idas}=ambiente(5);const o=await p('1.1.1.1',NOVA);for(let i=0;i<4;i++)await p('1.1.1.1',{acao:'estado',chave:A,codigo:o.codigo});
  const n=idas.length,r=await p('1.1.1.1',{acao:'estado',chave:A,codigo:o.codigo});assert.equal(r.s,429);assert.equal(r.erro,'muitos_pedidos');assert.equal(r.cors,'*');assert.equal(idas.length,n);
  await p('1.1.1.1',{acao:'estado',chave:crypto.randomUUID(),codigo:o.codigo},'/sala',{headers:{'x-forwarded-for':'9.9.9.9'}});assert.equal(idas.length,n,'trocar a chave ou o x-forwarded-for não ajuda');
  assert.equal((await p('2.2.2.2',{acao:'entrar',chave:B,codigo:o.codigo})).s,200);
});
test('pedidos estranhos nem chegam ao banco',async()=>{
  const{p,idas}=ambiente();assert.equal((await p('1.1.1.1',{},'/outra')).s,404);assert.equal((await p('1.1.1.1',{},'/sala',{method:'GET',body:undefined})).s,405);
  assert.equal((await p('1.1.1.1',{x:'a'.repeat(1200)})).erro,'pedido_invalido');assert.equal((await p('1.1.1.1',{},'/sala',{method:'OPTIONS',body:undefined})).s,200);assert.equal(idas.length,0);
});
test('endereço IPv6 conta pelo bloco',()=>{
  assert.equal(endereco('2804:14c:1:2:aaaa:bbbb:cccc:dddd'),endereco('2804:014C:0001:0002::1'));
  assert.notEqual(endereco('2804:14c:1:2::1'),endereco('2804:14c:1:3::1'));assert.equal(endereco('::1'),'0:0:0:0::/64');assert.equal(endereco('200.1.2.3'),'200.1.2.3');
});
test('medição do uso guarda só totais e não derruba a partida',async()=>{
  const{p,env,idas}=ambiente(),pontos=[];env.USO={writeDataPoint:x=>pontos.push(x)};
  const o=await p('1.1.1.1',NOVA);await p('2.2.2.2',{acao:'entrar',chave:B,codigo:o.codigo});
  assert.deepEqual(pontos,[{indexes:['aviso'],blobs:['aviso'],doubles:[1]}]);
  pontos.length=0;await juiz.scheduled({},env);
  assert.equal(idas.at(-1),'POST /rest/v1/rpc/uso_do_jogo');assert.equal(pontos[0].doubles.length,TOTAIS.length);assert.equal(pontos[0].doubles[TOTAIS.indexOf('contas')],7);
  env.USO={writeDataPoint(){throw new Error('x')}};assert.equal((await p('1.1.1.1',{acao:'lance',chave:A,codigo:o.codigo,lance:'e2e4',n:0,partida:1})).s,200);
});
