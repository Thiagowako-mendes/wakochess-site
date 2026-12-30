// Site + sala on-line + contas, tudo local: PGRST=<postgrest> WS_DE=<pasta com ws>/x node testes/conta/servidor.mjs [porta]
// JUIZ=http://localhost:8787 manda as contas pelo juiz da Cloudflare (wrangler dev, ver cloudflare/online/LEIA-ME.md), com SUPABASE_URL nesta porta.
// O login é simulado: o código do e-mail é sempre 123456 e o Google não aparece.
import{subir}from'../online/servidor.mjs';import{subirBanco}from'./banco-local.mjs';
import{atender}from'../../supabase/functions/conta/servico.js';
export async function subirTudo(porta){
  const B=await subirBanco(porta+20000),tokens=new Map(),b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const sessao=id=>{const a=b64({alg:'x'})+'.'+b64({sub:id,n:Math.random()})+'.x',r=crypto.randomUUID();tokens.set(a,id);tokens.set(r,id);return{access_token:a,refresh_token:r,expires_in:3600}};
  const usuario=async req=>{const id=tokens.get((req.headers.get('authorization')||'').replace('Bearer ',''));return id?{id}:null};
  let S;const J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'Content-Type':'application/json'}});
  B.banco.sala=async c=>{const s=S.salas.get(c);return s?{estado:s.estado}:null};
  let relogio=()=>Date.now()+60000;
  const extra=async(u,req)=>{
    if(u.pathname==='/functions/v1/conta')return atender(req,{banco:B.banco,usuario,relogio:()=>relogio()});
    if(u.pathname==='/rest/v1/rpc/ranking')return fetch(B.api.anon+'rpc/ranking'+u.search);
    if(u.pathname==='/auth/v1/user'){const x=await usuario(req);return x?J(x):J({},401)}
    if(process.env.JUIZ&&u.pathname.startsWith('/rest/v1/'))return fetch(B.api.service_role+u.pathname.slice(9)+u.search,{method:req.method,headers:{'Content-Type':'application/json',Prefer:req.headers.get('prefer')||''},body:await req.text()||undefined});
    if(u.pathname==='/auth/v1/otp')return J({});
    if(u.pathname==='/auth/v1/logout')return J({});
    if(u.pathname==='/auth/v1/verify'){const d=await req.json();if(d.token!=='123456')return J({},403);const e=d.email.replace(/[^\w.@-]/g,'');B.sql(`insert into auth.users(email) values('${e}') on conflict do nothing`);return J(sessao(B.sql(`select id from auth.users where email='${e}'`)))}
    if(u.pathname==='/auth/v1/token'){const id=tokens.get((await req.json()).refresh_token);return id?J(sessao(id)):J({},400)}
  };
  S=await subir(porta,{extra,config:"window.WAKO_ONLINE={url:location.origin,chave:'teste',conta:true,google:'',email:true,juiz:'"+(process.env.JUIZ||'')+"'}"});
  return{S,B,extra,sessao,tempo:f=>relogio=f,fechar(){S.fechar();B.fechar()}};
}
if(process.argv[1]===import.meta.filename){const p=+process.argv[2]||8080,t=await subirTudo(p);console.log('http://localhost:'+p+'/');process.on('SIGINT',()=>{t.fechar();process.exit()})}
