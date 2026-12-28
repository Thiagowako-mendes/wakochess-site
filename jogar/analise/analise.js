// Wako Chess: análise da partida com treinador. O Stockfish (pasta stockfish/) roda no aparelho da pessoa, sem servidor.
// Usa o tabuleiro e o histórico por meio de window.WK (index.html e extras.js). As frases do treinador ficam em treinador.js.
{
const X=window.WK,H=X.historico,$=id=>document.getElementById(id),PL=Object.assign({analisesPorDia:1,aVenda:false},window.WAKO_PLANO),TR=window.WakoTreinador(X);
// quem é o treinador em cada cenário: peça usada no retrato, nome e frase de abertura. Cenário novo: acrescente aqui.
const QUEM={agua:['wN','Mestre Coral, o cavalo-marinho','Mergulhei fundo na sua partida.'],egito:['wB','Mestre Íbis, do templo','Li a sua partida como um papiro.']};
const quem=()=>QUEM[X.S.board]||['wN','Treinador','Revi a sua partida com atenção.'];
const MOTOR='analise/stockfish/stockfish-18-lite-single.js',NOS=120000,TETO=1500,TAM=7295411,MIN_LANCES=6;
const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
document.head.insertAdjacentHTML('beforeend','<link rel="stylesheet" href="analise/analise.css">');
const cx=document.createElement('div');cx.className='box';cx.id='anBox';cx.hidden=true;cx.setAttribute('aria-label','Análise da partida');
$('tabSeg').after(cx);
const stBox=$('status').closest('.box');

/* ---------- guardado: a mesma partida não é analisada (nem contada) duas vezes ---------- */
const ler=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}},por=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const GK='wako-analises',DK='wako-analise-dia',hoje=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
let guardadas=ler(GK,[]);if(!Array.isArray(guardadas))guardadas=[];
const pronta=g=>guardadas.find(a=>a.id===g.id&&a.u===g.u);
const usadas=()=>{const d=ler(DK,{});return d.dia===hoje()?d.n:0};
const restam=()=>H.assinante()?Infinity:Math.max(0,PL.analisesPorDia-usadas());
function guarda(g,d){
  guardadas=guardadas.filter(a=>a.id!==g.id);guardadas.push({id:g.id,u:g.u,c:d.c,p:d.p});
  if(guardadas.length>20)guardadas.shift();
  while(!por(GK,guardadas)&&guardadas.length>1)guardadas.shift();
  por(DK,{dia:hoje(),n:usadas()+1});
}
// partida em andamento não pode ser analisada: seria ajuda durante o jogo
const pode=g=>!!g&&!H.emJogo(g)&&g.u.split(' ').length>=MIN_LANCES;

/* ---------- motor ---------- */
// baixa o arquivo grande antes, para mostrar o progresso; o motor pega do cache logo depois
let baixado=false;
async function baixa(avisa){
  if(baixado)return;
  const r=await fetch(MOTOR.replace(/js$/,'wasm'));if(!r.ok)throw new Error('motor '+r.status);
  const l=r.body.getReader();let n=0;
  for(;;){const{done,value}=await l.read();if(done)break;n+=value.length;avisa(Math.min(1,n/TAM))}
  baixado=true;
}
function ligaMotor(){
  const w=new Worker(MOTOR);let vez=null;
  const m={
    pronto:new Promise((ok,erro)=>{vez={linha(l){if(l==='readyok'){vez=null;ok()}},erro}}),
    avalia:(lances)=>new Promise((ok,erro)=>{
      let c=null,pv='';
      vez={erro,linha(l){
        const s=/ score (cp|mate) (-?\d+)( (?:lower|upper)bound)?/.exec(l);
        if(s&&(!s[3]||c===null)){c=s[1]==='cp'?+s[2]:Math.sign(+s[2]||-1)*(TR.MATE-Math.abs(+s[2]));const p=/ pv (.+)$/.exec(l);if(p)pv=p[1].split(' ').slice(0,10).join(' ')}
        else if(l.startsWith('bestmove')){vez=null;ok({c:c||0,p:pv||l.split(' ')[1]})}
      }};
      w.postMessage('position startpos'+(lances.length?' moves '+lances.join(' '):''));w.postMessage('go nodes '+NOS+' movetime '+TETO);
    }),
    fim(){w.terminate()}
  };
  w.onmessage=e=>{if(vez&&typeof e.data==='string')vez.linha(e.data.trim())};
  w.onerror=e=>{if(e.preventDefault)e.preventDefault();if(vez)vez.erro(new Error('motor'))};
  w.postMessage('uci');w.postMessage('isready');
  return m;
}
let rodando=null;
async function calcula(a,avisa,baixando){
  const u=a.hist.map(h=>TR.uci(h.m)),n=u.length,c=Array(n+1).fill(null),p=Array(n+1).fill(''),fila=[],eu={motores:[]};rodando=eu;
  const fim=a.fim,sem=!X.legal(fim).length,r=a.g.res;
  if(sem){c[n]=X.inCheck(fim)?(fim.turn==='w'?-1:1)*TR.MATE:0}
  else if(r&&['50','rep','mat'].includes(r.t))c[n]=0;
  for(let i=n;i>=0;i--)if(c[i]===null)fila.push(i);
  const total=fila.length;let feitos=0;
  // computador com folga usa dois motores; celular usa um só, para poupar memória e bateria
  const q=!matchMedia('(pointer:coarse)').matches&&(navigator.hardwareConcurrency||1)>=4?2:1;
  let prazo;
  try{
    await baixa(v=>{if(rodando===eu)baixando(v)});if(rodando!==eu)return null;
    for(let k=0;k<q;k++)eu.motores.push(ligaMotor());
    const trabalho=Promise.all(eu.motores.map(async m=>{
      await m.pronto;clearTimeout(prazo);avisa(feitos/total);
      while(fila.length&&rodando===eu){const i=fila.shift(),v=await m.avalia(u.slice(0,i));c[i]=(i%2?-1:1)*v.c;p[i]=v.p;feitos++;if(rodando===eu)avisa(feitos/total)}
    }));
    // motor que não responde: não deixa a pessoa esperando para sempre
    const demora=new Promise((_,erro)=>{prazo=setTimeout(()=>erro(new Error('demora')),40000)});
    const parada=new Promise(ok=>{eu.parar=ok});
    await Promise.race([trabalho,demora,parada]);
    return rodando===eu?{c,p}:null;
  }finally{clearTimeout(prazo);for(const m of eu.motores)m.fim();if(rodando===eu)rodando=null}
}
function para(){const r=rodando;rodando=null;if(r&&r.parar)r.parar()}

/* ---------- tela ---------- */
let A=null,part=null,modo='',demo=0;
const cara=()=>{const q=quem();return'<img class="an-cara" src="boards/'+X.S.board+'/'+q[0]+'.webp" alt="">'};
const balao=f=>'<div class="an-fala">'+cara()+'<div role="status"><b>'+esc(quem()[1])+'</b>'+f+'</div></div>';
const frases=l=>'<p>'+l.map(t=>'<span>'+esc(t)+'</span>').join(' ')+'</p>';
const sair='<button class="big ghost" data-k="sair">Voltar ao histórico</button>';
function mostra(m,html){modo=m;cx.innerHTML=html;cx.hidden=false;$('hxBox').hidden=stBox.hidden=true}
function fecha(){para();demo++;if(!modo)return;modo='';A=part=null;cx.hidden=true;cx.innerHTML='';stBox.hidden=false}
const nivel=n=>'an-'+n;
function analisa(a){
  part=a;const g=a.g,feito=pronta(g);
  if(feito)return pinta(feito);
  if(!restam()){
    mostra('limite',balao(frases(['A análise grátis de hoje já foi usada.','Amanhã tem outra esperando por você.']))+
      '<div class="plus"><b>Análises ilimitadas</b>'+(PL.analisesPorDia===1?'No grátis é 1 análise por dia.':'No grátis são '+PL.analisesPorDia+' análises por dia.')+' No plano pago não tem limite.'+(PL.aVenda?'':' O plano pago chega em breve.')+'</div>'+sair);
    return;
  }
  mostra('calcula',balao(frases(['Estou revendo os seus lances, um por um.']))+'<div class="an-prog" role="progressbar" aria-label="Progresso da análise" aria-valuemin="0" aria-valuemax="100"><i></i></div><p class="note" id="anNota">Preparando o analisador…</p><button class="big ghost" data-k="sair">Cancelar</button>');
  const barra=t=>v=>{const b=cx.querySelector('.an-prog');if(!b)return;const n=Math.round(v*100);b.firstChild.style.width=n+'%';b.setAttribute('aria-valuenow',n);$('anNota').textContent=t+n+'%'};
  calcula(a,barra('Analisando: '),barra('Baixando o analisador (7 MB, só na primeira vez): ')).then(d=>{if(!d||part!==a)return;guarda(g,d);pinta(d)})
    .catch(()=>{baixado=false;if(part===a)mostra('erro',balao(frases(['Não consegui preparar a análise.','Confira a internet e tente de novo.']))+'<button class="big" data-k="denovo">Tentar de novo</button>'+sair)});
}
function pinta(d){
  const a=part,g=a.g;
  A=TR.analisa(a.hist,d,a.fim,g.mode==='2p'?null:g.me,g.res);A.c=d.c;
  const n=A.L.length,X1=i=>(i/n*300).toFixed(1),Y=c=>(100-TR.chance(c,'w')).toFixed(1);
  const linha=d.c.map((c,i)=>X1(i)+' '+Y(c)).join('L');
  const nomes=A.eu?[A.eu,A.eu==='w'?'b':'w']:['w','b'],tit=s=>A.eu?(s===A.eu?'Você':g.mode==='ai'?'Computador':'Adversário'):X.NAME[s];
  mostra('ver',
    '<div class="nav4 an-nav"><button class="ghost" data-k="ini" aria-label="Início">⏮</button><button class="ghost" data-k="ant" aria-label="Lance anterior">◀</button><button class="ghost" data-k="prox" aria-label="Próximo lance">▶</button><button class="ghost" data-k="fim" aria-label="Fim">⏭</button></div>'+
    '<div id="anTxt"></div>'+
    '<div class="an-graf" id="anGraf" title="Quem estava melhor em cada lance"><svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true"><path class="an-area" d="M0 100L'+linha+'L300 100Z"/><path class="an-meio" d="M0 50H300"/><line id="anCur" y1="0" y2="100"/></svg>'+
      A.chave.map(l=>'<i class="'+nivel(l.n)+(l===A.virada?' vira':'')+'" style="left:'+((l.i+1)/n*100).toFixed(2)+'%;top:'+Y(l.depois)+'%"></i>').join('')+'</div>'+
    '<p class="note an-leg"><span>Área clara: vantagem das brancas.</span> <span>Toque no gráfico para ir ao lance.</span></p>'+
    (A.chave.length?'<label class="sec">Lances para rever</label><ul class="hx an-lista">'+A.chave.map(l=>'<li><button data-i="'+(l.i+1)+'"><i class="'+nivel(l.n)+'"></i><span><b>Lance '+((l.i>>1)+1)+'</b> <b>'+l.s+'</b><small><span>'+l.nota+'</span>'+(A.eu?l.lado===A.eu?'':' · <span>do adversário</span>':' · <span>'+X.NAME[l.lado].toLowerCase()+'</span>')+(l===A.virada?' · <span>virada da partida</span>':'')+'</small></span></button></li>').join('')+'</ul>':'')+
    '<label class="sec">Resumo</label><table class="an-tab"><thead><tr><td></td>'+nomes.map(s=>'<th scope="col">'+tit(s)+'</th>').join('')+'</tr></thead><tbody>'+
      [['precisao','Precisão'],['melhor','Melhores lances'],['impreciso','Imprecisões'],['erro','Erros'],['grave','Erros graves']].map(([k,t])=>'<tr><th scope="row">'+t+'</th>'+nomes.map(s=>'<td>'+(A.lados[s][k]===null?'-':A.lados[s][k]+(k==='precisao'?'%':''))+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+
    sair+'<p class="note">Análise feita neste aparelho com o <a href="analise/stockfish/LEIA-ME.txt" target="_blank" rel="noopener">Stockfish</a>, programa livre (licença GPL 3).</p>');
  a.i=n;H.irPara(n);falaAqui(true);
}
function falaAqui(inicio){
  if(modo!=='ver')return;
  const i=part.i,t=$('anTxt');let h;
  if(inicio){A.capa=true;h=balao(frases([quem()[2],...TR.resumo(A)]))+(A.chave.length?'<button class="big" data-k="rever">'+(A.meus.length&&A.eu?'Ver meus erros':'Ver os lances importantes')+'</button>':'')+(A.trilha?'<a class="an-treino" href="../aprender/index.html#t-'+A.trilha+'">Treinar este ponto</a>':'')}
  else if(!i)h=balao(frases(['Posição inicial.','Avance os lances e eu comento cada um.']));
  else{
    A.capa=false;
    const l=A.L[i-1],fl=TR.fala(A,i-1),mel=l.ruim&&l.melhor.length,resp=l.ruim&&l.resposta.length,ix=A.chave.findIndex(x=>x.i>=i);
    h=balao('<p class="an-lance"><b>Lance '+((l.i>>1)+1)+'</b> <b>'+l.s+'</b> <em class="'+nivel(l.n)+'">'+l.nota+'</em></p>'+frases(fl))+
      (mel||resp?'<div class="an-duo">'+(mel?'<button data-k="melhor">Ver o melhor lance</button>':'')+(resp?'<button class="ghost" data-k="resposta">Ver a resposta</button>':'')+'</div>':'')+
      (ix>=0?'<button class="big ghost" data-k="seguinte">Próximo lance importante</button>':'');
  }
  t.innerHTML=h;
  const x=(i/A.L.length*300).toFixed(1),c=$('anCur');c.setAttribute('x1',x);c.setAttribute('x2',x);
  for(const b of cx.querySelectorAll('.an-lista button'))b.setAttribute('aria-pressed',String(+b.dataset.i===i&&!A.capa));
}
// mostra no tabuleiro uma sequência do motor, sem mexer na partida guardada
function demonstra(tipo){
  const i=part.i,l=A.L[i-1],eMelhor=tipo==='melhor',seq=(eMelhor?l.melhor:l.resposta).slice(0,3),meu=++demo;
  let k=0;
  const ctl={quick:true,human:()=>false,check:()=>false,who:H.quem(part),status:()=>['',''],after(){if(meu!==demo)return;k++;k<seq.length?setTimeout(passo,900):fim()}};
  const passo=()=>{if(meu!==demo||modo!=='ver')return;const m=TR.acha(X.pos,seq[k]);if(m)X.play(m);else fim()};
  const fim=()=>{const d=cx.querySelector('.an-duo');if(!d||meu!==demo)return;d.innerHTML='<button data-k="volta">Voltar à partida</button><button class="ghost" data-k="'+tipo+'">Ver de novo</button>'};
  const j=eMelhor?i-1:i;
  X.ctl=ctl;X.set({pos:j<A.L.length?part.hist[j].before:part.fim,hist:part.hist.slice(0,j),keys:part.keys.slice(0,j+1),over:null,flip:H.virado(part)});
  if(eMelhor){const m=TR.acha(X.pos,seq[0]);if(m)X.hint(m)}
  setTimeout(passo,eMelhor?900:500);tabuleiro();
}
// computador: sobe o painel até a fala do treinador; celular: volta ao tabuleiro, com a fala logo embaixo
const tabuleiro=()=>{document.querySelector('aside').scrollTop=0;$('stage').scrollIntoView({block:innerWidth>960?'nearest':'start',behavior:'smooth'})};
cx.addEventListener('click',e=>{
  const gr=e.target.closest('#anGraf');
  if(gr){const r=gr.getBoundingClientRect();return H.irPara(Math.round((e.clientX-r.left)/r.width*A.L.length))}
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.i){H.irPara(+b.dataset.i);return tabuleiro()}
  const k=b.dataset.k,i=part.i;
  if(k==='sair'){const g=part.g;fecha();return H.volta(g)}
  if(k==='denovo')return analisa(part);
  if(k==='melhor'||k==='resposta')return demonstra(k);
  if(k==='volta')return H.irPara(i);
  if(k==='rever'){H.irPara((A.chave.find(l=>!A.eu||l.lado===A.eu)||A.chave[0]).i+1);return tabuleiro()}
  if(k==='seguinte'){const l=A.chave.find(x=>x.i>=i);if(l)H.irPara(l.i+1);return tabuleiro()}
  H.irPara(k==='ini'?0:k==='ant'?i-1:k==='prox'?i+1:1e4);
});

/* ---------- encaixe ---------- */
X.analise={pode,pronta,abre:analisa,fecha,ativa:()=>!!modo,mudou(){demo++;falaAqui()},
  // cenário trocado durante a análise: muda o treinador
  cenario(){if(modo==='ver')falaAqui(A.capa)}};
const antes=X.onEnd;
X.onEnd=()=>{if(antes)antes();$('anEnd').hidden=!pode(H.ultima())};
$('anEnd').onclick=()=>H.analisaUltima();
}
