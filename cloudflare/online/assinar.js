// Assinatura por Pix e cartão, com o Mercado Pago. Nada que vem do navegador ou do aviso (webhook) é aceito como prova
// de pagamento: o servidor sempre pergunta ao Mercado Pago. O preço sai do banco. Os números do cartão nunca passam aqui.
import{stripe}from'./stripe.js';
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type, authorization','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Max-Age':'86400'};
const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{...CORS,'Content-Type':'application/json','Cache-Control':'no-store'}});
class Erro extends Error{constructor(cod,status=400){super(cod);this.cod=cod;this.status=status}}
export class Conflito extends Error{}
export const DIA=864e5;const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const TOLERANCIA=3*DIA;   // o Mercado Pago tenta de novo quando o cartão falha: a pessoa não perde o acesso no mesmo dia
const PROVISORIO=2*DIA;          // a primeira cobrança do cartão pode levar cerca de uma hora
const ARREPENDIMENTO=7*DIA+36e5; // direito de desistir (art. 49 do CDC); a hora a mais é o prazo para pagar o Pix
const PAGINA=/^https:\/\/www\.mercadopago\.com(\.br)?\//;
const TENTATIVAS=6;              // por pessoa, por dia: segura quem testa cartão roubado
export const segredo=s=>(s||'').replace(/\s/g,'');

// um mês depois, sem pular do dia 31 para o mês seguinte
export function maisUmMes(t){const d=new Date(t),dia=d.getUTCDate();d.setUTCMonth(d.getUTCMonth()+1);if(d.getUTCDate()!==dia)d.setUTCDate(0);return d.getTime()}

const barrado=d=>!!d&&d.message==='local_rate_limited';
function mercadoPago(env){
  // Pix e cartão podem ter chaves separadas: o Mercado Pago só testa assinatura com as chaves de um vendedor de teste
  return async(metodo,cam,corpo,chave,extra)=>{
    // MP_PIX_REAL: no site de testes, um Pix de verdade para conferir, com a mesma chave de produção do cartão
    const token=segredo(cam.startsWith('/v1/orders')&&!env.MP_PIX_REAL?env.MP_TOKEN:env.MP_TOKEN_CARTAO||env.MP_TOKEN);
    let r,d;
    for(let vez=0;;vez++){
      r=await fetch('https://api.mercadopago.com'+cam,{method:metodo,signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+token,...(corpo&&{'Content-Type':'application/json'}),...(chave&&{'X-Idempotency-Key':chave}),...extra},body:corpo&&JSON.stringify(corpo)});
      d=await r.json().catch(()=>null);
      // às vezes ele pede para esperar (429). Consulta pode repetir sem risco. Pedido que cobra só repete quando foi barrado
      // na entrada (local_rate_limited, nada foi feito) e leva a mesma chave, que impede cobrar duas vezes
      if(r.status!==429||vez===4||!(metodo==='GET'||chave&&barrado(d)))break;
      await new Promise(ok=>setTimeout(ok,(env.MP_ESPERA??700)*(vez+1)));
    }
    if(!r.ok){const e=new Error('mercado pago '+r.status+' '+metodo+' '+cam.split('?')[0]+' '+String(d&&(d.message||d.errors?.[0]?.code)||'').slice(0,200));e.mp=r.status;e.barrado=r.status===429&&barrado(d);throw e}
    return d||{};
  };
}

export function assinaturas(env,{rest,chave}){
  const mp=mercadoPago(env),corpo=o=>JSON.stringify(o);
  const linhas=async q=>(await rest('assinaturas?'+q)).json();
  const rpc=async(f,o)=>(await rest('rpc/'+f,{method:'POST',body:corpo(o)}));
  const registrar=async(a,st,fim,prox,pago)=>{const r=await rpc('registrar_assinatura',{qual:a.id,st,fim:fim?new Date(fim).toISOString():null,prox:prox||null,pago:!!pago});if(r.status===409)throw new Conflito()};
  const preco=async id=>(await rpc('preco_assinatura',{quem:id||null})).json();
  const precoDolar=async()=>env.STRIPE_CHAVE?{dolar:+await(await rpc('preco_exterior',{})).json()}:{};

  // as cobranças de uma assinatura: o Mercado Pago recusa pedidos de mais de 15 por vez
  async function faturas(externo){
    const l=[];
    for(let i=0;i<20;i++){const f=await mp('GET','/authorized_payments/search?limit=15&offset='+i*15+'&preapproval_id='+encodeURIComponent(externo)),r=f.results||[];l.push(...r);if(r.length<15)break}
    return l.filter(x=>x.preapproval_id===externo&&x.payment&&x.payment.status==='approved');
  }
  async function cancelarNoMP(externo){
    // a documentação escreve "canceled" e o SDK oficial, "cancelled"
    try{return await mp('PUT','/preapproval/'+externo,{status:'cancelled'})}
    catch(e){if(e.mp!==400)throw e;return mp('PUT','/preapproval/'+externo,{status:'canceled'})}
  }
  async function conferirCartao(a){
    const p=await mp('GET','/preapproval/'+encodeURIComponent(a.externo));
    if(p.external_reference!==a.id)throw new Error('assinatura trocada '+a.id);
    // conta apagada: não cobrar mais
    if(!a.user_id&&!/^cancel/.test(p.status)){await cancelarNoMP(a.externo);return registrar(a,'cancelada',a.pago_ate)}
    const pagas=(await faturas(a.externo)).filter(x=>+x.transaction_amount>=+a.valor).sort((x,y)=>Date.parse(y.debit_date)-Date.parse(x.debit_date));
    let ultima=null;
    // a fatura não diz se o dinheiro foi devolvido depois: quem diz é o pagamento
    for(const x of pagas.slice(0,3))if((await mp('GET','/v1/payments/'+encodeURIComponent(x.payment.id))).status==='approved'){ultima=Date.parse(x.debit_date);break}
    if(p.status==='authorized'){
      const fim=ultima?maisUmMes(ultima)+TOLERANCIA:pagas.length?null:Date.parse(a.criada_em)+PROVISORIO;
      try{await registrar(a,'ativa',fim,p.next_payment_date,ultima)}
      catch(e){if(!(e instanceof Conflito))throw e;await cancelarNoMP(a.externo);await registrar(a,'cancelada',null)} // já existe outro cartão ativo
    }
    else if(p.status==='pending'){
      // abriu a página do Mercado Pago e nunca terminou: depois de 3 dias o pedido morre
      if(Date.now()-Date.parse(a.criada_em)>3*DIA){await cancelarNoMP(a.externo);await registrar(a,'recusada')}else await registrar(a,'pendente',null);
    }
    else await registrar(a,ultima||a.status==='ativa'?'cancelada':'recusada',ultima?maisUmMes(ultima):null,null,ultima);
  }
  async function conferirPix(a){
    const o=await mp('GET','/v1/orders/'+encodeURIComponent(a.externo));
    if(o.external_reference!==a.id)throw new Error('pagamento trocado '+a.id);
    const pago=o.status==='processed'&&o.status_detail==='accredited'&&+o.total_amount>=+a.valor;
    await registrar(a,pago?'paga':/^(refunded|charged_back)$/.test(o.status)?'estornada':/^(canceled|cancelled|failed|expired)$/.test(o.status)?'vencida':'pendente',null,null,pago);
    return o;
  }
  const ligar=(a,externo)=>rest('assinaturas?id=eq.'+a.id,{method:'PATCH',body:corpo({externo})});
  const us=stripe(env,{ligar,registrar}),daStripe=a=>a.provedor==='stripe';
  const conferir=a=>daStripe(a)?us.conferir(a):a.forma==='pix'?conferirPix(a):conferirCartao(a);

  // desistir em até 7 dias depois de assinar: devolve tudo e encerra na hora
  const desistivel=l=>l.find(a=>a.externo&&a.pago_ate&&(a.forma==='pix'?a.status==='paga':['ativa','cancelada'].includes(a.status))&&Date.now()-Date.parse(a.criada_em)<ARREPENDIMENTO);
  async function devolver(a){
    if(daStripe(a))try{return await us.devolver(a)}catch(e){console.error('devolver',a.id,e.message);throw new Erro('devolucao',502)}
    // só no site de testes: a conta de mentira recusa a devolução do cartão com 401; aqui se descobre se um destes avisos de teste resolve
    const jeitos=[undefined,...(env.MP_MODO==='teste'&&a.forma==='cartao'?[{'x-test-scope':'sandbox'},{'X-scope':'stage'},{'X-Test-Token':'true'}]:[])];
    const pedir=async(cam,chave)=>{try{
      for(const[i,x]of jeitos.entries())try{await mp('POST',cam,{},i?chave+'-'+i:chave,x);if(i)console.log('devolver: passou com',JSON.stringify(x));break}
        catch(e){if(![401,404].includes(e.mp)||i===jeitos.length-1)throw e;console.log('devolver: jeito',i,e.message)}
    }catch(e){if(e.mp===409)return;console.error('devolver',a.id,e.message);throw new Erro('devolucao',502)}};
    if(a.forma==='pix')await pedir('/v1/orders/'+encodeURIComponent(a.externo)+'/refund',a.id+'-devolve');
    else{
      const pagas=await faturas(a.externo);
      if(!pagas.length&&a.status==='ativa')throw new Erro('confirmando'); // a primeira cobrança ainda vai cair: devolver só depois dela
      const p=await mp('GET','/preapproval/'+encodeURIComponent(a.externo));if(!/^cancel/.test(p.status))await cancelarNoMP(a.externo);
      for(const x of pagas)if((await mp('GET','/v1/payments/'+encodeURIComponent(x.payment.id))).status==='approved')await pedir('/v1/payments/'+encodeURIComponent(x.payment.id)+'/refunds',a.id+'-devolve-'+x.payment.id);
    }
    await conferir(a);
  }

  // só durante a compra real de conferência (MP_SO): escreve no registro o código exato de cada recusa, sem dado do cartão
  async function motivos(){
    const eu=await mp('GET','/users/me');
    console.log('vendedor',JSON.stringify({desde:eu.registration_date,tipo:eu.user_type,tags:eu.tags,status:{...eu.status,confirmed_email:undefined},nivel:eu.seller_reputation?.level_id}));
    for(const a of await linhas('forma=eq.cartao&status=eq.recusada&order=criada_em.desc&limit=2')){
      const r=(await mp('GET','/v1/payments/search?external_reference='+a.id)).results||[];
      console.log('motivo',a.criada_em,JSON.stringify(r.map(p=>({id:p.id,st:p.status,det:p.status_detail,meio:p.payment_method_id,banco:p.issuer_id,op:p.operation_type,real:p.live_mode,modo:p.processing_mode,nome:p.statement_descriptor,ponto:p.point_of_interaction?.type,dados:p.point_of_interaction?.transaction_data?.subscription_sequence}))));
    }
  }
  async function escolhida(u,lista=env.MP_SO){for(const so of lista.split(','))if(await umaEscolhida(u,so.trim()))return true;return false}
  async function umaEscolhida(u,so){
    if(!so.startsWith('@'))return u.id===so;
    const c=(await (await rest('contas?select=apelido_chave&user_id=eq.'+u.id)).json())[0];
    console.log('conta escolhida',await (await rest('contas?select=criada_em&apelido_chave=eq.'+encodeURIComponent(so.slice(1)))).text());
    return !!c&&c.apelido_chave===so.slice(1);
  }
  async function usuario(req){
    const t=req.headers.get('authorization')||'';if(!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(t))throw new Erro('sem_login',401);
    const r=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:chave,Authorization:t}});
    if(r.status>=500)throw new Error('login '+r.status);
    const u=r.ok&&await r.json();if(!u||!UUID.test(u.id||''))throw new Erro('sem_login',401);return u;
  }
  const moeda=a=>daStripe(a)?{moeda:'USD'}:{};
  async function estado(u){
    const l=await linhas('user_id=eq.'+u.id+'&order=criada_em.desc&limit=30'),p={...await preco(u.id),...await precoDolar()};
    const pagas=l.filter(a=>['ativa','cancelada','paga'].includes(a.status)&&a.pago_ate),ate=Math.max(0,...pagas.map(a=>Date.parse(a.pago_ate)));
    const cartao=l.find(a=>a.forma==='cartao'&&['ativa','pendente'].includes(a.status));
    // mês pago por Pix acabando, ou acabado há menos de 7 dias: o site oferece renovar. "garante": até quando renovar mantém o preço de Primeiro Guardião
    const u1=pagas.find(a=>Date.parse(a.pago_ate)===ate),renovar=!cartao&&u1?.forma==='pix'&&ate<Date.now()+10*DIA&&ate>Date.now()-7*DIA
      ?{ate:new Date(ate).toISOString(),valor:p.valor,garante:p.fundador&&+u1.valor===p.valor?new Date(ate+7*DIA).toISOString():null}:null;
    return{l,cartao,ate,ver:{...p,renovar,ate:ate>Date.now()?new Date(ate).toISOString():null,cartao:cartao?{status:cartao.status,proxima:cartao.proxima,valor:+cartao.valor,...moeda(cartao),pagina:cartao.status==='pendente'&&!!cartao.externo}:null,desistir:desistivel(l)?{valor:+desistivel(l).valor,...moeda(desistivel(l))}:null}};
  }
  async function nova(u,e,forma,mais){
    const onde=mais?.provedor||'mercadopago'; // o limite por dia é de cada provedor: recusas no Mercado Pago não fecham a Stripe
    if(e.l.filter(a=>a.provedor===onde&&Date.now()-Date.parse(a.criada_em)<DIA).length>=TENTATIVAS)throw new Erro('muitas_tentativas',429);
    const r=await rest('assinaturas',{method:'POST',headers:{Prefer:'return=representation'},body:corpo({user_id:u.id,forma,valor:e.ver.valor,...mais})});
    if(r.status===409)throw new Erro('ja_assina');return(await r.json())[0];
  }
  const email=(u,forma)=>segredo(forma==='cartao'&&env.MP_EMAIL_TESTE_CARTAO||env.MP_EMAIL_TESTE)||u.email;
  const verPix=(a,o)=>{const m=o.transactions?.payments?.[0]?.payment_method;if(!m?.qr_code)throw new Error('pix sem código '+a.id);return{id:a.id,valor:+a.valor,codigo:m.qr_code,vence:new Date(Date.parse(a.criada_em)+36e5).toISOString()}};

  return{
    async atender(req){
      if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
      if(req.method!=='POST')return json({erro:'pedido_invalido'},405);
      try{
        let d;try{d=JSON.parse(await req.text())}catch{}if(!d||typeof d!=='object')throw new Erro('pedido_invalido');
        // só durante a conferência no site de testes (MP_SO): diz se o cadastro da empresa ainda tem pendência, sem nenhum dado dela
        if(d.acao==='cadastro'&&env.MP_SO){const s=(await mp('GET','/users/me')).status||{};return json({pendencias:[...new Set(Object.values(s).flatMap(x=>x&&x.codes||[]))]})}
        if(d.acao==='preco')return json({...await preco(),...await precoDolar()});
        if(!(d.acao==='dolar'?env.STRIPE_CHAVE:['estado','cancelar','desistir'].includes(d.acao)?env.MP_TOKEN||env.STRIPE_CHAVE:env.MP_TOKEN))throw new Erro('desligado',503);
        const u=await usuario(req);let e=await estado(u);
        if(d.acao==='estado'){
          // o aviso pode atrasar: quem está com a tela aberta confere na hora
          if(env.MP_SO)await motivos().catch(x=>console.error('motivos',x.message));
          const a=e.l.filter(x=>x.externo&&x.status==='pendente').slice(0,2);
          if(a.length){for(const x of a)await conferir(x).catch(x=>console.error(x));e=await estado(u)}
          return json(e.ver);
        }
        // MP_SO: durante a compra real de conferência, só esta conta (número ou "@apelido") consegue pagar
        if(env.MP_SO&&['pix','cartao','pagina'].includes(d.acao)&&!await escolhida(u))throw new Erro('desligado',503);
        if(d.acao==='pix'){
          if(e.cartao)throw new Erro('ja_assina');
          if(e.ate>Date.now()+10*DIA)throw new Erro('ja_pago');
          const aberto=e.l.find(a=>a.forma==='pix'&&a.status==='pendente'&&a.externo&&+a.valor===e.ver.valor&&Date.now()-Date.parse(a.criada_em)<30*6e4);
          if(aberto){const o=await conferirPix(aberto);if(o.status==='action_required')return json({pix:verPix(aberto,o)});if(o.status==='processed')return json((await estado(u)).ver)}
          const a=await nova(u,e,'pix'),v=(+a.valor).toFixed(2);
          const o=await mp('POST','/v1/orders',{type:'online',processing_mode:'automatic',external_reference:a.id,total_amount:v,payer:{email:email(u),...(env.MP_MODO==='teste'&&{first_name:'APRO'})},transactions:{payments:[{amount:v,payment_method:{id:'pix',type:'bank_transfer'},expiration_time:'PT1H'}]}},a.id);
          await ligar(a,o.id);return json({pix:verPix(a,o)});
        }
        if(d.acao==='cartao'){
          if(typeof d.token!=='string'||!/^[\w-]{20,80}$/.test(d.token))throw new Erro('pedido_invalido');
          if(e.cartao)throw new Erro('ja_assina');
          if(e.ate>Date.now()+3*DIA)throw new Erro('ja_pago');
          // o número do aparelho, criado pelo próprio Mercado Pago, e o e-mail digitado no formulário ajudam a não recusar cartão bom
          const ap=typeof d.aparelho==='string'&&/^[!-~]{8,600}$/.test(d.aparelho)?{'X-Meli-Session-Id':d.aparelho,'X-Device-Session-Id':d.aparelho}:{};
          const pagador=!env.MP_EMAIL_TESTE_CARTAO&&typeof d.email==='string'&&d.email.length<=120&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)?d.email:email(u,'cartao');
          const a=await nova(u,e,'cartao');let p;
          try{p=await mp('POST','/preapproval',{reason:'Assinatura Wako Chess',external_reference:a.id,payer_email:pagador,card_token_id:d.token,auto_recurring:{frequency:1,frequency_type:'months',transaction_amount:+a.valor,currency_id:'BRL'},back_url:'https://wakochess.com.br/assinar/',status:'authorized'},a.id,ap)}
          catch(x){
            if(x.barrado){console.error(x.message);await registrar(a,'recusada');throw new Erro('ocupado',503)} // nada foi feito lá: pode tentar de novo
            if(x.mp>=400&&x.mp<500&&x.mp!==408&&x.mp!==429){console.error(x.message);await registrar(a,'recusada');throw new Erro('cartao_recusado')}
            throw x; // sem resposta: fica pendente, e o aviso ou a rotina resolvem
          }
          await ligar(a,p.id);await conferirCartao({...a,externo:p.id});return json((await estado(u)).ver);
        }
        // segundo caminho: a pessoa põe o cartão na página do próprio Mercado Pago, útil quando ele recusa o cartão aqui
        if(d.acao==='pagina'){
          const ir=p=>{if(!PAGINA.test(p.init_point||''))throw new Error('sem página');return json({ir:p.init_point})};
          if(e.cartao){
            if(!e.ver.cartao.pagina||daStripe(e.cartao))throw new Erro('ja_assina');
            const p=await mp('GET','/preapproval/'+encodeURIComponent(e.cartao.externo));if(p.status==='pending')return ir(p);
            await conferirCartao(e.cartao);return json((await estado(u)).ver);
          }
          if(e.ate>Date.now()+3*DIA)throw new Erro('ja_pago');
          const a=await nova(u,e,'cartao');let p;
          try{p=await mp('POST','/preapproval',{reason:'Assinatura Wako Chess',external_reference:a.id,payer_email:email(u,'cartao'),auto_recurring:{frequency:1,frequency_type:'months',transaction_amount:+a.valor,currency_id:'BRL'},back_url:(env.SITE||'https://wakochess.com.br')+'/assinar/',status:'pending'},a.id)}
          catch(x){await registrar(a,'recusada');throw x} // sem a página aberta, ninguém paga: pode tentar de novo
          await ligar(a,p.id);return ir(p);
        }
        // em dólar, na página da Stripe. STRIPE_SO: o mesmo que MP_SO, para a compra real de conferência
        if(d.acao==='dolar'){
          if(env.STRIPE_SO&&!await escolhida(u,env.STRIPE_SO))throw new Erro('desligado',503);
          if(e.cartao){
            const url=daStripe(e.cartao)&&e.cartao.externo&&await us.continuar(e.cartao);if(url)return json({ir:url});
            throw new Erro('ja_assina');
          }
          if(e.ate>Date.now()+3*DIA)throw new Erro('ja_pago');
          const a=await nova(u,e,'cartao',{provedor:'stripe',valor:e.ver.dolar});
          try{return json({ir:await us.abrir(a,u.email)})}catch(x){await registrar(a,'recusada');throw x} // sem a página aberta, ninguém paga
        }
        if(d.acao==='cancelar'){
          const a=e.cartao;if(!a)throw new Erro('nao_assina');if(!a.externo)throw new Erro('confirmando');
          if(daStripe(a)){await us.cancelar(a);return json((await estado(u)).ver)}
          const p=await mp('GET','/preapproval/'+encodeURIComponent(a.externo));
          if(!/^cancel/.test(p.status))await cancelarNoMP(a.externo);
          await conferirCartao(a);const f=await estado(u);if(f.cartao)throw new Error('não cancelou '+a.id);
          return json(f.ver);
        }
        if(d.acao==='desistir'){
          const a=desistivel(e.l);if(!a)throw new Erro('fora_do_prazo');
          await devolver(a);return json({...(await estado(u)).ver,devolvido:+a.valor});
        }
        throw new Erro('pedido_invalido');
      }catch(x){if(x instanceof Erro)return json({erro:x.cod},x.status);console.error(x.message,x);return json({erro:'falha'},500)}
    },

    // aviso do Mercado Pago: só diz "olhe este número". Sem a assinatura secreta certa, é recusado.
    async aviso(req){
      if(!env.MP_TOKEN||!env.MP_WEBHOOK)return json({erro:'desligado'},503);
      const u=new URL(req.url),id=u.searchParams.get('data.id')||'',x=req.headers.get('x-signature')||'',rid=req.headers.get('x-request-id');
      const v=Object.fromEntries(x.split(',').map(p=>p.split('=').map(s=>s.trim())));
      if(!/^[\w-]{1,80}$/.test(id)||!/^[0-9a-f]{64}$/.test(v.v1||'')||!v.ts)return json({erro:'assinatura'},401);
      const dado=Uint8Array.from(v.v1.match(/../g),h=>parseInt(h,16));let ok=false;
      for(const s of [env.MP_WEBHOOK,env.MP_WEBHOOK_CARTAO].filter(Boolean)){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(segredo(s)),{name:'HMAC',hash:'SHA-256'},false,['verify']);
      for(const i of new Set([id,id.toLowerCase()]))ok=ok||await crypto.subtle.verify('HMAC',k,dado,new TextEncoder().encode('id:'+i+';'+(rid?'request-id:'+rid+';':'')+'ts:'+v.ts+';'))}
      if(!ok)return json({erro:'assinatura'},401);
      let d={};try{d=JSON.parse(await req.text())||{}}catch{}
      const tipo=d.type||u.searchParams.get('type');
      try{
        let externo=null,ref=null;
        if(tipo==='order'){externo=id.toUpperCase();ref=(await mp('GET','/v1/orders/'+externo)).external_reference}
        else if(tipo==='subscription_preapproval'){externo=id;ref=(await mp('GET','/preapproval/'+id)).external_reference}
        else if(tipo==='subscription_authorized_payment'){externo=(await mp('GET','/authorized_payments/'+id)).preapproval_id;ref=externo&&(await mp('GET','/preapproval/'+externo)).external_reference}
        else if(tipo==='payment'){ // devolução ou contestação de uma mensalidade do cartão
          const f=(await mp('GET','/authorized_payments/search?payment_id='+id)).results?.[0];externo=f&&f.preapproval_id;ref=externo&&(await mp('GET','/preapproval/'+externo)).external_reference}
        if(!externo||!UUID.test(ref||''))return json({ok:true});
        const[a]=await linhas('id=eq.'+ref);if(!a)return json({ok:true});
        if(!a.externo){await ligar(a,externo);a.externo=externo}
        if(a.externo===externo)await conferir(a);
        return json({ok:true});
      }catch(e){if(e.mp===404)return json({ok:true});console.error(e.message,e);return json({erro:'falha'},500)} // com erro, o Mercado Pago manda de novo
    },

    // aviso da Stripe: também só diz "olhe esta assinatura"
    async avisoStripe(req){
      if(!env.STRIPE_CHAVE||!env.STRIPE_WEBHOOK)return json({erro:'desligado'},503);
      try{
        const id=await us.aviso(req);if(id===null)return json({erro:'assinatura'},401);
        const a=UUID.test(id)&&(await linhas('id=eq.'+id))[0];
        if(a&&a.externo&&daStripe(a))await conferir(a);
        return json({ok:true});
      }catch(e){console.error(e.message,e);return json({erro:'falha'},500)} // com erro, a Stripe manda de novo
    },

    // de tempos em tempos: avisos perdidos, cartões vencendo e cartões de contas apagadas
    async rotina(){
      if(!env.MP_TOKEN&&!env.STRIPE_CHAVE)return;
      const h=t=>new Date(Date.now()+t).toISOString();
      const l=await linhas('or=(and(status.eq.pendente,criada_em.lt.'+h(-10*6e4)+'),and(status.eq.ativa,pago_ate.lt.'+h(TOLERANCIA)+'),and(status.eq.ativa,pago_ate.is.null),and(forma.eq.cartao,user_id.is.null,status.in.(pendente,ativa)))&order=conferida_em&limit=6');
      for(const a of l)try{
        if(a.externo)await conferir(a);
        else if(Date.now()-Date.parse(a.criada_em)>36e5)await registrar(a,a.forma==='pix'?'vencida':'recusada'); // o provedor nunca respondeu
      }catch(e){console.error('rotina',a.id,e.message);await rest('assinaturas?id=eq.'+a.id,{method:'PATCH',body:corpo({conferida_em:h(0)})}).catch(()=>{})}
    }
  };
}
