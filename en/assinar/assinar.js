// Página da assinatura em dólar (Stripe). Só desenha a tela: preço, cobrança e acesso são decididos no servidor (cloudflare/online/stripe.js).
// Fica sem preço nem botões enquanto jogar/online/config.js não tiver "assinar" e "dolar".
{
const CFG=window.WAKO_ONLINE||{},C=window.WakoConta,cx=document.getElementById('as');
if(CFG.assinar&&CFG.dolar&&C&&C.ativo){
  for(const[id,liga]of[['asVoto',CFG.votacao],['asOficina',CFG.oficina],['asCenarios',CFG.cenarios],['asProva',CFG.cenarios],['asPontos',CFG.cenarios]])document.getElementById(id).hidden=!liga;
  const{el,botao}=C,jogar='../../jogar/index.html?lang=en';document.querySelector('header .wk-b').before(C.botaoTopo());
  const ERROS={rede:'No connection to the server. Check your internet and try again.',desligado:'Payments are not available yet. Please try again later.',sem_login:'Please sign in again to continue.',
    ja_assina:'You already have a subscription.',ja_pago:'Your month is already paid. Come back closer to the end date.',nao_assina:'There is no subscription to cancel.',fora_do_prazo:'The 7-day refund period is over. You can still cancel to stop future charges.',
    devolucao:'The refund did not go through. Write to wakochess@gmail.com and we will fix it.',confirmando:'We are still confirming with Stripe. Wait a few minutes and open this page again.',
    muitas_tentativas:'Too many attempts today. Please try again tomorrow.',muitos_pedidos:'Too many attempts. Please wait a minute.',falha:'We could not confirm that. Wait a few minutes and open this page again before you retry.'};
  const grana=(v,m)=>m==='USD'?'US$'+v.toFixed(2):'R$'+v.toFixed(2),data=t=>new Date(t).toLocaleDateString('en-US',{day:'numeric',month:'long',year:'numeric'});
  const erro=el('p',{className:'wk-erro',role:'alert',hidden:true}),mostra=c=>{erro.hidden=!c;erro.textContent=c?ERROS[c]||ERROS.falha:'';if(c&&!erro.isConnected)cx.append(erro)};
  async function pedir(acao){
    const h={'Content-Type':'application/json'};let r;
    if(acao!=='preco')try{h.Authorization='Bearer '+await C.token()}catch(e){throw e.cod==='sem_login'?'sem_login':'rede'}
    try{r=await fetch(CFG.assinar,{method:'POST',headers:h,body:JSON.stringify({acao})})}catch(e){throw'rede'}
    const o=await r.json().catch(()=>({erro:'falha'}));if(!r.ok)throw o.erro||'falha';return o;
  }
  let espera=0,vez=0,voltou=new URLSearchParams(location.search).has('paid')?8:0;if(voltou)history.replaceState(null,'',location.pathname);
  const p=t=>el('p',{textContent:t}),h2=t=>el('h2',{textContent:t}),botoes=(...b)=>el('div',{className:'as-botoes'},...b);
  const limpa=(...f)=>{clearTimeout(espera);mostra();cx.replaceChildren(...f.filter(Boolean),erro)};
  const tenta=f=>async e=>{const b=e&&e.currentTarget;mostra();if(b)b.disabled=true;try{await f()}catch(x){mostra(typeof x==='string'?x:'falha')}finally{if(b)b.disabled=false}};
  const preco=v=>el('p',{className:'as-preco'},grana(v,'USD'),el('small',{textContent:' per month'}));
  const pagina=async()=>{const r=await pedir('dolar');location.href=r.ir};
  async function abrir(){
    const n=++vez;
    try{
      if(!C.logado){const r=await pedir('preco');if(n!==vez)return;if(!r.dolar)throw'desligado';return limpa(preco(r.dolar),p('Your subscription is tied to your Wako Chess account, so it works on your phone and computer.'),botao('Sign in to subscribe',()=>C.abrir(abrir)))}
      const e=await pedir('estado');if(n===vez)tela(e);
    }catch(x){if(n===vez){limpa(botao('Try again',abrir,'claro'));mostra(x)}}
  }
  function tela(e){
    document.getElementById('asGratis').hidden=!!(e.ate||e.cartao);if(e.ate||e.cartao)dispatchEvent(new Event('wako-assinatura'));
    const c=e.cartao;
    // assinatura em reais: quem cuida é a outra página
    if(c&&c.moeda!=='USD')return limpa(h2('You already have a subscription'),p('It is paid in Brazilian reais. Manage it on the page in Portuguese.'),botoes(el('a',{className:'wk-b',href:'../../assinar/index.html?lang=pt',textContent:'Manage subscription'})));
    if(c&&c.status==='pendente'){
      // acabou de voltar da página da Stripe: espera um pouco antes de oferecer o pagamento de novo
      if(voltou>0){voltou--;limpa(h2('Confirming your payment'),p('This usually takes a few seconds.'));espera=setTimeout(abrir,3000);return}
      return limpa(h2('Finish your payment'),p('Your subscription starts once you confirm your card on the Stripe page.'),botoes(botao('Continue to payment',tenta(pagina)),botao('I already paid, refresh',abrir,'claro'),botao('Cancel this request',tenta(async()=>tela(await pedir('cancelar'))),'claro')));
    }
    if(c)return limpa(h2('Your subscription is active'),p((c.proxima?'Next charge on '+data(c.proxima)+': ':'Monthly charge: ')+grana(c.valor,'USD')+'.'),c.proxima?null:p('We could not charge your card for the latest month. Please check it with your bank.'),
      botoes(el('a',{className:'wk-b',href:jogar,textContent:'Play'}),botao('Cancel subscription',()=>cancelar(e),'claro')),desiste(e));
    const falta=e.ate?Math.ceil((Date.parse(e.ate)-Date.now())/864e5):0,topo=e.ate?[h2('Your extras are active'),p('They are paid until '+data(e.ate)+' and will not renew.')]:[];
    if(falta>3||!e.dolar)return limpa(...topo,e.ate?el('a',{className:'wk-b',href:jogar,textContent:'Play'}):p('Payments are not available yet. Please try again later.'),desiste(e));
    limpa(...topo,preco(e.dolar),p('Charged today and then every month until you cancel. Cancel anytime on this page.'),botoes(botao('Subscribe with card',tenta(pagina))),
      el('p',{className:'as-termos'},el('span',{textContent:'By subscribing, you accept the '}),el('a',{href:'../../termos/index.html',target:'_blank',textContent:'terms of use (in Portuguese)'}),el('span',{textContent:'.'})),desiste(e));
  }
  // devolução nos 7 dias depois de assinar; a de reais fica na outra página
  const desiste=e=>e.desistir&&e.desistir.moeda==='USD'?el('p',{className:'as-termos'},el('button',{type:'button',className:'as-link',textContent:'Cancel and get '+grana(e.desistir.valor,'USD')+' back',onclick:()=>{
    limpa(h2('Cancel and get a refund?'),p('We refund '+grana(e.desistir.valor,'USD')+' to your card and your subscription ends now.'),
      botoes(botao('Cancel and refund',tenta(async()=>{const r=await pedir('desistir');dispatchEvent(new Event('wako-assinatura'));limpa(h2('Refund requested'),p('We asked Stripe to refund '+grana(r.devolvido,'USD')+'. Banks usually take 5 to 10 business days to show it. Your subscription has ended.'),botao('Back',abrir,'claro'))}),'perigo'),botao('Back',()=>tela(e),'claro')))}})):null;
  function cancelar(e){
    limpa(h2('Cancel your subscription?'),p('Your card will not be charged again. You keep the extras until the end of the month you already paid for.'),
      botoes(botao('Cancel subscription',tenta(async()=>tela(await pedir('cancelar'))),'perigo'),botao('Back',()=>tela(e),'claro')));
  }
  addEventListener('wako-conta',()=>{if(cx.dataset.dono!==String(C.logado)){cx.dataset.dono=String(C.logado);abrir()}});
  limpa(p(voltou?'Confirming your payment with Stripe…':'Loading…'));cx.dataset.dono=String(C.logado);abrir();
}
}
