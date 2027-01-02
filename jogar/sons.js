// Wako Chess: sons próprios de cada cenário. Cada um é um arquivo só (sons/<cenário>.mp3) e sons/mapa.js diz onde cada som começa.
// Feitos por ferramentas/sons.py com gravações CC0 (lista em sons/FONTES.txt). Cenário sem sons próprios continua com os sons simples de index.html:
// por isso cada função devolve false quando não tocou. index.html passa os ajustes (S) e a saída de som em SOM.liga.
window.SOM=(()=>{
  // TESTE: fora do site oficial até o Wako aprovar; depois do ok, trocar por true
  const LIBERADO=/^teste\.wakochess\.com\.br$|\.wakochess-site\.pages\.dev$|^localhost$/.test(location.hostname);
  const MAPA=window.WAKO_SONS||{},PECA={p:'peao',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'},bufs={};
  let S=null,ac=null,geral=null,pegaAc=null,amb=null,gesto=false,vez=0,longos=[];
  const tem=()=>LIBERADO&&!!S&&!!MAPA[S.board],url=b=>'sons/'+b+'.mp3?v='+MAPA[b].v;
  function saida(){if(!gesto)return null;try{ac=pegaAc();if(ac.state!=='running')ac.resume().catch(()=>{});
    if(!geral||geral.context!==ac){geral=ac.createDynamicsCompressor();geral.threshold.value=-12;geral.ratio.value=5;const fim=ac.createGain();fim.gain.value=.8;geral.connect(fim).connect(ac.destination);amb=null}return ac}catch(e){return null}}
  function carrega(b){const c=saida();if(!c||bufs[b])return;const r=bufs[b]={};
    fetch(url(b)).then(x=>x.ok?x.arrayBuffer():Promise.reject()).then(x=>new Promise((ok,no)=>c.decodeAudioData(x,ok,no))).then(x=>{
      // o estalo de referência fica em .05 s; o navegador pode ter posto um atraso do mp3 na frente
      const d=x.getChannelData(0),n=Math.min(d.length,x.sampleRate*.2);let i=0;while(i<n&&Math.abs(d[i])<.3)i++;
      r.ajuste=i<n?i/x.sampleRate-.05:0;r.buf=x;ambiente()}).catch(()=>{delete bufs[b]})}
  function toca(nome,v=1,tom=1,em=0,longo){
    if(!tem()||!S.snd||document.hidden)return false;const c=saida(),m=MAPA[S.board][nome],b=bufs[S.board];if(!c||!m)return false;if(!b||!b.buf){carrega(S.board);return false}
    const s=c.createBufferSource(),g=c.createGain();s.buffer=b.buf;s.playbackRate.value=tom;g.gain.value=v;s.connect(g).connect(geral);s.start(c.currentTime+em,m[0]+b.ajuste,m[1]);
    if(longo){const o={s,g};longos.push(o);s.onended=()=>{longos=longos.filter(x=>x!==o)}}
    return true}
  // variação pequena de tom, para o mesmo som não cansar
  const varia=()=>.95+Math.random()*.1;
  // ambiente em volta contínua; abaixa nas lutas e para com a aba escondida
  function ambiente(){
    const quer=tem()&&S.snd&&S.amb!==false&&!document.hidden&&gesto,b=S&&bufs[S.board];
    if(amb&&(!quer||amb.b!==S.board)){const a=amb,t=ac.currentTime;amb=null;a.g.gain.setTargetAtTime(0,t,.25);a.s.stop(t+1.2)}
    if(!quer||amb)return;if(!b||!b.buf){carrega(S.board);return}
    const c=saida();if(!c)return;const m=MAPA[S.board].ambiente,s=c.createBufferSource(),g=c.createGain();s.buffer=b.buf;s.loop=true;s.loopStart=m[0]+b.ajuste;s.loopEnd=s.loopStart+m[1];
    g.gain.value=0;g.gain.setTargetAtTime(.5,c.currentTime,1);s.connect(g).connect(geral);s.start(0,s.loopStart);amb={s,g,b:S.board}}
  function abaixa(seg){if(!amb)return;const g=amb.g.gain,t=ac.currentTime;g.cancelScheduledValues(t);g.setTargetAtTime(.16,t,.08);g.setTargetAtTime(.5,t+seg,.6)}
  // o navegador só libera som depois do primeiro toque na tela; quem deixou o som desligado não baixa nada
  const acorda=()=>{gesto=true;if(tem()&&S.snd){saida();carrega(S.board);ambiente()}};
  for(const e of['pointerup','keydown'])addEventListener(e,acorda,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)para();ambiente()});
  function para(){const t=ac?ac.currentTime:0;for(const o of longos){o.g.gain.setTargetAtTime(0,t,.06);try{o.s.stop(t+.4)}catch(e){}}longos=[]}
  // LUTA NO TABULEIRO: cada toque de arma que se vê no vídeo tem o seu som (sons/choques.js); o último é o golpe da peça que ataca, o mais forte.
  // Luta sem lista própria usa os golpes de TB. index.html chama duelo() no começo, luta(segundo do vídeo) a cada instante e fimDuelo() no fim.
  const ARMA={M:['metal','metal2'],L:['lanca','lanca2'],C:['escudo','escudo2'],H:['martelo'],W:['cajado']};let roteiro=null;
  function duelo(nome,p,g){
    roteiro=null;if(!tem()||!MAPA[S.board].metal||!g.length||!(bufs[S.board]||{}).buf)return;
    const c=((window.WAKO_CHOQUES||{})[S.board]||{})[nome],q=nome.split('_'),forte=g.filter(x=>x[2]>=.8).pop()||g[g.length-1],fim=c&&c[1]||forte[0];
    const tipo=q[1]==='bispo'||q[3]==='bispo'?'W':q[1]==='torre'?'H':q[3]==='torre'||q[3]==='peao'?'C':'M';
    const l=(c?c[0]:g.map(x=>[x[0],tipo])).filter(x=>x[0]<fim-.12);roteiro=[];
    for(const[t,k]of l)roteiro.push([t-.14,'corte',.45],[t,k,1.15]);
    roteiro.push([fim,'fim',1]);roteiro.sort((a,b)=>a[0]-b[0]);roteiro.p=p}
  function luta(t,veloz=1){
    if(!roteiro)return;
    // olha um pouco à frente e marca a hora certa, para o som não atrasar
    while(roteiro.length&&roteiro[0][0]<=t+.22){const[q,k,v]=roteiro.shift(),em=Math.max(0,(q-t)/veloz);if(t-q>.35)continue;
      if(k==='fim'){if(toca(PECA[(roteiro.p||'p').toLowerCase()],1,varia(),em))abaixa(1.6)}
      else if(k==='corte')toca('corte',v,varia(),em);
      else{const a=ARMA[k];if(toca(a[vez++%a.length],v,varia(),em))abaixa(.6)}}}
  return{duelo,luta,fimDuelo(){roteiro=null},liga(s,f){S=s;pegaAc=f},tem,ambiente,para,arquivo:b=>MAPA[b]&&LIBERADO?url(b):null,
    // golpe da luta: o último (força 1) é o da peça que ataca; os de antes são choques leves de arma
    golpe(p,f){if(roteiro)return true;const ok=f>=1?toca(PECA[(p||'p').toLowerCase()],1,varia()):toca(vez++%2?'leve2':'leve',.35+.5*(f||.7),varia());if(ok)abaixa(f>=1?1.6:.5);return ok},
    derrota(seg){return toca('derrota',.9,seg?Math.max(.75,Math.min(1.5,1.7/seg)):1,0,true)},
    vira:()=>toca('vira',.7,varia()),passo:()=>toca('passo',.55,varia()),
    // um passo no chão do cenário (peça caminhando até o combate)
    pisa:(v=.6)=>toca('pisa',v,.9+Math.random()*.2),
    xeque:()=>toca('xeque',.8),
    // o som do lance sai quando a peça pousa
    mover:()=>toca('mover',.8,varia(),matchMedia('(prefers-reduced-motion: reduce)').matches?0:.38),
    cena(n,seg=5){const ok=toca(n,1,1,0,true);if(ok)abaixa(seg);return ok}};
})();
