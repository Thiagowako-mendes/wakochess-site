// Juiz das partidas on-line na Cloudflare: a mesma lógica da função "sala", com limite de pedidos.
// O banco e o aviso em tempo real continuam no Supabase. Como publicar: LEIA-ME.md
import{atender}from'../../supabase/functions/sala/servico.js';
import{ligarSupabase}from'../../supabase/functions/sala/banco.js';
import{atender as atenderConta}from'../../supabase/functions/conta/servico.js';
import{bancoRest}from'../../supabase/functions/conta/banco.js';

const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'86400'};
const nao=(cod,status,mais)=>new Response(JSON.stringify({erro:cod}),{status,headers:{...CORS,'Content-Type':'application/json','Cache-Control':'no-store',...mais}});

// quem tem IPv6 recebe um bloco inteiro de endereços: conta o bloco (/64) como um só
export function endereco(ip){
  if(!ip||!ip.includes(':'))return ip||'';
  const[a,b]=ip.toLowerCase().split('::'),e=a?a.split(':'):[],d=b?b.split(':'):[];
  const g=b===undefined?e:[...e,...Array(Math.max(0,8-e.length-d.length)).fill('0'),...d];
  return g.slice(0,4).map(x=>x.replace(/^0+(?=.)/,'')).join(':')+'::/64';
}

export default{async fetch(req,env){
  const{pathname}=new URL(req.url);
  if(pathname!=='/sala'&&pathname!=='/jogadores')return nao('nao_existe',404);
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  if(req.method!=='POST')return nao('pedido_invalido',405);
  if(+req.headers.get('content-length')>1000)return nao('pedido_invalido',413);
  // cf-connecting-ip é escrito pela Cloudflare; quem pede não consegue trocar
  const ip=endereco(req.headers.get('cf-connecting-ip'));
  if(!(await env.LIMITE.limit({key:ip})).success)return nao('muitos_pedidos',429,{'Retry-After':'10'});
  const{rest,banco,avisar}=ligarSupabase(env.SUPABASE_URL,env.SUPABASE_CHAVE);
  if(pathname==='/sala')return atender(req,{banco,avisar,segredo:env.SUPABASE_CHAVE,ip});
  // só o "quem joga nesta sala", que é aberto; sem login, as outras ações de conta são recusadas
  return atenderConta(req,{banco:bancoRest(rest),usuario:async()=>null});
}};
