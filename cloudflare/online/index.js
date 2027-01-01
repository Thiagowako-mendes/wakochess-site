// Juiz das partidas on-line, contas e ranking na Cloudflare: a mesma lógica das funções "sala" e "conta", com limite de pedidos.
// O banco e o aviso em tempo real continuam no Supabase. Como publicar: LEIA-ME.md
import{atender}from'../../supabase/functions/sala/servico.js';
import{ligarSupabase}from'../../supabase/functions/sala/banco.js';
import{atender as atenderConta}from'../../supabase/functions/conta/servico.js';
import{bancoRest,loginRest}from'../../supabase/functions/conta/banco.js';
import{conferirAI}from'../../supabase/functions/conta/conferir.js';
import{assinaturas}from'./assinar.js';

const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'86400'};
const nao=(cod,status,mais)=>new Response(JSON.stringify({erro:cod}),{status,headers:{...CORS,'Content-Type':'application/json','Cache-Control':'no-store',...mais}});

// quem tem IPv6 recebe um bloco inteiro de endereços: conta o bloco (/64) como um só
export function endereco(ip){
  if(!ip||!ip.includes(':'))return ip||'';
  const[a,b]=ip.toLowerCase().split('::'),e=a?a.split(':'):[],d=b?b.split(':'):[];
  const g=b===undefined?e:[...e,...Array(Math.max(0,8-e.length-d.length)).fill('0'),...d];
  return g.slice(0,4).map(x=>x.replace(/^0+(?=.)/,'')).join(':')+'::/64';
}

// a chave é colada no painel e pode vir com quebra de linha ou espaço no meio
const ligar=env=>{const chave=env.SUPABASE_CHAVE.replace(/[^\w.-]/g,'');return{chave,...ligarSupabase(env.SUPABASE_URL,chave)}};
// Medição do uso (Workers Analytics Engine): só totais, sem endereço, sala ou pessoa. A ordem está no LEIA-ME.md
export const TOTAIS=['contas','contas_hoje','ativas_hoje','ativas_30d','online_hoje','jogando_agora','esperando_agora','computador_hoje','computador_30d','banco_mb'];
const anotar=(env,tipo,doubles)=>{try{env.USO?.writeDataPoint({indexes:[tipo],blobs:[tipo],doubles})}catch(x){console.error('uso',x)}};

// Refazer a partida contra o computador passa dos 10 ms de processador que o plano grátis dá a cada pedido.
// Um Durable Object pode usar até 30 s, também de graça. Este não guarda nada. O relógio da Cloudflare fica parado
// durante a conta, então o prazo é em número de buscas: 100 dão até 100 lances do computador no fácil e no médio e uns 3 no difícil (perto de 1 s).
export class Conferente{async fetch(req){let n=0;return Response.json(conferirAI(await req.json(),{prazo:100,agora:()=>n++}))}}
// um objeto por partida (a semente é sorteada para cada uma): repetir o mesmo pedido só atrasa quem repete
const conferir=env=>async p=>{
  const r=await env.CONFERENTE.get(env.CONFERENTE.idFromName(String(p.semente))).fetch('https://conferente/',{method:'POST',body:JSON.stringify(p)});
  if(!r.ok)throw new Error('conferir '+r.status);return r.json();
};

export default{async fetch(req,env){
  const{pathname}=new URL(req.url);
  // aviso do Mercado Pago: vem dos servidores deles, com assinatura secreta, e não entra no limite por endereço
  if(pathname==='/mercadopago'&&req.method==='POST'&&+req.headers.get('content-length')<=20000)return assinaturas(env,ligar(env)).aviso(req);
  // aviso da Stripe: usa o endereço da assinatura, que a regra da Cloudflare já deixa passar
  if(pathname==='/assinar'&&req.headers.has('stripe-signature')&&req.method==='POST'&&+req.headers.get('content-length')<=200000)return assinaturas(env,ligar(env)).avisoStripe(req);
  if(pathname!=='/sala'&&pathname!=='/jogadores'&&pathname!=='/assinar')return nao('nao_existe',404);
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  if(req.method!=='POST')return nao('pedido_invalido',405);
  if(+req.headers.get('content-length')>(pathname==='/jogadores'?8500:1000))return nao('pedido_invalido',413);
  // cf-connecting-ip é escrito pela Cloudflare; quem pede não consegue trocar
  const ip=endereco(req.headers.get('cf-connecting-ip'));
  if(!(await env.LIMITE.limit({key:ip})).success)return nao('muitos_pedidos',429,{'Retry-After':'10'});
  const{chave,rest,banco,avisar}=ligar(env);
  if(pathname==='/assinar')return assinaturas(env,{rest,chave}).atender(req);
  // cada aviso vira 3 mensagens do tempo real (1 enviada, 2 recebidas)
  if(pathname==='/sala')return atender(req,{banco,avisar:(...a)=>{anotar(env,'aviso',[1]);return avisar(...a)},segredo:chave,ip});
  // contas e ranking. "jogadores" (quem joga nesta sala) é aberto; o resto exige login
  const{usuario,apagar}=loginRest(env.SUPABASE_URL,chave);
  return atenderConta(req,{banco:bancoRest(rest,apagar),usuario,conferir:conferir(env)});
},
// de tempos em tempos guarda os totais do banco; também evita a pausa do Supabase grátis por uma semana sem uso
async scheduled(_,env){
  await assinaturas(env,ligar(env)).rotina().catch(e=>console.error('rotina',e));
  const o=await(await ligar(env).rest('rpc/uso_do_jogo',{method:'POST',body:'{}'})).json();
  anotar(env,'totais',TOTAIS.map(k=>+o[k]||0));
}};
