// Atende os pedidos de conta e ranking. Banco e login entram por fora (index.ts em produção, testes/conta/servidor.mjs nos testes).
import{conferirAI,LANCES_MINIMOS,TEMPO_MINIMO}from'./conferir.js';
import{conferirApelido,avatarOk}from'./apelido.js';

const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, apikey, authorization, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,'Content-Type':'application/json','Cache-Control':'no-store'}});
async function hash(t){return[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('')}
class Erro extends Error{constructor(cod,status=400){super(cod);this.cod=cod;this.status=status}}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const TROCA_APELIDO=7*864e5;

const perfil=c=>c&&{apelido:c.apelido,avatar:c.avatar,desde:c.criada_em,apelidoLivreEm:Date.parse(c.apelido_em)+TROCA_APELIDO};
const chaveHash=d=>{if(!UUID.test(d.chave||''))throw new Erro('pedido_invalido');return hash(d.chave)};

export async function atender(req,{banco,usuario,relogio=Date.now,conferir=conferirAI}){
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  if(req.method!=='POST')return json({erro:'pedido_invalido'},405);
  try{
    const txt=await req.text();if(txt.length>8000)throw new Erro('pedido_invalido');
    let d;try{d=JSON.parse(txt)}catch{throw new Erro('pedido_invalido')}
    if(!d||typeof d!=='object')throw new Erro('pedido_invalido');

    // quem joga nesta sala: serve também para quem não tem conta ver o personagem do outro
    if(d.acao==='jogadores'){
      const{e,cor}=await sala(d);
      const de=async c=>{const h=e.jog[c],p=h&&await banco.donoDoAparelho(h);return p?{apelido:p.apelido,avatar:p.avatar}:null};
      return json({eu:await de(cor),outro:await de(cor==='w'?'b':'w')});
    }

    const u=await usuario(req);if(!u)throw new Erro('sem_login',401);
    const c=await banco.conta(u.id);
    if(d.acao==='eu'){
      if(c&&d.chave)await banco.ligarAparelho(await chaveHash(d),u.id);
      return json({perfil:perfil(c),...(c?await placar(u.id):{posicoes:null})});
    }
    if(d.acao==='salvar')return json({perfil:perfil(await salvar(u,c,d)),posicoes:await banco.posicoes(u.id)});
    if(d.acao==='sair'){await banco.soltarAparelho(await chaveHash(d),u.id);return json({ok:true})}
    if(d.acao==='apagar'){if(d.confirma!=='APAGAR')throw new Erro('pedido_invalido');await banco.apagar(u.id);return json({ok:true})}
    if(!c)throw new Erro('sem_perfil');

    if(d.acao==='bilhete')return json(await banco.bilhete(u.id));
    if(d.acao==='comecar'){
      if(!UUID.test(d.id||'')||![1,2,3].includes(d.nivel)||!['w','b'].includes(d.cor))throw new Erro('pedido_invalido');
      if(!await banco.comecar(d.id,u.id,{nivel:d.nivel,cor:d.cor}))throw new Erro('partida_invalida');
      return json({ok:true});
    }
    if(d.acao==='terminar'){
      if(!UUID.test(d.id||'')||typeof d.lances!=='string')throw new Erro('pedido_invalido');
      const g=await banco.partida(d.id,u.id);if(!g||!g.comecou_em||g.modo!=='ai')throw new Erro('partida_invalida');
      let r={conta:false,motivo:null};
      if(g.fim_em)r=await banco.registrar(g.id,g.resultado,g.lances,null,false);
      else{
        const lances=d.lances.split(' '),v=await conferir({lances,nivel:g.nivel,cor:g.cor,semente:g.semente});
        if(!v)throw new Erro('partida_invalida');
        const m=v.res==='d'?null:v.motivo||(d.ajuda?'ajuda':relogio()-Date.parse(g.comecou_em)<TEMPO_MINIMO?'rapida':null);
        r=await banco.registrar(g.id,v.res,d.lances,m,g.nivel===3);
      }
      return json({...r,...await placar(u.id),bilhete:await banco.bilhete(u.id)});
    }
    if(d.acao==='online'){
      // qualquer um dos dois pode avisar que a partida acabou; quem decide é o que está gravado na sala
      const{e,cor,codigo}=await sala(d);
      if(e.status!=='fim'||!e.fim||e.fim.t==='cancelada')throw new Erro('nao_terminou');
      const w=e.jog.w&&await banco.donoDoAparelho(e.jog.w),b=e.jog.b&&await banco.donoDoAparelho(e.jog.b),donos={w,b};
      let meu=null;
      for(const l of['w','b']){
        const eu=donos[l],outro=donos[l==='w'?'b':'w'];if(!eu)continue;
        const res=!e.fim.w?'e':e.fim.w===l?'v':'d';
        const motivo=res==='d'?null:!outro?'amigo_sem_conta':outro.user_id===eu.user_id?'mesma_conta':Math.ceil(e.lances.length/2)<LANCES_MINIMOS?'curta':null;
        const id=await banco.partidaOnline(eu.user_id,{sala:codigo+'#'+e.partida,cor:l,adversario:outro&&outro.user_id!==eu.user_id?outro.user_id:null});
        const r=await banco.registrar(id,res,e.lances.join(' '),motivo,true);
        if(l===cor&&eu.user_id===u.id)meu={...r,res};
        if(outro&&outro.user_id===eu.user_id)break;
      }
      return json({...(meu||{conta:false,motivo:'sem_conta'}),...await placar(u.id)});
    }
    throw new Erro('pedido_invalido');
  }catch(x){
    if(x instanceof Erro)return json({erro:x.cod},x.status);
    console.error(x);return json({erro:'falha'},500);
  }

  // posição nos rankings e pontos para abrir cenário
  async function placar(id){const[posicoes,pontos]=await Promise.all([banco.posicoes(id),banco.pontos(id)]);return{posicoes,pontos}}
  async function sala(d){
    const h=await chaveHash(d);if(!/^WK-[A-Z0-9]{5}$/.test(d.codigo||''))throw new Erro('pedido_invalido');
    const s=await banco.sala(d.codigo),e=s&&s.estado,cor=e&&(e.jog.w===h?'w':e.jog.b===h?'b':null);
    if(!cor)throw new Erro('nao_participa');
    return{e,cor,codigo:d.codigo};
  }
  async function salvar(u,c,d){
    const novo={};
    if(d.avatar!==undefined||!c){if(!avatarOk(d.avatar))throw new Erro('avatar_invalido');novo.avatar=d.avatar}
    if(!c||d.apelido!==undefined&&d.apelido!==c.apelido){
      const a=conferirApelido(d.apelido);if(a.erro)throw new Erro(a.erro);
      // mudar só maiúscula ou acento do próprio apelido é livre
      if(c&&a.chave!==c.apelido_chave&&relogio()-Date.parse(c.apelido_em)<TROCA_APELIDO&&relogio()-Date.parse(c.criada_em)>36e5)throw new Erro('apelido_recente');
      novo.apelido=a.apelido;novo.apelido_chave=a.chave;if(c&&a.chave!==c.apelido_chave)novo.apelido_em=new Date(relogio()).toISOString();
    }
    if(!Object.keys(novo).length)return c;
    const r=await banco.salvar(u.id,novo,!c);if(!r)throw new Erro('apelido_usado');
    if(d.chave)await banco.ligarAparelho(await chaveHash(d),u.id);
    return r;
  }
}
