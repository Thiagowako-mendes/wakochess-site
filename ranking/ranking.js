// Ranking de vitórias: pódio, lista e imagem para compartilhar. Usado na página inicial, em ranking/ e no jogo.
{
const C=window.WakoConta;
if(C&&C.ativo){
const{el,T,botao,figura,vit,PER,MODOS,selo,RAIZ}=C;
const CHAMADA={semana:'da semana',mes:'do mês',geral:'geral'},VAZIO={semana:'O pódio desta semana está vazio. Some 5 vitórias e entre nele.',mes:'O pódio deste mês está vazio. Some 10 vitórias e entre nele.',geral:'O pódio está vazio. Some 20 vitórias e entre nele.'};
const titulo=(per,m)=>m==='ai'?'Contra o computador, '+CHAMADA[per]:'Ranking on-line '+CHAMADA[per];
const ingles=()=>/^en/.test(document.documentElement.lang);

/* ---------- pódio e lista ---------- */
function podio(l){
  // na tela: 2º, 1º, 3º; para leitores de tela, a ordem certa
  return el('ol',{className:'rk-podio'},...[0,1,2].map(i=>{const g=l[i];
    return el('li',{className:'rk-l'+(i+1)+(g?'':' vago')},el('div',{className:'rk-fig'},g?figura(g.avatar,T(C.nomeAv(g.avatar))):figura(['cristal-wK','agua-wQ','egito-wN'][i])),
      el('div',{className:'rk-base'},el('span',{className:'rk-n',textContent:(i+1)+'º'}),g?C.brasao(el('b',{nome:g.apelido}),g.apelido):el('b',{textContent:'Vaga aberta'}),el('span',{className:'rk-v',textContent:g?vit(g.vitorias):'esperando você'}),g?selo(g.total):null))}));
}
function lista(l){
  return el('ol',{className:'rk-lista',start:4},...l.map(g=>el('li',{className:eu(g)?'eu':''},el('span',{className:'rk-n',textContent:g.posicao+'º'}),figura(g.avatar),el('div',{className:'rk-quem'},C.brasao(el('b',{nome:g.apelido}),g.apelido),selo(g.total)),el('span',{className:'rk-v',textContent:vit(g.vitorias)}))));
}
const eu=g=>C.perfil&&C.perfil.apelido===g.apelido;
const naLista=s=>!!(s&&s.posicao);
const barra=s=>el('div',{className:'rk-barra',role:'progressbar','aria-valuemin':0,'aria-valuemax':s.minimo,'aria-valuenow':s.vitorias,'aria-label':T('Vitórias para entrar no ranking')},el('span',{style:'width:'+Math.round(100*s.vitorias/s.minimo)+'%'}));
function minhaLinha(p,m){
  const s=C.posicoes&&C.posicoes[m]&&C.posicoes[m][p],jogar=()=>el('a',{className:'wk-b',href:RAIZ+'jogar/index.html',textContent:'Jogar agora'});
  if(!C.perfil)return el('div',{className:'rk-eu'},el('p',{},'Para entrar no ranking, é preciso ter uma conta. Crie a sua, é grátis.'),botao('Criar minha conta',()=>C.abrir()));
  if(!s)return el('div',{className:'rk-eu'},figura(C.perfil.avatar),el('p',{},'Jogue para entrar no ranking.'),jogar());
  if(!naLista(s))return el('div',{className:'rk-eu'},figura(C.perfil.avatar),el('div',{className:'rk-falta'},el('p',{},el('b',{textContent:falta(s)})),barra(s)),jogar());
  return el('div',{className:'rk-eu'},figura(C.perfil.avatar),el('p',{},el('b',{textContent:'Você está em '+s.posicao+'º'}),' ',el('span',{textContent:falta(s)})),el('div',{className:'rk-bts'},jogar(),botao('Compartilhar',()=>compartilhar(p,m),'claro')));
}
const falta=s=>{const n='Falta'+(s.faltam===1?' 1 vitória':'m '+s.faltam+' vitórias');return!s.posicao?n+' para você entrar nesta lista.':s.posicao===1?'Ninguém tem mais vitórias que você.':n+' para passar o '+(s.posicao-1)+'º.'};
// no fim da partida: a pessoa de um lado, quem ela vai passar do outro, e quanto falta
function duelo(s,{hoje=0,limite=10}={}){
  const a=s.alvo,resta=limite-hoje,lado=(g,v,n)=>el('div',{},figura(g.avatar),C.brasao(el('b',{nome:g.apelido}),g.apelido),el('small',{},n+'º',' · ',vit(v)));
  const cota=el('p',{className:'rk-hoje',textContent:resta<=0?'Você já somou todas as vitórias que valem hoje. Amanhã tem mais!':s.posicao===1?'Continue vencendo para ninguém passar você.':resta===1?'Hoje ainda vale mais 1 vitória. Vamos lá!':'Hoje ainda valem mais '+resta+' vitórias. Vamos lá!'});
  if(!naLista(s))return[el('p',{className:'rk-tit'},el('b',{textContent:s.faltam<=2?'Está quase!':'Você está a caminho do Salão dos Campeões!'})),barra(s),
    el('p',{},el('b',{textContent:s.vitorias+' de '+s.minimo+' vitórias na semana.'}),' ',el('span',{textContent:falta(s)})),cota];
  const titulo=s.posicao===1?'Você é o 1º da semana!':s.faltam<=2?'Está quase!':s.posicao<=3?'Você está no pódio da semana!':'Você está subindo!';
  return[el('p',{className:'rk-tit'},el('b',{textContent:titulo})),
    a?el('div',{className:'rk-duelo'},lado(C.perfil,s.vitorias,s.posicao),el('span',{'aria-hidden':'true',textContent:'→'}),lado(a,a.vitorias,s.posicao-1)):null,
    el('p',{},el('b',{textContent:'Você está em '+s.posicao+'º na semana.'}),' ',el('span',{textContent:falta(s)})),cota].filter(Boolean);
}
const abas=(itens,ler,muda,rot,c='')=>{const d=el('div',{className:'rk-abas '+c,role:'group','aria-label':T(rot)}),marca=()=>itens.forEach(([k],i)=>d.children[i].setAttribute('aria-pressed',String(ler()===k)));
  d.append(...itens.map(([k,n])=>el('button',{type:'button',textContent:n,'data-p':k,onclick:()=>{muda(k);marca()}})));marca();return d};
function montar(lugar,{limite=50,inicial='semana',lado}={}){
  let p=inicial,m='online',vez=0;const dados={},k=()=>m+'-'+p,troca=()=>{pinta();busca()};
  const corpo=el('div',{className:'rk-corpo'}),minha=el('div');
  lugar.replaceChildren(el('div',{className:'rk-filtros'},abas(MODOS,()=>m,v=>{m=v;troca()},'Tipo de partida','rk-modos'),abas(PER,()=>p,v=>{p=v;troca()},'Período')),corpo);
  (lado||lugar).append(minha);if(lado)lado.append(el('a',{className:'wk-b claro rk-todos',href:RAIZ+'ranking/',textContent:'Ver o Salão dos Campeões'}));
  function pinta(){
    const l=dados[k()];minha.replaceChildren(minhaLinha(p,m));
    if(!l){corpo.classList.add('espera');if(!corpo.firstChild)corpo.append(podio([]));return}
    corpo.classList.remove('espera');
    if(l==='erro'){corpo.replaceChildren(el('p',{className:'rk-vazio'},'O ranking não carregou. Confira a internet.'),botao('Tentar de novo',()=>{delete dados[k()];troca()},'claro'));return}
    corpo.replaceChildren(podio(l),...(l.length>3?[lista(l.slice(3))]:l.length?[]:[el('p',{className:'rk-vazio',textContent:VAZIO[p]})]));
  }
  async function busca(){const c=k(),n=++vez;try{dados[c]=await C.ranking(p,limite,m)}catch(e){dados[c]=dados[c]||'erro'}if(n===vez)pinta()}
  addEventListener('wako-conta',pinta);
  pinta();busca();return{recarregar(){for(const c in dados)delete dados[c];busca()}};
}

/* ---------- imagem para compartilhar ---------- */
const img=u=>new Promise((ok,erro)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=erro;i.src=RAIZ+u});
const site=()=>ingles()?'wakochess.com':'wakochess.com.br';
async function desenhar(per,m0,W,H){
  const s=C.posicoes[m0][per],a=C.perfil.avatar,cen=a.split('-')[0],cv=el('canvas',{width:W,height:H}),x=cv.getContext('2d'),alto=H>W;
  const[fundo,peca,logo]=await Promise.all([img('img/board-'+cen+'.webp'),img('conta/guerra/g/'+a+'.webp'),img('brand/icon-192.png'),document.fonts.load('700 100px Fraunces','1º'),document.fonts.load('700 40px Figtree','a')]);
  // fundo: o cenário do personagem, desfocado (encolhe e estica, funciona em qualquer navegador)
  const m=el('canvas',{width:54,height:Math.round(54*H/W)}),mx=m.getContext('2d'),e=Math.max(m.width/fundo.width,m.height/fundo.height);
  mx.drawImage(fundo,(m.width-fundo.width*e)/2,(m.height-fundo.height*e)/2,fundo.width*e,fundo.height*e);x.imageSmoothingQuality='high';x.drawImage(m,0,0,W,H);
  let g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(16,28,23,.86)');g.addColorStop(.45,'rgba(16,28,23,.38)');g.addColorStop(1,'rgba(16,28,23,.92)');x.fillStyle=g;x.fillRect(0,0,W,H);
  x.textAlign='center';x.textBaseline='alphabetic';
  // o apelido leva um sinal invisível para não ser traduzido (Torre, Cristal…)
  const txt=(t,y,f,c,max=W-140)=>{x.font=f;x.fillStyle=c;const w=x.measureText(t).width;if(w>max)x.font=f.replace(/(\d+)px/,(_,n)=>Math.floor(n*max/w)+'px');x.fillText(t,W/2,y)};
  const F=(n,p=700)=>p+' '+n+'px Fraunces, serif',G=(n,p=700)=>p+' '+n+'px Figtree, sans-serif',t=s=>(window.tr||T)(s);
  const y0=alto?250:56,L=alto?96:72;
  x.font=F(alto?58:44);const lw=x.measureText('Wako Chess').width;x.save();x.beginPath();x.arc(W/2-(lw+L+20)/2+L/2,y0+L/2,L/2,0,7);x.clip();x.drawImage(logo,W/2-(lw+L+20)/2,y0,L,L);x.restore();x.textAlign='left';x.fillStyle='#fbf8f2';x.fillText('Wako Chess',W/2-(lw+L+20)/2+L+20,y0+L*.7);x.textAlign='center';
  const chao=alto?1290:760,hp=alto?570:390,k=Math.min(hp/peca.height,(W*.62)/peca.width),pw=peca.width*k,ph=peca.height*k;
  const pos=ingles()?'#'+s.posicao:s.posicao+'º';
  if(alto){txt(t(titulo(per,m0)),y0+190,G(50),'#c9e4d5');txt(pos,y0+390,F(210),'#fbf8f2')}
  // base de pedra
  const bw=alto?620:460,bh=alto?250:180;x.fillStyle='#e6decf';x.fillRect(W/2-bw/2,chao,bw,bh);x.fillStyle='#fbf8f2';x.fillRect(W/2-bw/2-22,chao-20,bw+44,30);
  // retrato do personagem, com moldura clara, apoiado na base
  const px=W/2-pw/2,py=chao-20-ph,arco=(d,r)=>{x.beginPath();x.roundRect?x.roundRect(px-d,py-d,pw+2*d,ph+d,[r,r,0,0]):x.rect(px-d,py-d,pw+2*d,ph+d)};
  arco(10,34);x.fillStyle='#fbf8f2';x.fill();x.save();arco(0,26);x.clip();x.drawImage(peca,px,py,pw,ph);x.restore();
  txt('\u200b'+C.perfil.apelido,chao+(alto?112:82),F(alto?80:58),'#14211c',bw-50);txt(t(vit(s.vitorias)),chao+(alto?185:138),G(alto?48:36),'#1f7a55',bw-50);
  if(!alto){x.textAlign='left';x.font=F(150);x.fillStyle='#fbf8f2';x.fillText(pos,56,350);x.font=G(34);x.fillStyle='#c9e4d5';x.fillText(t(titulo(per,m0)),60,400);x.textAlign='center'}
  const yb=alto?1640:H-34;
  if(alto)txt(t('Você consegue me passar?'),yb-22,G(48),'#fbf8f2');
  const fe=G(alto?54:42);x.font=fe;const sw=x.measureText(site()).width,ah=alto?96:68,ay=alto?yb+20:H-ah-34;x.fillStyle='#1f7a55';x.beginPath();x.roundRect?x.roundRect(W/2-sw/2-44,ay,sw+88,ah,ah/2):x.rect(W/2-sw/2-44,ay,sw+88,ah);x.fill();txt(site(),ay+ah*.69,fe,'#fff');
  return cv;
}
const arquivo=(cv,n)=>new Promise(r=>cv.toBlob(b=>r(new File([b],n,{type:'image/png'})),'image/png'));
let dl=null;
function compartilhar(per,m){
  // cada opção é um ranking em que a pessoa já aparece
  const p=C.posicoes||{},tem=(m,k)=>naLista(p[m]&&p[m][k]),modos=MODOS.filter(([m])=>PER.some(([k])=>tem(m,k)));if(!modos.length)return;
  const melhor=m=>PER.map(x=>x[0]).filter(k=>tem(m,k)).sort((a,b)=>p[m][a].posicao-p[m][b].posicao)[0];
  if(!modos.some(x=>x[0]===m))m=modos[0][0];if(!tem(m,per))per=melhor(m);
  if(!dl){dl=el('dialog',{className:'wk-conta wk-comp','aria-labelledby':'wkC'});document.body.append(dl);dl.addEventListener('click',e=>{if(e.target===dl)dl.close()})}
  let forma='alto',arq=null,vez=0;const quadro=el('div',{className:'wk-quadro'}),bC=botao('Compartilhar imagem',manda),bB=botao('Baixar imagem',baixa,'claro'),bL=botao('Copiar link',copia,'claro');
  const t=s=>(window.tr||T)(s),link=()=>ingles()?'https://wakochess.com':RAIZ.includes('localhost')?RAIZ+'ranking/':'https://wakochess.com.br/ranking/',texto=()=>t('Estou em '+p[m][per].posicao+'º no ranking '+(m==='ai'?'contra o computador ':'on-line ')+CHAMADA[per]+' do Wako Chess. Você consegue me passar?')+' '+link();
  const seg=(itens,ler,muda,rot)=>abas(itens,ler,v=>{muda(v);faz()},rot),lugarPer=el('div');
  const periodos=()=>lugarPer.replaceChildren(seg(PER.filter(([k])=>tem(m,k)),()=>per,k=>per=k,'Período'));periodos();
  async function faz(){const n=++vez;arq=null;bC.disabled=bB.disabled=true;quadro.dataset.f=forma;
    try{const cv=await desenhar(per,m,1080,forma==='alto'?1920:1080),f=await arquivo(cv,'wako-chess-ranking.png');if(n!==vez)return;arq=f;cv.setAttribute('role','img');cv.setAttribute('aria-label',texto());quadro.replaceChildren(cv);bB.disabled=false;const pode=!!navigator.canShare&&navigator.canShare({files:[f]});bC.hidden=!pode;bC.disabled=false}
    catch(e){if(n===vez)quadro.replaceChildren(el('p',{className:'rk-vazio'},'Não consegui montar a imagem. Confira a internet e tente de novo.'))}}
  async function manda(){try{await navigator.share({files:[arq],text:texto()})}catch(e){if(e.name!=='AbortError')baixa()}}
  function baixa(){const u=URL.createObjectURL(arq),a=el('a',{href:u,download:arq.name});a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)}
  async function copia(){let ok=true;try{await navigator.clipboard.writeText(texto())}catch(e){ok=false}bL.textContent=T(ok?'Link copiado':'Não consegui copiar');setTimeout(()=>bL.textContent=T('Copiar link'),2500)}
  dl.replaceChildren(el('button',{type:'button',className:'wk-x','aria-label':T('Fechar'),textContent:'✕',onclick:()=>dl.close()}),el('h2',{id:'wkC',textContent:'Mostre sua posição'}),
    modos.length>1?seg(modos,()=>m,v=>{m=v;if(!tem(m,per))per=melhor(m);periodos()},'Tipo de partida'):'',lugarPer,quadro,seg([['alto','Stories'],['quadrada','Quadrada']],()=>forma,k=>forma=k,'Formato'),
    el('div',{className:'wk-acoes'},bC,bB,bL),el('p',{className:'wk-mini',textContent:'Stories serve para Instagram, TikTok e status do WhatsApp. Nada é publicado sem você mandar.'}));
  if(!dl.open)dl.showModal();faz();
}
window.WakoRanking={montar,compartilhar,falta,duelo,naLista};

/* página inicial: a seção e o botão da conta só aparecem com as contas ligadas */
const sec=document.getElementById('ranking');
if(sec){sec.hidden=false;montar(sec.querySelector('[data-rk]'),{limite:6,lado:sec.querySelector('[data-rk-lado]')});for(const a of document.querySelectorAll('[data-rk-link]'))a.hidden=false}
const nav=document.querySelector('nav .idioma');if(nav)nav.before(C.botaoTopo());
}
}
