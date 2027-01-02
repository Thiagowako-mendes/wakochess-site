// Wako Chess: dois jogadores no mesmo aparelho. O giro do tabuleiro fica em index.html;
// aqui fica o botão que guarda o cenário inteiro, com os vídeos, para jogar sem internet (sw.js devolve os arquivos).
{
const X=window.WK,cx=document.getElementById('offBox'),OFF='wako-offline-1',MB={agua:100,egito:100};
const P=['peao','cavalo','bispo','torre','dama','rei'];
let rodando=false,erro=false;
function lista(b){
  const ext=document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"')?'.mp4':'.webm',d='boards/'+b+'/',l=[d+'bg.jpg','../conta/guerra/g/'+b+'-wK.webp','../conta/guerra/g/'+b+'-bK.webp'];
  for(const s of'wb')for(const k of'PRNBQK')l.push(d+s+k+'.webp','chars/'+s+k+'.webp');
  for(const s of'wb')for(const k of'QRBN')l.push(d+'coroadas/'+s+k+'.webp');
  for(const i of document.querySelectorAll('#thSeg img'))l.push(i.getAttribute('src'));
  const so=window.SOM&&SOM.arquivo(b);if(so)l.push(so);
  const cl=X.temClipes(b);
  if(cl||X.noTabuleiro(b)){
    for(const v of['loop','batalha-w','batalha-b'])l.push(d+v+ext);
    for(const s of['','-pretas'])for(const a of P){if(cl&&a!=='rei')l.push(d+'mate'+s+'/'+a+ext);for(const v of P)if(v!=='rei')l.push(X.noTabuleiro(b)?d+'tabuleiro/'+(s?'b_':'w_')+a+'_x_'+v+'.mp4':d+'duelos'+s+'/'+a+'_x_'+v+ext)}
  }
  return l;
}
async function faltam(b){const c=await caches.open(OFF),t=new Set((await c.keys()).map(r=>r.url));return lista(b).filter(u=>!t.has(new URL(u,location.href).href))}
function pinta(txt,nota,fn){
  cx.innerHTML='<button class="big ghost"></button><p class="note" role="status"></p>';
  const b=cx.firstChild;b.textContent=txt;b.disabled=!fn;if(fn)b.onclick=fn;cx.lastChild.textContent=nota;cx.hidden=false;
}
async function ver(){
  if(rodando)return;
  // cenário protegido não vai para o download aberto
  if((window.WAKO_PREMIO||[]).includes(X.S.board)){cx.hidden=true;return}
  const b=X.S.board,f=await faltam(b);if(rodando||b!==X.S.board)return;
  if(!f.length)pinta('Pronto para jogar sem internet','Este cenário já está guardado neste aparelho, com as lutas.');
  else pinta(erro?'Continuar o download':'Baixar para jogar sem internet',erro?'A internet caiu ou faltou espaço. O que já baixou está guardado.':'Guarda o cenário e as lutas neste aparelho'+(MB[b]?', cerca de '+MB[b]+' MB':'')+'. Prefira o Wi-Fi.',()=>baixar(b));
}
async function baixar(b){
  rodando=true;erro=false;
  try{
    if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
    const c=await caches.open(OFF),f=await faltam(b),n=f.length;let i=0,ok=0;
    const mostra=()=>pinta('Baixando… '+Math.round(ok/n*100)+'%','Pode continuar jogando enquanto baixa.');mostra();
    await Promise.all([0,1,2].map(async()=>{while(i<n&&!erro){const u=f[i++];
      try{const r=await fetch(u,{cache:'reload'});if(r.status!==200)throw 0;await c.put(u,r);ok++;mostra()}catch(e){erro=true}}}));
  }catch(e){erro=true}
  rodando=false;ver().catch(()=>{});
}
if('serviceWorker' in navigator&&'caches' in window&&(location.protocol==='https:'||location.hostname==='localhost')&&!/claude/.test(location.hostname)){
  for(const id of['modeSeg','thSeg'])document.getElementById(id).addEventListener('click',()=>ver().catch(()=>{}));
  X.verDownload=()=>ver().catch(()=>{});X.verDownload(); // o jogo chama ao trocar de cenário sozinho
}
}
