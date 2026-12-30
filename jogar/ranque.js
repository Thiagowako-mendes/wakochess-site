// Liga o jogo à conta: partidas que valem para o ranking, personagem nas barras e posição no fim da partida.
// Contra o computador, o servidor dá um bilhete com a semente do sorteio; no fim ele refaz a partida e confere.
{
const X=window.WK,C=window.WakoConta,$=id=>document.getElementById(id);
if(X&&C&&C.ativo){
const{el,botao,figura}=C,R=window.WakoRanking;
// igual ao de supabase/functions/conta/conferir.js (o teste confere)
function sorteio(semente,n){
  let a=(semente^Math.imul(n+1,0x9E3779B1))>>>0;
  return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
}
const uci=m=>sq(m.f)+sq(m.t)+(m.pr||''),sq=i=>'abcdefgh'[i&7]+(8-(i>>3));
const espera=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- contra o computador ---------- */
let bilhete=null,pegando=null,jogo=null,fim=null;
const pegar=()=>{if(!C.perfil||bilhete||pegando)return;pegando=C.pedir('bilhete').then(b=>bilhete=b).catch(()=>{}).finally(()=>pegando=null)};
const antesNovo=X.onNew,antesLance=X.onMove,antesFim=X.onEnd;
function preparar(){
  jogo=null;X.sorteio=null;
  if(X.S.mode!=='ai'||!C.perfil)return;
  if(!bilhete){pegar();return}
  const b=bilhete;jogo={id:b.id,ajuda:false,n:0,comecou:null};X.sorteio=n=>sorteio(b.semente,n);
}
X.onNew=()=>{fim=null;preparar();if(antesNovo)antesNovo()};
X.ajudou=()=>{if(jogo)jogo.ajuda=true}; // quem criar outra ajuda durante a partida deve chamar isto
$('hintB').addEventListener('click',X.ajudou);
X.onMove=()=>{
  if(antesLance)antesLance();
  const n=X.hist.length,S=X.S;
  if(S.mode==='online'){if(X.over)fimOnline();return}
  const g=jogo;if(!g||S.mode!=='ai')return;
  if(n<g.n)g.ajuda=true;                       // voltou um lance
  g.n=n;
  if(!g.comecou&&n){
    bilhete=null;g.nivel=S.lvl;g.cor=S.me;
    // sem internet no começo, tenta de novo enquanto a partida durar
    g.comecou=(async()=>{for(let i=0;i<8&&jogo===g;i++){try{await C.pedir('comecar',{id:g.id,nivel:g.nivel,cor:g.cor});return true}catch(e){if(e.cod!=='rede')return false;await espera(3000*(i+1))}}return false})();
  }
  if(g.nivel!==S.lvl)g.trocou=true;
  if(X.over&&!g.fim){g.fim=true;terminar(g)}
};
async function terminar(g){
  const venceu=X.over.w===X.S.me,lances=X.hist.map(h=>uci(h.m)).join(' '),f=fim={venceu};pinta();
  if(g.trocou){f.motivo='nivel';pegar();return pinta()}
  if(!await g.comecou){f.motivo='rede';pegar();return pinta()}
  for(let i=0;;i++){
    try{const r=await C.pedir('terminar',{id:g.id,lances,ajuda:g.ajuda});if(!bilhete)bilhete=r.bilhete;Object.assign(f,{r});dispatchEvent(new Event('wako-conta'));break}
    catch(e){if(e.cod!=='rede'||i>=3){f.motivo=e.cod==='rede'?'rede':'nao_confere';pegar();break}await espera(2000*(i+1))}
  }
  if(fim===f)pinta();
}

/* ---------- on-line ---------- */
let sala='',par=null,avisada='';
X.onSala=async()=>{
  const s=X.sala;if(!s){sala='';par=null;return X.update()}
  if(s.id===sala)return;sala=s.id;par=null;fim=null;
  // o amigo pode ter acabado de entrar na conta: pergunta de novo um pouco depois
  for(const t of[0,20000]){await espera(t);if(sala!==s.id)return;try{const r=await C.pedir('jogadores',{codigo:s.id.split('#')[0],chave:C.chave()},true);if(sala===s.id){par=r;X.update()}}catch(e){}}
};
async function fimOnline(){
  const s=X.sala;if(!s||avisada===s.id)return;avisada=s.id;
  const f=fim={venceu:X.over.w===s.me,online:true};pinta();if(!C.perfil)return;
  // o servidor da sala pode levar um instante para gravar o último lance
  for(let i=0;i<5;i++){await espera(i?2000:400);try{const r=await C.pedir('online',{codigo:s.id.split('#')[0],chave:C.chave()});f.r=r;dispatchEvent(new Event('wako-conta'));break}catch(e){if(!['rede','nao_terminou'].includes(e.cod))break}}
  if(fim===f)pinta();
}

/* ---------- personagem e apelido nas barras ---------- */
X.perfilDe=s=>{
  if(X.ctl)return null;const S=X.S;
  if(S.mode==='ai')return s===S.me&&C.perfil?C.perfil:null;
  if(S.mode!=='online'||!X.sala)return null;
  // sem conta: o peão do cenário, na cor dela
  return(s===X.sala.me?C.perfil||par&&par.eu:par&&par.outro)||{avatar:X.S.board+'-'+s+'P'};
};
X.figura=a=>figura(a);X.brasao=C.brasao;

/* ---------- fim da partida ---------- */
const MOT={limite_dia:'Vitória fora do ranking: hoje você já somou todas as que valem por dia. Amanhã tem mais.',curta:'Vitória fora do ranking: só valem partidas com 15 lances ou mais.',ajuda:'Vitória fora do ranking: você usou Voltar ou Dica.',rapida:'Vitória fora do ranking: a partida foi rápida demais.',partida_repetida:'Vitória fora do ranking: você já venceu com esses mesmos lances.',mesmo_adversario:'Vitória fora do ranking: valem 2 por dia contra a mesma pessoa.',amigo_sem_conta:'Vitória fora do ranking: seu amigo também precisa ter conta.',mesma_conta:'Vitória fora do ranking: os dois lados são da mesma conta.',nivel:'Vitória fora do ranking: o nível mudou no meio da partida.',rede:'Vitória fora do ranking: ficou sem internet durante a partida.',nao_confere:'Vitória fora do ranking: não consegui conferir a partida.'};
const caixa=el('div',{id:'rkFim',hidden:true});$('mkVid').before(caixa);
function pinta(){
  pintaVitoria();
  // pontos que abrem cenário novo: também no empate
  const r=fim&&fim.r;if(!r||!C.perfil)return;
  const b=r.abriu?el('p',{className:'wk-abriu'},el('b',{textContent:'Você abriu o cenário '+(C.CEN.find(c=>c[0]===r.abriu)||[,r.abriu])[1]+'! Ele é seu para sempre.'})):r.ganhou>0?C.barraPontos(+r.ganhou):null;
  if(!b)return;if(caixa.hidden)caixa.replaceChildren();caixa.append(b);caixa.hidden=false;
}
function pintaVitoria(){
  const f=fim,m=f&&f.online?'online':'ai',q=C.perfil&&f&&f.r&&f.r.posicoes&&f.r.posicoes[m],s=q&&q.semana;caixa.hidden=true;if(!f)return;
  // perdeu ou empatou: só o incentivo, para quem já somou alguma vitória na semana
  if(!f.venceu){if(!s||!s.vitorias)return;caixa.replaceChildren(...R.duelo(s,f.r));caixa.hidden=false;return}
  if(!C.perfil)caixa.replaceChildren(el('p',{textContent:'Com uma conta grátis, suas próximas vitórias valem no ranking.'}),botao('Criar minha conta',()=>C.abrir()));
  else if(f.r&&f.r.conta){caixa.replaceChildren(el('p',{className:'rk-qual'},el('span',{textContent:f.online?'Ranking on-line':'Ranking contra o computador'}),C.selo(q.total)),...R.duelo(s,f.r));if(R.naLista(s))caixa.append(botao('Compartilhar minha posição',()=>R.compartilhar('semana',m)))}
  else if(f.r||f.motivo){const m=MOT[f.motivo||f.r.motivo];if(!m)return;caixa.replaceChildren(el('p',{textContent:m}))}
  else caixa.replaceChildren(el('p',{textContent:'Conferindo sua vitória para o ranking…'}));
  caixa.hidden=false;
}
X.onEnd=()=>{if(antesFim)antesFim();pinta()};
addEventListener('wako-conta',()=>{pegar();if(!C.perfil){bilhete=null;jogo=null;X.sorteio=null}else if(X.hist&&!X.hist.length&&!jogo&&bilhete&&X.S.me==='w')preparar();if(X.pos)X.update();pinta()});

/* ---------- conta no topo e atalho do ranking no painel ---------- */
let atalho;document.querySelector('header').append(C.botaoTopo());
$('diaIr').after(el('a',{className:'aprende',id:'rkIr',href:'../ranking/index.html'},Object.assign(document.createElement('span'),{className:'rk-ic',innerHTML:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21V9h6v12M3 21v-7h6M15 21v-9h6v9M2 21h20M12 3v3"/></svg>'}),el('span',{},el('b',{textContent:'Salão dos Campeões'}),atalho=el('span'))));
const cutuca=()=>{const q=C.perfil&&C.posicoes&&C.posicoes.online,s=q&&q.semana;atalho.textContent=C.T(R.naLista(s)?'Você está em '+s.posicao+'º. '+R.falta(s):'Ranking: veja quem mais vence na semana')};
addEventListener('wako-conta',cutuca);cutuca();
pegar();
}
}
