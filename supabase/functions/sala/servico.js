// Atende os pedidos do jogo. O banco e o aviso em tempo real entram por fora (index.ts em produção, testes/online/servidor.mjs nos testes).
import{criar,entrar,agir,corDe,publico,Erro}from'./partida.js';

const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, apikey, authorization, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,'Content-Type':'application/json','Cache-Control':'no-store'}});
const LETRAS='23456789ABCDEFGHJKMNPQRSTUVWXYZ';  // sem 0/O, 1/I/L
const codigoNovo=()=>'WK-'+[...crypto.getRandomValues(new Uint32Array(5))].map(n=>LETRAS[n%LETRAS.length]).join('');
const arrumaCodigo=c=>{const s=String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^WK(?=.{5}$)/,'');return/^[A-Z0-9]{5}$/.test(s)?'WK-'+s:null};
async function hash(t){return[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('')}
export const LIMITE_SALAS=30; // por hora, por endereço

// ip: endereço de quem pede, quando quem chama já sabe com certeza (Cloudflare)
export async function atender(req,{banco,avisar,segredo,ip,relogio=Date.now}){
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  if(req.method!=='POST')return json({erro:'pedido_invalido'},405);
  try{
    const txt=await req.text();if(txt.length>1000)throw new Erro('pedido_invalido');
    let d;try{d=JSON.parse(txt)}catch{throw new Erro('pedido_invalido')}
    if(!d||typeof d!=='object'||!/^[0-9a-f-]{36}$/.test(d.chave||''))throw new Erro('pedido_invalido');
    // a chave secreta do jogador fica só no aparelho dele; aqui guardamos apenas o resumo
    const eu=await hash(d.chave);
    if(d.acao==='criar'){
      const de=ip??(req.headers.get('x-forwarded-for')||'').split(',')[0].trim();
      const origem=(await hash(segredo+'|'+de)).slice(0,24);
      if(await banco.contar(origem)>=LIMITE_SALAS)throw new Erro('muitas_salas');
      const e=criar({...d,canal:crypto.randomUUID()},eu,Math.random());
      await banco.limpar();
      for(let i=0;i<4;i++){const codigo=codigoNovo();if(await banco.criar(codigo,e,origem))return json(publico(e,corDe(e,eu),codigo,1,relogio()))}
      throw new Error('sem código livre');
    }
    const codigo=arrumaCodigo(d.codigo);if(!codigo)throw new Erro('nao_existe');
    for(let i=0;i<5;i++){
      const s=await banco.ler(codigo);if(!s)throw new Erro('nao_existe');
      const e=structuredClone(s.estado),agora=relogio();let mudou;
      if(d.acao==='entrar'){const antes=e.status;entrar(e,eu,d.duelo);mudou=e.status!==antes}
      else mudou=false;
      const cor=corDe(e,eu);if(!cor)throw new Erro('nao_participa');
      if(d.acao!=='entrar'||!mudou)mudou=agir(e,cor,d.acao==='entrar'?'estado':d.acao,d,agora)||mudou;
      if(!mudou)return json(publico(e,cor,codigo,s.versao,agora));
      // só grava se ninguém mexeu na sala nesse meio-tempo; senão, tenta de novo
      if(await banco.trocar(codigo,s.versao,e)){await avisar(e.canal,s.versao+1);return json(publico(e,corDe(e,eu),codigo,s.versao+1,relogio()))}
    }
    throw new Error('sala disputada');
  }catch(x){
    if(x instanceof Erro)return json({erro:x.cod},x.cod==='muitas_salas'?429:400);
    console.error(x);return json({erro:'falha'},500);
  }
}
