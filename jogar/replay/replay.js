// Wako Chess: vídeo da partida. Monta no próprio navegador um MP4 vertical (1080x1920) com os melhores
// duelos, o xeque-mate e o tabuleiro andando junto. Usa o jogo por meio de window.WK (index.html).
{
const X=window.WK,$=id=>document.getElementById(id);
const FPS=24,W=1080,H=1920,MAXD=4;
const VAL={p:1,n:3,b:3,r:5,q:9,k:4},NOME={p:'peao',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'},NIV={1:'fácil',2:'médio',3:'difícil'};
const COR={fundo:'#0b1513',claro:'#f4efe4',verde:'#5fd3a0'};
const branca=p=>p===p.toUpperCase(),lado=p=>branca(p)?'w':'b',eio=k=>k<.5?4*k*k*k:1-(-2*k+2)**3/2,eout=k=>1-(1-k)**3,lim=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- roteiro ---------- */
// jogo = {hist, fim, over, mode, lvl, me, board}
function duelos(j){
  const c=X.CLIPES[j.board];if(!c)return[];
  const l=[];
  j.hist.forEach((h,i)=>{
    const m=h.m;if(!m.cap)return;
    const a=h.before.b[m.f],v=h.before.b[m.ep?(branca(a)?m.t+8:m.t-8):m.t];if(!v||!c.duel[lado(a)])return;
    const va=VAL[a.toLowerCase()],vv=VAL[v.toLowerCase()];
    l.push({i,a,v,par:a+v,url:'boards/'+j.board+'/duelos'+(branca(a)?'':'-pretas')+'/'+NOME[a.toLowerCase()]+'_x_'+NOME[v.toLowerCase()],
      // vale mais: capturar peça forte com peça fraca, ser captura de quem está compartilhando e estar perto do fim
      nota:vv+Math.max(0,vv-va)*.6+(j.me&&lado(a)===j.me?2:0)+i/j.hist.length*1.5});
  });
  const fica=[],usados={};
  while(fica.length<MAXD&&l.length){
    l.sort((p,q)=>q.nota-(usados[q.par]||0)*6-p.nota+(usados[p.par]||0)*6);
    const d=l.shift();usados[d.par]=(usados[d.par]||0)+1;fica.push(d);
  }
  return fica.sort((p,q)=>p.i-q.i);
}
function clipeMate(j){
  const c=X.CLIPES[j.board],o=j.over;if(!c||!o||o.t!=='mate'||!c.mate[o.w]||!j.hist.length)return null;
  const p=j.fim.b[j.hist[j.hist.length-1].m.t],t=p&&p.toLowerCase();
  return!t||t==='k'?null:'boards/'+j.board+'/mate'+(o.w==='w'?'':'-pretas')+'/'+NOME[t];
}
const pode=j=>!!(j&&j.over&&j.hist.length&&(duelos(j).length||clipeMate(j)));
function textos(j){
  const n=Math.ceil(j.hist.length/2),o=j.over,ln=n+(n===1?' lance':' lances');
  if(!o.w)return['Empate!',ln+' de batalha'];
  if(j.mode==='ai'&&o.w===j.me)return['Venci o computador!','Nível '+NIV[j.lvl]+' · '+ln];
  if(j.mode==='online'&&o.w===j.me)return['Venci a partida!',ln];
  return[(o.w==='w'?'Brancas':'Pretas')+' vencem!',(j.mode==='ai'?'Contra o computador · ':'')+ln];
}
function roteiro(j){
  const c=[],tx=textos(j),n=j.hist.length;let em=0;
  c.push({t:'abre',d:1.7,de:0,ate:0,tx});
  for(const d of duelos(j)){c.push({t:'duelo',d:3.3,url:d.url,c0:.55,vel:1.25,de:em,ate:d.i,lance:d.i,tx:[X.duelTitle(d.a,d.v),'Lance '+((d.i>>1)+1)+' · '+j.hist[d.i].s]});em=d.i+1}
  const m=clipeMate(j);
  if(m)c.push({t:'mate',d:3.9,url:m,c0:.6,vel:1.12,de:em,ate:n,tx:['Xeque-mate!','O rei '+(j.over.w==='w'?'preto':'branco')+' se rende']});
  c.push({t:'fecha',d:2.6,de:m?n:em,ate:n,tx});
  let q=0;for(const x of c){x.q0=q;x.qn=Math.round(x.d*FPS);q+=x.qn;x.ini=x.q0/FPS}
  return{cenas:c,quadros:q,dur:q/FPS};
}

/* ---------- desenho ---------- */
const caixa=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h)};
// ícone com contorno, para não sumir no fundo escuro
const selo=(c,im,x,y,l)=>{c.save();c.beginPath();c.arc(x+l/2,y+l/2,l/2,0,7);c.clip();c.drawImage(im,x,y,l,l);c.restore();c.strokeStyle='rgba(244,239,228,.4)';c.lineWidth=Math.max(2,l*.018);c.beginPath();c.arc(x+l/2,y+l/2,l/2,0,7);c.stroke()};
const tela=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const imagem=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u});
function pintor(j,logo){
  const B=X.IMG[j.board],G=X.META[j.board].grid,vira=(j.mode==='ai'||j.mode==='online')&&j.me==='b';
  const quad=i=>{const d=vira?63-i:i,f=d&7,r=d>>3;return[G[r][f],G[r][f+1],G[r+1][f+1],G[r+1][f]]};
  const centro=i=>{const q=quad(i);return[(q[0][0]+q[1][0]+q[2][0]+q[3][0])/4,(q[0][1]+q[2][1])/2,(q[1][0]-q[0][0]+q[2][0]-q[3][0])/2,q[2][1]-q[0][1]]};
  // recorte do tabuleiro na imagem do cenário
  const xs=G.flat().map(p=>p[0]),ys=G.flat().map(p=>p[1]),lw=(Math.max(...xs)-Math.min(...xs)),lh=(Math.max(...ys)-Math.min(...ys));
  const rx=Math.max(0,Math.min(...xs)-lw*.05),ry=Math.max(0,Math.min(...ys)-lh*.14),rw=Math.min(B.bg.width-rx,lw*1.1),rh=Math.min(B.bg.height-ry,lh*1.175);
  const th=770,s=th/rh,tw=rw*s,tx=(W-tw)/2,ty=1040;
  // fundo: o próprio cenário, bem desfocado e escurecido
  const[fundo,f]=tela(W,H),[mini,m]=tela(27,48);
  const bw=B.bg.height*9/16;m.imageSmoothingQuality='high';m.drawImage(B.bg,(B.bg.width-bw)/2,0,bw,B.bg.height,0,0,27,48);
  f.imageSmoothingQuality='high';f.drawImage(mini,0,0,W,H);
  let g=f.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(8,18,18,.93)');g.addColorStop(.52,'rgba(8,18,18,.86)');g.addColorStop(1,'rgba(8,18,18,.72)');f.fillStyle=g;f.fillRect(0,0,W,H);
  if(logo)selo(f,logo,W/2-210,78,92);
  f.fillStyle=COR.claro;f.font='700 52px Fraunces, Georgia, serif';f.textBaseline='middle';f.fillText('Wako Chess',W/2-94,124);
  const[tab,t]=tela(Math.round(tw),th);
  const PY=190,PH=820,[pn,p]=tela(W,PH);
  const[masc,k]=tela(W,PH);g=k.createLinearGradient(0,0,0,PH);g.addColorStop(0,'transparent');g.addColorStop(.12,'#000');g.addColorStop(.88,'#000');g.addColorStop(1,'transparent');k.fillStyle=g;k.fillRect(0,0,W,PH);
  const forma=(q,cor)=>{t.beginPath();q.forEach((a,n)=>t[n?'lineTo':'moveTo']((a[0]-rx)*s,(a[1]-ry)*s));t.closePath();t.fillStyle=cor;t.fill()};
  // peças que nasceram de um peão saem com os detalhes dourados, como no jogo
  const coroadas=new Map(j.hist.map((h,i)=>[h.before,X.promos(j.hist.slice(0,i))]));coroadas.set(j.fim,X.promos(j.hist));
  // mv = {m, k}: lance em andamento, k de 0 a 1; cai = rei tombado (0 a 1)
  function tabuleiro(pos,ult,mv,cai){
    t.globalAlpha=1;t.drawImage(B.bg,rx,ry,rw,rh,0,0,tab.width,th);
    const l=mv?mv.m:ult;if(l){forma(quad(l.f),'rgba(120,235,255,.34)');forma(quad(l.t),'rgba(120,235,255,.5)')}
    const pecas=[];
    for(let i=0;i<64;i++){const c=pos.b[i];if(!c)continue;let[x,y,w,h]=centro(i),a=1,sobe=0,rot=0;
      if(mv){
        const vit=mv.m.cap?(mv.m.ep?(branca(pos.b[mv.m.f])?mv.m.t+8:mv.m.t-8):mv.m.t):-1;
        if(i===mv.m.f){const d=centro(mv.m.t),e=eio(mv.k);x+=(d[0]-x)*e;y+=(d[1]-y)*e;w+=(d[2]-w)*e;h+=(d[3]-h)*e;sobe=Math.sin(e*Math.PI)*h*.35}
        else if(i===vit)a=1-lim((mv.k-.6)/.4,0,1);
      }
      if(cai&&c.toLowerCase()==='k'&&lado(c)!==j.over.w)rot=1.2*cai;
      pecas.push({c,pro:coroadas.get(pos).has(i),x,y,w,h,a,sobe,rot});
    }
    pecas.sort((a,b)=>a.y-b.y);
    for(const o of pecas){const n=(branca(o.c)?'w':'b')+o.c.toUpperCase(),im=o.pro?X.coroada(j.board,n):B[n];if(!im||o.a<=0)continue;
      const X0=(o.x-rx)*s,Y0=(o.y-ry)*s,ph=im.height/440*1.5*o.w*s,pw=ph*im.width/im.height;
      t.save();t.globalAlpha=.4*o.a;t.fillStyle='#000';t.beginPath();t.ellipse(X0+2,Y0+o.h*s*.27,o.w*s*.3,o.h*s*.13,0,0,7);t.fill();
      t.globalAlpha=o.a;t.translate(X0,Y0);t.rotate(o.rot);t.drawImage(im,-pw/2,o.h*s*.3-ph-o.sobe*s,pw,ph);t.restore();}
  }
  const posEm=i=>i<j.hist.length?j.hist[i].before:j.fim;
  function linha(c,str,y,tam,cor,fonte,a){c.save();c.globalAlpha=a;c.textAlign='center';c.textBaseline='middle';c.font=fonte.replace('#',tam);
    const w=c.measureText(str).width;if(w>W-120)c.font=fonte.replace('#',Math.floor(tam*(W-120)/w));
    c.shadowColor='rgba(0,0,0,.8)';c.shadowBlur=18;c.fillStyle=cor;c.fillText(str,W/2,y);c.restore()}
  const TIT='700 #px Fraunces, Georgia, serif',SUB='600 #px Figtree, sans-serif';
  // desenha o quadro n da cena; video = quadro do clipe (ou null)
  return function(c,cena,n,video){
    const seg=n/FPS,k=n/cena.qn;
    c.globalAlpha=1;c.drawImage(fundo,0,0);
    // parte de cima
    if(video){
      p.globalCompositeOperation='source-over';p.fillStyle='#10191d';p.fillRect(0,0,W,PH);
      // aproxima devagar; o recorte guarda os dois personagens, que ficam entre 8% e 92% da largura
      const vw=video.width,vh=video.height,z=1+.05*k,cw=vw*.86/z,ch=Math.min(vh,cw*PH/W),cy=(vh-ch)*.8;
      p.drawImage(video,(vw*.98-cw)/2,cy,cw,ch,0,0,W,PH);
      p.globalCompositeOperation='destination-in';p.drawImage(masc,0,0);
      c.drawImage(pn,0,PY);
    }else if(cena.t==='abre'){
      const e=eout(lim(seg/.5,0,1)),a=X.CH.wK,b=X.CH.bK;
      for(const[im,dir]of[[a,-1],[b,1]])if(im){const h=520,w=h*im.width/im.height;c.save();c.globalAlpha=e;c.drawImage(im,W/2+dir*(250+(1-e)*260)-w/2,450,w,h);c.restore()}
      linha(c,'VS',720,92,COR.claro,TIT,e);
    }else if(cena.t==='fecha'){
      const e=eout(lim(seg/.5,0,1));
      if(logo){c.save();c.globalAlpha=e;const l=210*(.8+.2*e);selo(c,logo,W/2-l/2,585-l/2,l);c.restore()}
      linha(c,'Jogue grátis em',770,46,COR.claro,SUB,e);linha(c,'wakochess.com.br',845,82,COR.verde,TIT,e);
    }
    const a=lim(seg/.25,0,1),sobe=(1-eout(a))*24;
    linha(c,cena.tx[0],292+sobe,cena.t==='duelo'?64:88,COR.claro,TIT,a);linha(c,cena.tx[1],368+sobe,38,COR.verde,SUB,a);
    // tabuleiro: corre pelos lances do meio e faz a captura no tempo do golpe
    const meio=cena.ate-cena.de;
    if(cena.t==='duelo'){
      const u=k/.5;
      if(u<1&&meio){const i=cena.de+Math.min(meio,Math.floor(u*(meio+1)));tabuleiro(posEm(i),i?j.hist[i-1].m:null)}
      else if(k<.72)tabuleiro(posEm(cena.lance),null,{m:j.hist[cena.lance].m,k:lim((k-.5)/.2,0,1)});
      else tabuleiro(posEm(cena.lance+1),j.hist[cena.lance].m);
    }else{
      const i=cena.t==='abre'?0:cena.de+Math.min(meio,Math.floor(k/(cena.t==='mate'?.5:.35)*(meio+1)));
      const cai=j.over.t==='mate'&&i===j.hist.length?(cena.t==='fecha'&&!meio?1:lim((k-.55)/.2,0,1)):0;
      tabuleiro(posEm(i),i?j.hist[i-1].m:null,null,cai);
    }
    c.save();caixa(c,tx,ty,tw,th,28);c.clip();c.drawImage(tab,tx,ty,tw,th);c.restore();
    c.save();c.strokeStyle='rgba(244,239,228,.35)';c.lineWidth=3;caixa(c,tx,ty,tw,th,28);c.stroke();c.restore();
    // clarão curto na troca de cena
    if(cena.q0&&seg<.17){c.fillStyle='rgba(168,236,255,'+(.75*(1-seg/.17))+')';c.fillRect(0,0,W,H)}
  };
}

/* ---------- trilha (feita aqui mesmo, sem música de terceiros) ---------- */
async function trilha(r){
  const SR=48000,O=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=new O(2,Math.ceil(r.dur*SR),SR);
  const sai=c.createDynamicsCompressor(),ger=c.createGain();ger.gain.value=.8;sai.connect(ger).connect(c.destination);
  ger.gain.setValueAtTime(.8,r.dur-.7);ger.gain.linearRampToValueAtTime(0,r.dur);
  const chiado=c.createBuffer(1,SR*2,SR),d=chiado.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const env=(g,t,a,v,f)=>{g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+f)};
  const osc=(tp,fr,t,dur,v,lp,fr2,at)=>{const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type=tp;o.frequency.setValueAtTime(fr,t);if(fr2)o.frequency.exponentialRampToValueAtTime(fr2,t+Math.min(dur,.35));f.type='lowpass';f.frequency.value=lp;env(g,t,at||.01,v,dur);o.connect(f).connect(g).connect(sai);o.start(t);o.stop(t+dur+.05)};
  const ar=(t,dur,v,f1,f2,at)=>{const s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter();s.buffer=chiado;s.loop=true;f.type='bandpass';f.Q.value=.7;f.frequency.setValueAtTime(f1,t);f.frequency.exponentialRampToValueAtTime(f2,t+dur);env(g,t,at||.01,v,dur);s.connect(f).connect(g).connect(sai);s.start(t);s.stop(t+dur+.05)};
  const tambor=(t,v)=>{osc('sine',120,t,.5,v,900,46);ar(t,.12,v*.35,900,300)};
  const golpe=t=>{osc('sine',95,t,1.1,.9,500,32);ar(t,.6,.5,2600,300);osc('sawtooth',73.4,t,.7,.16,700)};
  const fim=r.cenas[r.cenas.length-1],TEMPO=.5;
  // tambores até a última cena
  for(let i=0,t=.02;t<fim.ini-.1;i++,t=.02+i*TEMPO/2){const b=i%8;if(b===0)tambor(t,.7);else if(b===3||b===6)tambor(t,.42);else if(i>12)ar(t,.05,.07,6000,5000)}
  // cordas graves em ré menor, um acorde a cada dois segundos
  const AC=[[73.4,110,146.8,174.6],[58.3,116.5,146.8,174.6],[65.4,98,130.8,164.8],[55,110,138.6,164.8]];
  for(let i=0,t=0;t<fim.ini;i++,t=i*2){const dur=Math.min(2.3,fim.ini-t+.2);if(dur<.4)break;for(const f of AC[i%4]){osc('sawtooth',f,t,dur,.055,650,0,.15);osc('sawtooth',f*1.006,t,dur,.045,650,0,.15)}
    for(let k=0;k<8&&t+k*.25<fim.ini-.1;k++)osc('triangle',AC[i%4][1+k%3]*2,t+k*.25,.3,.07,1800)}
  for(const x of r.cenas){if(x.q0)ar(Math.max(0,x.ini-.3),.42,.28,500,3500,.28);if(x.t==='duelo')golpe(x.ini+x.d*.66);if(x.t==='mate')golpe(x.ini+x.d*.5)}
  golpe(fim.ini);for(const f of[73.4,146.8,220,293.7,370,440])osc('sawtooth',f,fim.ini,fim.d,.07,1500,0,.05);
  return c.startRendering();
}

/* ---------- gravação ---------- */
class Aviso extends Error{}
let MB=null;
async function gravar(j,anda,vivo){
  if(!('VideoEncoder'in window)||!('VideoDecoder'in window))throw new Aviso('Este navegador ainda não consegue criar o vídeo. Tente no Chrome, no Edge ou no Safari atualizados.');
  MB=MB||await import('./lib/mediabunny.js');
  let w=W,h=H,codec=null;const q=new MB.Quality({bitrate:8e6});
  for(const[a,b,cs]of[[1080,1920,['avc']],[720,1280,['avc']],[1080,1920,['hevc','vp9','av1']],[720,1280,['vp9','av1']]]){codec=await MB.getFirstEncodableVideoCodec(cs,{width:a,height:b,quality:q});if(codec){w=a;h=b;break}}
  if(!codec)throw new Aviso('Este aparelho não consegue gravar vídeo pelo navegador. Tente em outro aparelho.');
  await X.loadBoard(j.board);
  const[logo]=await Promise.all([imagem('icons/icon-512.png'),...['700 60px Fraunces','600 40px Figtree'].map(f=>document.fonts.load(f).catch(()=>{}))]);
  const r=roteiro(j),pinta=pintor(j,logo),[cv,c]=tela(w,h);c.scale(w/W,h/H);
  // clipes
  for(const x of r.cenas)if(x.url){
    for(const ext of['.mp4','.webm']){
      const res=await WakoPremio.pega(x.url+ext);if(!res.ok)continue;
      const inp=new MB.Input({formats:MB.ALL_FORMATS,source:new MB.BlobSource(await res.blob())}),tr=await inp.getPrimaryVideoTrack();
      if(tr&&await tr.canDecode()){x.sink=new MB.CanvasSink(tr,{poolSize:2});x.max=await tr.computeDuration()-.05;break}
    }
    if(!x.sink)throw new Aviso('Não consegui abrir as animações da partida. Confira a internet e tente de novo.');
    vivo();
  }
  // som; sem AAC no navegador, usa o codificador que vem com o jogo
  let som=null,ac=null;
  try{
    som=await trilha(r);
    if(await MB.canEncodeAudio('aac',{numberOfChannels:2,sampleRate:48000}))ac='aac';
    else{const m=await import('./lib/aac-encoder.js');m.registerAacEncoder();ac='aac'}
  }catch(e){console.warn('vídeo sem som',e);som=null}
  vivo();
  const out=new MB.Output({format:new MB.Mp4OutputFormat({fastStart:'in-memory'}),target:new MB.BufferTarget()});
  const vs=new MB.CanvasSource(cv,{codec,quality:q,keyFrameInterval:2});out.addVideoTrack(vs,{frameRate:FPS});
  let as=null;if(som){as=new MB.AudioBufferSource({codec:ac,quality:new MB.Quality({bitrate:160e3})});out.addAudioTrack(as)}
  try{
    await out.start();
    if(as){await as.add(som);as.close()}
    let feito=0;
    for(const x of r.cenas){
      const it=x.sink?x.sink.canvasesAtTimestamps(Array.from({length:x.qn},(_,n)=>Math.min(x.max,x.c0+n/FPS*x.vel))):null;
      let ult=null;
      try{for(let n=0;n<x.qn;n++){
        vivo();
        if(it){const v=(await it.next()).value;if(v)ult=v.canvas}
        pinta(c,x,n,ult);await vs.add((x.q0+n)/FPS,1/FPS);
        if(++feito%6===0){anda(feito/r.quadros);await new Promise(s=>setTimeout(s))}
      }}finally{if(it&&it.return)await it.return()}
    }
    await out.finalize();
  }catch(e){try{await out.cancel()}catch(_){}throw e}
  return{blob:new Blob([out.target.buffer],{type:'video/mp4'}),codec,som:!!as};
}

/* ---------- janela ---------- */
const st=document.createElement('style');st.textContent=
'#rpD{border:0;border-radius:22px;padding:22px;width:min(400px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;background:#fbf8f1;color:#14211c;text-align:center;box-shadow:0 30px 80px #000a;font-family:Figtree,sans-serif}'+
'#rpD::backdrop{background:#0b1513cc}#rpD h2{font:700 25px/1.2 Fraunces,serif;margin:0 0 6px;color:#14211c}#rpD p{margin:0 0 14px;font-size:15px;line-height:1.45;color:#4a5a53}'+
'#rpD video{display:block;margin:0 auto 14px;height:min(56dvh,560px);aspect-ratio:9/16;max-width:100%;border-radius:14px;background:#0b1513}'+
'#mkVid{width:100%;margin:0 0 8px}#mkVid[hidden]{display:none}'+
'#rpD .bt{display:grid;gap:8px}#rpD button,#rpD a.b{display:block;font:700 16px/1.2 Figtree,sans-serif;padding:14px;border-radius:12px;border:0;cursor:pointer;text-decoration:none;background:#1f7a55;color:#fff}'+
'#rpD .s{background:#e6decf!important;color:#14211c!important}#rpD progress{width:100%;height:12px;margin:4px 0 16px;accent-color:#1f7a55}#rpD [hidden]{display:none!important}#rpD button:focus-visible,#rpD a:focus-visible{outline:3px solid #14211c;outline-offset:2px}';
document.head.appendChild(st);
const D=document.createElement('dialog');D.id='rpD';D.setAttribute('aria-labelledby','rpT');
D.innerHTML='<h2 id="rpT"></h2><p id="rpP" aria-live="polite"></p><progress id="rpB" max="100"></progress><video id="rpV" playsinline controls loop hidden></video><div class="bt"><button id="rpS">Compartilhar</button><a class="b" id="rpL">Baixar vídeo</a><button id="rpR">Tentar de novo</button><button class="s" id="rpX">Cancelar</button></div>';
document.body.appendChild(D);
let vez=0,url='',arq=null,atual=null;
const DOM={abort:0};
function mostra(t,p,ver){$('rpT').textContent=t;$('rpP').textContent=p;for(const[id,v]of[['rpB','anda'],['rpV','ok'],['rpS','ok'],['rpL','ok'],['rpR','erro']])$(id).hidden=ver!==v;$('rpX').textContent=ver==='anda'?'Cancelar':'Fechar'}
function limpa(){vez++;const v=$('rpV');v.pause();v.removeAttribute('src');v.load();if(url)URL.revokeObjectURL(url);url='';arq=null}
async function abre(j){
  if(!pode(j))return;
  limpa();atual=j;const eu=vez,vivo=()=>{if(eu!==vez)throw DOM};
  mostra('Criando seu vídeo','Juntando os melhores duelos da partida. Deixe esta tela aberta.','anda');$('rpB').removeAttribute('value');
  if(!D.open)D.showModal();
  let trava=null;try{trava=await navigator.wakeLock.request('screen')}catch(e){}
  try{
    const r=await gravar(j,k=>{$('rpB').value=Math.round(k*100)},vivo);vivo();
    const nome='wako-chess-'+new Date().toISOString().slice(0,10)+'.mp4';
    arq=new File([r.blob],nome,{type:'video/mp4'});url=URL.createObjectURL(r.blob);
    const v=$('rpV');v.src=url;const l=$('rpL');l.href=url;l.download=nome;
    mostra('Seu vídeo está pronto',r.codec==='avc'?'No formato certo para Reels, TikTok, Shorts e Status.':'Este navegador grava em um formato que alguns aplicativos não aceitam. Se não der para postar, crie o vídeo no Chrome do celular.','ok');
    const da=!!(navigator.canShare&&navigator.canShare({files:[arq]}));$('rpS').hidden=!da;l.classList.toggle('s',da);
    v.play().catch(()=>{});
  }catch(e){
    if(e===DOM||eu!==vez)return;
    console.error(e);mostra('Não deu para criar o vídeo',e instanceof Aviso?e.message:'Algo falhou no meio do caminho. Confira a internet e tente de novo.','erro');
  }finally{if(trava)trava.release().catch(()=>{})}
}
$('rpX').onclick=()=>D.close();$('rpR').onclick=()=>abre(atual);D.addEventListener('close',limpa);
$('rpS').onclick=async()=>{try{await navigator.share({files:[arq],text:(window.tr||String)('Minha partida no Wako Chess. Jogue grátis: https://wakochess.com.br')})}catch(e){if(e.name!=='AbortError')$('rpP').textContent='Não consegui abrir o compartilhamento. Use o botão Baixar vídeo.'}};

/* ---------- botão no fim da partida ---------- */
const daTela=()=>{const S=X.S;return{hist:X.hist.slice(),fim:X.pos,over:X.over,mode:S.mode,lvl:S.lvl,me:S.mode==='ai'?S.me:S.mode==='online'&&X.sala?X.sala.me:null,board:S.board}};
X.onEnd=()=>{$('mkVid').hidden=!pode(daTela())};
$('mkVid').onclick=()=>abre(daTela());
X.video={pode,abre,roteiro};
}
