// Assinatura por Pix e cartão, com um Mercado Pago de mentira e o banco de verdade (Postgres 16 e PostgREST locais).
// PGRST=<postgrest> node --test testes/online/assinar.test.mjs
import test from'node:test';import assert from'node:assert/strict';import{createHmac,randomUUID}from'node:crypto';
import juiz from'../../cloudflare/online/index.js';import{maisUmMes}from'../../cloudflare/online/assinar.js';import{subirBanco}from'../conta/banco-local.mjs';
const real=globalThis.fetch,DIA=864e5;let B;const tokens=new Map(),J=(o,s=200)=>new Response(JSON.stringify(o),{status:s});
const MP={orders:new Map(),pre:new Map(),faturas:[],pagos:new Map(),chaves:[],recusa:false,cai:false,idas:0};
async function mercado(u,o){
  MP.idas++;const m=o.method,b=o.body&&JSON.parse(o.body),p=u.pathname;assert.equal(o.headers.Authorization,'Bearer '+(env.MP_TOKEN_CARTAO&&(env.MP_PIX_REAL||!p.startsWith('/v1/orders'))?env.MP_TOKEN_CARTAO:'MP-TESTE'));
  if(m==='GET'&&MP.pressa>0){MP.pressa--;return J({message:'local_rate_limited'},429)}
  if(m==='POST'&&MP.barra>0){MP.barra--;MP.chaves.push(o.headers['X-Idempotency-Key']);return J({message:'local_rate_limited'},429)}
  if(m==='POST'){MP.chaves.push(o.headers['X-Idempotency-Key']);if(MP.cai)throw new Error('caiu');if(MP.recusa)return J({message:'recusado'},400)}
  if(p==='/v1/orders'){const x={...b,id:'ORD'+randomUUID().replace(/-/g,'').toUpperCase(),status:'action_required',status_detail:'waiting_transfer'};x.transactions.payments[0].payment_method.qr_code='000201PIX';MP.orders.set(x.id,x);return J(x,201)}
  if(p==='/preapproval'){MP.aparelho=o.headers['X-Meli-Session-Id'];const x={...b,id:randomUUID().replace(/-/g,''),next_payment_date:new Date(Date.now()+30*DIA).toISOString(),...(b.status==='pending'&&{init_point:'https://www.mercadopago.com.br/subscriptions/checkout?preapproval_id=1'})};if(b.status==='pending')assert.equal(b.card_token_id,undefined);MP.pre.set(x.id,x);return J(x,201)}
  let r;
  if(m==='POST'&&/\/refunds?$/.test(p)&&MP.semSaldo)return J({message:'saldo'},400);
  if(r=/^\/v1\/orders\/(.+)\/refund$/.exec(p)){Object.assign(MP.orders.get(r[1]),{status:'refunded'});return J({},201)}
  if(r=/^\/v1\/payments\/(.+)\/refunds$/.exec(p)){assert.equal(MP.pagos.get(r[1]),'approved');MP.pagos.set(r[1],'refunded');return J({},201)}
  if(r=/^\/v1\/orders\/(.+)/.exec(p))return MP.orders.has(r[1])?J(MP.orders.get(r[1])):J({},404);
  if(r=/^\/preapproval\/(.+)/.exec(p)){const x=MP.pre.get(r[1]);if(!x)return J({},404);if(m==='PUT')Object.assign(x,b);return J(x)}
  if(p==='/authorized_payments/search'){const l=+(u.searchParams.get('limit')||12),i=+(u.searchParams.get('offset')||0);if(l<1||l>15)return J({message:'limit'},400);return J({results:MP.faturas.filter(f=>u.searchParams.has('preapproval_id')?f.preapproval_id===u.searchParams.get('preapproval_id'):f.payment.id===u.searchParams.get('payment_id')).slice(i,i+l)})}
  if(r=/^\/authorized_payments\/(.+)/.exec(p))return J(MP.faturas.find(f=>f.id===r[1])||{},200);
  if(r=/^\/v1\/payments\/(.+)/.exec(p))return J({id:r[1],status:MP.pagos.get(r[1])});
  throw new Error('rota '+p);
}
const env={SUPABASE_URL:'https://x.supabase.co',SUPABASE_CHAVE:'sb_secret_x',MP_TOKEN:'MP-TESTE\n',MP_WEBHOOK:'segredo',MP_MODO:'teste',MP_ESPERA:5,LIMITE:{limit:async()=>({success:true})}};
test.before(async()=>{B=await subirBanco(28400);globalThis.fetch=async(u,o={})=>{u=new URL(u);
  if(u.host==='api.mercadopago.com')return mercado(u,o);
  if(u.host==='x.supabase.co'){if(u.pathname==='/auth/v1/user'){const id=tokens.get(o.headers.Authorization);return id?J({id,email:id.slice(0,4)+'@x.com'}):J({},401)}
    return real(B.api.service_role+u.pathname.replace('/rest/v1/','')+u.search,o)}
  return real(u,o)}});
test.after(()=>{globalThis.fetch=real;B.fechar()});
function pessoa(){const id=randomUUID(),t='Bearer a.'+id+'.c';B.sql(`insert into auth.users(id,email) values('${id}','${id}@x.com')`);tokens.set(t,id);
  const p=async(acao,d={},au=t)=>{const r=await juiz.fetch(new Request('https://o/assinar',{method:'POST',headers:au?{authorization:au}:{},body:JSON.stringify({acao,...d})}),env);return{s:r.status,...await r.json()}};
  return Object.assign(p,{id,ate:()=>B.sql(`select extract(epoch from ate)*1000 from public.acessos where user_id='${id}' and cenario='*' and origem='assinatura'`),linha:()=>JSON.parse(B.sql(`select row_to_json(a) from public.assinaturas a where user_id='${id}' order by criada_em desc limit 1`))})}
async function aviso(type,id,{chave='segredo',ts='1742505638683'}={}){const rid='r1',v1=createHmac('sha256',chave).update(`id:${id.toLowerCase()};request-id:${rid};ts:${ts};`).digest('hex');
  return(await juiz.fetch(new Request(`https://o/mercadopago?data.id=${id}&type=${type}`,{method:'POST',headers:{'x-signature':`ts=${ts},v1=${v1}`,'x-request-id':rid},body:JSON.stringify({type,data:{id}})}),env)).status}
const perto=(a,b,m=6e4)=>assert.ok(Math.abs(+a-b)<m,new Date(+a)+' x '+new Date(b)),T='a'.repeat(32);
const cobrar=(a,quando,st='approved')=>{const id='pg'+MP.faturas.length;MP.pagos.set(id,st);MP.faturas.push({id:'f'+MP.faturas.length,preapproval_id:a.externo,debit_date:new Date(quando).toISOString(),transaction_amount:+a.valor,payment:{id,status:st}});return id};
const pagarPix=id=>Object.assign(MP.orders.get(id),{status:'processed',status_detail:'accredited'});

test('sem login, sem chave ou pedido estranho: recusado',async()=>{
  const p=pessoa();assert.equal((await p('pix',{},null)).erro,'sem_login');assert.equal((await p('pix',{},'Bearer x.y.z')).s,401);assert.equal((await p('xx')).erro,'pedido_invalido');assert.equal((await p('cartao',{token:'<x>'})).erro,'pedido_invalido');
  assert.equal((await p('preco',{},null)).valor,9.9);const t=env.MP_TOKEN;env.MP_TOKEN='';assert.equal((await p('pix')).erro,'desligado');env.MP_TOKEN=t;
});
test('pix: só libera depois de pago, uma vez só, e o preço vem do servidor',async()=>{
  const p=pessoa(),r=await p('pix',{valor:0.01});assert.equal(r.pix.codigo,'000201PIX');const a=p.linha();assert.equal(MP.orders.get(a.externo).total_amount,'9.90');assert.equal(MP.chaves.at(-1),a.id);
  assert.equal(p.ate(),'');assert.equal((await p('pix')).pix.id,a.id,'reaproveita o mesmo código');
  assert.equal(await aviso('order',a.externo),200);assert.equal(p.ate(),'','aviso sem pagamento não libera');
  pagarPix(a.externo);assert.equal(await aviso('order',a.externo),200);perto(p.ate(),maisUmMes(Date.now()));const um=p.ate();
  for(let i=0;i<3;i++)await aviso('order',a.externo);await p('estado');assert.equal(p.ate(),um);
  assert.equal((await p('pix')).erro,'ja_pago');assert.equal((await p('cartao',{token:T})).erro,'ja_pago');
  Object.assign(MP.orders.get(a.externo),{status:'refunded'});await aviso('order',a.externo);assert.equal(p.ate(),'');pagarPix(a.externo);await aviso('order',a.externo);assert.equal(p.ate(),'','devolvido não volta');
});
test('pix: pagar antes de vencer soma os dias',async()=>{
  const p=pessoa();await p('pix');pagarPix(p.linha().externo);await p('estado');B.sql(`update public.assinaturas set pago_ate=now()+interval '5 days' where user_id='${p.id}'`);
  await p('pix');pagarPix(p.linha().externo);const e=await p('estado');perto(Date.parse(e.ate),maisUmMes(Date.now()+5*DIA),DIA);
});
test('renovar: só para quem pagou por Pix, perto do fim ou até 7 dias depois',async()=>{
  const p=pessoa(),poe=d=>B.sql(`update public.assinaturas set pago_ate=now()+interval '${d} days' where user_id='${p.id}'`);
  assert.equal((await p('estado')).renovar,null);await p('pix');pagarPix(p.linha().externo);assert.equal((await p('estado')).renovar,null,'acabou de pagar');
  poe(4);let r=(await p('estado')).renovar;perto(Date.parse(r.ate),Date.now()+4*DIA);assert.equal(r.valor,9.9);perto(Date.parse(r.garante),Date.now()+11*DIA);
  poe(-3);const e=await p('estado');assert.equal(e.ate,null);perto(Date.parse(e.renovar.garante),Date.now()+4*DIA);assert.ok((await p('pix')).pix);
  poe(-8);assert.equal((await p('estado')).renovar,null,'passou da folga');
  const c=pessoa();B.sql(`insert into public.assinaturas(user_id,forma,valor,status,pago_ate) values('${c.id}','cartao',9.90,'ativa',now()+interval '3 days')`);assert.equal((await c('estado')).renovar,null,'cartão renova sozinho');
});
test('aviso falso é recusado sem falar com o Mercado Pago',async()=>{
  const n=MP.idas;assert.equal(await aviso('order','ORD1',{chave:'outra'}),401);assert.equal((await juiz.fetch(new Request('https://o/mercadopago?data.id=1',{method:'POST',body:'{}'}),env)).status,401);assert.equal(MP.idas,n);
});
test('pagamento de outra pessoa ou de valor menor não libera',async()=>{
  const p=pessoa();await p('pix');const a=p.linha(),o=MP.orders.get(a.externo);pagarPix(a.externo);o.total_amount='1.00';await aviso('order',a.externo);assert.equal(p.ate(),'');
  o.total_amount='9.90';o.external_reference=randomUUID();await aviso('order',a.externo);assert.equal(p.ate(),'');
});
test('cartão: libera na hora, renova, cancela e guarda até o fim do mês pago',async()=>{
  const p=pessoa(),r=await p('cartao',{token:T});assert.equal(r.cartao.status,'ativa');perto(p.ate(),Date.now()+2*DIA);const a=p.linha(),x=MP.pre.get(a.externo);assert.equal(x.auto_recurring.transaction_amount,9.9);
  assert.equal((await p('cartao',{token:T})).erro,'ja_assina');assert.equal((await p('pix')).erro,'ja_assina');
  cobrar(a,Date.now()-31*DIA);cobrar(a,Date.now());await aviso('subscription_authorized_payment','f1');perto(p.ate(),maisUmMes(Date.now())+3*DIA);
  const c=await p('cancelar');assert.equal(c.cartao,null);assert.match(x.status,/^cancel/);perto(p.ate(),maisUmMes(Date.now()));assert.equal((await p('cancelar')).erro,'nao_assina');
});
test('cartão com mais de 15 mensalidades: acha a última, onde ela estiver',async()=>{
  const p=pessoa();await p('cartao',{token:T});const a=p.linha();for(let m=17;m>=0;m--)cobrar(a,Date.now()-m*31*DIA);
  assert.equal(await aviso('subscription_preapproval',a.externo),200);perto(p.ate(),maisUmMes(Date.now())+3*DIA);
});
test('compra real de conferência (MP_SO): só a conta escolhida paga',async()=>{
  const p=pessoa(),idas=MP.idas;env.MP_SO='00000000-0000-4000-8000-000000000000';
  try{
    assert.equal((await p('pix')).erro,'desligado');assert.equal((await p('cartao',{token:T})).erro,'desligado');assert.equal(MP.idas,idas);
    assert.equal((await p('estado')).s,200);env.MP_SO=p.id;assert.equal((await p('cartao',{token:T})).cartao.status,'ativa');
    const q=pessoa(),r=pessoa();B.sql(`insert into public.contas(user_id,apelido,apelido_chave,avatar) values('${q.id}','Lia','lia','agua-wN'),('${r.id}','Lia 2','lia2','agua-wN')`);
    env.MP_SO='@lia';assert.equal((await r('cartao',{token:T})).erro,'desligado');assert.equal((await pessoa()('pix')).erro,'desligado');assert.equal((await q('cartao',{token:T})).cartao.status,'ativa');
    const v=pessoa();env.MP_SO='@ninguem, '+v.id;env.MP_PIX_REAL='sim';env.MP_TOKEN_CARTAO='MP-CARTAO';
    const x=await v('pix');assert.ok(x.pix.codigo);pagarPix(v.linha().externo);assert.ok((await v('estado')).ate);assert.ok((await v('desistir')).devolvido);assert.equal(v.linha().status,'estornada');
  }finally{delete env.MP_SO;delete env.MP_PIX_REAL;delete env.MP_TOKEN_CARTAO}
});
test('Mercado Pago pede para esperar (429): a consulta tenta de novo',async()=>{
  const p=pessoa();MP.pressa=2;assert.equal((await p('cartao',{token:T})).cartao.status,'ativa');assert.equal(MP.pressa,0);
});
test('cartão barrado na entrada (429): repete com a mesma chave; se não der, avisa e deixa tentar de novo',async()=>{
  const p=pessoa(),n=MP.pre.size,k=MP.chaves.length;MP.barra=2;assert.equal((await p('cartao',{token:T})).cartao.status,'ativa');assert.equal(MP.pre.size,n+1);assert.equal(new Set(MP.chaves.slice(k)).size,1);
  const q=pessoa();MP.barra=5;assert.equal((await q('cartao',{token:T})).erro,'ocupado');assert.equal(MP.barra,0);assert.equal(q.linha().status,'recusada');assert.equal((await q('cartao',{token:T})).cartao.status,'ativa');
});
test('cartão leva o número do aparelho e o e-mail do formulário, e ignora valores estranhos',async()=>{
  const p=pessoa();await p('cartao',{token:T,email:'dono@cartao.com',aparelho:'armor.abc123:def'});assert.equal(MP.pre.get(p.linha().externo).payer_email,'dono@cartao.com');assert.equal(MP.aparelho,'armor.abc123:def');
  const q=pessoa();await q('cartao',{token:T,email:'x y',aparelho:'a\nb: c'});assert.match(MP.pre.get(q.linha().externo).payer_email,/@x\.com$/);assert.equal(MP.aparelho,undefined);
});
test('página do Mercado Pago: abre, continua a mesma, ativa quando confirma e pode desistir',async()=>{
  const p=pessoa(),n=MP.pre.size,r=await p('pagina');assert.match(r.ir,/^https:\/\/www\.mercadopago\.com\.br\//);assert.equal(p.ate(),'');
  assert.equal((await p('estado')).cartao.pagina,true);assert.ok((await p('pagina')).ir);assert.equal(MP.pre.size,n+1);assert.equal((await p('cartao',{token:T})).erro,'ja_assina');
  MP.pre.get(p.linha().externo).status='authorized';const e=await p('estado');assert.equal(e.cartao.status,'ativa');assert.equal(e.cartao.pagina,false);assert.ok(p.ate());assert.equal((await p('pagina')).erro,'ja_assina');
  const q=pessoa();await q('pagina');assert.equal((await q('cancelar')).cartao,null);assert.match(MP.pre.get(q.linha().externo).status,/^cancel/);assert.equal(q.linha().status,'recusada');assert.equal((await q('cartao',{token:T})).cartao.status,'ativa');
  const v=pessoa();await v('pagina');B.sql(`update public.assinaturas set criada_em=now()-interval '4 days' where user_id='${v.id}'`);assert.equal((await v('estado')).cartao,null);
});
test('mensalidade contestada tira o acesso',async()=>{
  const p=pessoa();await p('cartao',{token:T});const pg=cobrar(p.linha(),Date.now());await aviso('payment',pg);assert.ok(+p.ate()>Date.now()+20*DIA);MP.pagos.set(pg,'charged_back');await aviso('payment',pg);assert.equal(p.ate(),'');
});
test('desistir em 7 dias: devolve, tira o acesso e devolve a vaga de Primeiro Guardião',async()=>{
  const vaga=p=>B.sql(`select count(*) from public.fundadores where user_id='${p.id}'`);
  const p=pessoa();assert.equal((await p('desistir')).erro,'fora_do_prazo');await p('pix');pagarPix(p.linha().externo);assert.deepEqual((await p('estado')).desistir,{valor:9.9});assert.equal(vaga(p),'1');
  MP.semSaldo=true;assert.equal((await p('desistir')).erro,'devolucao');assert.ok(p.ate(),'sem devolução, continua valendo');MP.semSaldo=false;
  const r=await p('desistir');assert.equal(r.devolvido,9.9);assert.equal(r.ate,null);assert.equal(p.ate(),'');assert.equal(vaga(p),'0');assert.equal((await p('desistir')).erro,'fora_do_prazo');
  const c=pessoa();await c('cartao',{token:T});assert.equal((await c('desistir')).erro,'confirmando','a cobrança ainda não caiu');assert.equal(MP.pre.get(c.linha().externo).status,'authorized');
  const pg=cobrar(c.linha(),Date.now());await aviso('payment',pg);assert.equal(vaga(c),'1');assert.equal((await c('desistir')).devolvido,9.9);assert.equal(MP.pagos.get(pg),'refunded');assert.match(MP.pre.get(c.linha().externo).status,/^cancel/);assert.equal(c.ate(),'');assert.equal(vaga(c),'0');
  const v=pessoa();await v('pix');pagarPix(v.linha().externo);await v('estado');B.sql(`update public.assinaturas set criada_em=now()-interval '8 days' where user_id='${v.id}'`);assert.equal((await v('estado')).desistir,null);assert.equal((await v('desistir')).erro,'fora_do_prazo');assert.ok(v.ate());
});
test('chaves separadas para o cartão nos testes',async()=>{
  Object.assign(env,{MP_TOKEN_CARTAO:'MP-CARTAO',MP_WEBHOOK_CARTAO:'outro',MP_EMAIL_TESTE_CARTAO:'comprador@testuser.com'});
  const p=pessoa();await p('cartao',{token:T});assert.equal(MP.pre.get(p.linha().externo).payer_email,'comprador@testuser.com');const pg=cobrar(p.linha(),Date.now());assert.equal(await aviso('payment',pg,{chave:'outro'}),200);assert.ok(+p.ate()>Date.now()+20*DIA);assert.equal(await aviso('payment',pg,{chave:'errado'}),401);
  const q=pessoa();await q('pix');pagarPix(q.linha().externo);assert.equal(await aviso('order',q.linha().externo),200);assert.ok(q.ate());
  for(const k of['MP_TOKEN_CARTAO','MP_WEBHOOK_CARTAO','MP_EMAIL_TESTE_CARTAO'])delete env[k];
});
test('cartão recusado não libera e há limite de tentativas',async()=>{
  const p=pessoa();MP.recusa=true;for(let i=0;i<6;i++)assert.equal((await p('cartao',{token:T})).erro,'cartao_recusado');assert.equal((await p('cartao',{token:T})).s,429);MP.recusa=false;assert.equal(p.ate(),'');
});
test('dois cliques ao mesmo tempo criam um cartão só',async()=>{
  const p=pessoa(),n=MP.pre.size,r=await Promise.all([1,2,3].map(()=>p('cartao',{token:T})));assert.equal(MP.pre.size,n+1);assert.equal(r.filter(x=>x.erro==='ja_assina').length,2);
});
test('resposta perdida: o aviso acha a assinatura',async()=>{
  const p=pessoa();MP.cai=true;assert.equal((await p('cartao',{token:T})).s,500);MP.cai=false;const a=p.linha();assert.equal(a.status,'pendente');
  MP.pre.set('abc',{id:'abc',external_reference:a.id,status:'authorized'});await aviso('subscription_preapproval','abc');assert.equal(p.linha().status,'ativa');assert.ok(p.ate());
});
test('apagar a conta cancela o cartão na rotina',async()=>{
  const p=pessoa();await p('cartao',{token:T});const a=p.linha();B.sql(`delete from auth.users where id='${p.id}'`);
  for(let i=0;i<4;i++)await juiz.scheduled({},env);assert.match(MP.pre.get(a.externo).status,/^cancel/);assert.equal(B.sql(`select status from public.assinaturas where id='${a.id}'`),'cancelada');
});
test('200 Fundadores; depois, preço normal, e quem é Fundador continua',async()=>{
  const f=pessoa();await f('pix');pagarPix(f.linha().externo);await f('estado');
  B.sql(`with n as (insert into auth.users(id) select gen_random_uuid() from generate_series(1,200) returning id) insert into public.fundadores(user_id) select id from n`);
  assert.equal((await pessoa()('preco')).valor,14.9);assert.equal((await pessoa()('estado')).valor,14.9);assert.equal((await f('estado')).valor,9.9);
  const venceu=n=>B.sql(`update public.assinaturas set pago_ate=now()-interval '${n} days' where user_id='${f.id}'`);
  venceu(6);assert.equal((await f('estado')).valor,9.9);venceu(8);assert.equal((await f('estado')).valor,14.9);
  await f('pix');assert.equal(+f.linha().valor,14.9);pagarPix(f.linha().externo);assert.equal((await f('estado')).valor,14.9);
});
test('o navegador não lê nem grava nada',()=>{
  for(const papel of['anon','authenticated'])for(const q of['select * from public.assinaturas','select * from public.fundadores',"select public.registrar_assinatura(gen_random_uuid(),'paga')",'select public.preco_assinatura()'])assert.throws(()=>B.sql(`set role ${papel};${q}`),/permission denied/);
});
