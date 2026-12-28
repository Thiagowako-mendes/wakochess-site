// Wako Chess: medalhas. Só observa o que já acontece no jogo (window.WK) e o que está salvo neste navegador.
// Para criar uma medalha nova: acrescente uma linha em LISTA. Se o feito vier de outro modo de jogo,
// deixe a linha sem "vale" e chame WK.medalha('id') na hora do feito.
{
const X=window.WK,$=id=>document.getElementById(id);
const CH='wako-conquistas';
// as 16 lições do começo (aprender/licoes.js) e o total com as de licoes-mais.js
const BASICAS='tabuleiro torre bispo dama rei cavalo peao capturas xeque mate empate roque promocao enpassant abertura partida'.split(' '),TODAS_LICOES=74;
const ler=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')||{}}catch(e){return{}}};
const salvo=ler(CH),primeira=!salvo.l,ganhas=salvo.l||{};
let diaOk=salvo.dia||0; // puzzles do dia resolvidos de primeira
const salvar=()=>{try{localStorage.setItem(CH,JSON.stringify({l:ganhas,dia:diaOk}))}catch(e){}};

/* ---------- lista ----------
   nv: b bronze, p prata, o ouro. pc: peça da medalha.
   vale(f): f são os fatos de uma partida. conta(t): progresso até "meta", com t = totais guardados.
   se(): a medalha só aparece quando o modo dela existe no jogo. */
const LISTA=[
 ['Vitórias',[
  {id:'primeiro-mate',pc:'wK',nv:'b',n:'Primeiro mate',d:'Vença uma partida com xeque-mate.',vale:f=>f.venci&&f.mate},
  {id:'vence-facil',pc:'wP',nv:'b',n:'Aprendiz',d:'Vença o computador no nível fácil.',vale:f=>f.venci&&f.ai&&f.lvl===1},
  {id:'vence-medio',pc:'wB',nv:'p',n:'Estrategista',d:'Vença o computador no nível médio.',vale:f=>f.venci&&f.ai&&f.lvl===2},
  {id:'vence-dificil',pc:'wQ',nv:'o',n:'Mestre das marés',d:'Vença o computador no nível difícil.',vale:f=>f.venci&&f.ai&&f.lvl===3},
  {id:'de-pretas',pc:'bK',nv:'b',n:'Lado sombrio',d:'Vença jogando com as pretas.',vale:f=>f.venci&&f.me==='b'},
  {id:'vitorias-10',pc:'wR',nv:'p',n:'Dez vitórias',d:'Vença 10 partidas.',meta:10,conta:t=>t.vitorias},
  {id:'vitorias-50',pc:'bR',nv:'o',n:'Cinquenta vitórias',d:'Vença 50 partidas.',meta:50,conta:t=>t.vitorias},
  {id:'online',pc:'bQ',nv:'p',n:'Duelo à distância',d:'Vença um amigo numa partida on-line.',vale:f=>f.venci&&f.mode==='online',se:()=>$('onModo')&&!$('onModo').hidden},
  {id:'explorador',pc:'bN',nv:'p',n:'Explorador',d:'Vença em 3 cenários diferentes.',meta:3,conta:t=>t.cenarios,se:()=>(window.WAKO_LIBERADOS||[]).length>=3}]],
 ['Feitos no tabuleiro',[
  {id:'relampago',pc:'wN',nv:'p',n:'Vitória relâmpago',d:'Vença em menos de 20 lances.',vale:f=>f.venci&&f.mate&&f.lances<20},
  {id:'roque',pc:'wR',nv:'b',n:'Rei protegido',d:'Faça o roque e vença a partida.',vale:f=>f.venci&&f.roque},
  {id:'promocao',pc:'wP',nv:'b',n:'Coroação',d:'Leve um peão até o fim e promova.',vale:f=>f.promo},
  {id:'en-passant',pc:'bP',nv:'p',n:'De passagem',d:'Capture um peão en passant.',vale:f=>f.ep},
  {id:'sem-dama',pc:'bQ',nv:'p',n:'Sem a dama',d:'Perca a dama e vença mesmo assim.',vale:f=>f.venci&&f.semDama},
  {id:'intacto',pc:'bB',nv:'o',n:'Exército de pé',d:'Vença perdendo no máximo 3 peças.',vale:f=>f.venci&&f.mate&&f.perdidas<=3},
  {id:'mate-peao',pc:'bP',nv:'o',n:'O peão decide',d:'Dê xeque-mate com um peão.',vale:f=>f.venci&&f.matePeao},
  {id:'maratona',pc:'bN',nv:'p',n:'Maratona',d:'Termine uma partida com 60 lances ou mais.',vale:f=>f.fim&&f.lances>=60},
  {id:'dois',pc:'wB',nv:'b',n:'Frente a frente',d:'Jogue a dois no mesmo aparelho até o xeque-mate.',vale:f=>f.local&&f.mate},
  {id:'dias-7',pc:'wN',nv:'p',n:'Volta sempre',d:'Jogue partidas em 7 dias diferentes.',meta:7,conta:t=>t.dias}]],
 ['Puzzles',[
  {id:'puzzle-1',pc:'bP',nv:'b',n:'Primeiro enigma',d:'Resolva um puzzle sem ajuda.',meta:1,conta:t=>t.puzzles},
  {id:'puzzle-10',pc:'bB',nv:'p',n:'Olho treinado',d:'Resolva 10 puzzles sem ajuda.',meta:10,conta:t=>t.puzzles},
  {id:'puzzle-50',pc:'bQ',nv:'o',n:'Mente afiada',d:'Resolva 50 puzzles sem ajuda.',meta:50,conta:t=>t.puzzles},
  {id:'puzzle-seq',pc:'bN',nv:'p',n:'Cinco seguidos',d:'Resolva 5 puzzles em sequência, sem errar.',meta:5,conta:t=>t.seq},
  {id:'diario-7',pc:'bK',nv:'o',n:'Compromisso diário',d:'Resolva o puzzle do dia 7 dias seguidos.',meta:7,conta:t=>t.diario}]],
 ['Aprender',[
  {id:'licao-1',pc:'wP',nv:'b',n:'Primeira lição',d:'Conclua uma lição do modo Aprender.',meta:1,conta:t=>t.licoes},
  {id:'licoes-todas',pc:'wK',nv:'o',n:'Formatura',d:'Conclua as 16 lições para quem está começando.',meta:BASICAS.length,conta:t=>t.basicas},
  {id:'licoes-74',pc:'wQ',nv:'o',n:'Professor',d:'Conclua todas as lições.',meta:TODAS_LICOES,conta:t=>t.licoes},
  {id:'trilha-10',pc:'bP',nv:'b',n:'Primeira etapa',d:'Resolva 10 exercícios das trilhas de primeira.',meta:10,conta:t=>t.trilhas},
  {id:'trilha-100',pc:'bN',nv:'p',n:'Cem de primeira',d:'Resolva 100 exercícios das trilhas de primeira.',meta:100,conta:t=>t.trilhas},
  {id:'trilha-1000',pc:'bK',nv:'o',n:'Mil de primeira',d:'Resolva 1000 exercícios das trilhas de primeira.',meta:1000,conta:t=>t.trilhas}]]];
const TODAS=LISTA.flatMap(g=>g[1]),visivel=c=>ganhas[c.id]||!c.se||c.se();
const NIVEL={b:'Bronze',p:'Prata',o:'Ouro'};

/* ---------- fatos ---------- */
const temLado=g=>g.mode==='ai'||g.mode==='online';
const venceu=g=>!!(g.res&&g.res.w&&temLado(g)&&g.res.w===g.me);
function fatos(g,hist){
  const lado=temLado(g),f={mode:g.mode,ai:g.mode==='ai',local:!lado,lvl:g.lvl,me:lado?g.me:null,fim:!!g.res,mate:!!g.res&&g.res.t==='mate',venci:venceu(g),lances:Math.ceil(hist.length/2),perdidas:0};
  for(const{before,m}of hist){
    if(!lado||before.turn===g.me){if(m.castle)f.roque=true;if(m.pr)f.promo=true;if(m.ep)f.ep=true}
    else if(m.cap){f.perdidas++;if(m.cap==='q')f.semDama=true}
  }
  const u=hist[hist.length-1];f.matePeao=f.mate&&!!u&&u.before.b[u.m.f].toLowerCase()==='p'&&!u.m.pr;
  return f;
}
const partidas=()=>{const l=ler('wako-historico').l;return Array.isArray(l)?l:[]};
function totais(){
  const l=partidas(),v=l.filter(venceu),p=ler('wako-puzzles');
  return{vitorias:v.length,cenarios:new Set(v.map(g=>g.board)).size,dias:new Set(l.map(g=>new Date(g.id).toDateString())).size,
    puzzles:(p.ok||0)+diaOk,diario:ler('wako-puzzle-dia').melhor||0,seq:p.seq||0,licoes:Object.values(ler('wako-aprender')).filter(Boolean).length,basicas:(l=>BASICAS.filter(i=>l[i]).length)(ler('wako-aprender')),
    trilhas:Object.entries(ler('wako-trilhas')).reduce((s,[k,v])=>s+(k==='ultima'?0:String(v).split('2').length-1),0)};
}

/* ---------- ganhar ---------- */
let fila=[],espera=0;
function ganhar(c){if(!c||ganhas[c.id])return;ganhas[c.id]=Date.now();fila.push(c)}
function confere(f){
  const t=totais();
  for(const c of TODAS)if(!ganhas[c.id]&&(c.conta?c.conta(t)>=c.meta:f&&c.vale&&c.vale(f)))ganhar(c);
  fecha();
}
function fecha(){if(!fila.length)return;salvar();botao();if(dlg.open)pinta();if(!espera)espera=setInterval(tenta,300)}
// o aviso espera o vídeo e a batalha final terminarem
function tenta(){
  if(document.body.classList.contains('vidon')||!$('clash').hidden||!$('cine').hidden||X.over&&!X.ctl&&$('endOv').hidden)return;
  clearInterval(espera);espera=0;const l=fila.sort((a,b)=>'opb'.indexOf(a.nv)-'opb'.indexOf(b.nv));fila=[];avisa(l);
}

let nivel=9; // menor nível usado na partida: trocar para o difícil no último lance não vale
const antesNovo=X.onNew,antesLance=X.onMove;
X.onNew=()=>{nivel=9;if(antesNovo)antesNovo()};
X.onMove=()=>{
  if(antesLance)antesLance();
  const S=X.S;if(!X.hist.length){nivel=9;return}
  nivel=Math.min(nivel,S.lvl);
  confere(fatos({mode:S.mode,lvl:nivel,me:S.mode==='online'&&X.sala?X.sala.me:S.me,res:X.over},X.hist));
};
X.onPuzzle=dia=>{if(dia){diaOk++;salvar()}confere()};
X.medalha=id=>{ganhar(TODAS.find(c=>c.id===id));fecha()};

/* ---------- tela ---------- */
const css=document.createElement('link');css.rel='stylesheet';css.href='conquistas.css';document.head.appendChild(css);
const figura=c=>'<span class="mdl '+c.nv+'"><img src="boards/agua/'+c.pc+'.webp" alt=""></span>';
const bt=document.createElement('button');bt.type='button';bt.id='medB';bt.className='ghost';
document.querySelector('header').appendChild(bt);
const dlg=document.createElement('dialog');dlg.id='medD';dlg.setAttribute('aria-labelledby','medT');document.body.appendChild(dlg);
const aviso=document.createElement('div');aviso.id='medA';aviso.setAttribute('role','status');document.body.appendChild(aviso);
const placar=()=>{const v=TODAS.filter(visivel);return[v.filter(c=>ganhas[c.id]).length,v.length]};
function botao(){
  const[a,b]=placar();
  bt.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3 5 10M16 3l3 7M9.5 3h5L12 8z"/><circle cx="12" cy="15" r="6"/><path d="m12 12 .9 1.9 2.1.3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1L9 14.2l2.1-.3z"/></svg>Medalhas <b>'+a+'/'+b+'</b>';
}
function pinta(){
  const t=totais(),[a,b]=placar();
  dlg.innerHTML='<div class="topo"><div><h2 id="medT">Suas medalhas</h2><p>'+(a===b?'Você ganhou todas as '+b+'.':a?a+' de '+b+' conquistadas.':'Jogue, resolva puzzles e aprenda para ganhar as '+b+'.')+'</p></div><button type="button" class="ghost" data-x aria-label="Fechar">✕</button></div><div class="rola" tabindex="0" role="region" aria-label="Lista de medalhas">'+
   LISTA.map(([g,l])=>'<h3>'+g+'</h3><ul>'+l.filter(visivel).map(c=>{
     const q=ganhas[c.id],v=c.conta&&Math.min(c.meta,c.conta(t));
     return'<li class="'+(q?'tem':'')+'">'+figura(c)+'<div><b>'+c.n+'</b><p>'+c.d+'</p>'+
      (q?'<small>'+NIVEL[c.nv]+', '+new Date(q).toLocaleDateString('pt-BR')+'</small>'
        :c.meta>1?'<small class="pg"><i><i style="width:'+v/c.meta*100+'%"></i></i>'+v+' de '+c.meta+'</small>':'<small>Ainda não conquistada</small>')+'</div></li>'}).join('')+'</ul>').join('')+
   '<p class="note">As medalhas ficam guardadas neste navegador.</p></div>';
}
function abre(){aviso.classList.remove('on');botao();pinta();dlg.showModal()}
bt.onclick=abre;
dlg.addEventListener('click',e=>{if(e.target===dlg||e.target.closest('[data-x]'))dlg.close()});

let some=0;
function avisa(l){
  const um=l.length===1;
  aviso.innerHTML='<button type="button"><span class="figs">'+l.slice(0,3).map(figura).join('')+'</span><span><small>'+(um?'Medalha nova':l.length+' medalhas novas')+'</small><b>'+(um?l[0].n:l.slice(0,3).map(c=>c.n).join(', ')+(l.length>3?' e mais '+(l.length-3):''))+'</b>'+(um?'<span class="d">'+l[0].d+'</span>':'')+'</span></button>';
  aviso.firstChild.onclick=abre;
  requestAnimationFrame(()=>aviso.classList.add('on'));toca();
  clearTimeout(some);some=setTimeout(()=>aviso.classList.remove('on'),7000);
}
let ac=null;
function toca(){
  if(!X.S.snd)return;
  try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state!=='running'){ac.resume();}
    [523,659,784,1047].forEach((q,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.09;o.type='triangle';o.frequency.value=q;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+.45);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.5)});
  }catch(e){}
}

/* ---------- começo ---------- */
botao();
// na primeira vez, as partidas já guardadas no histórico também valem
async function antigas(){
  for(const g of partidas()){
    let pos=X.start();const hist=[];
    for(const u of String(g.u||'').split(' ')){const m=X.legal(pos).find(m=>nome(m)===u);if(!m)break;hist.push({before:pos,m});pos=X.make(pos,m)}
    const f=fatos(g,hist);for(const c of TODAS)if(c.vale&&c.vale(f))ganhar(c);
    await new Promise(r=>setTimeout(r));
  }
}
const casa=i=>'abcdefgh'[i&7]+(8-(i>>3)),nome=m=>casa(m.f)+casa(m.t)+(m.pr||'');
(async()=>{if(primeira){await antigas();salvar()}confere()})();
// voltar do modo Aprender pelo botão do navegador
addEventListener('pageshow',e=>{if(e.persisted)confere()});
}
