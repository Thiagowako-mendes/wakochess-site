// Página da assinatura. Só desenha a tela: preço, cobrança e acesso são decididos no servidor (cloudflare/online/assinar.js).
// Fica sem preço nem botões enquanto jogar/online/config.js não tiver "assinar" com o endereço do servidor.
{
const CFG=window.WAKO_ONLINE||{},C=window.WakoConta,cx=document.getElementById('as');
// quem usa o jogo em inglês paga em dólar, na outra página. ?lang=pt fica aqui
let ingles=false;try{ingles=(localStorage.getItem('wako-idioma')||(/^pt\b/i.test(navigator.language||'pt')?'pt':'en'))==='en'}catch(e){}
if(CFG.dolar&&ingles&&new URLSearchParams(location.search).get('lang')!=='pt')location.replace('../en/assinar/');
if(CFG.assinar&&C&&C.ativo){
  for(const[id,liga]of[['asVoto',CFG.votacao],['asOficina',CFG.oficina],['asCenarios',CFG.cenarios],['asProva',CFG.cenarios],['asPontos',CFG.cenarios]])document.getElementById(id).hidden=!liga;
  // a oferta dos 200 primeiros só aparece enquanto o servidor der esse preço, e nunca para quem já assina
  const oferta=on=>{document.getElementById('asKicker').hidden=document.getElementById('asBrasao').hidden=!on;document.getElementById('asTitulo').textContent=on?'Os 200 primeiros pagam menos.':'Assinatura Wako Chess'};
  const{el,botao}=C;document.querySelector('header .wk-b').before(C.botaoTopo());document.querySelector('#asBrasao img').replaceWith(C.botaoBrasao());
  const ERROS={rede:'Sem conexão com o servidor. Confira sua internet e tente de novo.',desligado:'O pagamento ainda não está ligado. Tente mais tarde.',sem_login:'Entre na sua conta de novo para continuar.',
    ja_assina:'Você já tem um cartão assinando.',ja_pago:'Seu mês já está pago. Volte mais perto do vencimento para pagar o próximo.',nao_assina:'Não há cartão para cancelar.',fora_do_prazo:'O prazo de 7 dias para desistir já passou. Você ainda pode cancelar para não ser mais cobrado.',
    devolucao:'A devolução não passou agora. Escreva para wakochess@gmail.com que nós resolvemos.',
    confirmando:'Ainda estamos confirmando com o Mercado Pago. Espere alguns minutos e abra esta página de novo.',muitas_tentativas:'Foram muitas tentativas hoje. Tente de novo amanhã.',muitos_pedidos:'Foram muitas tentativas. Espere um minuto.',
    cartao_recusado:'O cartão não foi aceito e nada foi cobrado. Confira os dados, use outro cartão, pague na página do Mercado Pago ou pague com Pix.',ocupado:'O Mercado Pago está ocupado e nada foi cobrado. Espere um minuto e tente de novo.',falha:'Não deu para confirmar agora. Antes de tentar de novo, espere alguns minutos e abra esta página outra vez.'};
  const real=v=>'R$ '+v.toFixed(2).replace('.',','),data=t=>new Date(t).toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
  const erro=el('p',{className:'wk-erro',role:'alert',hidden:true}),mostra=c=>{erro.hidden=!c;erro.textContent=c?ERROS[c]||ERROS.falha:'';if(c&&!erro.isConnected)cx.append(erro)};
  async function pedir(acao,d){
    const h={'Content-Type':'application/json'};let r;
    if(acao!=='preco')try{h.Authorization='Bearer '+await C.token()}catch(e){throw e.cod==='sem_login'?'sem_login':'rede'}
    try{r=await fetch(CFG.assinar,{method:'POST',headers:h,body:JSON.stringify({acao,...d})})}catch(e){throw acao==='cartao'?'falha':'rede'}
    const o=await r.json().catch(()=>({erro:'falha'}));if(!r.ok)throw o.erro||'falha';return o;
  }
  let espera=0,brick=null,vez=0;
  // quem veio do aviso de vencimento (conta/conta.js) já cai no código do Pix, uma vez só
  let direto=new URLSearchParams(location.search).get('renovar')==='pix';
  const limpa=(...f)=>{clearTimeout(espera);if(brick){try{brick.unmount()}catch(e){}brick=null}mostra();cx.replaceChildren(...f.filter(Boolean),erro)};
  const tenta=f=>async e=>{const b=e&&e.currentTarget;mostra();if(b)b.disabled=true;try{await f()}catch(x){mostra(typeof x==='string'?x:'falha')}finally{if(b)b.disabled=false}};
  const preco=p=>[p.fundador?el('p',{className:'as-selo',textContent:'Preço de Primeiro Guardião'}):null,el('p',{className:'as-preco'},real(p.valor),el('small',{textContent:' por mês'})),p.fundador?el('p',{textContent:'Para os 200 primeiros assinantes, que também ganham o brasão do jogo ao lado do apelido. Você fica com este preço enquanto continuar assinando. O normal é '+real(p.normal)+'.'}):null];

  async function abrir(){
    const n=++vez;
    try{
      if(!C.logado){const p=await pedir('preco');if(n!==vez)return;oferta(p.fundador);return limpa(...preco(p),el('p',{textContent:'A assinatura fica ligada à sua conta do Wako Chess, para valer no celular e no computador.'}),botao('Entrar para assinar',()=>C.abrir(abrir)))}
      const e=await pedir('estado');if(n!==vez)return;
      tela(e);
      if(direto){direto=false;history.replaceState(null,'',location.pathname);if(e.renovar){await tenta(pagarPix)();cx.scrollIntoView({block:'start'})}}
    }catch(x){if(n===vez){limpa(botao('Tentar de novo',abrir,'claro'));mostra(x)}}
  }
  function tela(e){
    oferta(!e.ate&&!e.cartao&&e.fundador);document.getElementById('asGratis').hidden=!!(e.ate||e.cartao);
    if(e.ate||e.cartao)dispatchEvent(new Event('wako-assinatura'));
    // assinatura em dólar (Stripe): quem cuida é a página em inglês
    if((e.cartao||e.desistir||{}).moeda==='USD')return limpa(el('h2',{textContent:'Sua assinatura é em dólar'}),el('p',{textContent:'Ela é cuidada na página em inglês: lá você vê a próxima cobrança e pode cancelar.'}),el('div',{className:'as-botoes'},el('a',{className:'wk-b',href:'../en/assinar/index.html',textContent:'Ver minha assinatura'})));
    if(e.cartao&&e.cartao.pagina)return limpa(el('h2',{textContent:'Falta terminar no Mercado Pago'}),el('p',{textContent:'A assinatura começa quando você confirmar o cartão na página do Mercado Pago. Se já confirmou, espere um minuto e atualize.'}),
      el('div',{className:'as-botoes'},botao('Continuar no Mercado Pago',tenta(pagina)),botao('Já confirmei, atualizar',abrir,'claro'),botao('Desistir deste pedido',tenta(async()=>tela(await pedir('cancelar'))),'claro')));
    if(e.cartao&&e.cartao.status==='pendente'){limpa(el('h2',{textContent:'Confirmando seu cartão'}),el('p',{textContent:'Isso leva alguns minutos. Pode fechar esta página.'}));espera=setTimeout(abrir,15000);return}
    if(e.cartao)return limpa(el('h2',{textContent:'Sua assinatura está ativa'}),el('p',{textContent:(e.cartao.proxima?'Próxima cobrança em '+data(e.cartao.proxima)+', no cartão: ':'Mensalidade no cartão: ')+real(e.cartao.valor)+'.'}),e.ate?null:el('p',{textContent:'A última cobrança não passou. Confira o cartão com o seu banco.'}),
      el('div',{className:'as-botoes'},el('a',{className:'wk-b',href:'../jogar/index.html',textContent:'Jogar'}),botao('Cancelar assinatura',()=>cancelar(e),'claro')),desiste(e));
    const falta=e.ate?Math.ceil((Date.parse(e.ate)-Date.now())/864e5):0,topo=e.ate?[el('h2',{textContent:'Sua assinatura está ativa'}),el('p',{textContent:'Está paga até '+data(e.ate)+' e não renova sozinha.'})]:[];
    if(falta>10)return limpa(...topo,el('p',{textContent:'Quando faltarem 10 dias, você já pode pagar o próximo mês por aqui.'}),el('a',{className:'wk-b',href:'../jogar/index.html',textContent:'Jogar'}),desiste(e));
    limpa(...topo,...preco(e),el('div',{className:'as-botoes'},CFG.mp&&falta<=3?botao('Assinar com cartão',tenta(()=>cartao(e))):null,botao('Pagar um mês com Pix',tenta(pagarPix),CFG.mp&&falta<=3?'claro':'')),termos(),desiste(e));
  }
  const termos=()=>el('p',{className:'as-termos'},el('span',{textContent:'Ao pagar, você aceita os '}),el('a',{href:'../termos/index.html',target:'_blank',textContent:'termos de uso'}),el('span',{textContent:'.'}));
  // direito de desistir: aparece só nos 7 dias depois de assinar
  const desiste=e=>e.desistir?el('p',{className:'as-termos'},el('button',{type:'button',className:'as-link',textContent:'Desistir e receber '+real(e.desistir.valor)+' de volta',onclick:()=>{
    limpa(el('h2',{textContent:'Desistir da assinatura?'}),el('p',{textContent:'Devolvemos '+real(e.desistir.valor)+' e a assinatura termina agora. No Pix, o dinheiro volta para a conta que pagou. No cartão, volta na fatura.'}),
      el('div',{className:'as-botoes'},botao('Desistir e receber de volta',tenta(async()=>{const r=await pedir('desistir');dispatchEvent(new Event('wako-assinatura'));limpa(el('h2',{textContent:'Pedido recebido'}),el('p',{textContent:'A devolução de '+real(r.devolvido)+' foi pedida ao Mercado Pago e a assinatura foi encerrada.'}),botao('Voltar',abrir,'claro'))}),'perigo'),botao('Voltar',()=>tela(e),'claro')))}})):null;
  function cancelar(e){
    limpa(el('h2',{textContent:'Cancelar a assinatura?'}),el('p',{textContent:'O cartão não será mais cobrado. O que já foi pago continua valendo até o fim do mês.'}),
      el('div',{className:'as-botoes'},botao('Cancelar assinatura',tenta(async()=>tela(await pedir('cancelar'))),'perigo'),botao('Voltar',()=>tela(e),'claro')));
  }
  async function pagarPix(){const n=vez,r=await pedir('pix');if(n===vez)r.pix?pix(r.pix):tela(r)}
  function pix(p){
    const qr=el('div',{className:'as-qr',role:'img','aria-label':'QR Code do Pix'}),t=el('textarea',{className:'as-codigo',readOnly:true,'aria-label':'Código Pix copia e cola',value:p.codigo});
    const cop=botao('Copiar código Pix',async()=>{try{await navigator.clipboard.writeText(p.codigo);cop.textContent='Código copiado'}catch(e){t.focus();t.select()}});
    limpa(el('h2',{textContent:'Pague '+real(p.valor)+' com Pix'}),el('p',{textContent:'Aponte a câmera do app do seu banco ou copie o código. Ele vale por 1 hora, e esta página avisa quando o pagamento cair.'}),qr,el('div',{className:'as-botoes'},cop,botao('Voltar',abrir,'claro')),t,termos());
    const s=el('script',{src:'../apoio/qrcode.js',onload:()=>{const q=window.qrcode(0,'M');q.addData(p.codigo);q.make();qr.innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true})},onerror:()=>{qr.hidden=true}});document.head.append(s);
    const olha=async()=>{
      if(Date.now()>Date.parse(p.vence)){limpa(el('p',{textContent:'Este código venceu. Se você já pagou, espere alguns minutos e abra esta página de novo.'}),botao('Voltar',abrir,'claro'));return}
      if(!document.hidden)try{const e=await pedir('estado');if(!qr.isConnected)return;if(e.ate&&Date.parse(e.ate)-Date.now()>15*864e5)return tela(e)}catch(x){}
      if(qr.isConnected)espera=setTimeout(olha,6000);
    };espera=setTimeout(olha,5000);
  }
  let sdk=null;const carregar=()=>sdk=sdk||new Promise((ok,nao)=>document.head.append(el('script',{src:'https://sdk.mercadopago.com/js/v2',onload:ok,onerror:()=>{sdk=null;nao('rede')}})));
  async function pagina(){const r=await pedir('pagina');r.ir?location.href=r.ir:tela(r)}
  // o formulário do cartão é do próprio Mercado Pago: daqui só sai um código que serve uma vez
  async function cartao(e){
    await carregar();
    const lugar=el('div',{id:'asCartao'});limpa(el('h2',{textContent:'Assinar por '+real(e.valor)+' por mês'}),el('p',{textContent:'O cartão é cobrado hoje e depois todo mês, até você cancelar.'}),termos(),lugar,el('div',{className:'as-botoes'},botao('Pagar na página do Mercado Pago',tenta(pagina),'claro'),botao('Voltar',abrir,'claro')));
    brick=await new MercadoPago(CFG.mp,{locale:'pt-BR'}).bricks().create('cardPayment','asCartao',{initialization:{amount:e.valor},customization:{paymentMethods:{minInstallments:1,maxInstallments:1,types:{included:['credit_card']}}},
      callbacks:{onReady(){},onError(x){console.error(x)},onSubmit:async f=>{mostra();try{tela(await pedir('cartao',{token:f.token,email:f.payer&&f.payer.email,aparelho:window.MP_DEVICE_SESSION_ID}))}catch(x){mostra(typeof x==='string'?x:'falha');throw x}}}});
  }
  addEventListener('wako-conta',()=>{if(cx.dataset.dono!==String(C.logado)){cx.dataset.dono=String(C.logado);abrir()}});
  limpa(el('p',{textContent:'Carregando…'}));cx.dataset.dono=String(C.logado);abrir();
}
}
