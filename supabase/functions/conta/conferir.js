// Confere uma partida contra o computador: refaz lance a lance com as regras e com o mesmo sorteio que o jogo usou.
import{start,make,legal,key,inCheck,insufficient,opp,sqName}from'../sala/motor.js';
import{bestMove,order,ab}from'./ia.js';
export const LANCES_MINIMOS=15;      // lances de quem venceu
export const TEMPO_MINIMO=30000;     // 15 lances em menos que isso não é gente jogando
const lanceTxt=m=>sqName(m.f)+sqName(m.t)+(m.pr||'');

// sorteio do computador para cada lance, a partir da semente da partida. O jogo usa a mesma conta (jogar/ranque.js).
export function sorteio(semente,n){
  let a=(semente^Math.imul(n+1,0x9E3779B1))>>>0;
  return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
}
export function repassar(txt){
  let pos=start();const antes=[],chaves=[key(pos)];
  for(const t of txt){const m=legal(pos).find(x=>lanceTxt(x)===t);if(!m)return null;antes.push({pos,m});pos=make(pos,m);chaves.push(key(pos))}
  let fim=null;
  if(!legal(pos).length)fim=inCheck(pos)?{t:'mate',w:opp(pos.turn)}:{t:'stale'};
  else if(pos.half>=100)fim={t:'50'};
  else if(chaves.filter(k=>k===chaves.at(-1)).length>=3)fim={t:'rep'};
  else if(insufficient(pos.b))fim={t:'mat'};
  return{antes,fim};
}
// O difícil não tem sorteio: basta provar que nenhum outro lance vale mais. Janela mínima, bem mais barato que buscar de novo.
export function dificilOk(pos,m,acabou=()=>false){
  const ms=order(legal(pos)),i=ms.findIndex(x=>lanceTxt(x)===lanceTxt(m)),v=-ab(make(pos,m),3,-Infinity,Infinity,1,true);
  for(let k=0;k<ms.length;k++){
    if(k===i)continue;if(acabou())return true;
    // antes dele na ordem, empatar já bastaria para ter sido escolhido
    const alvo=k<i?v-1:v;if(-ab(make(pos,ms[k]),3,-alvo-1,-alvo,1,true)>alvo)return false;
  }
  return true;
}
// Devolve {res, motivo}. motivo null = vale para o ranking. O tempo de processador da função é curto (2 s): no médio e no difícil, confere por amostra.
export function conferirAI({lances,nivel,cor,semente},{prazo=600,agora=()=>performance.now(),acaso=Math.random}={}){
  const r=repassar(lances);if(!r||!r.fim)return null;
  const res=!r.fim.w?'e':r.fim.w===cor?'v':'d';
  if(res==='d')return{res,motivo:null}; // derrota não soma nada; empate vale pontos e também é conferido
  if(Math.ceil(lances.length/2)<LANCES_MINIMOS)return{res,motivo:'curta'};
  const dele=r.antes.map((x,n)=>({...x,n})).filter(x=>x.pos.turn!==cor),ultimo=dele.pop();
  for(let i=dele.length-1;i>0;i--){const j=Math.floor(acaso()*(i+1));[dele[i],dele[j]]=[dele[j],dele[i]]}
  const t0=agora(),acabou=()=>agora()-t0>prazo;
  for(const{pos,m,n}of[ultimo,...dele]){
    const ok=nivel===3?dificilOk(pos,m,acabou):lanceTxt(bestMove(pos,nivel,sorteio(semente,n)))===lanceTxt(m);
    if(!ok)return{res,motivo:'nao_confere'};
    if(acabou())break;
  }
  return{res,motivo:null};
}
