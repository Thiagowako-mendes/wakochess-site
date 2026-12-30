// Wako Chess: o que o treinador fala. Recebe a partida e as notas do Stockfish e devolve frases curtas em português.
// Cada frase é um texto separado: a tradução de cada modelo fica em idioma/en.js.
// Notas (cp) sempre do ponto de vista das brancas, em centésimos de peão; xeque-mate em n = ±(MATE - n).
window.WakoTreinador=X=>{
const MATE=100000,VAL={p:1,n:3,b:3,r:5,q:9,k:100},ART={p:'o peão',n:'o cavalo',b:'o bispo',r:'a torre',q:'a dama',k:'o rei'};
const maiuscula=s=>s[0].toUpperCase()+s.slice(1),fem=k=>k==='r'||k==='q';
const nome=i=>'abcdefgh'[i&7]+(8-(i>>3)),uci=m=>nome(m.f)+nome(m.t)+(m.pr||''),outro=s=>s==='w'?'b':'w';
const lado=p=>p?(p===p.toUpperCase()?'w':'b'):null;
const acha=(pos,u)=>X.legal(pos).find(m=>uci(m)===u);
const san=(pos,m)=>X.san(pos,m,X.legal(pos));
const ehMate=c=>Math.abs(c)>MATE-1000;
// chance de vitória (0 a 100) para quem está de "s", pela fórmula aberta do Lichess
function chance(c,s){const v=s==='w'?c:-c;if(ehMate(c))return v>0?100:0;return 50+50*(2/(1+Math.exp(-.00368208*Math.max(-1000,Math.min(1000,v))))-1)}
const precisao=perda=>Math.max(0,Math.min(100,103.1668*Math.exp(-.04354*perda)-3.1669));

/* ---------- leitura da posição ---------- */
const material=(pos,s)=>pos.b.reduce((t,p)=>p&&p.toLowerCase()!=='k'?t+(lado(p)===s?1:-1)*VAL[p.toLowerCase()]:t,0);
// segue uma sequência até as trocas acabarem
function segue(pos,lances,min){
  const l=[];
  for(const u of lances){const m=acha(pos,u);if(!m||(l.length>=min&&!m.cap&&!m.pr))break;l.push({m,s:san(pos,m),pos});pos=X.make(pos,m);if(l.length>=10)break}
  return{pos,l};
}
const capturas=(pos,s,sq)=>X.legal({...pos,turn:s,ep:-1}).filter(m=>m.t===sq&&pos.b[sq]);
// alvos de valor atacados de uma vez pela peça que acabou de chegar em sq
function garfo(pos,sq){
  const s=lado(pos.b[sq]),v=VAL[pos.b[sq].toLowerCase()],o=outro(s),al=[];
  if(capturas(pos,o,sq).length&&!X.inCheck(pos,o))return null;
  const vistos=new Set();
  for(const m of X.legal({...pos,turn:s,ep:-1})){
    if(m.f!==sq||!m.cap||vistos.has(m.t))continue;vistos.add(m.t);
    const semDefesa=()=>{const p={...pos,b:[...pos.b],turn:o,ep:-1};p.b[m.t]=pos.b[sq];p.b[sq]=null;return!X.legal(p).some(x=>x.t===m.t)};
    if(m.cap==='k'||VAL[m.cap]>v||(m.cap!=='p'&&semDefesa()))al.push(m.cap);
  }
  if(al.length<2)return null;
  return al.sort((a,b)=>VAL[b]-VAL[a]).slice(0,2);
}
const par=a=>a[0]===a[1]?(fem(a[0])?'as duas '+{r:'torres',q:'damas'}[a[0]]:'os dois '+{n:'cavalos',b:'bispos',p:'peões'}[a[0]]):ART[a[0]]+' e '+ART[a[1]];

/* ---------- por que o lance foi ruim ---------- */
// devolve {tipo, frases, mostraMelhor}; tipo serve para o conselho do resumo
function motivo(L){
  const s=L.before.turn,o=outro(s),sinal=s==='w'?1:-1,antes=L.antes*sinal,depois=L.depois*sinal,dp=L.after,m=L.m,k=L.before.b[m.f].toLowerCase();
  const r=L.resposta&&L.resposta.length?acha(dp,L.resposta[0]):null,rs=r&&san(dp,r),melhor=L.melhor&&L.melhor.length?acha(L.before,L.melhor[0]):null,ms=melhor&&san(L.before,melhor);
  if(!X.legal(dp).length&&!X.inCheck(dp))return{tipo:'fim',f:['Este lance deixou o rei adversário sem lance legal: a partida empatou por afogamento.']};
  if(ehMate(L.depois)&&depois<0&&r){
    const n=MATE+depois;
    return{tipo:'mate',f:[n<=1?'Este lance permite xeque-mate no lance seguinte: '+rs+'.':'Este lance permite xeque-mate em '+n+' lances, começando com '+rs+'.']};
  }
  if(ehMate(L.antes)&&antes>0&&melhor){
    const n=MATE-antes;
    return{tipo:'fim',usouMelhor:true,f:[n<=1?'Havia xeque-mate na hora: '+ms+'.':'Havia xeque-mate em '+n+' lances, começando com '+ms+'.']};
  }
  const base=material(L.before,s),ruim=r?segue(dp,L.resposta,3):{pos:dp,l:[]},bom=melhor?segue(L.before,L.melhor,3):{pos:L.before,l:[]};
  const saldo=material(ruim.pos,s)-base,saldoBom=material(bom.pos,s)-base;
  if(r&&saldo<=-1&&saldoBom-saldo>=1){
    const g=garfo(X.make(dp,r),r.t);
    if(r.cap&&r.t===m.t&&!r.ep&&(m.cap?VAL[m.cap]:0)<VAL[k])return{tipo:'solta',f:[maiuscula(ART[k])+' foi para uma casa onde pode ser '+(fem(k)?'capturada':'capturado')+': '+rs+'.']};
    if(g&&!r.cap)return{tipo:'garfo',f:['A resposta '+rs+' ataca '+par(g)+' ao mesmo tempo: é um garfo.']};
    if(r.cap&&!r.ep){
      const ja=capturas(L.before,o,r.t).length>0&&r.t!==m.t;
      return{tipo:'solta',f:[maiuscula(ART[r.cap])+' de '+nome(r.t)+(ja?' já estava '+(fem(r.cap)?'atacada':'atacado')+' e continuou em perigo: ':' ficou sem defesa suficiente: ')+rs+'.']};
    }
    return{tipo:'tatica',f:['A resposta '+rs+' ganha material nos próximos lances.']};
  }
  if(melhor&&saldoBom>=1&&saldoBom-saldo>=1){
    const g=garfo(X.make(L.before,melhor),melhor.t);
    if(melhor.cap&&!melhor.ep)return{tipo:'chance',usouMelhor:true,f:['Dava para ganhar '+ART[melhor.cap]+' de '+nome(melhor.t)+' com '+ms+'.']};
    if(g)return{tipo:'chance',usouMelhor:true,f:['Havia um garfo com '+ms+': atacava '+par(g)+' ao mesmo tempo.']};
    return{tipo:'chance',usouMelhor:true,f:['O lance '+ms+' ganhava material nos lances seguintes.']};
  }
  if(chance(L.antes,s)>=75&&chance(L.depois,s)<=60)return{tipo:'fim',f:['Este lance deixou escapar uma posição ganha.']};
  if(k==='k'&&!m.castle&&L.i<30&&(s==='w'?/[KQ]/:/[kq]/).test(L.before.cast))return{tipo:'rei',f:['Com este lance o rei perde o direito ao roque e fica mais exposto.']};
  if(k==='q'&&L.i<10&&!m.cap)return{tipo:'abertura',f:['A dama saiu cedo demais e vira alvo das peças menores.']};
  if(k==='p'&&(m.f&7)===5&&L.i<16)return{tipo:'rei',f:['Avançar o peão da coluna f tão cedo enfraquece a defesa do rei.']};
  if(saldo<=-1)return{tipo:'posicao',f:['Este lance não resolve os problemas da posição.']};
  return{tipo:'posicao',f:['Nenhuma peça se perde na hora, mas a posição ficou pior.']};
}
// por que o melhor lance é bom, quando dá para dizer em poucas palavras
function elogio(L){
  const m=acha(L.before,L.melhor[0]);if(!m)return'';
  const s=L.before.turn,k=L.before.b[m.f].toLowerCase(),t=san(L.before,m),np=X.make(L.before,m),i='O melhor lance era '+t;
  if(/#$/.test(t))return i+', xeque-mate.';
  if(m.castle)return i+': o roque protege o rei e põe a torre no jogo.';
  if(m.cap)return i+', capturando '+ART[m.cap]+'.';
  if(k!=='k'&&k!=='p'&&capturas(L.before,outro(s),m.f).length&&!capturas(np,outro(s),m.t).length)return i+', tirando '+ART[k]+' do perigo.';
  if(X.inCheck(np))return i+', com xeque.';
  if((k==='n'||k==='b')&&L.i<24&&(m.f>>3)===(s==='w'?7:0))return i+', trazendo '+ART[k]+' para o jogo.';
  if(k==='p'&&L.i<16&&[27,28,35,36].includes(m.t))return i+', ocupando o centro.';
  return i+'.';
}

/* ---------- partida inteira ---------- */
const NOTA={melhor:'Melhor lance',bom:'Bom lance',impreciso:'Imprecisão',erro:'Erro',grave:'Erro grave'};
// dados: {c:[nota de cada posição], p:[sequência recomendada em cada posição]}; hist: [{before,m,s}]; eu: 'w', 'b' ou null (dois jogadores)
function analisa(hist,dados,fim,eu,res){
  const L=hist.map((h,i)=>{
    const s=h.before.turn,a=dados.c[i],d=dados.c[i+1],perda=Math.max(0,chance(a,s)-chance(d,s)),melhor=dados.p[i]?dados.p[i].split(' '):[],certo=melhor[0]===uci(h.m);
    const nota=certo||perda<.5?'melhor':perda<5?'bom':perda<10?'impreciso':perda<15?'erro':'grave';
    return{i,s:h.s,m:h.m,before:h.before,after:i+1<hist.length?hist[i+1].before:fim,lado:s,antes:a,depois:d,perda,melhor,resposta:dados.p[i+1]?dados.p[i+1].split(' '):[],certo,nota:NOTA[nota],n:nota,ruim:perda>=5&&!certo};
  });
  const lados={};
  for(const s of'wb'){
    const l=L.filter(x=>x.lado===s),p=l.map(x=>x.certo?100:precisao(x.perda)),n=p.length;
    lados[s]={precisao:n?Math.round((p.reduce((a,b)=>a+b,0)/n+n/p.reduce((a,b)=>a+1/Math.max(b,1),0))/2):null,melhor:l.filter(x=>x.n==='melhor').length,impreciso:l.filter(x=>x.n==='impreciso').length,erro:l.filter(x=>x.n==='erro').length,grave:l.filter(x=>x.n==='grave').length};
  }
  // virada: o maior erro de quem perdeu, contado desde a última vez em que a partida ainda estava em jogo; sem vencedor, a maior queda
  let virada=null;
  if(res&&res.w){let i=L.length-1;while(i>=0&&chance(L[i].antes,res.w)>60)i--;if(i>=0){const q=L.slice(i).filter(x=>x.lado!==res.w).sort((a,b)=>b.perda-a.perda)[0];if(q&&q.perda>=5)virada=q}}
  if(!virada){const q=[...L].filter(x=>x.ruim&&(!res||!res.w||x.lado!==res.w)).sort((a,b)=>b.perda-a.perda)[0];if(q&&q.perda>=10)virada=q}
  const meus=L.filter(x=>x.ruim&&(!eu||x.lado===eu));
  let chave=meus.filter(x=>x.n!=='impreciso');if(chave.length<2)chave=meus;
  chave=[...chave].sort((a,b)=>b.perda-a.perda).slice(0,5);
  if(virada&&!chave.includes(virada))chave.push(virada);
  chave.sort((a,b)=>a.i-b.i);
  return{L,lados,virada,chave,meus,eu,res};
}
function fala(A,i){ // comentário do lance i (0 = primeiro)
  const l=A.L[i],meu=!A.eu||l.lado===A.eu,f=[];
  if(l===A.virada)f.push('Aqui a partida virou.');
  if(!l.ruim){
    if(l.s.endsWith('#'))f.push('Xeque-mate!');
    else if(!meu)f.push('Lance correto do adversário.');
    else f.push(l.n==='melhor'?'Muito bem! Era o que eu jogaria.':'Bom lance, a posição continua firme.');
    return f;
  }
  if(!meu)f.push('O adversário errou aqui.');
  const mo=motivo(l);f.push(...mo.f);
  if(!mo.usouMelhor&&l.melhor.length){const e=elogio(l);if(e)f.push(e)}
  const px=A.L[i+1];
  if(!meu&&px)f.push(px.certo||px.perda<2?'Você aproveitou com '+px.s+'.':px.ruim?'Você não aproveitou a chance.':'Você continuou bem com '+px.s+'.');
  return f;
}
const CONSELHO={
  solta:'Para treinar: antes de soltar a peça, veja o que o adversário pode capturar.',
  mate:'Para treinar: olhe sempre os xeques que o adversário pode dar contra o seu rei.',
  garfo:'Para treinar: cuidado com uma peça inimiga atacando duas suas ao mesmo tempo.',
  tatica:'Para treinar: antes de jogar, imagine a melhor resposta do adversário.',
  chance:'Para treinar: a cada lance, procure primeiro xeques e capturas que ganham peças.',
  fim:'Para treinar: com vantagem, jogue com calma e procure o caminho mais simples para vencer.',
  rei:'Para treinar: proteja o rei cedo, de preferência com o roque.',
  abertura:'Para treinar: no começo, traga cavalos e bispos antes da dama.',
  posicao:'Para treinar: melhore a sua peça pior colocada quando não houver ataque direto.'};
// trilha de exercícios do modo Aprender (aprender/trilhas.js) que treina cada ponto fraco
const TRILHA={solta:'solta',mate:'mate2',garfo:'garfo',tatica:'defesa',chance:'solta',fim:'mate2'};
function resumo(A){
  const f=[],{eu,res,lados,virada}=A;
  if(eu){
    const p=lados[eu].precisao;
    f.push(!res?'Vamos ver como foi até aqui.':!res.w?'Empate suado.':res.w===eu?'Parabéns pela vitória!':'Desta vez não deu, mas cada derrota ensina.');
    if(p!==null)f.push('Você jogou com '+p+'% de precisão.');
  }else if(lados.w.precisao!==null&&lados.b.precisao!==null)f.push('Brancas com '+lados.w.precisao+'% de precisão, pretas com '+lados.b.precisao+'%.');
  if(virada)f.push('A partida virou no lance '+((virada.i>>1)+1)+', com '+virada.s+'.');
  else f.push('Foi uma partida equilibrada, sem uma grande virada.');
  if(!A.meus.length)f.push('Não encontrei nenhum erro importante.');
  else{
    const peso={};for(const l of A.meus){const t=motivo(l).tipo;peso[t]=(peso[t]||0)+l.perda}
    const t=Object.keys(peso).sort((a,b)=>peso[b]-peso[a])[0];f.push(CONSELHO[t]);A.trilha=TRILHA[t];
  }
  return f;
}
return{MATE,chance,analisa,fala,resumo,acha,uci};
};
