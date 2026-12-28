{
const $=id=>document.getElementById(id);
const NOME={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'};
const ck=p=>(isW(p)?'w':'b')+p.toUpperCase();
const DIR='../jogar/boards/agua/';
// cantos das casas na arte da Água: por linha, x da borda esquerda, x da direita e y (mesma grade do jogo)
const G=[[513.7,1377.3,127],[504.5,1387,214],[494.5,1397.6,308],[484.4,1408.2,403],[473.6,1419.6,505],[462.6,1431.2,609],[450.9,1443.5,719],[439,1456.1,831],[424.4,1471.4,968]];
const TAM={bB:[201,383],bK:[242,440],bN:[215,374],bP:[175,285],bQ:[227,389],bR:[221,356],wB:[198,385],wK:[230,440],wN:[208,357],wP:[176,284],wQ:[238,424],wR:[215,354]};
const canto=(r,c)=>[G[r][0]+(G[r][1]-G[r][0])*c/8,G[r][2]];
// quem joga de pretas vê o tabuleiro girado: V troca a casa pela posição dela na tela (e vice-versa)
let vira=false;const V=i=>vira?63-i:i;
const quad=i=>{i=V(i);const r=i>>3,c=i&7;return[canto(r,c),canto(r,c+1),canto(r+1,c+1),canto(r+1,c)]};
const centro=i=>{const q=quad(i);return[(q[0][0]+q[1][0]+q[2][0]+q[3][0])/4,(q[0][1]+q[2][1])/2]};
const larg=i=>{const q=quad(i);return(q[1][0]-q[0][0]+q[2][0]-q[3][0])/2};
const alt=i=>{const r=V(i)>>3;return G[r+1][2]-G[r][2]};
const SVG='http://www.w3.org/2000/svg';
const el=(n,a,pai)=>{const e=document.createElementNS(SVG,n);for(const k in a)e.setAttribute(k,a[k]);if(pai)pai.appendChild(e);return e};

/* ---------- progresso (fica só neste navegador) ---------- */
let feito={};
try{feito=JSON.parse(localStorage.getItem('wako-aprender')||'{}')||{}}catch(e){}
const guarda=()=>{try{localStorage.setItem('wako-aprender',JSON.stringify(feito))}catch(e){}};

/* ---------- tabuleiro ---------- */
const tab=$('tab');
el('image',{href:DIR+'bg.jpg',x:0,y:0,width:1888,height:1072},tab);
const cMarca=el('g',{},tab),cCasas=el('g',{},tab),cPecas=el('g',{},tab),cSetas=el('g',{class:'m'},tab);
const letras=[],numeros=[];
for(let c=0;c<8;c++){const[x]=centro(56+c);letras.push(el('text',{x,y:1006,class:'coord'},tab))}
for(let r=0;r<8;r++){const[x]=quad(r*8)[0],y=centro(r*8)[1];numeros.push(el('text',{x:x-40,y,class:'coord'},tab))}
const coordenadas=()=>{letras.forEach((t,c)=>t.textContent='abcdefgh'[vira?7-c:c]);numeros.forEach((t,r)=>t.textContent=vira?r+1:8-r)};coordenadas();
// no celular o recorte é mais justo, para o tabuleiro ficar maior
const cel=matchMedia('(max-width:900px)'),recorte=()=>tab.setAttribute('viewBox',cel.matches?'362 28 1172 1010':'318 18 1262 1040');cel.addEventListener('change',recorte);recorte();
const casas=[];
for(let i=0;i<64;i++){const p=el('polygon',{class:'q',points:quad(i).map(q=>q.join()).join(' '),role:'button',tabindex:i===60?0:-1},cCasas);casas.push(p)}

function gira(v){if(v===vira)return;vira=v;coordenadas();casas.forEach((p,i)=>p.setAttribute('points',quad(i).map(q=>q.join()).join(' ')))}

let L=null,n=0,P=null,k=0,pos=null,sel=-1,faltam=[],pronto=false,preso=false,errou=false,ajuda=false,mostrando=false,vez=0,pecas={},dicaOn=false;

function peca(p,i){
  const g=el('g',{class:'p ja'},cPecas),k=ck(p),im=TAM[k];
  g._s=el('ellipse',{fill:'#000',opacity:.32},g);g._i=el('image',{href:DIR+k+'.webp'},g);g._d=im;g._p=p;poe(g,i);
  requestAnimationFrame(()=>requestAnimationFrame(()=>g.classList.remove('ja')));return g}
function poe(g,i){
  const[x,y]=centro(i),w=larg(i),h=alt(i),ph=g._d[1]/440*1.5*w,pw=ph*g._d[0]/g._d[1];
  g._at={x,y:y+h*.3,ph,w};g.style.transform='translate('+x+'px,'+y+'px)';
  const S=(e,a)=>{for(const k in a)e.setAttribute(k,a[k])};
  S(g._s,{cx:w*.03,cy:h*.27,rx:w*.34,ry:h*.16});S(g._i,{x:-pw/2,y:h*.3-ph,width:pw,height:ph});
}
const ordena=()=>Object.keys(pecas).map(Number).sort((a,b)=>V(a)-V(b)).forEach(i=>cPecas.appendChild(pecas[i]));
function monta(){cPecas.textContent='';pecas={};pos.b.forEach((p,i)=>{if(p)pecas[i]=peca(p,i)});ordena()}
const minha=p=>!!p&&isW(p)!==vira;
function anima(m){
  const cap=m.ep?(m.t>m.f?m.t-8:m.t+8):m.cap?m.t:-1;
  if(cap>=0&&pecas[cap]){const v=pecas[cap];delete pecas[cap];v.classList.add('some');setTimeout(()=>v.remove(),450)}
  const vai=(a,b)=>{const g=pecas[a];delete pecas[a];pecas[b]=g;poe(g,b)};
  vai(m.f,m.t);
  if(m.castle){const r={62:[63,61],58:[56,59],6:[7,5],2:[0,3]}[m.t];vai(r[0],r[1])}
  const v=vez;
  setTimeout(()=>{if(v!==vez)return;if(m.pr){pecas[m.t].remove();pecas[m.t]=peca(pos.b[m.t],m.t)}ordena()},400);
}
function marca(i,cor,traco,cls){el('polygon',{points:quad(i).map(q=>q.join()).join(' '),fill:cor,stroke:traco||'none','stroke-width':5,class:cls||''},cMarca)}
function estrela(i){const[x,y]=centro(i),r=alt(i)*.34;let d='';for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,q=k%2?r*.45:r;d+=(x+Math.cos(a)*q*1.1)+','+(y+Math.sin(a)*q)+' '}
  el('polygon',{points:d,fill:'#ffc93c',stroke:'#5a3b00','stroke-width':4,'stroke-linejoin':'round',class:'pulsa'},cMarca)}
function seta(a,b,dy=0){let[x1,y1]=centro(casa(a)),[x2,y2]=centro(casa(b));y1+=dy;y2+=dy;const d=Math.hypot(x2-x1,y2-y1),u=(x2-x1)/d,v=(y2-y1)/d,X=x2-u*18,Y=y2-v*18,bx=X-u*42,by=Y-v*42;
  const g=el('g',{opacity:.9},cSetas);el('line',{x1:x1+u*30,y1:y1+v*30,x2:bx,y2:by,stroke:'#ffb020','stroke-width':15,'stroke-linecap':'round'},g);
  el('polygon',{points:[[X,Y],[bx-v*26,by+u*26],[bx+v*26,by-u*26]].map(q=>q.join()).join(' '),fill:'#ffb020'},g)}
function lances(i){
  // nas lições de estrelas as pretas não jogam, então vale para a cor da vez
  return legal(pos).filter(m=>m.f===i)}
function pinta(){
  cMarca.textContent='';cSetas.textContent='';
  if(!pronto||!P.faz)for(const c of P.casas||[])marca(casa(c),'rgba(255,170,0,.88)','#fff6c2','pulsa acesa');
  const k=pos.b.indexOf(pos.turn==='w'?'K':'k');if(k>=0&&inCheck(pos))marca(k,'rgba(230,50,20,.55)','#ff8a70');
  if(dicaOn&&!pronto)for(const c of alvoDica())marca(c,'rgba(0,170,255,.85)','#e6f8ff','pulsa acesa');
  const de=P.mostra?casa(P.mostra):sel;
  if(de>=0){marca(de,'rgba(255,170,0,.8)','#fff6c2');for(const m of lances(de)){if(pos.b[m.t]||m.ep)marca(m.t,'rgba(255,60,20,.7)','#ffc2ad');else if(!faltam.includes(m.t)){marca(m.t,'rgba(255,190,30,.5)','#ffe08a');const[x,y]=centro(m.t);el('ellipse',{cx:x,cy:y,rx:larg(m.t)*.17,ry:alt(m.t)*.17,fill:'#ffd666',stroke:'#3b2a00','stroke-width':4},cMarca)}}}
  if(P.faz==='estrelas')for(const i of faltam)if(!pos.b[i])estrela(i);else marca(i,'rgba(255,196,40,.45)','#ffd666');
  if(!pronto||!P.faz)for(const s of P.setas||[])seta(...s);
  casas.forEach((c,i)=>{const p=pos.b[i];c.setAttribute('aria-label',sqName(i)+(p?', '+NOME[p.toLowerCase()]+(isW(p)?' das brancas':' das pretas'):', vazia')+(i===sel?', selecionada':'')+(faltam.includes(i)?', estrela':''))});
}
// numa sequência vale o lance previsto (sempre o primeiro da lista) ou qualquer xeque-mate
function certos(){if(P.faz==='linha'){const l=legal(pos),e=l.filter(m=>nomeLance(m)===P.linha[k]);return e.concat(l.filter(m=>{if(e.includes(m))return false;const d=make(pos,m);return inCheck(d)&&!legal(d).length}))}
  return legal(pos).filter(m=>{const d=make(pos,m);return P.faz==='mate'?inCheck(d)&&!legal(d).length:Array.isArray(P.ok)?P.ok.includes(nomeLance(m)):P.ok(m,pos,d)})}
// caminho mais curto até as estrelas, para a dica
function rota(){let fila=[[pos,faltam,null]];for(let k=0;k<5;k++){const nx=[];for(const[a,r,p]of fila)for(const m of legal(a)){const d=make(a,m);d.turn='w';const rr=r.filter(x=>x!==m.t),q=p||m;if(!rr.length)return q;nx.push([d,rr,q])}fila=nx.sort((x,y)=>x[1].length-y[1].length).slice(0,3000)}return null}
function alvoDica(){if(P.faz==='toque')return P.alvo.map(casa);const m=P.faz==='estrelas'?rota():certos()[0];return m?[m.f,m.t]:[]}

/* ---------- passos ---------- */
function aviso(t,c){const a=$('aviso');a.textContent=t||'';a.className=c||''}
function abre(x){
  n=x;P=L.passos[x];k=0;gira(!!P.vira);const v=++vez;sel=-1;pronto=!P.faz;preso=false;errou=ajuda=mostrando=false;dicaOn=false;faltam=(P.estrelas||[]).map(casa);$('promo').hidden=true;
  let ult=null;
  if(P.seq!==undefined){pos=lerFen(INICIO);const s=P.seq.split(' ').filter(Boolean);ult=s.pop();for(const l of s)pos=jogar(pos,l)}
  else{pos=lerFen(P.fen);ult=P.antes}
  monta();
  $('passoTxt').textContent=(L.trilha?'Exercício ':'Passo ')+(n+1)+' de '+L.passos.length;
  $('pontos').innerHTML=L.passos.map((_,i)=>'<i class="'+(L.trilha?['','s','f'][nota(L.trilha.id,L.base+i)]+(i===n?' a':''):i<=n?'f':'')+'"></i>').join('');
  $('nome').textContent=L.nome;$('titulo').textContent=P.titulo;$('texto').innerHTML=(window.tr||String)(P.texto);
  aviso('');botoes();
  if(ult){const m=legal(pos).find(m=>nomeLance(m)===ult);preso=true;cMarca.textContent='';cSetas.textContent='';
    setTimeout(()=>{if(v!==vez)return;pos=make(pos,m);anima(m);setTimeout(()=>{if(v!==vez)return;preso=false;pinta()},420)},650)}
  else pinta();
}
function botoes(){
  const fim=L.refaz?!L.passos.some((_,i)=>i>n&&nota(L.trilha.id,L.base+i)<2):n===L.passos.length-1,i=LICOES.indexOf(L),t=L.trilha;
  $('volta').hidden=!!t;$('solucao').hidden=!t||pronto;$('sair').textContent=t?'Voltar para a trilha':'Todas as lições';
  // no fim da lição, o caminho para treinar o mesmo tema
  const tr=!t&&fim&&pronto&&L.treino&&TRILHAS.find(x=>x.id===L.treino);$('treinar').hidden=!tr;if(tr){$('treinar').href='#t-'+tr.id;$('treinar').textContent='Treinar este tema'}
  $('volta').disabled=n===0;$('dica').hidden=!P.faz;$('dica').disabled=pronto||mostrando;$('solucao').disabled=mostrando;$('vai').disabled=!pronto;
  $('vai').textContent=t?(fim?'Ver resultado':'Próximo'):P.fim?'Jogar no nível fácil':fim&&LICOES[i+1]?'Próxima lição':'Continuar';
}
// resposta do adversário no meio da sequência
function responde(){
  const v=vez;k++;preso=true;aviso('Isso. Continue.','bom');botoes();cMarca.textContent='';cSetas.textContent='';
  setTimeout(()=>{if(v!==vez)return;const m=legal(pos).find(m=>nomeLance(m)===P.linha[k]);pos=make(pos,m);anima(m);k++;
    setTimeout(()=>{if(v!==vez)return;preso=false;if(mostrando)joga();else pinta()},430)},mostrando?600:450);
}
// "Ver solução": joga os lances certos sozinho
function joga(){const v=vez,m=certos()[0];preso=true;setTimeout(()=>{if(v!==vez)return;preso=false;sel=-1;dicaOn=false;pos=make(pos,m);anima(m);if(k<P.linha.length-1)responde();else acertou()},450)}
$('solucao').onclick=()=>{if(preso||pronto)return;ajuda=mostrando=true;botoes();aviso('');joga()};
function acertou(){if(L.trilha)anotaTrilha();pronto=true;sel=-1;dicaOn=false;aviso(mostrando?'Essa era a solução.':L.trilha?(errou||ajuda?'Resolvido. Da próxima vez, tente de primeira.':'Certo, de primeira!'):P.certo||'Isso mesmo.','bom');botoes();pinta();$('vai').focus({preventScroll:true})}
function conclui(){feito[L.id]=1;guarda()}
$('vai').onclick=()=>{
  if(!pronto)return;
  if(P.fim){conclui();
    // abre o jogo já contra o computador, no nível fácil, com as brancas
    try{const s=JSON.parse(localStorage.getItem('arena-chess-v3')||'{}')||{};localStorage.setItem('arena-chess-v3',JSON.stringify(Object.assign(s,{mode:'ai',lvl:1,me:'w'})))}catch(e){}
    location.href='../jogar/index.html';return}
  const prox=L.refaz?L.passos.findIndex((_,i)=>i>n&&nota(L.trilha.id,L.base+i)<2):n<L.passos.length-1?n+1:-1;
  if(prox>=0){abre(prox);$('titulo').focus({preventScroll:true});return}
  if(L.trilha){resultado();return}
  conclui();const p=LICOES[LICOES.indexOf(L)+1];location.hash=p?p.id:'';
};
$('volta').onclick=()=>{if(n)abre(n-1)};
$('dica').onclick=()=>{if(preso)return;ajuda=dicaOn=true;aviso(P.faz==='toque'?'É a casa azul.':'Mova a peça de uma casa azul para a outra.');sel=-1;pinta()};
$('sair').onclick=()=>{location.hash=L.trilha?'t-'+L.trilha.id:''};

function promove(cands){return new Promise(res=>{const d=$('promo').querySelector('div');d.textContent='';
  for(const k of'qrbn'){const b=document.createElement('button');b.innerHTML='<img src="'+DIR+(vira?'b':'w')+k.toUpperCase()+'.webp" alt="">'+NOME[k];b.onclick=()=>{$('promo').hidden=true;res(cands.find(m=>m.pr===k))};d.appendChild(b)}
  $('promo').hidden=false;d.firstChild.focus()})}
const conta=(x,...a)=>typeof x==='function'?x(...a):x;
async function tenta(f,t){
  const c=lances(f).filter(m=>m.t===t),v=vez;
  if(!c.length){
    const quase=gen(pos).some(m=>m.f===f&&m.t===t),k=pos.b[f].toLowerCase(),esp=P.ilegal&&(quase||k==='p'||(k==='k'&&Math.abs(t-f)===2));
    aviso(esp?P.ilegal:quase?'Não pode: o seu rei ficaria em xeque.':(k==='q'||k==='r'?'A ':'O ')+NOME[k]+' não chega nessa casa. Escolha uma das casas marcadas.','ruim');pinta();return}
  let m=c[0];if(c.length>1){preso=true;m=await promove(c);if(v!==vez)return;preso=false}
  const antes=pos,ok=P.faz==='estrelas'||certos().includes(m)||certos().some(x=>nomeLance(x)===nomeLance(m));
  sel=-1;dicaOn=false;pos=make(pos,m);anima(m);
  if(P.faz==='estrelas'){pos.turn='w';faltam=faltam.filter(x=>x!==t);if(!faltam.length)acertou();else{aviso(faltam.length===1?'Falta uma.':'Faltam '+faltam.length+'.');pinta()}return}
  if(ok){if(P.faz==='linha'&&k<P.linha.length-1&&legal(pos).length)responde();else acertou();return}
  errou=true;
  preso=true;const msg=conta(P.erro,m,antes,pos)||(P.faz==='mate'?(inCheck(pos)?'É xeque, mas o rei ainda escapa. Tente de novo.':'Ainda não é mate. Tente de novo.'):'Ainda não. Tente de novo.');
  aviso(msg,'ruim');pinta();
  setTimeout(()=>{if(v!==vez)return;preso=false;pos=antes;monta();pinta()},1300);
}
function toca(i){
  if(preso||!P.faz||pronto)return;
  if(P.faz==='toque'){if(P.alvo.map(casa).includes(i)){cMarca.textContent='';acertou();marca(i,'rgba(70,200,120,.6)','#d5ffe3')}else aviso(P.erro||'Essa é a '+sqName(i)+'. Tente de novo.','ruim');return}
  if(sel>=0&&i!==sel&&!(minha(pos.b[i])&&!lances(sel).some(m=>m.t===i))){const f=sel;tenta(f,i);return}
  if(minha(pos.b[i])){sel=sel===i?-1:i;aviso('');pinta()}
  else if(sel<0)aviso(pos.b[i]?vira?'Essa peça é das brancas. Você joga com as pretas.':'Essa peça é das pretas. Você joga com as brancas.':'Toque primeiro na peça que você quer mover.','');
}

/* ---------- toque, arrastar e teclado ---------- */
function noSvg(e){const m=tab.getScreenCTM().inverse();return[e.clientX*m.a+m.e,e.clientY*m.d+m.f]}
function naCasa(x,y){for(let r=0;r<8;r++)if(y>=G[r][2]&&y<G[r+1][2]){const k=(y-G[r][2])/(G[r+1][2]-G[r][2]),a=G[r][0]+(G[r+1][0]-G[r][0])*k,b=G[r][1]+(G[r+1][1]-G[r][1])*k,c=Math.floor((x-a)/(b-a)*8);return c>=0&&c<8?V(r*8+c):-1}return-1}
function acha(x,y){ // a peça é alta e cobre a casa de trás: testa primeiro as da frente
  const q=naCasa(x,y);
  if(P.faz==='toque'&&!pos.b.some(Boolean))return q;
  if(sel>=0&&q>=0&&lances(sel).some(m=>m.t===q))return q;
  // na parte de cima de uma casa ocupada, vale a peça dela e não a coroa de quem está na frente
  if(q>=0&&pos.b[q]&&(y-G[V(q)>>3][2])/alt(q)<.66)return q;
  for(const i of Object.keys(pecas).map(Number).sort((a,b)=>V(b)-V(a))){const o=pecas[i]._at;if(Math.abs(x-o.x)<o.w*.34&&y<=o.y+4&&y>o.y-o.ph*.95)return i}
  return q}
let arr=null;
tab.addEventListener('pointerdown',e=>{if(!P||e.button)return;const[x,y]=noSvg(e),i=acha(x,y);if(i<0)return;const antes=sel;toca(i);
  if(sel===i&&antes!==i||(antes===i&&minha(pos.b[i])&&P.faz&&P.faz!=='toque'&&!pronto&&!preso)){arr={i,x:e.clientX,y:e.clientY,mv:false,re:antes===i};if(arr.re){sel=i;pinta()}try{tab.setPointerCapture(e.pointerId)}catch(_){}}
  e.preventDefault()});
tab.addEventListener('pointermove',e=>{if(!arr)return;if(!arr.mv&&Math.hypot(e.clientX-arr.x,e.clientY-arr.y)<7)return;arr.mv=true;const g=pecas[arr.i];if(!g)return;const[x,y]=noSvg(e);g.classList.add('ja');cPecas.appendChild(g);g.style.transform='translate('+x+'px,'+y+'px)'});
function solta(e){if(!arr)return;const a=arr;arr=null;const g=pecas[a.i];
  if(!a.mv){if(a.re){sel=-1;pinta()}return}
  if(g){g.classList.remove('ja');poe(g,a.i);ordena()}
  if(e.type!=='pointerup')return;const[x,y]=noSvg(e),t=naCasa(x,y);if(t>=0&&t!==a.i)tenta(a.i,t)}
tab.addEventListener('pointerup',solta);tab.addEventListener('pointercancel',solta);
cCasas.addEventListener('keydown',e=>{const i=casas.indexOf(e.target);if(i<0)return;const s=vira?-1:1,d=s*{ArrowUp:-8,ArrowDown:8,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(d){e.preventDefault();const j=i+d;if(j<0||j>63||(Math.abs(d)===1&&(j>>3)!==(i>>3)))return;casas[i].setAttribute('tabindex',-1);casas[j].setAttribute('tabindex',0);casas[j].focus()}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();toca(i)}});

/* ---------- lista de lições ---------- */
const slug=g=>'g'+[...new Set(LICOES.map(l=>l.grupo))].indexOf(g);
const cartao=(href,peca,nome,resumo,extra)=>'<a href="#'+href+'"><span class="fig">'+(peca?'<img src="'+DIR+peca+'.webp" alt="" loading="lazy">':'<span class="casa"></span>')+'</span><span><b>'+nome+'</b><small>'+resumo+'</small>'+extra+'</span></a>';
function lista(){
  const f=LICOES.filter(l=>feito[l.id]).length,prox=LICOES.find(l=>!feito[l.id]),grupos=[...new Set(LICOES.map(l=>l.grupo))];
  $('totalBarra').style.width=f/LICOES.length*100+'%';$('totalTxt').textContent=f+' de '+LICOES.length+' lições';
  $('seguir').textContent=!f?'Começar pela primeira':prox?'Continuar: '+prox.nome:'Jogar uma partida';
  $('seguir').onclick=()=>{if(prox)location.hash=prox.id;else location.href='../jogar/index.html'};
  $('zerar').hidden=!f;
  $('atalhos').innerHTML=grupos.map(g=>{const l=LICOES.filter(l=>l.grupo===g);return'<button data-g="'+slug(g)+'"><span>'+g+'</span> <small>'+l.filter(l=>feito[l.id]).length+'/'+l.length+'</small></button>'}).join('');
  $('grupos').innerHTML=grupos.map(g=>'<h2 id="'+slug(g)+'">'+g+'</h2><div class="cartoes">'+LICOES.filter(l=>l.grupo===g).map(l=>cartao(l.id,l.peca,l.nome,l.resumo,feito[l.id]?'<small class="ok">✓ Feita</small>':'')).join('')+'</div>').join('');
}
$('atalhos').onclick=e=>{const b=e.target.closest('button');if(b)$(b.dataset.g).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
$('zerar').onclick=()=>{feito={};guarda();lista();scrollTo(0,0)};

/* ---------- trilhas de exercícios ----------
   progresso: um texto por trilha, com um número por exercício: 0 não feito, 1 feito com erro ou ajuda, 2 de primeira */
const TK='wako-trilhas',TOTAL=ETAPAS*POR_ETAPA;
let treino={};
try{treino=JSON.parse(localStorage.getItem(TK)||'{}')||{}}catch(e){}
const nota=(id,i)=>+((treino[id]||'')[i]||0);
const feitos=(id,de=0,ate=TOTAL)=>[...(treino[id]||'').slice(de,ate)].filter(x=>x>0).length;
function anotaTrilha(){
  const id=L.trilha.id,i=L.base+n,v=mostrando?1:errou||ajuda?1:2,a=(treino[id]||'').padEnd(TOTAL,'0').split('');
  a[i]=Math.max(a[i],v);treino[id]=a.join('');
  try{localStorage.setItem(TK,JSON.stringify(treino))}catch(e){}
  $('pontos').children[n].className=['','s','f'][a[i]]+' a';
}
const conta10=(id,e)=>feitos(id,e*POR_ETAPA,(e+1)*POR_ETAPA);
// primeira etapa ainda não terminada
const proxima=id=>{for(let e=0;e<ETAPAS;e++)if(conta10(id,e)<POR_ETAPA)return e;return-1};
function listaTrilhas(){
  const f=TRILHAS.reduce((s,t)=>s+feitos(t.id),0),tudo=TRILHAS.length*TOTAL;
  $('exBarra').style.width=f/tudo*100+'%';$('exTxt').textContent=f+' de '+tudo+' exercícios';
  const uma=TRILHAS.find(t=>t.id===treino.ultima&&proxima(t.id)>=0)||TRILHAS.find(t=>proxima(t.id)>=0);
  $('exSeguir').hidden=!uma;if(uma){$('exSeguir').textContent=f?'Continuar: '+uma.nome:'Começar por Mate em 1';$('exSeguir').onclick=()=>{location.hash='t-'+uma.id+'-'+(proxima(uma.id)+1)}}
  $('trilhas').innerHTML=[...new Set(TRILHAS.map(t=>t.nivel))].map(v=>'<h2>'+v+'</h2><div class="cartoes">'+TRILHAS.filter(t=>t.nivel===v).map(t=>{const q=feitos(t.id);
    return cartao('t-'+t.id,t.peca,t.nome,q?q+' de '+TOTAL:TOTAL+' exercícios','<span class="trilho"><i style="width:'+q/TOTAL*100+'%"></i></span>')}).join('')+'</div>').join('');
}
let T=null;
function paginaTrilha(){
  const p=proxima(T.id),l=LICOES.find(l=>l.id===T.licao);
  $('tNome').textContent=T.nome;$('tIdeia').textContent=T.ideia;$('tFig').src=DIR+T.peca+'.webp';
  $('tLicao').href='#'+l.id;$('tLicao').textContent='Ver a lição: '+l.nome;
  $('tSeguir').textContent=p<0?'Refazer a trilha':feitos(T.id)?'Continuar: etapa '+(p+1):'Começar';
  $('tSeguir').onclick=()=>{location.hash='t-'+T.id+'-'+(p<0?1:p+1)};
  $('etapas').innerHTML=Array.from({length:ETAPAS},(_,e)=>{const c=conta10(T.id,e);
    return'<a href="#t-'+T.id+'-'+(e+1)+'"><b>Etapa '+(e+1)+'</b><span class="pontos" aria-hidden="true">'+Array.from({length:POR_ETAPA},(_,i)=>'<i class="'+['','s','f'][nota(T.id,e*POR_ETAPA+i)]+'"></i>').join('')+'</span><small>'+c+' de '+POR_ETAPA+'</small></a>'}).join('');
}
const blocos={};
async function abreEtapa(e){
  const v=++vez,t=T;let l;mostra('carga');$('cargaTxt').textContent='Carregando…';$('cargaBt').hidden=true;
  try{l=blocos[t.id]=blocos[t.id]||await fetch('trilhas/'+t.id+'.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()})}
  catch(x){if(v!==vez)return;$('cargaTxt').textContent='Não consegui carregar os exercícios. Confira a internet e tente de novo.';$('cargaBt').hidden=false;$('cargaBt').onclick=()=>abreEtapa(e);return}
  if(v!==vez)return;
  treino.ultima=t.id;
  const base=e*POR_ETAPA;
  L={id:t.id,trilha:t,etapa:e,base,nome:t.nome,passos:l.slice(base,base+POR_ETAPA).map(([,fen,u])=>{const[antes,...linha]=u.split(' '),pretas=fen.split(' ')[1]==='w';
    return{fen,antes,faz:'linha',linha,vira:pretas,titulo:pretas?'Jogue com as pretas':'Jogue com as brancas',texto:t.ideia}})};
  mostra('licao');
  // volta para o primeiro que falta; etapa completa começa do início
  const i=L.passos.findIndex((_,i)=>!nota(t.id,base+i));abre(i<0?0:i);
}
function resultado(){
  const t=L.trilha,e=L.etapa,certas=L.passos.filter((_,i)=>nota(t.id,L.base+i)===2).length;
  T=t;mostra('fimEtapa');scrollTo(0,0);
  $('fTit').textContent='Etapa '+(e+1)+' concluída';
  $('fTxt').textContent=certas===POR_ETAPA?'Todos de primeira. Excelente!':certas+' de '+POR_ETAPA+' de primeira.';
  $('fPontos').innerHTML=$('pontos').innerHTML;$('fPontos').querySelector('.a').classList.remove('a');
  const ult=e===ETAPAS-1;$('fVai').textContent=ult?'Escolher outra trilha':'Ir para a etapa '+(e+2);$('fVai').href=ult?'#exercicios':'#t-'+t.id+'-'+(e+2);
  $('fDeNovo').onclick=()=>{const i=L.passos.findIndex((_,i)=>nota(t.id,L.base+i)<2);L.refaz=i>=0;mostra('licao');abre(i<0?0:i)};
  $('fDeNovo').textContent=certas===POR_ETAPA?'Refazer a etapa':'Refazer os que errei';
  $('fTrilha').href='#t-'+t.id;$('fTit').focus({preventScroll:true});
}

/* ---------- qual página mostrar ----------
   #exercicios = trilhas, #t-garfo = uma trilha, #t-garfo-3 = uma etapa, #garfo-cavalo = uma lição */
const TELAS=['lista','exercicios','trilha','licao','carga','fimEtapa'];
const mostra=q=>{for(const t of TELAS)$('p-'+t).hidden=t!==q};
function rotaPagina(){
  const h=location.hash.slice(1),m=/^t-([a-z0-9]+?)(?:-(\d+))?$/.exec(h);vez++;scrollTo(0,0);
  T=m&&TRILHAS.find(t=>t.id===m[1])||null;L=T?null:LICOES.find(l=>l.id===h)||null;P=null;
  if(T&&m[2]>=1&&m[2]<=ETAPAS)return abreEtapa(m[2]-1);
  if(T){paginaTrilha();mostra('trilha')}
  else if(L){mostra('licao');abre(0)}
  else if(h==='exercicios'){listaTrilhas();mostra('exercicios')}
  else{lista();mostra('lista')}
}
addEventListener('hashchange',rotaPagina);
// trocou o idioma no meio da lição: mostra o passo de novo
addEventListener('wako-idioma',()=>{if(L&&P)$('texto').innerHTML=(window.tr||String)(P.texto)});
rotaPagina();
}
