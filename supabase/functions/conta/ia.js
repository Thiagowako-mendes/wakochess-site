// Computador do jogo no servidor. Copiado de jogar/index.html (VAL, PST e de evalW a bestMove).
// testes/conta/conta.test.mjs confere se as duas cópias continuam iguais.
import{gen,make,legal,inCheck,isW}from'../sala/motor.js';
const VAL={p:100,n:320,b:330,r:500,q:900,k:0};
const R5=[-5,0,0,0,0,0,0,-5];
const PST={
p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,...R5,...R5,...R5,...R5,...R5,0,0,0,5,5,0,0,0],
q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]
};
function evalW(b){let s=0;for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const k=p.toLowerCase();if(isW(p))s+=VAL[k]+PST[k][i];else s-=VAL[k]+PST[k][i^56]}return s}
const evalSide=pos=>pos.turn==='w'?evalW(pos.b):-evalW(pos.b);
const order=ms=>ms.sort((a,b)=>((b.cap?VAL[b.cap]*10:0)+(b.pr?800:0))-((a.cap?VAL[a.cap]*10:0)+(a.pr?800:0)));
const MATE=1e6;
function qs(pos,a,be,d){
  const st=evalSide(pos);if(st>=be)return be;if(st>a)a=st;if(d>=5)return a;
  for(const m of order(gen(pos,true))){const np=make(pos,m);if(inCheck(np,pos.turn))continue;const v=-qs(np,-be,-a,d+1);if(v>=be)return be;if(v>a)a=v}
  return a;
}
function ab(pos,depth,a,be,ply,useQ){
  const ms=legal(pos);
  if(!ms.length)return inCheck(pos)?-(MATE-ply):0;
  if(depth===0)return useQ?qs(pos,a,be,0):evalSide(pos);
  for(const m of order(ms)){const v=-ab(make(pos,m),depth-1,-be,-a,ply+1,useQ);if(v>=be)return be;if(v>a)a=v}
  return a;
}
function bestMove(pos,lvl,rnd=Math.random){
  const ms=order(legal(pos));if(!ms.length)return null;
  const depth=lvl===1?1:lvl===2?2:4,noise=lvl===1?140:lvl===2?20:0,useQ=lvl>1;
  let best=null,bv=-Infinity;
  // sem sorteio (difícil), o melhor valor até aqui corta a busca: o lance é o mesmo, só que bem mais rápido
  for(const m of ms){const v=-ab(make(pos,m),depth-1,-Infinity,best&&!noise?-bv:Infinity,1,useQ)+rnd()*noise;if(v>bv){bv=v;best=m}}
  return best;
}
export{bestMove,order,ab};
