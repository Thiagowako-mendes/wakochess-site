// Assinatura em dólar, para quem mora fora do Brasil, com a Stripe. A pessoa paga na página da própria Stripe (Checkout).
// Como em assinar.js, nada que vem do navegador ou do aviso é prova de pagamento: o servidor sempre pergunta à Stripe.
import{maisUmMes,TOLERANCIA,DIA,segredo,Conflito}from'./assinar.js';
const PAGINA=/^https:\/\/checkout\.stripe\.com\//,VERSAO='2026-12-16.endive',ATRASO=300; // avisos com mais de 5 minutos são recusados

// {a:{b:1}} vira a[b]=1, o formato que a Stripe recebe
const campos=(o,pre='')=>Object.entries(o).flatMap(([k,v])=>{const n=pre?pre+'['+k+']':k;return v!==null&&typeof v==='object'?campos(v,n):[[n,String(v)]]});

export function stripe(env,{ligar,registrar}){
  async function st(metodo,cam,corpo,chave){
    const r=await fetch('https://api.stripe.com/v1'+cam,{method:metodo,signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+segredo(env.STRIPE_CHAVE),'Stripe-Version':VERSAO,...(corpo&&{'Content-Type':'application/x-www-form-urlencoded'}),...(chave&&{'Idempotency-Key':chave})},body:corpo&&new URLSearchParams(campos(corpo)).toString()});
    const d=await r.json().catch(()=>null);
    if(!r.ok){const e=new Error('stripe '+r.status+' '+metodo+' '+cam.split('?')[0]+' '+[d?.error?.code||d?.error?.type,d?.error?.param].filter(Boolean).join(' ').slice(0,100));e.st=r.status;e.cod=d?.error?.code;throw e}
    return d||{};
  }
  const sessao=id=>'/checkout/sessions/'+encodeURIComponent(id),contrato=id=>'/subscriptions/'+encodeURIComponent(id);
  const aberta=a=>a.externo.startsWith('cs_');
  async function encerrar(id){try{await st('DELETE',contrato(id))}catch(e){if((await st('GET',contrato(id))).status!=='canceled')throw e}}
  // cada assinatura tem um cliente só dela na Stripe: as cobranças do cliente são as mensalidades
  const cobrancas=async(a,s)=>(await st('GET','/charges?limit=20&customer='+encodeURIComponent(s.customer))).data||[];
  const boa=a=>c=>c.paid&&c.status==='succeeded'&&!c.refunded&&!c.disputed&&c.currency==='usd'&&c.amount>=Math.round(a.valor*100);
  async function devolverTudo(a,s){for(const c of(await cobrancas(a,s)).filter(boa(a)))try{await st('POST','/refunds',{charge:c.id},a.id+'-devolve-'+c.id)}catch(e){if(e.cod!=='charge_already_refunded')throw e}}

  async function conferir(a){
    if(aberta(a)){
      const s=await st('GET',sessao(a.externo));if(s.client_reference_id!==a.id)throw new Error('sessão trocada '+a.id);
      if(s.status==='open'&&!a.user_id){await st('POST',sessao(a.externo)+'/expire');return registrar(a,'recusada')}
      if(s.status!=='complete')return registrar(a,s.status==='open'?'pendente':'recusada');
      await ligar(a,s.subscription);a.externo=s.subscription;
    }
    const s=await st('GET',contrato(a.externo));if(s.metadata?.wako!==a.id)throw new Error('assinatura trocada '+a.id);
    if(!a.user_id&&!/^(canceled|incomplete_expired)$/.test(s.status)){await encerrar(a.externo);return registrar(a,'cancelada',a.pago_ate)} // conta apagada: não cobrar mais
    const l=await cobrancas(a,s),ultima=Math.max(0,...l.filter(boa(a)).map(c=>c.created*1000));
    if(/^(active|past_due)$/.test(s.status)){
      const prox=s.items?.data?.[0]?.current_period_end;
      try{await registrar(a,'ativa',ultima?maisUmMes(ultima)+TOLERANCIA:null,s.status==='active'&&prox?new Date(prox*1000).toISOString():null,ultima)}
      catch(e){if(!(e instanceof Conflito))throw e;await encerrar(a.externo);await devolverTudo(a,s);await registrar(a,'cancelada')} // já existe outro cartão ativo
    }
    else if(s.status==='incomplete')await registrar(a,'pendente');
    else{
      if(/^(unpaid|paused)$/.test(s.status))await encerrar(a.externo);
      await registrar(a,ultima||a.status==='ativa'?'cancelada':'recusada',ultima?maisUmMes(ultima):null,null,ultima);
    }
  }
  const ir=s=>{if(!PAGINA.test(s.url||''))throw new Error('sem página');return s.url};

  return{
    conferir,
    // endereço da página de pagamento
    async abrir(a,email){
      const volta=(env.SITE||'https://wakochess.com.br')+'/en/assinar/';
      const s=await st('POST','/checkout/sessions',{mode:'subscription',client_reference_id:a.id,customer_email:email,locale:'en',allowed_payment_method_types:['card'],adaptive_pricing:{enabled:false},
        line_items:[{quantity:1,price_data:{currency:'usd',unit_amount:Math.round(a.valor*100),recurring:{interval:'month'},product_data:{name:'Wako Chess subscription'}}}],
        subscription_data:{metadata:{wako:a.id}},expires_at:Math.floor(Date.parse(a.criada_em)/1000)+3600,success_url:volta+'?paid=1',cancel_url:volta},a.id);
      await ligar(a,s.id);return ir(s);
    },
    // a página que já estava aberta; null se ela venceu ou se já foi paga
    async continuar(a){if(!aberta(a))return null;const s=await st('GET',sessao(a.externo));return s.status==='open'?ir(s):null},
    async cancelar(a){
      if(aberta(a)){try{await st('POST',sessao(a.externo)+'/expire')}catch(e){if(e.st!==400)throw e}} // 400: acabou de pagar ou já venceu
      else await encerrar(a.externo);
      await conferir(a);
    },
    async devolver(a){const s=await st('GET',contrato(a.externo));if(s.status!=='canceled')await encerrar(a.externo);await devolverTudo(a,s);await conferir(a)},

    // confere a assinatura secreta do aviso e diz de qual linha ele fala. null: aviso falso. '': não é sobre uma assinatura nossa
    async aviso(req){
      const txt=await req.text(),h=(req.headers.get('stripe-signature')||'').split(',').map(p=>p.trim().split('=')),t=h.find(x=>x[0]==='t')?.[1];
      if(!/^\d{1,12}$/.test(t||'')||Math.abs(Date.now()/1000-t)>ATRASO)return null;
      const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(segredo(env.STRIPE_WEBHOOK)),{name:'HMAC',hash:'SHA-256'},false,['verify']);let ok=false;
      for(const[n,v]of h)if(n==='v1'&&/^[0-9a-f]{64}$/.test(v||''))ok=ok||await crypto.subtle.verify('HMAC',k,Uint8Array.from(v.match(/../g),x=>parseInt(x,16)),new TextEncoder().encode(t+'.'+txt));
      if(!ok)return null;
      let o;try{o=JSON.parse(txt).data.object}catch{return''}
      if(o.object==='checkout.session')return o.client_reference_id||'';
      if(o.object==='subscription')return o.metadata?.wako||'';
      // mensalidade, devolução ou contestação: chega pelo cliente
      const cliente=o.customer||o.object==='dispute'&&(await st('GET','/charges/'+encodeURIComponent(o.charge))).customer;
      if(typeof cliente!=='string')return'';
      return(await st('GET','/subscriptions?status=all&limit=5&customer='+encodeURIComponent(cliente))).data?.find(s=>s.metadata?.wako)?.metadata.wako||'';
    }
  };
}
