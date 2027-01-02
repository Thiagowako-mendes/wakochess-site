// Assinatura em dólar, com uma Stripe de mentira e o banco de verdade (Postgres 16 e PostgREST locais).
// PGRST=<postgrest> node --test testes/online/stripe.test.mjs
import test from'node:test';import assert from'node:assert/strict';import{createHmac,randomUUID}from'node:crypto';
import juiz from'../../cloudflare/online/index.js';import{maisUmMes}from'../../cloudflare/online/assinar.js';import{subirBanco}from'../conta/banco-local.mjs';
const real=globalThis.fetch,DIA=864e5;let B;const tokens=new Map(),J=(o,s=200)=>new Response(JSON.stringify(o),{status:s});
const S={ses:new Map(),sub:new Map(),ch:[],chaves:[],idas:0,cai:false},nid=p=>p+randomUUID().replace(/-/g,'');
async function api(u,o){
  S.idas++;const m=o.method,p=u.pathname.slice(3),b=Object.fromEntries(new URLSearchParams(o.body||''));let r;assert.equal(o.headers.Authorization,'Bearer sk_test_x');assert.ok(o.headers['Stripe-Version']);
  if(m==='POST'&&S.cai)return J({error:{code:'caiu'}},500);
  if(p==='/checkout/sessions'){if(Object.keys(b).some(k=>k.startsWith('payment_method_types')))return J({error:{type:'invalid_request_error',param:'payment_method_types'}},400);S.chaves.push(o.headers['Idempotency-Key']);const s={object:'checkout.session',id:nid('cs_test_'),status:'open',client_reference_id:b.client_reference_id,b,url:'https://checkout.stripe.com/c/pay/x'};S.ses.set(s.id,s);return J(s)}
  if(r=/^\/checkout\/sessions\/(\w+)\/expire$/.exec(p)){const s=S.ses.get(r[1]);if(s.status!=='open')return J({error:{}},400);s.status='expired';return J(s)}
  if(r=/^\/checkout\/sessions\/(\w+)$/.exec(p))return J(S.ses.get(r[1]));
  if(p==='/subscriptions')return J({data:[...S.sub.values()].filter(x=>x.customer===u.searchParams.get('customer'))});
  if(r=/^\/subscriptions\/(\w+)$/.exec(p)){const s=S.sub.get(r[1]);if(m==='DELETE'){if(s.status==='canceled')return J({error:{}},404);s.status='canceled'}return J(s)}
  if(p==='/charges')return J({data:S.ch.filter(x=>x.customer===u.searchParams.get('customer'))});
  if(r=/^\/charges\/(\w+)$/.exec(p))return J(S.ch.find(x=>x.id===r[1]));
  if(p==='/refunds'){const c=S.ch.find(x=>x.id===b.charge);if(c.refunded)return J({error:{code:'charge_already_refunded'}},400);c.refunded=true;return J({})}
  throw new Error('rota '+p);
}
const env={SUPABASE_URL:'https://x.supabase.co',SUPABASE_CHAVE:'sb_secret_x',STRIPE_CHAVE:'sk_test_x\n',STRIPE_WEBHOOK:'whsec_x',SITE:'https://teste.wakochess.com.br',LIMITE:{limit:async()=>({success:true})}};
test.before(async()=>{B=await subirBanco(28500);globalThis.fetch=async(u,o={})=>{u=new URL(u);
  if(u.host==='api.stripe.com')return api(u,o);
  if(u.host==='x.supabase.co'){if(u.pathname==='/auth/v1/user'){const id=tokens.get(o.headers.Authorization);return id?J({id,email:id.slice(0,4)+'@x.com'}):J({},401)}
    return real(B.api.service_role+u.pathname.replace('/rest/v1/','')+u.search,o)}
  return real(u,o)}});
test.after(()=>{globalThis.fetch=real;B.fechar()});
function pessoa(){const id=randomUUID(),t='Bearer a.'+id+'.c';B.sql(`insert into auth.users(id,email) values('${id}','${id}@x.com')`);tokens.set(t,id);
  const p=async(acao,d={},au=t)=>{const r=await juiz.fetch(new Request('https://o/assinar',{method:'POST',headers:au?{authorization:au}:{},body:JSON.stringify({acao,...d})}),env);return{s:r.status,...await r.json()}};
  return Object.assign(p,{id,ate:()=>B.sql(`select extract(epoch from ate)*1000 from public.acessos where user_id='${id}' and cenario='*' and origem='assinatura'`),linha:()=>JSON.parse(B.sql(`select row_to_json(a) from public.assinaturas a where user_id='${id}' order by criada_em desc limit 1`))})}
const cobrar=(s,quando=Date.now(),mais={})=>{const c={id:nid('ch_'),object:'charge',customer:s.customer,paid:true,status:'succeeded',refunded:false,disputed:false,currency:'usd',amount:499,created:Math.floor(quando/1000),...mais};S.ch.push(c);return c};
// a pessoa paga na página da Stripe
function pagar(p){const c=S.ses.get(p.linha().externo),s={object:'subscription',id:nid('sub_'),customer:nid('cus_'),status:'active',metadata:{wako:c.b['subscription_data[metadata][wako]']},items:{data:[{current_period_end:Math.floor(maisUmMes(Date.now())/1000)}]}};S.sub.set(s.id,s);Object.assign(c,{status:'complete',subscription:s.id});return{c,s,ch:cobrar(s)}}
async function aviso(o,{chave='whsec_x',t=Math.floor(Date.now()/1000)}={}){const b=JSON.stringify({type:'x',data:{object:o}});return(await juiz.fetch(new Request('https://o/assinar',{method:'POST',headers:{'stripe-signature':`t=${t},v1=${createHmac('sha256',chave).update(t+'.'+b).digest('hex')},v0=zz`},body:b}),env)).status}
const perto=(a,b,m=6e4)=>assert.ok(Math.abs(+a-b)<m,new Date(+a)+' x '+new Date(b));
const vaga=p=>B.sql(`select count(*) from public.fundadores where user_id='${p.id}'`);

test('preço vem do banco; sem login ou sem chave, recusado; o Pix segue desligado sem o Mercado Pago',async()=>{
  const p=pessoa();assert.equal((await p('preco',{},null)).dolar,4.99);assert.equal((await p('dolar',{},null)).erro,'sem_login');assert.equal((await p('pix')).erro,'desligado');
  const k=env.STRIPE_CHAVE;env.STRIPE_CHAVE='';assert.equal((await p('preco')).dolar,undefined);assert.equal((await p('dolar')).erro,'desligado');env.STRIPE_CHAVE=k;
});
test('abre a página, só libera depois de pago, e não ocupa vaga de Primeiro Guardião',async()=>{
  const p=pessoa(),n=S.ses.size,r=await p('dolar',{valor:0.01});assert.match(r.ir,/^https:\/\/checkout\.stripe\.com\//);const a=p.linha(),b=S.ses.get(a.externo).b;
  assert.equal(a.provedor,'stripe');assert.equal(b['line_items[0][price_data][unit_amount]'],'499');assert.equal(b['line_items[0][price_data][currency]'],'usd');assert.equal(b['adaptive_pricing[enabled]'],'false');assert.equal(b.success_url,'https://teste.wakochess.com.br/en/assinar/?paid=1');assert.equal(S.chaves.at(-1),a.id);
  assert.equal((await p('dolar')).ir,r.ir);assert.equal(S.ses.size,n+1,'continua a mesma página');assert.equal(p.ate(),'');
  assert.equal(await aviso(S.ses.get(a.externo)),200);assert.equal(p.ate(),'','aviso sem pagamento não libera');
  const{c,s}=pagar(p);assert.equal(await aviso(c),200);assert.equal(p.linha().externo,s.id);perto(p.ate(),maisUmMes(Date.now())+3*DIA);assert.equal(vaga(p),'0');
  const e=await p('estado');assert.deepEqual([e.cartao.status,e.cartao.moeda,e.cartao.valor,e.cartao.pagina],['ativa','USD',4.99,false]);assert.ok(e.cartao.proxima);assert.deepEqual(e.desistir,{valor:4.99,moeda:'USD'});assert.equal((await p('dolar')).erro,'ja_assina');
});
test('sem o aviso, a volta para o site confere na hora',async()=>{const p=pessoa();await p('dolar');pagar(p);assert.equal((await p('estado')).cartao.status,'ativa');assert.ok(p.ate())});
test('o aviso usa o número da sessão ou do contrato, e valor ou moeda errados não liberam',async()=>{
  const p=pessoa();await p('dolar');const{s,ch}=pagar(p);ch.amount=100;await aviso(s);assert.equal(p.ate(),'');ch.amount=499;ch.currency='brl';await aviso(s);assert.equal(p.ate(),'');ch.currency='usd';await aviso(s);assert.ok(p.ate());
  s.metadata.wako=randomUUID();assert.equal(await aviso({object:'checkout.session',client_reference_id:p.linha().id}),500);
});
test('aviso falso, velho ou estranho não fala com a Stripe',async()=>{
  const n=S.idas;assert.equal(await aviso({object:'subscription'},{chave:'outra'}),401);assert.equal(await aviso({object:'subscription'},{t:Math.floor(Date.now()/1000)-999}),401);assert.equal((await juiz.fetch(new Request('https://o/assinar',{method:'POST',headers:{'stripe-signature':'x'},body:'{}'}),env)).status,401);
  assert.equal(await aviso({object:'subscription',metadata:{wako:"x' or 1"}}),200);assert.equal(S.idas,n);
});
test('renova, cartão falha, cancela e guarda até o fim do mês pago',async()=>{
  const p=pessoa();await p('dolar');const{s,ch}=pagar(p);await aviso(s);ch.created-=31*864e2;const c2=cobrar(s);assert.equal(await aviso({object:'invoice',customer:s.customer}),200);perto(p.ate(),maisUmMes(c2.created*1000)+3*DIA);
  s.status='past_due';await aviso(s);const e=await p('estado');assert.equal(e.cartao.status,'ativa');assert.equal(e.cartao.proxima,null);s.status='active';
  const c=await p('cancelar');assert.equal(c.cartao,null);assert.equal(s.status,'canceled');perto(p.ate(),maisUmMes(c2.created*1000));assert.equal((await p('cancelar')).erro,'nao_assina');
});
test('parou de pagar: encerra o contrato na Stripe',async()=>{const p=pessoa();await p('dolar');const{s}=pagar(p);await aviso(s);s.status='unpaid';await aviso(s);assert.equal(s.status,'canceled');assert.equal(p.linha().status,'cancelada')});
test('desistir em 7 dias devolve tudo e tira o acesso',async()=>{
  const p=pessoa();await p('dolar');const{s,ch}=pagar(p);await p('estado');const r=await p('desistir');assert.equal(r.devolvido,4.99);assert.equal(ch.refunded,true);assert.equal(s.status,'canceled');assert.equal(p.ate(),'');assert.equal((await p('desistir')).erro,'fora_do_prazo');
  const q=pessoa();await q('dolar');pagar(q);await q('estado');S.cai=true;assert.equal((await q('desistir')).erro,'devolucao');S.cai=false;assert.equal((await q('desistir')).devolvido,4.99,'tentar de novo funciona');assert.equal(q.ate(),'');
  const v=pessoa();await v('dolar');pagar(v);await v('estado');B.sql(`update public.assinaturas set criada_em=now()-interval '8 days' where user_id='${v.id}'`);assert.equal((await v('desistir')).erro,'fora_do_prazo');
});
test('devolução ou contestação feita na Stripe tira o acesso',async()=>{
  const p=pessoa();await p('dolar');const{s,ch}=pagar(p);await aviso(s);ch.disputed=true;assert.equal(await aviso({object:'dispute',charge:ch.id}),200);assert.equal(p.ate(),'');
  const q=pessoa();await q('dolar');const o=pagar(q);await aviso(o.s);o.ch.refunded=true;await aviso(o.ch);assert.equal(q.ate(),'');
});
test('desistir do pedido aberto, página vencida e erro ao abrir deixam tentar de novo',async()=>{
  const p=pessoa();await p('dolar');const c=S.ses.get(p.linha().externo);assert.equal((await p('cancelar')).cartao,null);assert.equal(c.status,'expired');assert.ok((await p('dolar')).ir);
  S.ses.get(p.linha().externo).status='expired';assert.equal((await p('estado')).cartao,null);assert.ok((await p('dolar')).ir);
  pagar(p);assert.equal((await p('cancelar')).cartao?.status,'ativa','pagou antes de desistir: continua valendo');
  const q=pessoa();S.cai=true;assert.equal((await q('dolar')).s,500);S.cai=false;assert.equal(q.linha().status,'recusada');assert.ok((await q('dolar')).ir);
});
test('três cliques abrem uma assinatura só; a trava STRIPE_SO segura os outros',async()=>{
  const p=pessoa(),n=S.ses.size;await Promise.all([1,2,3].map(()=>p('dolar')));assert.equal(S.ses.size,n+1);
  const q=pessoa();env.STRIPE_SO=p.id;assert.equal((await q('dolar')).erro,'desligado');env.STRIPE_SO=q.id;assert.ok((await q('dolar')).ir);delete env.STRIPE_SO;
});
test('apagar a conta encerra o contrato na rotina',async()=>{
  const p=pessoa();await p('dolar');const{s}=pagar(p);await p('estado');const id=p.linha().id;B.sql(`delete from auth.users where id='${p.id}'`);for(let i=0;i<6;i++)await juiz.scheduled({},env);assert.equal(s.status,'canceled');assert.equal(B.sql(`select status from public.assinaturas where id='${id}'`),'cancelada');
});
test('pagar em dólar não garante os R$ 9,90, e o navegador não chama a função do preço',async()=>{
  const p=pessoa();await p('dolar');pagar(p);await p('estado');B.sql(`with n as (insert into auth.users(id) select gen_random_uuid() from generate_series(1,200) returning id) insert into public.fundadores(user_id) select id from n`);assert.equal((await p('estado')).valor,14.9);
  for(const papel of['anon','authenticated'])assert.throws(()=>B.sql(`set role ${papel};select public.preco_exterior()`),/permission denied/);
});
