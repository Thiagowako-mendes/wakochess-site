// Wako Chess: abas Puzzles e Histórico. Usa o tabuleiro do jogo por meio de window.WK (index.html).
{
const X=window.WK,$=id=>document.getElementById(id);
const tr=window.tr||(s=>s); // inglês: ver ../idioma/idioma.js
const PL=Object.assign({puzzlesPorDia:3,partidasNoHistorico:5,aVenda:false},window.WAKO_PLANO);
const get=(k,d)=>{try{return Object.assign(d,JSON.parse(localStorage.getItem(k)||'{}'))}catch(e){return d}};
const put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
// Quem assina é conhecido pelo servidor (conta/conta.js). Para ver o modo assinante sem assinar: jogar/?assinante=teste
// (e ?assinante=nao para voltar).
const q=new URLSearchParams(location.search).get('assinante');
try{if(q==='teste')localStorage.setItem('wako-assinante-teste','1');else if(q)localStorage.removeItem('wako-assinante-teste')}catch(e){}
const assinante=()=>{if(window.WakoConta&&WakoConta.assinante())return true;try{return localStorage.getItem('wako-assinante-teste')==='1'}catch(e){return false}};
const plus=(t,d)=>'<div class="plus"><b>'+t+'</b>'+d+(PL.aVenda?'':' O plano pago chega em breve.')+'</div>';
const nomeSq=i=>'abcdefgh'[i&7]+(8-(i>>3)),sq=n=>'abcdefgh'.indexOf(n[0])+(8-n[1])*8;
const uci=m=>nomeSq(m.f)+nomeSq(m.t)+(m.pr||'');
const acha=(pos,u)=>X.legal(pos).find(m=>uci(m)===u);
const plural=n=>n+(n===1?' lance':' lances');
const fimDe=u=>u.split(' ').length;
let tab='jogar',guardado=null;

/* ---------- histórico ---------- */
const HK='wako-historico';
let jogos=get(HK,{l:[]}).l,atual=null,aberto=null,mostrar=100;
if(!Array.isArray(jogos))jogos=[];
function gravar(){while(!put(HK,{l:jogos})&&jogos.length>1)jogos.shift()}
X.onNew=()=>{atual=null;enviar()};
X.onMove=()=>{
  const S=X.S,h=X.hist;
  if(!atual){if(!h.length)return;const o=S.mode==='online'&&X.sala;
    atual=o&&jogos.find(j=>j.sala===o.id)||null;
    if(!atual){atual={id:Date.now(),mode:S.mode,lvl:S.lvl,me:o?o.me:S.me};if(o)atual.sala=o.id;const d=dono();if(d)atual.d=d;jogos.push(atual)}}
  atual.board=S.board;atual.lvl=S.lvl;atual.u=h.map(x=>uci(x.m)).join(' ');atual.res=X.over?{t:X.over.t,w:X.over.w}:null;
  if(!h.length){jogos=jogos.filter(j=>j!==atual);atual=null}
  gravar();if(X.over)enviar();
};
/* Histórico na conta de quem assina: as partidas daqui sobem, e as de outros aparelhos aparecem na lista.
   d: conta que jogou a partida (uma partida de outra conta nunca sobe). s: o que já foi guardado na conta. */
const C=()=>window.WakoConta,dono=()=>C()&&C().logado?C().dono():null,naConta=()=>C()&&C().assinante()?dono():null;
const marca=g=>g.u.length+(g.res?'f':''),semConta=g=>{const{d,s,...r}=g;return r};
let nuvem=[],nuvemDe=null,temMais=false,lendo=false,falhou=false,enviando=false,deNovo=false;
async function enviar(){
  const eu=naConta();if(!eu)return;if(enviando){deNovo=true;return}
  enviando=true;
  try{for(;;){
    const l=jogos.filter(g=>g.u&&(!g.d||g.d===eu)&&g.s!==marca(g)&&!(g===atual&&!g.res)).slice(0,50);if(!l.length)break;
    const m=l.map(marca);if(await C().historico('guardar_historico',{jogos:l.map(semConta)})<0||dono()!==eu)break;
    l.forEach((g,i)=>{g.d=eu;g.s=m[i]});gravar();
  }}catch(e){}// sem internet: tenta de novo na próxima partida, ao voltar a conexão ou ao abrir o jogo
  enviando=false;if(deNovo){deNovo=false;enviar()}
}
async function baixarNuvem(mais){
  const eu=naConta();if(!eu||lendo)return;
  if(eu!==nuvemDe){nuvem=[];nuvemDe=eu;mais=false}
  lendo=true;falhou=false;
  try{
    const l=await C().historico('meu_historico',{antes:mais&&nuvem.length?nuvem.at(-1).id:null});
    if(dono()===eu){temMais=l.length===100;nuvem=(mais?nuvem:[]).concat(l.map(x=>({...x.jogo,id:+x.id,res:x.jogo.res||null})))}
  }catch(e){falhou=true}
  lendo=false;if(dono()!==eu)baixarNuvem();if(tab==='historico')pintaHx();
}
// a mesma partida pode estar aqui e na conta: fica a daqui, a não ser que a da conta tenha ido mais longe
function lista(){
  if(!naConta()||nuvemDe!==dono())return[...jogos].sort((a,b)=>b.id-a.id);
  const l=[...jogos],id=new Map(l.map((g,i)=>[g.id,i])),sala=new Map(l.map((g,i)=>[g.sala,i]).filter(x=>x[0]));
  for(const n of nuvem){
    const i=id.get(n.id)??(n.sala&&sala.has(n.sala)&&Math.abs(l[sala.get(n.sala)].id-n.id)<6912e5?sala.get(n.sala):undefined);
    if(i===undefined)l.push(n);else if(l[i]!==atual&&(n.res&&!l[i].res||!!n.res===!!l[i].res&&n.u.length>l[i].u.length))l[i]=n;
  }
  l.sort((a,b)=>b.id-a.id);
  // enquanto há mais para buscar, o que é mais antigo que a última página da conta espera a vez, para a ordem não pular
  return temMais?l.filter(g=>g.id>=nuvem.at(-1).id):l;
}
for(const ev of['wako-assinante','wako-conta','online'])addEventListener(ev,()=>{
  if(nuvemDe&&nuvemDe!==naConta()){if(aberto&&nuvem.includes(aberto.g))aberto=null;nuvem=[];nuvemDe=null;temMais=false}
  enviar();if(tab==='historico'){if(naConta()&&!nuvemDe)baixarNuvem();else pintaHx()}
});
addEventListener('load',()=>enviar());
const NIV={1:'fácil',2:'médio',3:'difícil'};
const titulo=g=>g.mode==='ai'?'Contra o computador ('+NIV[g.lvl]+')':g.mode==='online'?'Com um amigo, on-line':'Dois jogadores';
function resultado(g){
  if(!g.res)return'Não terminada';
  if(!g.res.w)return'Empate';
  return g.mode!=='2p'?(g.res.w===g.me?'Vitória':'Derrota'):(g.res.w==='w'?'Vitória das brancas':'Vitória das pretas');
}
const quando=g=>new Date(g.id).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
function rever(g){
  let pos=X.start(),hist=[],keys=[X.key(pos)];
  for(const u of g.u.split(' ')){const m=acha(pos,u);if(!m)break;hist.push({before:pos,m,s:X.san(pos,m,X.legal(pos))});pos=X.make(pos,m);keys.push(X.key(pos))}
  aberto={g,hist,keys,fim:pos,i:hist.length};irPara(hist.length);
}
const quemJoga=a=>s=>a.g.mode!=='2p'?(s===a.g.me?'Você':a.g.mode==='ai'?'Computador':'Adversário'):X.NAME[s],virado=a=>a.g.mode!=='2p'&&a.g.me==='b';
function irPara(i){
  const a=aberto;a.i=i=Math.max(0,Math.min(a.hist.length,i));
  X.ctl={human:()=>false,check:()=>false,after(){},who:quemJoga(a),
    status:()=>['Revendo a partida',a.i?'Lance '+a.i+' de '+a.hist.length+': '+a.hist[a.i-1].s:'Posição inicial, '+a.hist.length+' lances pela frente.']};
  X.set({pos:i<a.hist.length?a.hist[i].before:a.fim,hist:a.hist.slice(0,i),keys:a.keys.slice(0,i+1),over:null,flip:virado(a)});
  if(X.analise&&X.analise.ativa())X.analise.mudou();else pintaHx();
}
function pgn(a){
  const g=a.g,d=new Date(g.id),dois=n=>String(n).padStart(2,'0'),EN={R:'K',D:'Q',T:'R',C:'N'};
  const res=!g.res?'*':!g.res.w?'1/2-1/2':g.res.w==='w'?'1-0':'0-1';
  const nome=s=>g.mode==='ai'?(s===g.me?'Jogador':'Computador ('+NIV[g.lvl]+')'):g.mode==='online'?(s===g.me?'Jogador':'Adversário'):(s==='w'?'Brancas':'Pretas');
  const tags={Event:'Wako Chess',Site:'https://wakochess.com.br',Date:d.getFullYear()+'.'+dois(d.getMonth()+1)+'.'+dois(d.getDate()),Round:'-',White:nome('w'),Black:nome('b'),Result:res};
  const lances=a.hist.map((h,i)=>(i%2?'':(i/2+1)+'. ')+h.s.replace(/[RDTC]/g,c=>EN[c])).join(' ');
  return Object.entries(tags).map(([k,v])=>'['+k+' "'+tr(v)+'"]').join('\n')+'\n\n'+lances+' '+res+'\n';
}
function baixar(a){const u=URL.createObjectURL(new Blob([pgn(a)],{type:'application/x-chess-pgn'})),l=document.createElement('a');l.href=u;l.download='wako-chess-'+a.g.id+'.pgn';l.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
const paraVideo=a=>({hist:a.hist,fim:a.fim,over:a.g.res,mode:a.g.mode,lvl:a.g.lvl,me:a.g.mode==='2p'?null:a.g.me,board:a.g.board});
function pintaHx(){
  const as=assinante(),conta=naConta(),todos=lista(),vis=todos.slice(0,as?mostrar:PL.partidasNoHistorico),resto=todos.length-vis.length;
  let h='<label class="sec">Suas partidas</label>';
  if(!aberto&&vis.length)h+='<p class="note">Toque em uma partida para rever e analisar com o treinador.</p>';
  if(aberto)h+='<div class="nav4"><button class="ghost" data-n="ini" aria-label="Início">⏮</button><button class="ghost" data-n="ant" aria-label="Lance anterior">◀</button><button class="ghost" data-n="prox" aria-label="Próximo lance">▶</button><button class="ghost" data-n="fim" aria-label="Fim">⏭</button></div>'+(X.analise&&X.analise.pode(aberto.g)?'<button class="big" data-n="an">'+(X.analise.pronta(aberto.g)?'Ver análise do treinador':'Analisar com o treinador')+'</button>':'')+'<button class="big ghost" data-n="pgn">Baixar partida (PGN)</button>'+(X.video&&X.video.pode(paraVideo(aberto))?'<button class="big" data-n="vid">🎬 Criar vídeo da partida</button>':'');
  h+=vis.length?'<ul class="hx">'+vis.map(g=>'<li><button data-g="'+g.id+'" aria-pressed="'+!!(aberto&&aberto.g.id===g.id)+'">'+resultado(g)+'<small>'+titulo(g)+' · '+plural(Math.ceil(fimDe(g.u)/2))+'<br>'+quando(g)+'</small></button></li>').join('')+'</ul>'
    :'<p class="note">As partidas que você jogar aparecem aqui para rever lance a lance.</p>';
  if(as&&(resto>0||conta&&temMais))h+='<button class="big ghost" data-n="mais"'+(lendo?' disabled':'')+'>Ver partidas mais antigas</button>';
  if(resto>0&&!as)h+=plus(resto===1?'Mais 1 partida guardada':'Mais '+resto+' partidas guardadas','O histórico completo faz parte do plano pago. No grátis ficam as últimas '+PL.partidasNoHistorico+'.');
  h+='<p class="note">'+(!conta?'As partidas ficam guardadas neste navegador.':falhou?'Não deu para buscar as partidas da sua conta. Confira sua internet.':lendo&&!nuvem.length?'Buscando as partidas da sua conta…':'As partidas ficam guardadas na sua conta e aparecem em qualquer aparelho em que você entrar.')+'</p>'+(conta&&falhou?'<button class="big ghost" data-n="denovo">Tentar de novo</button>':'');
  $('hxBox').innerHTML=h;
}
$('hxBox').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.g){const g=lista().find(j=>j.id===+b.dataset.g);if(g)rever(g);return}
  const n=b.dataset.n;
  if(n==='denovo')return baixarNuvem();
  if(n==='mais'){mostrar+=100;if(temMais&&lista().length<mostrar)baixarNuvem(true);return pintaHx()}
  const i=aberto.i;
  if(n==='an')return X.analise.abre(aberto);
  if(n==='pgn')return baixar(aberto);
  if(n==='vid')return X.video.abre(paraVideo(aberto));
  irPara(n==='ini'?0:n==='ant'?i-1:n==='prox'?i+1:1e4);
  const f=$('hxBox').querySelector('[data-n='+n+']');if(f)f.focus({preventScroll:true});
});
addEventListener('keydown',e=>{if(tab==='historico'&&aberto&&!e.target.closest('input')){if(e.key==='ArrowLeft'){e.preventDefault();irPara(aberto.i-1)}if(e.key==='ArrowRight'){e.preventDefault();irPara(aberto.i+1)}}});

// usado pela análise com treinador (analise/analise.js)
X.historico={assinante,irPara,virado,quem:quemJoga,ultima:()=>atual,
  emJogo:g=>g===atual&&!g.res||g.mode==='online'&&!g.res,
  analisaUltima(){const g=atual;if(!g)return;abre('historico');rever(g);X.analise.abre(aberto)},
  volta(g){$('hxBox').hidden=false;rever(g)}};

/* ---------- puzzles ---------- */
const PK='wako-puzzles',hoje=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const T=get(PK,{niv:'facil',dia:'',usados:0,ok:0,seq:0,vistos:[],cur:null});
const TEMA={fork:'garfo',pin:'cravada',skewer:'espeto',discoveredAttack:'ataque descoberto',discoveredCheck:'xeque descoberto',doubleCheck:'xeque duplo',sacrifice:'sacrifício',deflection:'desvio',attraction:'atração',hangingPiece:'peça solta',trappedPiece:'peça presa',backRankMate:'mate na última fileira',smotheredMate:'mate sufocado',mateIn1:'mate em 1',mateIn2:'mate em 2',mateIn3:'mate em 3',mateIn4:'mate em 4',promotion:'promoção',zugzwang:'zugzwang',interference:'interferência',intermezzo:'lance intermediário',quietMove:'lance silencioso',defensiveMove:'lance de defesa',capturingDefender:'captura do defensor',clearance:'abertura de linha',xRayAttack:'raio X',exposedKing:'rei exposto',advancedPawn:'peão avançado',attackingF2F7:'ataque em f2/f7',kingsideAttack:'ataque na ala do rei',queensideAttack:'ataque na ala da dama',endgame:'final',middlegame:'meio-jogo',opening:'abertura'};
let ix=null,blocos={},pz=null,carregando=false,erro='',modo='treino';
const salva=()=>put(PK,T);
function vira(){if(T.dia!==hoje()){T.dia=hoje();T.usados=0}}
const restam=()=>{vira();return assinante()?Infinity:Math.max(0,PL.puzzlesPorDia-T.usados)};
const json=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r.json()};
async function sorteia(){
  ix=ix||await json('puzzles/index.json');
  const n=ix[T.niv],vistos=new Set(T.vistos),ordem=[...Array(n).keys()].sort(()=>Math.random()-.5);
  for(const volta of[0,1]){
    for(const k of ordem){const a=T.niv+'-'+k,l=blocos[a]=blocos[a]||await json('puzzles/'+a+'.json'),livres=volta?l:l.filter(p=>!vistos.has(p[0]));
      if(livres.length)return livres[Math.random()*livres.length|0]}
  }
}
function lerFen(f){const[b,t,c,e]=f.split(' '),v=[];for(const ch of b.replace(/\//g,''))if(ch>'0'&&ch<'9')v.push(...Array(+ch).fill(null));else v.push(ch);return{b:v,turn:t,cast:c==='-'?'':c,ep:e==='-'?-1:sq(e),half:0,full:1}}
async function novoPz(repetir){
  if(carregando)return;
  pz=null;erro='';
  if(!restam()&&!(repetir&&T.cur)){telaVazia();return}
  carregando=true;pintaPz();
  try{if(!(repetir&&T.cur))T.cur={p:await sorteia(),tocado:false,erro:false};salva()}
  catch(e){erro='Não consegui carregar os puzzles. Confira a internet e tente de novo.'}
  carregando=false;
  if(tab!=='puzzles')return;
  if(modo!=='treino')return inicia();
  if(erro){telaVazia();return}
  montaPz();
}
const inicia=()=>modo==='dia'?novoDia():novoPz(true);
// no celular o painel fica embaixo do tabuleiro: volta para ele quando há algo novo para ver
const mostraTab=()=>$('stage').scrollIntoView({block:'nearest',behavior:'smooth'});
function montaPz(){
  const dia=modo==='dia',[id,fen,lances,nota,temas]=dia?doDia():T.cur.p,u=lances.split(' ');
  let pos=lerFen(fen);const eu=pos.turn==='w'?'b':'w',hist=[],keys=[X.key(pos)];
  // o puzzle do dia continua de onde parou, mesmo depois de recarregar a página
  if(dia)for(const x of u.slice(0,D.i)){const m=acha(pos,x);hist.push({before:pos,m,s:X.san(pos,m,X.legal(pos))});pos=X.make(pos,m);keys.push(X.key(pos))}
  pz={id,u,i:hist.length,eu,nota,temas:temas.split(' '),fim:dia&&D.fim,msg:'',dia,auto:dia&&D.sol};const P=pz;$('diaOv').hidden=true;
  X.ctl={quick:true,human:()=>!P.fim&&X.pos.turn===eu&&P.i%2===1&&!P.auto,
    who:s=>s===eu?'Você':'Adversário',
    check(m){toca();const r=P.u[P.i];
      if(uci(m)===r){P.msg='';X.ctl.quick=false;return true}
      // outro lance que também dá mate vale como acerto
      const n=X.make(X.pos,m);if(X.inCheck(n)&&!X.legal(n).length){P.u=[...P.u.slice(0,P.i),uci(m)];X.ctl.quick=false;return true}
      falha();P.msg='Esse não é o melhor lance. Tente de novo.';pintaPz();return false},
    after(){if(P!==pz)return;P.i++;X.ctl.quick=true;if(P.dia)anotaDia(P);
      if(P.i>=P.u.length)return acabou();
      X.update();if(P.i%2===0||P.auto)setTimeout(()=>segue(P),P.auto?700:350);else pintaPz()},
    status(){
      if(P.fim)return[P.fim==='ok'?'Puzzle resolvido!':P.fim==='ajuda'?'Resolvido com ajuda':'Essa era a solução',P.temas.map(t=>TEMA[t]).filter(Boolean).slice(0,2).join(', ').replace(/^./,c=>'Tema: '+c)];
      return[P.i%2?'Sua vez: jogue de '+(eu==='w'?'brancas':'pretas'):'Vez do adversário',P.msg||'Encontre o melhor lance.']}};
  X.set({pos,hist,keys,over:null,flip:eu==='b'});
  pintaPz();mostraTab();if(P.i%2===0||P.auto)setTimeout(()=>segue(P),700);
}
function segue(P){if(P!==pz||tab!=='puzzles'||P.fim)return;const m=acha(X.pos,P.u[P.i]);if(m)X.play(m)}
function toca(){if(pz.dia)return;if(!T.cur.tocado){vira();T.cur.tocado=true;T.usados++;salva()}}
function falha(ajuda){if(pz&&pz.dia)return falhaDia(ajuda);if(!T.cur.erro){T.cur.erro=true;T.seq=0;salva()}}
function acabou(){
  if(pz.dia)return acabouDia();
  pz.fim=pz.auto?'sol':T.cur.erro?'ajuda':'ok';
  if(pz.fim==='ok'){T.ok++;T.seq++}
  T.vistos.push(pz.id);if(T.vistos.length>8000)T.vistos.splice(0,1000);
  T.cur=null;salva();X.update();pintaPz();
  if(X.onPuzzle)X.onPuzzle();
}
function telaVazia(){
  const pos=X.start();
  X.ctl={human:()=>false,check:()=>false,after(){},who:s=>X.NAME[s],status:()=>erro?['Sem conexão',erro]:['Por hoje é só','Amanhã tem mais puzzles para você.']};
  X.set({pos,hist:[],keys:[X.key(pos)],over:null,flip:false});pintaPz();
}
function pintaPz(){
  const r=restam(),as=assinante(),ativo=pz&&!pz.fim;
  let h='<div class="seg" role="group" aria-label="Tipo de puzzle">'+[['dia','Puzzle do dia'],['treino','Treino']].map(([v,n])=>'<button data-modo="'+v+'" aria-pressed="'+(modo===v)+'">'+n+'</button>').join('')+'</div>';
  if(modo==='dia'){$('pzBox').innerHTML=h+painelDia(ativo);return}
  h+='<div class="pzst"><div><b>'+T.ok+'</b>resolvidos</div><div><b>'+T.seq+'</b>em sequência</div><div><b>'+(as?'∞':r)+'</b>'+(as?'sem limite':r===1?'resta hoje':'restam hoje')+'</div></div>';
  h+='<label>Nível</label><div class="seg" id="pzNiv">'+[['facil','Fácil'],['medio','Médio'],['dificil','Difícil']].map(([v,n])=>'<button data-niv="'+v+'" aria-pressed="'+(T.niv===v)+'">'+n+'</button>').join('')+'</div>';
  if(carregando)h+='<p class="note">Carregando…</p>';
  else if(ativo)h+='<div class="tools" style="grid-template-columns:1fr 1fr;margin-top:10px"><button class="ghost" data-a="dica">Dica</button><button class="ghost" data-a="sol">Ver solução</button></div>'+(r||!T.cur.tocado?'<button class="big ghost" data-a="prox">Pular este</button>':'');
  else if(erro)h+='<button class="big" data-a="prox" style="margin-top:10px">Tentar de novo</button>';
  else if(r)h+='<button class="big" data-a="prox" style="margin-top:10px">Próximo puzzle</button>';
  if(!as&&!r)h+=plus('Puzzles ilimitados','No grátis são '+PL.puzzlesPorDia+' por dia. No plano pago você joga quantos quiser.');
  h+='<a href="../aprender/index.html#exercicios" style="display:grid;place-items:center;min-height:44px;margin-top:8px;color:#1f7a55;font-weight:600;text-underline-offset:3px">Treinar por tema</a><p class="note">Puzzles tirados de partidas reais, da base aberta do Lichess.</p>';
  $('pzBox').innerHTML=h;
}
$('pzBox').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||carregando)return;
  if(b.dataset.modo){if(b.dataset.modo!==modo){modo=b.dataset.modo;inicia()}return}
  if(b.dataset.niv){if(b.dataset.niv===T.niv)return;T.niv=b.dataset.niv;salva();
    // troca na hora só se o puzzle atual ainda não foi mexido; senão vale para o próximo
    if(!T.cur||!T.cur.tocado){if(!pz||!pz.fim){T.cur=null;novoPz()}else pintaPz()}else pintaPz();return}
  const a=b.dataset.a,vez=pz&&X.ctl.human();
  if(a==='copia')return copia(b);
  if(a==='dia')return novoDia();
  if(a==='prox'){if(T.cur&&T.cur.tocado){falha();T.vistos.push(T.cur.p[0])}T.cur=null;salva();novoPz()}
  else if(a==='dica'&&vez){toca();falha(true);const m=acha(X.pos,pz.u[pz.i]);pz.msg='O lance certo está marcado no tabuleiro.';X.hint(m);pintaPz();mostraTab()}
  else if(a==='sol'&&vez){toca();falha(true);if(pz.dia){D.sol=true;salvaD()}pz.auto=true;mostraTab();segue(pz)}
});

/* ---------- puzzle do dia: o mesmo para todos, grátis e fora do limite diário ---------- */
// A fila fica em puzzles/dia.json (ferramentas/gerar-puzzle-do-dia.py). O dia vira à meia-noite de Brasília.
const DK='wako-puzzle-dia',BRT=108e5,DIA=864e5,ANTES=Date.UTC(2026,11,22)/DIA; // nº 1 = 23/12/2026
const D=get(DK,{n:0,i:0,marcas:[],errou:false,ajuda:false,erros:0,sol:false,fim:'',seq:0,melhor:0,ok:0,ultimo:0});
const nDia=()=>Math.max(1,Math.floor((Date.now()-BRT)/DIA)-ANTES),salvaD=()=>put(DK,D);
const QUAD={ok:'🟩',erro:'🟨',ajuda:'🟥',sol:'⬛'},QUAD_T={ok:'acertou de primeira',erro:'acertou depois de errar',ajuda:'acertou com dica',sol:'viu a solução'};
let dias=null;
const doDia=()=>dias[(D.n-1)%dias.length];
const seqDia=()=>D.ultimo>=nDia()-1?D.seq:0;
const feito=()=>D.n===nDia()&&!!D.fim;
async function novoDia(){
  if(carregando)return;
  pz=null;erro='';$('diaOv').hidden=true;
  if(D.n!==nDia()){Object.assign(D,{n:nDia(),i:0,marcas:[],errou:false,ajuda:false,erros:0,sol:false,fim:''});salvaD()}
  carregando=true;pintaPz();
  try{dias=dias||await json('puzzles/dia.json')}catch(e){erro='Não consegui carregar o puzzle do dia. Confira a internet e tente de novo.'}
  carregando=false;
  if(tab!=='puzzles')return;
  if(modo!=='dia')return inicia();
  if(erro)telaVazia();else montaPz();
}
function falhaDia(ajuda){if(ajuda)D.ajuda=true;else{D.errou=true;D.erros++}salvaD()}
function anotaDia(P){
  D.i=P.i;
  if(P.i%2===0){D.marcas.push(P.auto?'sol':D.ajuda?'ajuda':D.errou?'erro':'ok');D.errou=D.ajuda=false}
  salvaD();
}
function acabouDia(){
  D.fim=pz.fim=pz.auto?'sol':D.marcas.includes('ajuda')?'ajuda':'ok';
  if(D.fim==='sol')D.seq=0;
  else{D.seq=D.ultimo===D.n-1?D.seq+1:1;D.ultimo=D.n;D.ok++;D.melhor=Math.max(D.melhor,D.seq)}
  if(!T.vistos.includes(pz.id)){T.vistos.push(pz.id);salva()}
  salvaD();X.update();pintaPz();pintaConvite();
  if(X.onPuzzle)X.onPuzzle(D.marcas.every(m=>m==='ok'));
  const P=pz;setTimeout(()=>{if(P===pz){$('diaCard').innerHTML='<h2>'+(D.fim==='sol'?'Amanhã tem outro':'Puzzle resolvido!')+'</h2><p>Puzzle do dia nº '+D.n+'<br>'+resumo()+'</p>'+quadros()+botoes()+'<button class="big ghost" data-a="ver">Ver tabuleiro</button>';$('diaOv').hidden=false;mostraTab()}},600);
}
function resumo(){
  if(D.fim==='sol')return'Hoje precisei ver a solução';
  const e=D.erros===1?'1 erro':D.erros+' erros';
  return D.fim==='ajuda'?'Resolvi com dica'+(D.erros?' e '+e:''):D.erros?'Resolvi com '+e:'Resolvi sem errar';
}
const quadros=()=>'<div class="quad" role="img" aria-label="'+D.marcas.map((m,i)=>'Lance '+(i+1)+': '+QUAD_T[m]).join('. ')+'">'+D.marcas.map(m=>'<i class="q-'+m+'"></i>').join('')+'</div>';
// o texto mostra só como a pessoa foi, nunca os lances nem o tema
const texto=()=>tr('♟️ Wako Chess: puzzle do dia nº '+D.n)+'\n'+D.marcas.map(m=>QUAD[m]).join('')+'\n'+tr(resumo())+(D.fim!=='sol'&&D.seq>1?' · '+tr('🔥 '+D.seq+' dias seguidos'):'')+'\n\n'+tr('E você, resolve?')+' '+new URL(window.WakoIdioma&&WakoIdioma.lang==='en'?'../en/puzzle/':'../puzzle/',location.href).href.split(/[?#]/)[0];
const botoes=()=>'<a class="zap" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text='+encodeURIComponent(texto())+'">Compartilhar no WhatsApp</a><button class="big ghost" data-a="copia">Copiar resultado</button>';
async function copia(b){
  let ok=true;
  try{await navigator.clipboard.writeText(texto())}
  catch(e){const t=document.createElement('textarea');t.value=texto();document.body.append(t);t.select();ok=document.execCommand('copy');t.remove()}
  b.textContent=ok?'Copiado!':'Não consegui copiar';setTimeout(()=>{b.textContent='Copiar resultado'},2000);
}
function falta(){const m=Math.ceil((DIA-(Date.now()-BRT)%DIA)/6e4),h=Math.floor(m/60);return(h?h+' h ':'')+m%60+' min'}
function painelDia(ativo){
  let h='<div class="pzst"><div><b>'+seqDia()+'</b>'+(seqDia()===1?'dia seguido':'dias seguidos')+'</div><div><b>'+D.melhor+'</b>melhor série</div><div><b>'+D.ok+'</b>resolvidos</div></div>';
  if(carregando)return h+'<p class="note">Carregando…</p>';
  if(erro)return h+'<button class="big" data-a="dia">Tentar de novo</button>';
  h+='<label class="sec">Puzzle nº '+D.n+'</label>';
  if(D.marcas.length)h+=quadros();
  if(ativo)h+='<div class="tools" style="grid-template-columns:1fr 1fr"><button class="ghost" data-a="dica">Dica</button><button class="ghost" data-a="sol">Ver solução</button></div>';
  else if(pz)h+='<p class="note" style="margin:0 0 10px">'+resumo()+'.</p>'+botoes()+(D.n===nDia()?'<p class="note">Próximo puzzle em <b id="diaFalta">'+falta()+'</b>.</p>':'<button class="big" data-a="dia">Jogar o puzzle de hoje</button>');
  return h+'<p class="note">O mesmo puzzle para todo mundo, um por dia. É grátis e não conta no limite do treino.</p>';
}
setInterval(()=>{const f=$('diaFalta');if(f){if(D.n===nDia())f.textContent=falta();else pintaPz()}pintaConvite()},3e4);
const ov=document.createElement('div');ov.className='ov';ov.id='diaOv';ov.hidden=true;ov.innerHTML='<div class="card" id="diaCard"></div>';$('stage').append(ov);
ov.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a==='copia')copia(b);else ov.hidden=true});
function pintaConvite(){
  const f=feito(),s=seqDia();
  $('diaIr').querySelector('span').innerHTML='<b>Puzzle do dia nº '+nDia()+'</b>'+(f?(D.fim==='sol'?'Amanhã tem outro':'Resolvido! Mostre aos amigos'):s>1?'Você está há '+s+' dias seguidos':'O mesmo para todo mundo. Você resolve?');
}
$('diaIr').addEventListener('click',e=>{e.preventDefault();abre('puzzles','dia')});
pintaConvite();

/* ---------- abas ---------- */
const jogarBox=$('newG').closest('.box'),vidBox=$('vidIn').closest('.box');
function abre(t,m){
  if(t===tab)return;
  if(X.analise)X.analise.fecha();
  if(tab==='jogar')guardado=X.snap();
  tab=t;pz=null;aberto=null;
  for(const b of $('tabSeg').children)b.setAttribute('aria-pressed',String(b.dataset.v===t));
  jogarBox.hidden=vidBox.hidden=t!=='jogar';$('pzBox').hidden=t!=='puzzles';$('hxBox').hidden=t!=='historico';
  $('diaOv').hidden=true;$('diaIr').hidden=t==='puzzles';
  // abre no puzzle do dia enquanto ele não foi resolvido
  if(t==='puzzles'){modo=m||(feito()?'treino':'dia');return inicia()}
  X.ctl=null;X.set(guardado);
  if(t==='jogar')X.maybeAI();
  else{X.ctl={human:()=>false,check:()=>false,after(){},who:s=>X.NAME[s],status:()=>['Histórico','Escolha uma partida para rever.']};X.update();mostrar=100;enviar().then(()=>baixarNuvem());pintaHx()}
}
$('tabSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(b)abre(b.dataset.v)});
// link compartilhado (jogar/?puzzle=dia): espera o tabuleiro carregar e abre direto no puzzle
if(new URLSearchParams(location.search).get('puzzle')==='dia'){
  if(X.pos)abre('puzzles','dia');
  else{const antes=X.onNew;X.onNew=()=>{X.onNew=antes;antes();setTimeout(()=>abre('puzzles','dia'))}}
}
}
