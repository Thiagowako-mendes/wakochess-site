// Wako Chess: campanha contra a IA. Usa o jogo por meio de window.WK (index.html); textos e chefões em campanha-dados.js.
{
const X=window.WK,D=window.WAKO_CAMPANHA||{},S=X.S,$=id=>document.getElementById(id);
const CK='wako-campanha',PC='PNBRQK';
// força de cada degrau. prof: lances à frente; ruido: imprecisão (100 = um peão); erro: chance de jogar qualquer coisa; ms: tempo do chefão para pensar
const FORCA=[{prof:1,ruido:240,erro:.3},{prof:1,ruido:140,erro:.1},{prof:2,ruido:90,erro:.03},{prof:2,ruido:20},{prof:3,ruido:10},{prof:12,ruido:0,ms:1800}];
const NIVEL=[1,1,2,2,3,3]; // nível equivalente, para o histórico
const mundos=Object.keys(D).filter(X.liberado);
const nomeMundo=k=>$('thSeg').querySelector('[data-v='+k+'] span').textContent;
let P={};try{P=JSON.parse(localStorage.getItem(CK))||{}}catch(e){}
if(typeof P!=='object'||Array.isArray(P))P={};
const vencidos=k=>Math.max(0,Math.min(6,P[k]|0));
const degraus=k=>[...D[k].rivais.map(([nome,fala])=>({nome,fala})),{...D[k].chefao,chefao:true}].map((r,i)=>({...r,i,k}));

/* ---------- IA ---------- */
function pensa(pos,vistas,o){
  const ms=legal(pos);if(!ms.length)return null;
  if(o.erro&&Math.random()<o.erro)return ms[Math.random()*ms.length|0];
  for(let i=ms.length;i>1;){const j=Math.random()*i--|0;[ms[i],ms[j]]=[ms[j],ms[i]]}
  if(o.ms&&pos.full<4)o={prof:2,ruido:25}; // começo variado, para o chefão não repetir sempre a mesma partida
  const fim=o.ms?Date.now()+o.ms:Infinity,TT=new Map(),hs={},ki=[],rep=new Set(vistas);let n=0;
  const forte=b=>b.some(p=>p&&sideOf(p)===pos.turn&&!'pk'.includes(p.toLowerCase()));
  function busca(pos,d,a,be,ply){
    if(!(++n&255)&&Date.now()>fim)throw fim;
    const k=key(pos);if(rep.has(k)||pos.half>=100)return 0;
    const ck=inCheck(pos);if(ck&&ply<16)d++;
    if(d<=0)return qs(pos,a,be,0);
    const t=TT.get(k);if(t&&t.d>=d&&(t.x===0||t.x>0&&t.v>=be||t.x<0&&t.v<=a))return t.v;
    if(o.ms&&!ck&&d>=3&&be<MATE/2&&forte(pos.b)&&evalSide(pos)>=be&&-busca({...pos,turn:opp(pos.turn),ep:-1},d-3,-be,1-be,ply+1)>=be)return be;
    const nota=m=>t&&t.m===m.f*64+m.t?1e9:(m.cap?1e6+VAL[m.cap]*10-VAL[pos.b[m.f].toLowerCase()]:0)+(m.pr?8e5:0)+(ki[ply]===m.f*64+m.t?5e5:0)+(hs[m.f*64+m.t]||0);
    const l=gen(pos);for(const m of l)m.n=nota(m);l.sort((x,y)=>y.n-x.n);
    let v=-Infinity,mm=0,i=0;const a0=a;
    for(const m of l){const np=make(pos,m);if(inCheck(np,pos.turn))continue;i++;
      let w;if(o.ms&&i>4&&d>=3&&!ck&&!m.cap&&!m.pr){w=-busca(np,d-2,-a-1,-a,ply+1);if(w>a)w=-busca(np,d-1,-be,-a,ply+1)}else w=-busca(np,d-1,-be,-a,ply+1);
      if(w>v){v=w;mm=m.f*64+m.t}if(v>a)a=v;
      if(a>=be){if(!m.cap){ki[ply]=mm;hs[mm]=(hs[mm]||0)+d*d}break}}
    if(!i)return ck?ply-MATE:0;
    if(Math.abs(v)<MATE/2)TT.set(k,{d,v,m:mm,x:v>=be?1:v<=a0?-1:0});
    return v;
  }
  let best=order(ms)[0];
  try{for(let d=o.ms?1:o.prof;d<=o.prof;d++){
    let b=null,bv=-Infinity;
    for(const m of ms){const v=-busca(make(pos,m),d-1,-Infinity,o.ruido?Infinity:-bv,1)+Math.random()*(o.ruido||0);if(v>bv){bv=v;b=m}}
    best=b;ms.splice(ms.indexOf(b),1);ms.unshift(b);
    if(bv>MATE/2)break;
  }}catch(e){if(e!==fim)throw e}
  return best;
}
const fonte=()=>X.motor()+'\n'+pensa;
let wk=null,local=null,pend=null;
function lance(pos,keys,o){
  if(pend){wk.terminate();wk=null;pend(null);pend=null} // o pedido anterior já não vale
  // só o que já se repetiu conta como empate para a IA
  const vistas=keys.filter((k,i)=>keys.indexOf(k)!==i);
  const aqui=()=>{local=local||new Function(fonte()+';return pensa')();return local(pos,vistas,o)};
  const acha=m=>m&&X.legal(pos).find(x=>x.f===m.f&&x.t===m.t&&x.pr===m.pr);
  try{if(!wk&&wk!==false){const u=URL.createObjectURL(new Blob([fonte()+';onmessage=e=>postMessage(pensa(...e.data))'],{type:'text/javascript'}));wk=new Worker(u)}}catch(e){wk=false}
  if(!wk)return Promise.resolve(acha(aqui()));
  return new Promise(r=>{const w=wk;pend=r;
    w.onmessage=e=>{pend=null;r(acha(e.data))};
    w.onerror=e=>{e.preventDefault();w.terminate();wk=false;pend=null;r(acha(aqui()))};
    w.postMessage([pos,vistas,o])});
}
X.campanha={pensa,FORCA}; // usado por ferramentas/testar-campanha.js

/* ---------- telas ---------- */
const box=$('newG').closest('.box'),painel=document.createElement('div'),ov=document.createElement('div');
painel.id='campBox';ov.id='campOv';ov.className='ov';ov.hidden=true;ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Campanha');
box.prepend(painel);$('stage').append(ov);
let tela='fora',mundo=mundos.includes(S.board)?S.board:mundos[0],rival=null,fim=null,antes=null;
const retrato=(r,c)=>{const arte=r.chefao&&r.arte;
  return'<span class="ret '+(c||'')+(r.chefao?' chf':'')+(arte?' arte':'')+'" style="--cen:url(thumbs/'+r.k+'.webp)"><img src="'+(arte?'boards/'+r.k+'/chefao.webp':'chars/b'+PC[r.i]+'.webp')+'" alt=""></span>'};
const CAD='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',OK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const placar=k=>{const v=vencidos(k);return v>=6?'Chefão derrotado. Cenário conquistado!':v+' de 6 vencidos'};
function lista(){
  const l=degraus(mundo),v=vencidos(mundo);
  let h='<div class="cph"><button class="ghost" data-a="sair">Voltar</button><div><b>Campanha: '+nomeMundo(mundo)+'</b><small>'+placar(mundo)+'</small></div></div>';
  if(mundos.length>1)h+='<div class="scn cpm">'+mundos.map(k=>'<button data-m="'+k+'" aria-pressed="'+(k===mundo)+'"><img src="thumbs/'+k+'.webp" alt=""><span>'+nomeMundo(k)+'</span></button>').join('')+'</div>';
  h+='<ol class="cpl">'+l.map(r=>{const st=r.i<v?'ok':r.i===v?'vez':'cad';
    return'<li><button class="'+st+(r.chefao?' chefe':'')+'" data-r="'+r.i+'"'+(st==='cad'?' disabled':'')+'>'+retrato(r)+'<span class="tx">'+(r.chefao?'<em>Chefão</em>':'')+'<b>'+r.nome+'</b><small>'+(st==='ok'?'Vencido. Jogar de novo':st==='vez'?'Enfrentar agora':'Vença '+l[r.i-1].nome+' para liberar')+'</small></span>'+(st==='ok'?OK:st==='cad'?CAD:'')+'</button></li>'}).join('')+'</ol>';
  h+='<p class="note">Você joga de brancas, sem dica e sem desfazer. O progresso fica guardado neste navegador.'+(mundos.length<Object.keys(D).length?' Cada novo cenário traz outro chefão.':'')+'</p>';
  return h;
}
function luta(){
  const r=rival,prox=fim==='v'&&!r.chefao;
  return'<div class="cpr">'+retrato(r,'g')+'<div>'+(r.chefao?'<em>Chefão</em>':'<em>Rival '+(r.i+1)+' de 6</em>')+'<b>'+r.nome+'</b><p>“'+r.fala+'”</p></div></div>'+
    (prox?'<button class="big" data-a="prox">Próximo rival</button>':'')+
    '<button class="big'+(fim&&!prox?'':' ghost')+'" data-a="denovo">'+(fim?'Jogar de novo':'Recomeçar partida')+'</button><button class="big ghost" data-a="lista">'+(fim?'Ver campanha':'Desistir e voltar')+'</button>';
}
function pinta(){
  document.body.classList.toggle('emcampanha',tela!=='fora');document.body.classList.toggle('emluta',tela==='luta');
  painel.innerHTML=tela==='luta'?luta():tela==='lista'?lista():
    '<button class="aprende cpe" data-a="abrir">'+retrato(degraus(mundo)[5])+'<span><b>Campanha</b>'+(vencidos(mundo)>=6?'Cenário '+nomeMundo(mundo)+' conquistado':'Vença cinco rivais e enfrente o chefão')+'</span></button>';
}
function mostra(h){ov.innerHTML='<div class="card cpc">'+h+'</div>';ov.hidden=false;const b=ov.querySelector('button');if(b)b.focus({preventScroll:true})}
function comeca(r){
  if(!antes)antes={mode:S.mode,me:S.me,lvl:S.lvl,board:S.board};
  rival=r;fim=null;tela='luta';
  Object.assign(S,{mode:'ai',me:'w',lvl:NIVEL[r.i]});
  X.rival={nome:r.nome,lance:(p,k)=>lance(p,k,FORCA[r.i]),fim:acabou,
    pinta(st,sub){registra();if(X.over){if(X.over.t==='mate')sub.textContent=X.over.w==='w'?'Você venceu.':r.nome+' venceu.'}
      else if(/^Computador/.test(st.textContent))st.textContent=r.nome+' pensa';
      else if(/computador$/.test(st.textContent))st.textContent='Vez de '+r.nome}};
  if(S.board!==r.k)$('thSeg').querySelector('[data-v='+r.k+']').click();
  X.novo();pinta();
  mostra(retrato(r,'g')+(r.chefao?'<em>Chefão</em>':'')+'<h2>'+r.nome+'</h2><p>“'+r.fala+'”</p><button data-a="fecha">Começar</button>');
  const y=$('stage').getBoundingClientRect();if(y.top<0||y.bottom>innerHeight)$('topBar').scrollIntoView({block:'start',behavior:'smooth'});
}
// guarda a vitória assim que o xeque-mate acontece, mesmo que a pessoa saia durante a batalha final
function registra(){
  if(!rival||fim||!X.over)return;
  fim=X.over.t!=='mate'?'e':X.over.w==='w'?'v':'d';
  if(fim==='v'&&rival.i===vencidos(rival.k)){P[rival.k]=rival.i+1;try{localStorage.setItem(CK,JSON.stringify(P))}catch(e){}}
  pinta();
}
function acabou(){
  registra();
  if(X.onEnd)X.onEnd(); // decide se dá para criar o vídeo da partida
  const vid=$('mkVid')&&!$('mkVid').hidden?'<button class="ghost cpv" data-a="video">🎬 Criar vídeo da partida</button>':'';
  const r=rival,p=degraus(r.k)[r.i+1],lst='<button class="ghost" data-a="lista">Ver campanha</button>';
  if(fim==='v')mostra(retrato(r,'g cai')+'<h2>'+(r.chefao?'Chefão derrotado!':'Vitória!')+'</h2><p>'+(r.chefao?'Você venceu '+r.nome+' e conquistou o cenário '+nomeMundo(r.k)+'.':'Você venceu '+r.nome+'. '+(p.chefao?'Agora só falta o chefão: ':'Próximo rival: ')+p.nome+'.')+'</p><div class="row">'+(p?'<button data-a="prox">'+(p.chefao?'Enfrentar o chefão':'Próximo rival')+'</button>'+lst:lst+'<button class="ghost" data-a="fecha">Ver tabuleiro</button>')+'</div>'+vid);
  else mostra(retrato(r,'g')+'<h2>'+(fim==='e'?'Empate':'Não foi desta vez')+'</h2><p>'+(fim==='e'?'Para avançar é preciso vencer '+r.nome+'.':r.nome+' venceu. Tente de novo!')+'</p><div class="row"><button data-a="denovo">Tentar de novo</button>'+lst+'</div>'+vid);
}
function solta(){
  ov.hidden=true;X.rival=null;rival=null;fim=null;
  if(antes){const a=antes,b=a.board;antes=null;Object.assign(S,{mode:a.mode,me:a.me,lvl:a.lvl});
    $('thSeg').querySelector('[data-v='+b+']').click();X.novo()} // o clique também salva as escolhas da pessoa
}
function clique(e){
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const a=b.dataset.a;
  if(b.dataset.m){mundo=b.dataset.m;pinta()}
  else if(b.dataset.r)comeca(degraus(mundo)[+b.dataset.r]);
  else if(a==='abrir'){if(S.mode==='online'){$('modeSeg').querySelector('[data-v=ai]').click();if(S.mode==='online')return}tela='lista';pinta()}
  else if(a==='sair'){tela='fora';pinta()}
  else if(a==='lista'){solta();tela='lista';pinta();if(innerWidth<=960)painel.scrollIntoView({block:'start',behavior:'smooth'})}
  else if(a==='denovo')comeca(rival);
  else if(a==='prox')comeca(degraus(rival.k)[rival.i+1]);
  else if(a==='video')$('mkVid').click();
  else if(a==='fecha')ov.hidden=true;
}
painel.addEventListener('click',clique);ov.addEventListener('click',clique);
// ao abrir Puzzles ou Histórico, a partida da campanha espera; a janela dela não pode ficar por cima
$('tabSeg').addEventListener('click',()=>{ov.hidden=true});
if(mundos.length)pinta();
}
