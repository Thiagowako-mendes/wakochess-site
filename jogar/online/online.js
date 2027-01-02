// Wako Chess: partida on-line com um amigo, por link e sem cadastro.
// O servidor (supabase/functions/sala) é o juiz; aqui só mostramos o estado que ele devolve.
{
const CFG=window.WAKO_ONLINE||{},J=window.WakoJogo,$=id=>document.getElementById(id);
if(J&&CFG.url){
const PASTA=new URL('.',document.currentScript.src).href;
const COR={w:'brancas',b:'pretas'},opp=c=>c==='w'?'b':'w';
const EMOJIS=['👍','👏','😮','😅','🔥','🤝'];
const ERROS={nao_existe:'Essa sala não existe mais. Confira o código ou crie uma sala nova.',cheia:'Essa sala já tem dois jogadores.',nao_participa:'Você não está nessa sala.',muitas_salas:'Muitas salas criadas em pouco tempo. Tente de novo daqui a uma hora.',espere_para_propor:'Você já propôs empate. Faça um lance antes de propor de novo.',rede:'Sem conexão com o servidor. Confira sua internet e tente de novo.'};
const el=(tag,props,...filhos)=>{const e=Object.assign(document.createElement(tag),props);e.append(...filhos);return e};

// em inglês, os textos que saem do jogo (convite, resultado) passam por tr(); os da tela o idioma/idioma.js troca sozinho
const tr=window.tr||(s=>s),ingles=()=>!!window.WakoIdioma&&WakoIdioma.lang==='en';

let E=null;            // último estado vindo do servidor
let desvio=0;          // relógio do servidor menos o do aparelho
let partida=0,enviando=0,rodando=false,semRede=false,ligado=false,canal=null,rt=null;
let voando=0,avisada=0; // pedidos meus a caminho e a última versão avisada nesse meio-tempo
let sumiu=0,pediuAusente=0,puxandoTempo=0,confirmar=0,aviso='',avisoAte=0,entrando=false,geracao=0;
// os tempos do Chess.com e do Lichess; 10 min é o mais jogado no Chess.com
const TEMPOS=[['1+0','1 min'],['3+0','3 min'],['3+2','3 min + 2 s'],['5+0','5 min'],['10+0','10 min'],['15+10','15 min + 10 s'],['30+0','30 min'],['livre','Sem relógio'],['meu','Personalizar']];
// os nomes usados no xadrez, pelo tempo de uma partida de 40 lances. Bullet é sempre sem animação (o servidor faz a mesma conta)
const estilo=r=>{if(r==='livre')return'';const[m,s]=r.split('+').map(Number),t=m*60+s*40;return t<180?'Bullet':t<600?'Blitz':'Rápida'};
const esc={ritmo:'10+0',cor:'s',min:20,inc:5};
try{const g=JSON.parse(localStorage.getItem('wako-tempo')||'{}');if(TEMPOS.some(t=>t[0]===g.ritmo))esc.ritmo=g.ritmo;for(const k of['min','inc'])if(Number.isInteger(g[k]))esc[k]=g[k]}catch(e){}
const entre=(v,a,b)=>Math.min(b,Math.max(a,Math.round(+v)||0));

/* ---------- identidade: uma chave secreta por aparelho ---------- */
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
let chaveMem='';
function chave(){try{let c=localStorage.getItem('wako-online');if(!c){c=uuid();localStorage.setItem('wako-online',c)}return c}catch(e){return chaveMem=chaveMem||uuid()}}

/* ---------- conversa com o servidor ---------- */
// com CFG.juiz o pedido vai como texto simples: assim o navegador não manda antes um pedido extra de permissão (CORS)
async function pedir(acao,d){
  const muda=acao!=='estado';if(muda)voando++;
  const t0=Date.now(),corta=new AbortController(),t=setTimeout(()=>corta.abort(),10000);let r,o;
  try{r=await fetch(CFG.juiz?CFG.juiz+'/sala':CFG.url+'/functions/v1/sala',{method:'POST',signal:corta.signal,headers:CFG.juiz?{'Content-Type':'text/plain'}:{'Content-Type':'application/json',apikey:CFG.chave},body:JSON.stringify({acao,chave:chave(),codigo:E&&E.codigo,...d})});o=await r.json()}
  catch(e){throw Object.assign(new Error('rede'),{cod:'rede'})}finally{clearTimeout(t);if(muda)voando--}
  // recusa por excesso de pedidos vale como queda de rede: o jogo espera e tenta de novo, sem perder o lance
  if(!r.ok)throw Object.assign(new Error(o.erro),{cod:!o.erro||o.erro==='falha'||o.erro==='muitos_pedidos'?'rede':o.erro});
  o.recebido=Date.now();o.desvio=o.agora-(t0+o.recebido)/2;return o;
}
function receber(o,g){
  if(g!==undefined&&g!==geracao)return;
  semRede=false;ultimaPuxada=Date.now(); // cada resposta já traz o estado: a consulta por segurança só conta a partir daqui
  if(E&&E.codigo===o.codigo&&o.versao<E.versao)return;
  const antes=E;E=o;desvio=o.desvio;
  if(antes&&antes.status==='esperando'&&o.status==='jogando')comecou();
  if(!o.aus[opp(o.cor)])pediuAusente=pediuAusente&&Date.now()-pediuAusente<10000?pediuAusente:0;
  J.atualizar();acertar();contarAnimacao();
  // chegou aviso de algo ainda mais novo enquanto o meu pedido estava a caminho
  if(!voando&&avisada){const v=avisada;avisada=0;if(v>E.versao)puxar()}
}
async function puxar(){if(!E)return;const g=geracao;try{receber(await pedir('estado'),g)}catch(e){falhou(e,g)}}
function falhou(e,g){if(g!==geracao)return;if(e.cod==='rede'){semRede=true;pintar()}else if(e.cod==='nao_existe'||e.cod==='nao_participa'){avisar(ERROS[e.cod]);sair()}else avisar(ERROS[e.cod]||'')}
async function agir(acao,d){const g=geracao;try{receber(await pedir(acao,d),g)}catch(e){if(g!==geracao)return;if(e.cod==='rede')avisar(ERROS.rede);falhou(e,g)}}
function avisar(t){if(!t)return;aviso=t;avisoAte=Date.now()+6000;pintar()}

/* ---------- tempo real: só avisa que algo mudou e quem está presente ---------- */
// identifica o aparelho na presença sem revelar a chave secreta
const apelido=async()=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('presenca|'+E.canal+'|'+chave())))].slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');
let carregando=null;
const carregarRT=()=>carregando=carregando||new Promise((ok,erro)=>{document.head.append(el('script',{src:PASTA+'realtime.js',onload:ok,onerror:()=>{carregando=null;erro()}}))});
async function escutar(){
  const g=geracao;try{await carregarRT()}catch(e){return}
  if(g!==geracao||!E||canal)return;
  const eu=await apelido();if(g!==geracao||canal)return;
  rt=rt||new WakoRT.RealtimeClient(CFG.url.replace(/^http/,'ws')+'/realtime/v1',{params:{apikey:CFG.chave}});
  const c=canal=rt.channel('sala:'+E.canal,{config:{presence:{key:eu},broadcast:{self:false}}});c.minhaChave=eu;
  c.on('broadcast',{event:'mudou'},m=>{const v=+m.payload.versao||0;if(!E||v&&v<=E.versao)return;if(voando)avisada=Math.max(avisada,v);else puxar()})
   .on('broadcast',{event:'emoji'},m=>{const p=m.payload||{};if(E&&EMOJIS.includes(p.e))mostrarEmoji(p.e,false)})
   .on('presence',{event:'sync'},()=>pintar())
   .subscribe(s=>{if(c!==canal)return;ligado=s==='SUBSCRIBED';if(ligado){c.track({cor:E.cor,partida:E.partida});puxar()}else pintar()});
}
function calar(){if(canal){const c=canal;canal=null;try{rt.removeChannel(c)}catch(e){}}ligado=false}
// as cores trocam na revanche, então a presença conta aparelhos diferentes do meu
function amigoPresente(){return!!canal&&Object.keys(canal.presenceState()).some(k=>k!==canal.minhaChave)}

/* ---------- pôr o tabuleiro igual ao servidor ---------- */
async function acertar(){
  if(rodando)return;rodando=true;
  try{for(;;){
    const e=E;if(!e||e.status==='esperando'||!e.lances)break;
    if(e.partida!==partida){partida=e.partida;enviando=0;J.identificar(e.codigo+'#'+e.partida,e.cor);await J.usarSala({...e,puro:estilo(e.ritmo)==='Bullet'});J.repor(e.lances);continue}
    if(J.ocupado){if(e.status==='fim')J.soltarPromo();
      // o adversário já respondeu: pula o resto da minha luta, para ninguém esperar
      if(e.lances.length>J.lances().length+1)J.pularLuta();
      await new Promise(r=>setTimeout(r,80));continue}
    const meus=J.lances(),n=meus.length,srv=e.lances;
    const igual=meus.slice(0,srv.length).every((t,i)=>t===srv[i]);
    if(!igual||(n>srv.length&&(!enviando||e.status==='fim'))){J.repor(srv);continue}
    if(n<srv.length){if(srv.length-n>2)J.repor(srv.slice(0,-1));if(!await J.jogar(srv[J.lances().length]))J.repor(srv);continue}
    if(e.fim&&!J.over&&n===srv.length)J.encerrar(e.fim);
    break;
  }}finally{rodando=false}
  pintar();
}
async function enviar(m){
  const g=geracao,p=E.partida,n=E.lances.length,lance=J.lanceTxt(m),id=enviando=Date.now()+Math.random();
  for(let i=0;g===geracao&&E.partida===p&&enviando===id;i++){
    try{const o=await pedir('lance',{lance,n,partida:p});if(enviando===id)enviando=0;receber(o,g);return}
    catch(e){
      if(e.cod!=='rede'){if(enviando===id)enviando=0;return puxar().then(acertar)}
      semRede=true;pintar();await new Promise(r=>setTimeout(r,Math.min(5000,600*(i+1))));
      if(E&&E.status==='fim'){enviando=0;acertar();return}
    }
  }
}

/* ---------- entrar, criar e sair ---------- */
// convite em inglês passa por en/jogar/, que dá a prévia em inglês; o jogo abre no idioma de quem recebe
const link=()=>{const u=ingles()?new URL('../../en/jogar/',PASTA):new URL(location.href);u.search='';u.hash='';u.searchParams.set('sala',E.codigo);return u.href};
const naBarra=c=>{const u=new URL(location.href);c?u.searchParams.set('sala',c):u.searchParams.delete('sala');history.replaceState(null,'',u)};
const convite=()=>tr('Te desafio para uma partida de xadrez no Wako Chess! Entre por aqui:')+' '+link();
// em tela estreita o painel fica embaixo do tabuleiro: sem isto a sala abria fora da vista e parecia que nada aconteceu
function mostrar(e){const q=e.getBoundingClientRect();if(q.top<0||q.bottom>innerHeight)e.scrollIntoView({block:q.height>innerHeight?'start':'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
async function abrir(acao,d){
  if(entrando)return;entrando=true;geracao++;const g=geracao;calar();E=null;partida=0;avisada=0;aviso='';J.definirModo('online');pintar();mostrar($('stage'));
  try{const o=await pedir(acao,d);if(g!==geracao)return;entrando=false;naBarra(o.codigo);receber(o);if(o.status==='jogando')comecou();escutar()}
  catch(e){if(g!==geracao)return;entrando=false;if(e.cod!=='rede')naBarra(null);avisar(ERROS[e.cod]||'Não deu para abrir a sala. Tente de novo.');mostrar($('onBar'))}
}
const criar=()=>{
  esc.min=entre(esc.min,1,180);esc.inc=entre(esc.inc,0,60);
  try{localStorage.setItem('wako-tempo',JSON.stringify({ritmo:esc.ritmo,min:esc.min,inc:esc.inc}))}catch(e){}
  abrir('criar',{ritmo:esc.ritmo==='meu'?esc.min+'+'+esc.inc:esc.ritmo,cor:esc.cor,duelo:J.duelo,cenario:J.cenario});
};
const entrar=c=>abrir('entrar',{codigo:c,duelo:J.duelo});
// cada um joga com ou sem animação na própria tela; o servidor só precisa saber para parar o relógio nas lutas quando os dois assistem
let contando=false;
async function contarAnimacao(){
  if(contando||!E||!E.anim||estilo(E.ritmo)==='Bullet'||E.anim[E.cor]===J.duelo)return;
  contando=true;const g=geracao;let o;try{o=await pedir('animacao',{liga:J.duelo})}catch(e){}finally{contando=false}
  if(o)receber(o,g); // se a rede falhou, a próxima resposta do servidor tenta de novo
}
function comecou(){J.som(660,.12);setTimeout(()=>J.som(990,.2),130)}
async function sair(){
  geracao++;calar();E=null;partida=0;enviando=avisada=0;entrando=false;sumiu=pediuAusente=0;naBarra(null);
  J.identificar(null);await J.soltarSala();J.novo();
}
function clicarDesistir(){
  if(Date.now()-confirmar>4000){confirmar=Date.now();pintar();return}
  confirmar=0;agir('desistir');
}
async function compartilhar(){
  const f=E&&E.fim,l=J.notacao();let t=tr('Partida no Wako Chess');
  if(f)t+=': '+tr((f.w?'vitória das '+COR[f.w]:'empate')+' em '+Math.ceil(l.length/2)+' lances');
  let s='';l.forEach((x,i)=>{s+=(i%2?' ':(i?' ':'')+(i/2+1)+'. ')+tr(x)});
  const url=new URL(ingles()?'../../en/':'../../',PASTA).href;
  dividir(t+'.\n\n'+s+'\n\n'+url);
}
async function dividir(texto){
  if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({text:texto});return}catch(e){if(e.name==='AbortError')return}}
  avisar(await copiar(texto)?'Copiado. É só colar na conversa.':'Não deu para copiar neste navegador.');
}
async function copiar(t){try{await navigator.clipboard.writeText(t);return true}catch(e){const a=el('textarea',{value:t});document.body.append(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();return ok}}

/* ---------- emojis ---------- */
let ultimoEmoji=0;
function mandarEmoji(e){if(!ligado||Date.now()-ultimoEmoji<900)return;ultimoEmoji=Date.now();canal.send({type:'broadcast',event:'emoji',payload:{e}});mostrarEmoji(e,true)}
function mostrarEmoji(e,meu){const s=el('span',{className:'on-emoji '+(meu?'meu':'dele'),textContent:e});$('stage').append(s);setTimeout(()=>s.remove(),2600)}

/* ---------- textos ---------- */
function textoFim(o){
  const eu=E&&E.cor,v=o.w===eu;
  const T={mate:['Xeque-mate!',v?'Você venceu a partida.':'Seu adversário venceu desta vez.'],desistencia:[v?'Você venceu!':'Você desistiu',v?'Seu adversário desistiu.':'A vitória ficou com o adversário.'],tempo:[v?'Você venceu!':'Seu tempo acabou',v?'O tempo do adversário acabou.':'A vitória ficou com o adversário.'],abandono:[v?'Você venceu!':'Partida encerrada',v?'O adversário saiu e não voltou em 60 segundos.':'Você ficou mais de 60 segundos fora da partida.'],
    tempo_empate:['Empate','O tempo acabou, mas o outro lado só tem o rei, e um rei sozinho não consegue dar xeque-mate. Por isso ninguém vence.'],acordo:['Empate','Vocês dois concordaram com o empate.'],stale:['Empate','Afogamento: o rei não está em xeque, mas não tem para onde ir.'],'50':['Empate','50 lances de cada lado sem captura e sem mover peão.'],rep:['Empate','A mesma posição apareceu três vezes.'],mat:['Empate','Ninguém tem peças suficientes para dar xeque-mate.']};
  return T[o.t]||['Fim de partida',''];
}
function textoVez(x){
  if(entrando)return['Abrindo a sala…',''];
  if(!E)return['Jogar on-line','Crie uma sala ou entre com um código.'];
  if(E.status==='esperando')return['Esperando seu amigo','Mande o link e deixe esta página aberta.'];
  if(x.over){const[t,p]=textoFim(x.over);return[t,p]}
  if(x.busy)return['Em movimento',''];
  const minha=vezDe()===E.cor;
  return[minha?'Sua vez':'Vez do adversário',minha&&x.xeque?'Xeque! Proteja o rei.':x.ultimo?'Último lance: '+x.ultimo:'O relógio começa depois do primeiro lance de cada um.'];
}
const vezDe=()=>(E.lances.length+(enviando?1:0))%2?'b':'w';

/* ---------- relógio ---------- */
const srv=()=>Date.now()+desvio;
function resta(c){let r=E.rel[c];if(E.status==='jogando'&&E.em&&c===vezDe()&&!enviando)r-=Math.max(0,srv()-E.em);return Math.max(0,r)}
const rel=ms=>{const s=Math.ceil(ms/1000);return ms<10000?(Math.floor(ms/100)/10).toFixed(1).replace('.',','):Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const relogios=['topBar','botBar'].map(id=>{const s=el('span',{className:'clk',hidden:true});$(id).append(s);return s});
function pintarRelogio(){
  const tem=J.modo==='online'&&E&&E.rel&&E.status!=='esperando',cima=J.virado?'w':'b';
  relogios.forEach((s,i)=>{s.hidden=!tem;if(!tem)return;const c=i?opp(cima):cima,r=resta(c),corre=E.status==='jogando'&&E.em&&c===vezDe()&&!enviando;
    s.textContent=rel(r);s.classList.toggle('corre',!!corre&&srv()>=E.em);s.classList.toggle('pausa',!!corre&&srv()<E.em);s.classList.toggle('pouco',corre&&r<20000)});
}

/* ---------- telas ---------- */
const botao=(t,f,ghost)=>el('button',{type:'button',textContent:t,onclick:f,className:ghost?'ghost':''});
function segmento(k,itens,mudou){const d=el('div',{className:'seg wrap'});for(const[v,t]of itens){const b=el('button',{type:'button',textContent:t,onclick:()=>{esc[k]=v;for(const x of d.querySelectorAll('button'))x.setAttribute('aria-pressed',String(x===b));if(mudou)mudou()}});b.setAttribute('aria-pressed',String(esc[k]===v));d.append(b)}return d}
{ // opções no painel
  const cod=el('input',{id:'onCod',placeholder:'WK-7F3QX',maxLength:12,autocomplete:'off',spellcheck:false});cod.setAttribute('autocapitalize','characters');cod.setAttribute('aria-label','Código da sala');
  const f=el('form',{className:'on-cod'},cod,el('button',{textContent:'Entrar'}));f.onsubmit=e=>{e.preventDefault();if(cod.value.trim())entrar(cod.value)};
  const numero=(k,id,rotulo,a,b)=>{const i=el('input',{id,type:'number',min:a,max:b,step:1,value:esc[k],inputMode:'numeric'});i.oninput=()=>{esc[k]=i.value;ver()};i.onchange=()=>{i.value=esc[k]=entre(i.value,a,b);ver()};return el('label',{htmlFor:id},el('span',{textContent:rotulo}),i)};
  const meu=el('div',{className:'on-meu'},numero('min','onMin','Minutos para cada um',1,180),numero('inc','onInc','Segundos a mais por lance',0,60)),dica=el('p',{className:'note'});
  const DICAS={livre:'Ninguém perde por tempo. Bom para jogar com calma.',meu:'De 1 a 180 minutos. Os segundos a mais voltam para o relógio a cada lance.'};
  const nome=el('b',{}),texto=el('span',{});dica.append(nome,' ',texto);
  const ver=()=>{meu.hidden=esc.ritmo!=='meu';const n=estilo(esc.ritmo==='meu'?entre(esc.min,1,180)+'+'+entre(esc.inc,0,60):esc.ritmo);
    nome.textContent=esc.ritmo==='meu'?n:'';nome.hidden=!nome.textContent;
    texto.textContent=n==='Bullet'?'No Bullet a partida é sempre sem animação, para os dois: cada segundo conta.':DICAS[esc.ritmo]||(esc.ritmo.endsWith('+0')?'Esse é o tempo de cada um para a partida toda. O relógio só para nas lutas se os dois jogam com animação.':'Cada lance devolve alguns segundos ao relógio. Ele só para nas lutas se os dois jogam com animação.')};
  const segRitmo=segmento('ritmo',TEMPOS,ver);segRitmo.classList.add('on-tempos');ver();
  for(const[i,n]of[[7,''],[4,'Rápida'],[1,'Blitz'],[0,'Bullet']])segRitmo.insertBefore(el('b',{textContent:n}),segRitmo.children[i]);
  $('onOpts').append(el('label',{textContent:'Tempo para cada um'}),segRitmo,meu,dica,
    el('label',{textContent:'Você joga com'}),segmento('cor',[['w','Brancas'],['s','Sorteio'],['b','Pretas']]),
    Object.assign(botao('Criar sala e chamar um amigo',criar),{id:'onCriar',className:'big'}),
    el('p',{className:'note',textContent:'A sala usa o cenário escolhido aqui. Cada um joga com ou sem animação na própria tela. Ninguém precisa de cadastro.'}),
    el('label',{className:'on-ou',textContent:'Recebeu um código?',htmlFor:'onCod'}),f);
}
const bEmojis=el('div',{className:'on-emojis'},...EMOJIS.map(e=>{const b=botao(e,()=>mandarEmoji(e),true);b.setAttribute('aria-label','Mandar '+e);return b}));
const bEmpate=botao('Propor empate',()=>agir('empate'),true),bDesistir=botao('Desistir',clicarDesistir,true),bNova=botao('Sair da sala',sair,true),pAviso=el('p',{className:'on-aviso'});
pAviso.setAttribute('role','status');
$('onBar').append(pAviso,el('div',{className:'on-linha'},bEmojis,bEmpate,bDesistir,bNova));
$('shareB').onclick=compartilhar;

let cartao='',avisoPosto='';
addEventListener('wako-idioma',()=>{cartao='';pintar()}); // o convite do WhatsApp já vem escrito no botão
function mostrarCartao(tipo,montar){
  if(tipo!==cartao){cartao=tipo;$('onCard').replaceChildren(...(tipo?montar():[]))}
  $('onOv').hidden=!tipo;
}
function cartaoEspera(){
  const zap=el('a',{className:'on-zap',textContent:'Mandar no WhatsApp',href:'https://wa.me/?text='+encodeURIComponent(convite()),target:'_blank',rel:'noopener'});
  const bC=botao('Copiar link',async()=>{bC.textContent=await copiar(link())?'Link copiado':'Copie o código acima';setTimeout(()=>bC.textContent='Copiar link',2500)},true);
  return[el('h2',{textContent:'Sala criada'}),el('p',{textContent:'Mande o link para o seu amigo. A partida começa quando ele abrir.'}),el('div',{className:'on-codigo',textContent:E.codigo}),el('div',{className:'on-botoes'},zap,bC,botao('Cancelar',()=>{agirCancelar()},true))];
}
function agirCancelar(){pedir('desistir').catch(()=>{});sair()}
function pintar(){
  const on=J.modo==='online',jog=on&&E&&E.status==='jogando',naSala=on&&(!!E||entrando),agora=Date.now();
  $('onOpts').hidden=!on||naSala;$('newG').hidden=on;$('undo').parentElement.hidden=on;
  for(const id of['modeSeg','thSeg','tabSeg'])$(id).inert=naSala;
  for(const id of['duelSeg','lutL'])$(id).inert=J.soPuro;
  document.body.classList.toggle('on-sala',naSala);
  // cartões sobre o tabuleiro
  if(!on)mostrarCartao('');
  else if(entrando)mostrarCartao('entrando',()=>[el('h2',{textContent:'Abrindo a sala…'})]);
  else if(E&&E.status==='esperando')mostrarCartao('espera'+E.codigo,cartaoEspera);
  else if(jog&&E.empate===opp(E.cor))mostrarCartao('empate',()=>[el('h2',{textContent:'Empate?'}),el('p',{textContent:'Seu adversário está propondo empate.'}),el('div',{className:'row'},botao('Aceitar',()=>agir('empate')),botao('Continuar jogando',()=>agir('recusar'),true))]);
  else mostrarCartao('');
  // barra da partida
  const partidaOn=on&&E&&E.status!=='esperando';
  let t='',grave=false;
  if(on){
    if(partidaOn&&(semRede||!navigator.onLine)&&jog){t='Sem conexão. Tentando voltar para a partida…';grave=true}
    else if(jog&&E.aus[opp(E.cor)]){t='O adversário caiu. Esperando ele voltar ('+Math.max(0,Math.ceil((60000-(srv()-E.aus[opp(E.cor)]))/1000))+' s)';grave=true}
    else if(agora<avisoAte)t=aviso;
    else if(jog&&E.empate===E.cor)t='Você propôs empate. Esperando a resposta.';
    else if(jog&&E.em&&srv()<E.em-600)t='Relógio parado durante o confronto.';
    else if(jog&&E.rel&&E.anim&&J.emLuta&&!E.anim[opp(E.cor)])t='Seu adversário joga xadrez puro: o relógio não para nas lutas. Para ir direto, toque em Pular.';
    else if(E&&E.status==='fim'&&E.revanche===opp(E.cor))t='Seu adversário quer revanche!';
    else if(E&&E.status==='fim'&&E.revanche===E.cor)t='Esperando o adversário aceitar a revanche.';
  }
  if(t!==avisoPosto)pAviso.textContent=avisoPosto=t;pAviso.classList.toggle('grave',grave);pAviso.hidden=!t;
  $('onBar').hidden=!on||!(partidaOn||t);$('onBar').lastChild.hidden=!partidaOn;
  bEmpate.hidden=bDesistir.hidden=!jog;bNova.hidden=!partidaOn||jog;
  bEmpate.disabled=!jog||E.lances.length<2||E.empate===E.cor;
  bDesistir.textContent=agora-confirmar<4000?'Confirmar desistência':'Desistir';
  for(const b of bEmojis.children)b.disabled=!ligado;
  $('shareB').hidden=!partidaOn;$('again').textContent=!on?'Jogar de novo':E&&E.revanche===opp(E.cor)?'Aceitar revanche':E&&E.revanche===E.cor?'Esperando…':'Revanche';
  $('again').disabled=!!(on&&E&&E.revanche===E.cor);
  document.title=(jog&&!J.over&&vezDe()===E.cor?'Sua vez · ':'')+'Wako Chess';
  pintarRelogio();
}

/* ---------- batida: relógio, quedas e reconexão ---------- */
let ultimaPuxada=0;
setInterval(()=>{
  if(J.modo!=='online'||!E)return;
  pintar();
  const t=Date.now(),jog=E.status==='jogando';
  // sem o aviso em tempo real, pergunta de vez em quando; com ele, só por segurança (menos que os 60 s de ausência)
  if(t-ultimaPuxada>(ligado&&!semRede?45000:3000)&&!enviando&&(jog||!ligado||semRede)){ultimaPuxada=t;puxar()}
  if(!jog)return;
  if(E.rel&&E.em&&!enviando&&resta(vezDe())<=0&&t-puxandoTempo>1500){puxandoTempo=t;puxar()}
  if(ligado&&E.lances.length>=2){
    if(amigoPresente())sumiu=0;
    else{sumiu=sumiu||t;const a=E.aus[opp(E.cor)];
      if(t-sumiu>5000&&(a?srv()-a>=60000&&t-pediuAusente>1500:t-pediuAusente>10000)){pediuAusente=t;agir('ausente')}}
  }
},250);
addEventListener('online',()=>puxar());addEventListener('offline',()=>pintar());
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&E)puxar()});

J.ligar({get cor(){return E&&E.status!=='esperando'?E.cor:null},enviar,pintar,animacao:contarAnimacao,textoFim,textoVez,
  revanche(){agir('revanche')},
  iniciar(){const c=new URLSearchParams(location.search).get('sala');if(c)entrar(c)}});
window.__online={get estado(){return E},get ligado(){return ligado},fim:textoFim};
}
}
