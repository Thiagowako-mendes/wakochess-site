// Regras do xadrez usadas nas lições. Mesmo motor do jogo (jogar/index.html), sem a parte do computador.
const KN=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KG=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const DI=[[-1,-1],[-1,1],[1,-1],[1,1]],OR=[[-1,0],[1,0],[0,-1],[0,1]];
const isW=p=>p===p.toUpperCase();
const sideOf=p=>p?(isW(p)?'w':'b'):null;
const opp=s=>s==='w'?'b':'w';
const sqName=i=>'abcdefgh'[i&7]+(8-(i>>3));

function attacked(b,sq,by){
  const r=sq>>3,c=sq&7,W=by==='w';
  const at=(rr,cc)=>rr>=0&&rr<8&&cc>=0&&cc<8?b[rr*8+cc]:undefined;
  const pr=W?r+1:r-1,P=W?'P':'p';
  if(at(pr,c-1)===P||at(pr,c+1)===P)return true;
  const N=W?'N':'n',K=W?'K':'k',B=W?'B':'b',Rk=W?'R':'r',Q=W?'Q':'q';
  for(const[dr,dc]of KN)if(at(r+dr,c+dc)===N)return true;
  for(const[dr,dc]of KG)if(at(r+dr,c+dc)===K)return true;
  for(const[dr,dc]of DI){let rr=r+dr,cc=c+dc,p;while((p=at(rr,cc))!==undefined){if(p){if(p===B||p===Q)return true;break}rr+=dr;cc+=dc}}
  for(const[dr,dc]of OR){let rr=r+dr,cc=c+dc,p;while((p=at(rr,cc))!==undefined){if(p){if(p===Rk||p===Q)return true;break}rr+=dr;cc+=dc}}
  return false;
}
function inCheck(pos,side){side=side||pos.turn;const k=pos.b.indexOf(side==='w'?'K':'k');return k>=0&&attacked(pos.b,k,opp(side))}
function gen(pos,capsOnly){
  const b=pos.b,s=pos.turn,ms=[];
  const add=(f,t,o)=>{const cap=b[t];ms.push(Object.assign({f,t,cap:cap?cap.toLowerCase():null},o))};
  for(let f=0;f<64;f++){
    const p=b[f];if(!p||sideOf(p)!==s)continue;
    const k=p.toLowerCase(),r=f>>3,c=f&7;
    if(k==='p'){
      const d=s==='w'?-1:1,sr=s==='w'?6:1,lr=s==='w'?0:7;
      const pushP=(t,o)=>{if((t>>3)===lr)for(const pr of'qrbn')add(f,t,Object.assign({pr},o));else add(f,t,o)};
      const t1=f+d*8;
      if(!capsOnly&&t1>=0&&t1<64&&!b[t1]){pushP(t1);const t2=f+d*16;if(r===sr&&!b[t2])add(f,t2,{dbl:1})}
      for(const dc of[-1,1]){const cc=c+dc;if(cc<0||cc>7)continue;const t=(r+d)*8+cc;
        if(b[t]&&sideOf(b[t])!==s)pushP(t);
        else if(t===pos.ep){ms.push({f,t,ep:1,cap:'p'})}}
      continue;
    }
    const step=(dirs,slide)=>{for(const[dr,dc]of dirs){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const t=rr*8+cc;if(b[t]){if(sideOf(b[t])!==s)add(f,t);break}if(!capsOnly)add(f,t);if(!slide)break;rr+=dr;cc+=dc}}};
    if(k==='n')step(KN,0);else if(k==='b')step(DI,1);else if(k==='r')step(OR,1);else if(k==='q'){step(DI,1);step(OR,1)}
    else if(k==='k'){step(KG,0);
      if(!capsOnly){const o=opp(s),base=s==='w'?56:0,K=s==='w'?'K':'Q',Qc=s==='w'?'Q':'q',Kc=s==='w'?'K':'k';
        if(f===base+4&&!attacked(b,f,o)){
          if(pos.cast.includes(Kc)&&!b[base+5]&&!b[base+6]&&b[base+7]===(s==='w'?'R':'r')&&!attacked(b,base+5,o)&&!attacked(b,base+6,o))add(f,base+6,{castle:1});
          if(pos.cast.includes(Qc)&&!b[base+3]&&!b[base+2]&&!b[base+1]&&b[base]===(s==='w'?'R':'r')&&!attacked(b,base+3,o)&&!attacked(b,base+2,o))add(f,base+2,{castle:1});
        }}}
  }
  return ms;
}
const CR={60:'KQ',4:'kq',63:'K',56:'Q',7:'k',0:'q'};
function make(pos,m){
  const b=pos.b.slice(),p=b[m.f],W=isW(p);
  b[m.t]=m.pr?(W?m.pr.toUpperCase():m.pr):p;b[m.f]=null;
  if(m.ep)b[W?m.t+8:m.t-8]=null;
  if(m.castle){const rk={62:[63,61],58:[56,59],6:[7,5],2:[0,3]}[m.t];b[rk[1]]=b[rk[0]];b[rk[0]]=null}
  let cast=pos.cast;for(const sq of[m.f,m.t])if(CR[sq])for(const ch of CR[sq])cast=cast.replace(ch,'');
  return{b,turn:opp(pos.turn),cast,ep:m.dbl?(m.f+m.t)/2:-1,half:(p.toLowerCase()==='p'||m.cap)?0:pos.half+1,full:pos.full+(pos.turn==='b'?1:0)};
}
function legal(pos){return gen(pos).filter(m=>!inCheck(make(pos,m),pos.turn))}

const casa=n=>'abcdefgh'.indexOf(n[0])+(8-n[1])*8;
function lerFen(f){
  const[t,v='w',c='-',e='-']=f.split(' '),b=[];
  for(const ch of t.replace(/\//g,''))if(/\d/.test(ch))for(let i=0;i<+ch;i++)b.push(null);else b.push(ch);
  return{b,turn:v,cast:c==='-'?'':c,ep:e==='-'?-1:casa(e),half:0,full:1};
}
const nomeLance=m=>sqName(m.f)+sqName(m.t)+(m.pr||'');
function jogar(pos,l){const m=legal(pos).find(m=>nomeLance(m)===l||nomeLance(m)===l+'q');if(!m)throw Error('lance ilegal: '+l);return make(pos,m)}
