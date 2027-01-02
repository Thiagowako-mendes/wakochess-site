// Conta do Wako Chess: entrar (Google ou código por e-mail), perfil com apelido e personagem, e conversa com o servidor.
// Usado na página inicial, no jogo e em ranking/. O servidor é o juiz na Cloudflare (cloudflare/online); sem "juiz" em config.js, a função supabase/functions/conta.
// Fica desligado até jogar/online/config.js ter conta:true. Para testar antes: abrir o site com ?conta=teste (?conta=nao desliga).
{
const CFG=window.WAKO_ONLINE||{},RAIZ=new URL('..',document.currentScript.src).href;
const ler=k=>{try{return localStorage.getItem(k)}catch(e){return null}},por=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const q=new URLSearchParams(location.search).get('conta');if(q==='teste')por('wako-conta-teste','1');else if(q)por('wako-conta-teste',null);
const ativo=!!CFG.url&&(CFG.conta===true||ler('wako-conta-teste')==='1');

/* ---------- textos: nas páginas com idioma.js a tradução é automática; em en/, que é pronta, sai daqui ---------- */
const T=s=>{
  const L=window.WAKO_EN;if(window.WakoIdioma||!L||!/^en/.test(document.documentElement.lang))return s;
  const t=x=>{if(Object.hasOwn(L.textos,x))return L.textos[x];for(const[re,p]of L.modelos){const m=re.exec(x);if(m)return typeof p==='string'?x.replace(re,p):p(m,t)}return x};return t(s);
};
const el=(tag,props,...f)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(props||{})){if(k==='textContent')e.textContent=T(v);else if(k==='nome'){e.textContent=v;e.setAttribute('translate','no')}else if(k in e)e[k]=v;else e.setAttribute(k,v)}e.append(...f.filter(x=>x!=null).map(x=>typeof x==='string'?T(x):x));return e};
const botao=(t,f,c='')=>el('button',{type:'button',className:'wk-b '+c,textContent:t,onclick:f});
const figura=(a,alt='')=>el('img',{className:'wk-av',src:RAIZ+'conta/guerra/'+a+'.webp',alt,width:264,height:352,decoding:'async'});

const CEN=[['agua','Água'],['egito','Egito'],['castelo','Castelo'],['ceu','Céu'],['coliseu','Coliseu'],['cristal','Cristal'],['deserto','Deserto'],['floresta','Floresta'],['fortaleza','Fortaleza'],['gelo','Gelo'],['industria','Indústria'],['selva','Selva']];
const PEC=[['K','Rei'],['Q','Dama'],['B','Bispo'],['N','Cavalo'],['R','Torre'],['P','Peão']];
const nomeAv=a=>{const[c,p]=a.split('-');return PEC.find(x=>x[0]===p[1])[1]+' '+(p[0]==='w'?'clar':'escur')+(/[QR]/.test(p[1])?'a':'o')+', '+CEN.find(x=>x[0]===c)[1]};

const ERROS={rede:'Sem conexão com o servidor. Confira sua internet e tente de novo.',apelido_formato:'Use de 3 a 16 letras e números, sem espaço. Ponto, hífen e _ podem no meio.',apelido_telefone:'Não use telefone no apelido: ele aparece para todo mundo.',apelido_reservado:'Esse apelido é reservado. Escolha outro.',apelido_improprio:'Esse apelido não pode. Escolha outro.',apelido_usado:'Alguém já usa esse apelido. Tente outro.',apelido_recente:'O apelido só pode mudar uma vez por semana. O personagem você troca quando quiser.',
  codigo:'Código errado ou vencido. Confira ou peça outro.',email:'Não deu para mandar o código. Confira o e-mail e tente de novo daqui a um minuto.',google:'O Google não confirmou a entrada. Tente de novo.'};

/* ---------- sessão ---------- */
const SK='wako-sessao',PK='wako-perfil';
let ses=null,perfil=null,posicoes=null,pontos=null;
try{ses=JSON.parse(ler(SK));perfil=ses&&JSON.parse(ler(PK))}catch(e){}
const mudou=()=>dispatchEvent(new Event('wako-conta'));
class Falha extends Error{constructor(c){super(c);this.cod=c}}
async function buscar(cam,op={},token){
  const corta=new AbortController(),t=setTimeout(()=>corta.abort(),12000);
  try{const r=await fetch(/^https?:/.test(cam)?cam:CFG.url+cam,{...op,signal:corta.signal,headers:{...(/^https?:/.test(cam)?{'Content-Type':'text/plain'}:{'Content-Type':'application/json',apikey:CFG.chave}),...(token&&{Authorization:'Bearer '+token})}});return{ok:r.ok,status:r.status,d:await r.json().catch(()=>({}))}}
  catch(e){throw new Falha('rede')}finally{clearTimeout(t)}
}
const auth=(cam,b)=>buscar('/auth/v1/'+cam,{method:'POST',body:JSON.stringify(b)});
function guardar(d){ses={a:d.access_token,r:d.refresh_token,ate:Date.now()+(d.expires_in||3600)*1000};por(SK,JSON.stringify(ses))}
function esquecer(){ses=perfil=posicoes=pontos=null;por(SK,null);por(PK,null);mudou()}
let renovando=null;
// só uma aba renova por vez: o Supabase aceita cada chave de renovação uma vez
const trava=f=>navigator.locks?navigator.locks.request('wako-sessao',f):f();
function renovar(velho){return renovando=renovando||trava(async()=>{
  try{const g=JSON.parse(ler(SK));if(g&&g.a!==velho&&g.ate>Date.now()+30000){ses=g;return}}catch(e){}
  const r=await auth('token?grant_type=refresh_token',{refresh_token:ses.r});
  if(r.ok)guardar(r.d);else if(r.status<500&&r.status!==429){esquecer();throw new Falha('sem_login')}else throw new Falha('rede');
}).finally(()=>renovando=null)}
async function pedir(acao,d,aberto){
  if(!ses&&!aberto)throw new Falha('sem_login');
  const vai=()=>buscar(CFG.juiz?CFG.juiz+'/jogadores':'/functions/v1/conta',{method:'POST',body:JSON.stringify({acao,...d})},!aberto&&ses.a);
  if(!aberto&&ses.ate<Date.now()+30000)await renovar(ses.a);
  let r=await vai();
  if(r.status===401&&!aberto){await renovar(ses.a);r=await vai();if(r.status===401){esquecer();throw new Falha('sem_login')}}
  if(!r.ok)throw new Falha(!r.d.erro||r.d.erro==='falha'||r.d.erro==='muitos_pedidos'?'rede':r.d.erro);
  if(!aberto){if('perfil'in r.d){perfil=r.d.perfil;por(PK,perfil&&JSON.stringify(perfil))}if(r.d.posicoes)posicoes=r.d.posicoes;if(r.d.pontos)pontos=r.d.pontos}
  return r.d;
}
// a mesma chave secreta que o jogo on-line usa neste aparelho
function chave(){let c=ler('wako-online');if(!c){c=crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));por('wako-online',c)}return c}
const atualizar=()=>pedir('eu',{chave:chave()}).then(r=>{mudou();return r});
async function entrou(d){guardar(d);const r=await atualizar();if(r.perfil&&volta){const v=volta;volta=null;dlg.close();v()}else tela(r.perfil?'perfil':'montar')}
async function ranking(p,limite=50,m='online'){const r=await buscar('/rest/v1/rpc/ranking?p='+p+'&limite='+limite+'&m='+m);if(!r.ok)throw new Falha('rede');return r.d}

/* ---------- brasão dos Primeiros Guardiões (os 200 primeiros assinantes) ---------- */
// junta os apelidos da tela em um pedido só; sem resposta do servidor, ninguém ganha brasão
const GUA=new Map();let fila=null;
function guardiao(n){
  if(!ativo||!CFG.assinar||!n)return Promise.resolve(false);
  if(!GUA.has(n))GUA.set(n,new Promise(ok=>{
    if(!fila){fila=[];setTimeout(async()=>{const l=fila;fila=null;let sim=null;
      try{const r=await buscar('/rest/v1/rpc/guardioes',{method:'POST',body:JSON.stringify({nomes:l.map(x=>x[0])})});if(r.ok)sim=r.d}catch(e){}
      for(const[a,f]of l){GUA.set(a,!!sim&&sim.includes(a));if(!sim)setTimeout(()=>GUA.delete(a),6e4);f(!!sim&&sim.includes(a))}},0)}
    fila.push([n,ok])}));
  return Promise.resolve(GUA.get(n));
}
const imgBrasao=()=>el('img',{className:'wk-brasao',src:RAIZ+'brand/icon-192.png',alt:T('Primeiro Guardião'),title:T('Primeiro Guardião')});
// tocar no brasão abre ele grande e diz o que é; "n" é o apelido de quem tem (vazio: explica sem falar de ninguém)
let dlgB=null;
function verBrasao(n){
  if(!dlgB){dlgB=el('dialog',{className:'wk-conta wk-ver','aria-labelledby':'wkB'});document.body.append(dlgB);dlgB.addEventListener('click',e=>{if(e.target===dlgB)dlgB.close()})}
  const eu=n&&perfil&&perfil.apelido===n;
  dlgB.replaceChildren(el('button',{type:'button',className:'wk-x','aria-label':T('Fechar'),textContent:'✕',onclick:()=>dlgB.close()}),
    el('img',{src:RAIZ+'brand/icon-512.png',alt:'',width:512,height:512}),el('h2',{id:'wkB',textContent:'Primeiro Guardião'}),
    n&&!eu?el('p',{},el('b',{nome:n}),' ','está entre os 200 primeiros assinantes do Wako Chess.'):el('p',{textContent:eu?'Você está entre os 200 primeiros assinantes do Wako Chess.':'Este é o brasão dos 200 primeiros assinantes do Wako Chess.'}),
    el('p',{textContent:'Só eles têm este brasão. Ele não será oferecido de novo.'}));
  if(!dlgB.open)dlgB.showModal();
}
const botaoBrasao=n=>{const i=imgBrasao();i.alt='';return el('button',{type:'button',className:'wk-brasao-b','aria-label':T('Primeiro Guardião: ver o brasão'),onclick:e=>{e.stopPropagation();verBrasao(n)}},i)};
// põe o brasão antes do apelido que já está em "no"; soImagem: para dentro de outro botão
function brasao(no,n,soImagem){const pinta=()=>{if(!no.querySelector('.wk-brasao'))no.prepend(soImagem?imgBrasao():botaoBrasao(n))};if(GUA.get(n)===true)pinta();else if(GUA.get(n)!==false)guardiao(n).then(s=>{if(s)pinta()});return no}

/* ---------- janela ---------- */
let dlg=null,volta=null;
function abrir(depois){volta=typeof depois==='function'?depois:null;janela();tela(!ses?'entrar':perfil?'perfil':'montar');if(!dlg.open)dlg.showModal();if(ses)atualizar().then(()=>{if(atual==='perfil')tela('perfil')}).catch(e=>{if(!ses)tela('entrar')})}
function janela(){
  if(dlg)return;
  dlg=el('dialog',{className:'wk-conta','aria-labelledby':'wkT'});document.body.append(dlg);
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
}
let atual='';
const TELAS={entrar:telaEntrar,montar:()=>telaMontar(false),editar:()=>telaMontar(true),perfil:telaPerfil,apagar:telaApagar};
function tela(n){atual=n;dlg.dataset.tela=n;dlg.replaceChildren(el('button',{type:'button',className:'wk-x','aria-label':T('Fechar'),textContent:'✕',onclick:()=>dlg.close()}),...TELAS[n]());dlg.scrollTop=0}
const aviso=()=>el('p',{className:'wk-erro',role:'alert',hidden:true});
const mostra=(p,c)=>{p.hidden=!c;p.textContent=c?T(ERROS[c]||ERROS.rede):''};

/* Google: o botão é desenhado pelo próprio Google */
let gsi=null;
const carregarGoogle=()=>gsi=gsi||new Promise((ok,erro)=>document.head.append(el('script',{src:'https://accounts.google.com/gsi/client',async:true,onload:ok,onerror:()=>{gsi=null;erro(new Falha('rede'))}})));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function botaoGoogle(lugar,erro){
  try{
    const nonce=hex(crypto.getRandomValues(new Uint8Array(24))),hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce)));
    await carregarGoogle();if(!lugar.isConnected)return;
    const g=google.accounts.id;
    g.initialize({client_id:CFG.google,nonce:hash,callback:async c=>{
      mostra(erro);lugar.inert=true;
      try{const r=await auth('token?grant_type=id_token',{provider:'google',id_token:c.credential,nonce});if(!r.ok)throw new Falha(r.status>=500?'rede':'google');await entrou(r.d)}
      catch(e){mostra(erro,e.cod||'rede')}finally{lugar.inert=false}}});
    lugar.replaceChildren();g.renderButton(lugar,{theme:'outline',size:'large',shape:'pill',text:'continue_with',width:Math.min(320,lugar.clientWidth||320),locale:/^en/.test(document.documentElement.lang)?'en':'pt-BR'});
  }catch(e){mostra(erro,'rede')}
}
// o Google não deixa entrar por dentro dos navegadores do Instagram, TikTok e Facebook
const embutido=/Instagram|FBAN|FBAV|musical_ly|BytedanceWebview|TikTok|Line\//i.test(navigator.userAgent);
function telaEntrar(){
  const erro=aviso(),f=[];
  if(CFG.google){
    if(embutido)f.push(el('p',{className:'wk-dica'},'Para entrar com o Google, abra o site no Chrome ou no Safari: toque nos três pontinhos e em “Abrir no navegador”.'));
    else{const g=el('div',{className:'wk-google'});f.push(g);requestAnimationFrame(()=>botaoGoogle(g,erro))}
  }
  if(CFG.email){
    if(f.length)f.push(el('p',{className:'wk-ou'},'ou'));
    const mail=el('input',{type:'email',required:true,autocomplete:'email',id:'wkMail',placeholder:'voce@exemplo.com'}),b=el('button',{className:'wk-b',textContent:'Receber código por e-mail'});
    const form=el('form',{},el('label',{htmlFor:'wkMail',textContent:'Seu e-mail'}),mail,b);f.push(form);
    form.onsubmit=async e=>{e.preventDefault();mostra(erro);b.disabled=true;
      try{const r=await auth('otp',{email:mail.value.trim(),create_user:true});if(!r.ok)throw new Falha(r.status>=500?'rede':'email');pedeCodigo(form,mail.value.trim(),erro)}catch(x){mostra(erro,x.cod);b.disabled=false}};
  }
  return[el('div',{className:'wk-trio','aria-hidden':'true'},figura('cristal-wK'),figura('agua-wN'),figura('egito-bQ')),
    el('h2',{id:'wkT',textContent:'Entre para o Salão dos Campeões'}),el('p',{className:'wk-lead',textContent:'Para entrar no ranking, é preciso ter uma conta grátis. Sem conta você pode jogar, mas suas vitórias não contam.'}),
    ...f,erro,el('p',{className:'wk-mini'},'Menor de idade? Peça a um responsável para criar a conta com você.',' ',el('a',{href:RAIZ+'privacidade/',textContent:'Como cuidamos dos seus dados'}))];
}
function pedeCodigo(form,email,erro){
  const cod=el('input',{id:'wkCod',inputMode:'numeric',autocomplete:'one-time-code',maxLength:8,required:true,className:'wk-cod'}),b=el('button',{className:'wk-b',textContent:'Confirmar código'});
  const novo=el('form',{},el('label',{htmlFor:'wkCod',textContent:'Código que chegou no seu e-mail'}),cod,b,botao('Usar outro e-mail',()=>tela('entrar'),'claro'));
  novo.onsubmit=async e=>{e.preventDefault();mostra(erro);b.disabled=true;
    try{const r=await auth('verify',{type:'email',email,token:cod.value.replace(/\D/g,'')});if(!r.ok)throw new Falha(r.status>=500?'rede':'codigo');await entrou(r.d)}catch(x){mostra(erro,x.cod||'rede');b.disabled=false}};
  form.replaceWith(novo);cod.focus();
}

function telaMontar(editando){
  let av=perfil?perfil.avatar:'agua-wN',cen=av.split('-')[0];
  const erro=aviso(),grande=el('div',{className:'wk-grande'}),legenda=el('p',{className:'wk-leg','aria-live':'polite'}),grade=el('div',{className:'wk-pecas',role:'group','aria-label':T('Personagem')}),chips=el('div',{className:'wk-cen',role:'group','aria-label':T('Cenário')});
  const nome=el('input',{id:'wkNome',maxLength:16,required:true,autocomplete:'nickname',spellcheck:false,value:perfil?perfil.apelido:''}),preso=editando&&perfil.apelidoLivreEm>Date.now()&&Date.now()-Date.parse(perfil.desde)>36e5;
  nome.disabled=preso;
  const mostraAv=()=>{grande.replaceChildren(figura(av));legenda.textContent=T(nomeAv(av));for(const b of grade.children)b.setAttribute('aria-pressed',String(b.dataset.a===av));for(const b of chips.children)b.setAttribute('aria-pressed',String(b.dataset.c===cen))};
  const enche=()=>{grade.replaceChildren(...['w','b'].flatMap(l=>PEC.map(([p])=>{const a=cen+'-'+l+p;return el('button',{type:'button','data-a':a,'aria-label':T(nomeAv(a)),onclick:()=>{av=a;mostraAv()}},figura(a))})));mostraAv()};
  chips.append(...CEN.map(([c,n])=>el('button',{type:'button','data-c':c,textContent:n,onclick:()=>{cen=c;enche()}})));enche();
  const b=el('button',{className:'wk-b',textContent:editando?'Salvar':'Criar meu perfil'});
  const form=el('form',{className:'wk-montar'},
    el('div',{className:'wk-lado'},grande,legenda,el('label',{htmlFor:'wkNome',textContent:'Apelido'}),nome,el('p',{className:'wk-mini',textContent:preso?'O apelido só pode mudar uma vez por semana.':'É o nome que todos veem. Não use seu nome completo.'})),
    el('div',{className:'wk-escolha'},chips,grade),erro,el('div',{className:'wk-fim'},b,editando?botao('Voltar',()=>tela('perfil'),'claro'):null));
  form.onsubmit=async e=>{e.preventDefault();mostra(erro);b.disabled=true;
    try{await pedir('salvar',{avatar:av,...(!preso&&{apelido:nome.value.trim()}),chave:chave()});mudou();if(volta){const v=volta;volta=null;dlg.close();v()}else tela('perfil')}
    catch(x){mostra(erro,x.cod||'rede');b.disabled=false;if(/^apelido/.test(x.cod))nome.focus()}};
  return[el('h2',{id:'wkT',textContent:editando?'Seu personagem':'Escolha seu personagem'}),form];
}
const PER=[['semana','Semana'],['mes','Mês'],['geral','Geral']],MODOS=[['online','On-line'],['ai','Computador']];
// níveis pelo total de vitórias de cada ranking; os números também estão em ranking/index.html
const NIVEIS=[[0,'Peão','♟'],[20,'Cavalo','♞'],[50,'Bispo','♝'],[100,'Torre','♜'],[200,'Rainha','♛'],[400,'Rei','♚']];
const nivel=n=>{const i=NIVEIS.filter(x=>n>=x[0]).length-1;return{nome:NIVEIS[i][1],ic:NIVEIS[i][2],prox:NIVEIS[i+1]&&{nome:NIVEIS[i+1][1],faltam:NIVEIS[i+1][0]-n}}};
const selo=n=>{const v=nivel(n||0);return el('span',{className:'wk-nivel'},el('i',{'aria-hidden':'true',textContent:v.ic+'\uFE0E'}),el('span',{textContent:v.nome}))};
const quase=v=>v.prox?(v.prox.faltam===1?'Falta 1 vitória':'Faltam '+v.prox.faltam+' vitórias')+' para o nível '+v.prox.nome+'.':'Você está no nível mais alto.';
function telaPerfil(){
  const p=posicoes||{},quem=el('div',{},el('h2',{id:'wkT',nome:perfil.apelido}),el('p',{className:'wk-leg',textContent:nomeAv(perfil.avatar)}));
  guardiao(perfil.apelido).then(s=>{if(s)quem.append(el('p',{className:'wk-guardiao'},botaoBrasao(perfil.apelido),el('b',{textContent:'Primeiro Guardião'})))});
  return[el('div',{className:'wk-topo'},el('div',{className:'wk-grande'},figura(perfil.avatar)),quem),
    ...MODOS.flatMap(([m,nome])=>{const q=p[m];return q?[el('div',{className:'wk-modo'},el('h3',{textContent:m==='ai'?'Contra o computador':nome}),selo(q.total)),
      el('div',{className:'wk-pos'},...PER.map(([k,n])=>el('div',{},el('small',{textContent:n}),el('b',{textContent:q[k].posicao?q[k].posicao+'º':'–'}),el('span',{textContent:q[k].posicao?vit(q[k].vitorias):q[k].vitorias+' de '+q[k].minimo})))),
      el('p',{className:'wk-mini',textContent:quase(nivel(q.total))})]:[]}),
    barraPontos(),rumo()?el('p',{className:'wk-mini',textContent:'Vencer o computador vale 1 ponto no fácil, 2 no médio e 3 no difícil. Vencer uma pessoa on-line vale 3, e empate vale meio ponto. Só contam partidas com 15 lances ou mais, sem Voltar nem Dica, e até 2 por dia contra a mesma pessoa.'}):null,
    el('div',{className:'wk-acoes'},MODOS.some(([m])=>p[m]&&PER.some(([k])=>p[m][k].posicao))?botao('Compartilhar minha posição',()=>{dlg.close();window.WakoRanking.compartilhar()}):null,botao('Trocar personagem ou apelido',()=>tela('editar'),'claro'),
      /\/ranking\//.test(location.pathname)?null:el('a',{className:'wk-b claro',href:RAIZ+'ranking/',textContent:'Ver o Salão dos Campeões'})),
    el('p',{className:'wk-mini wk-pe'},el('button',{type:'button',textContent:'Sair da conta',onclick:sair}),el('button',{type:'button',textContent:'Apagar minha conta',onclick:()=>tela('apagar')}))].filter(Boolean);
}
/* pontos que abrem cenário novo: só aparecem quando os cenários protegidos estão ligados (config.js) e ainda há um para abrir */
const numero=n=>/^en/.test(document.documentElement.lang)?String(n):String(n).replace('.',',');
const rumo=()=>CFG.cenarios&&pontos&&pontos.cenario?{...pontos,falta:Math.max(0,pontos.meta-pontos.pontos),nome:(CEN.find(c=>c[0]===pontos.cenario)||[,pontos.cenario])[1]}:null;
function barraPontos(ganhou){
  const r=rumo();if(!r)return null;
  return el('div',{className:'wk-pontos'},el('p',{},ganhou?el('b',{textContent:ganhou===1?'Você ganhou 1 ponto.':'Você ganhou '+numero(ganhou)+(ganhou<1?' ponto.':' pontos.')}):null,ganhou?' ':null,
      el('span',{textContent:numero(r.pontos)+' de '+r.meta+' pontos para abrir o cenário '+r.nome+'.'})),
    el('div',{className:'wk-trilho',role:'progressbar','aria-valuemin':0,'aria-valuemax':r.meta,'aria-valuenow':Math.min(r.pontos,r.meta),'aria-label':T('Pontos para abrir o cenário')},el('span',{style:'width:'+Math.min(100,100*r.pontos/r.meta)+'%'})));
}
const vit=n=>n===1?'1 vitória':n+' vitórias';
async function sair(){try{await pedir('sair',{chave:chave()})}catch(e){}try{await buscar('/auth/v1/logout?scope=local',{method:'POST'},ses&&ses.a)}catch(e){}esquecer();dlg.close()}
function telaApagar(){
  const erro=aviso(),b=botao('Apagar para sempre',async()=>{b.disabled=true;try{await pedir('apagar',{confirma:'APAGAR'});esquecer();dlg.close()}catch(x){mostra(erro,x.cod);b.disabled=false}},'perigo');
  return[el('h2',{id:'wkT',textContent:'Apagar a conta?'}),el('p',{className:'wk-lead',textContent:'Seu apelido, suas vitórias e sua posição no ranking somem na hora e não voltam. O que está guardado neste navegador continua aqui.'}),erro,el('div',{className:'wk-acoes'},b,botao('Manter minha conta',()=>tela('perfil'),'claro'))];
}

/* ---------- botão da conta no topo das páginas ---------- */
function botaoTopo(){
  const b=el('button',{type:'button',className:'wk-topo-b',onclick:()=>abrir()});
  const pinta=()=>{b.replaceChildren(...(perfil?[figura(perfil.avatar),brasao(el('span',{nome:perfil.apelido}),perfil.apelido,true)]:[el('span',{textContent:ses?'Completar perfil':'Criar conta'})]));perfil?b.setAttribute('aria-label',T('Sua conta')):b.removeAttribute('aria-label')};
  addEventListener('wako-conta',pinta);pinta();return b;
}
if(ativo){
  document.head.append(el('link',{rel:'stylesheet',href:RAIZ+'conta/conta.css'}));
  if(ses)atualizar().catch(()=>{});
  addEventListener('storage',e=>{if(e.key===SK||e.key===PK){try{ses=JSON.parse(ler(SK));perfil=ses&&JSON.parse(ler(PK))}catch(x){}mudou()}});
}
// chave de entrada válida, para o servidor de cenários (jogar/premio.js)
async function token(){if(!ses)throw new Falha('sem_login');if(ses.ate<Date.now()+30000)await renovar(ses.a);return ses.a}
const provar=(acao,k)=>token().then(t=>buscar('/rest/v1/rpc/'+acao+'_prova',{method:'POST',body:JSON.stringify({k})},t)).then(r=>{if(!r.ok)throw new Falha('rede');return r.d});
async function meusCenarios(){const r=await buscar('/rest/v1/rpc/meus_cenarios',{method:'POST',body:'{}'},await token());if(!r.ok)throw new Falha('rede');return r.d}
// histórico do assinante, guardado na conta (tabela historico)
async function historico(funcao,corpo){const r=await buscar('/rest/v1/rpc/'+funcao,{method:'POST',body:JSON.stringify(corpo)},await token());if(!r.ok)throw new Falha('rede');return r.d}
// votação do próximo mundo (votar/): sem mundo só consulta; quem não entrou também pode ver
async function votacao(rodada,mundo){let t;try{t=ses&&await token()}catch(e){if(e.cod!=='sem_login')throw e}const r=await buscar('/rest/v1/rpc/'+(mundo?'votar':'votacao'),{method:'POST',body:JSON.stringify(mundo?{rodada,mundo}:{})},t);if(!r.ok)throw new Falha(mundo&&!t?'sem_login':'rede');return r.d}
// oficina dos mundos (oficina/): minhas_ideias, enviar_ideia e apagar_ideia
const ideias=historico;
// número da conta aberta, lido da chave de entrada
const dono=()=>{try{return JSON.parse(atob(ses.a.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub||null}catch(e){return null}};
// assinante: o servidor diz até quando está pago; sem internet vale o último aviso, até vencer
const lerAcessos=()=>{try{return JSON.parse(ler('wako-acessos'))||[]}catch(e){return[]}};
const assinante=()=>!!ses&&lerAcessos().some(a=>a.cenario==='*'&&(!a.ate||Date.parse(a.ate)>Date.now()));
async function verAcessos(){
  if(!ativo||!CFG.assinar)return;const antes=assinante();
  if(!ses)por('wako-acessos',null);else try{const l=await meusCenarios();por('wako-acessos',l.length?JSON.stringify(l):null)}catch(e){}
  if(antes!==assinante())dispatchEvent(new Event('wako-assinante'));
}
// o Pix não renova sozinho: nos 5 últimos dias, e até 7 dias depois, uma faixa no alto oferece pagar o próximo mês
const RK='wako-renovar',DIA=864e5;let faixa=null,vendo=false;
const tirarFaixa=()=>{if(faixa)faixa.remove();faixa=null};
async function verRenovar(){
  if(!ses)return tirarFaixa();
  if(vendo||/\/assinar\//.test(location.pathname))return;
  const d=dono(),hoje=new Date().toDateString(),a=lerAcessos().find(x=>x.cenario==='*');let g=null;
  try{g=JSON.parse(ler(RK))}catch(e){}
  if(!g||g.dono!==d)g={dono:d};
  // acesso sem data, ou que sumiu antes da hora (devolução): nada a renovar
  if(a)g.ate=a.ate;else if(Date.parse(g.ate)>Date.now())g.ate=null;
  por(RK,g.ate?JSON.stringify(g):null);
  const falta=Date.parse(g.ate)-Date.now();
  if(!(falta<5*DIA&&falta>-7*DIA)||g.visto===hoje)return tirarFaixa();
  vendo=true;
  try{
    // quem paga no cartão ou ganhou acesso de cortesia não recebe o aviso: só o servidor sabe
    const r=await fetch(CFG.assinar,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await token()},body:'{"acao":"estado"}'}),e=r.ok?(await r.json()).renovar:null;
    tirarFaixa();if(!e||dono()!==d)return;
    const t=Date.parse(e.ate)-Date.now();if(t>=5*DIA)return;
    const dias=ms=>Math.round((new Date(Date.now()+ms).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/DIA),quando=n=>n<1?'hoje':n===1?'amanhã':'em '+n+' dias';
    const txt=t>0?'Sua assinatura termina '+quando(dias(t))+'.':'Sua assinatura terminou.',g2=e.garante?dias(Date.parse(e.garante)-Date.now()):0;
    faixa=el('aside',{className:'wk-faixa','aria-label':T('Renovar assinatura')},el('p',{},el('b',{textContent:txt}),' ',el('span',{textContent:t>0?'Os dias que sobraram são somados.':e.garante?'Renove '+(g2<1?'hoje':g2===1?'até amanhã':'em até '+g2+' dias')+' para manter seu preço.':'Renove para voltar a ter os extras.'})),
      el('a',{className:'wk-b',href:RAIZ+'assinar/?renovar=pix&lang=pt',textContent:'Renovar com Pix'}),
      el('button',{type:'button',className:'wk-x','aria-label':T('Fechar'),textContent:'✕',onclick:()=>{g.visto=hoje;por(RK,JSON.stringify(g));tirarFaixa()}}));
    document.body.prepend(faixa);
  }catch(e){}finally{vendo=false}
}
if(ativo&&CFG.assinar){const ver=()=>verAcessos().then(verRenovar);addEventListener('wako-conta',ver);addEventListener('wako-assinatura',ver)}
window.WakoConta={token,meusCenarios,provar,historico,votacao,ideias,dono,assinante,ativo,RAIZ,T,el,botao,figura,nomeAv,vit,PER,MODOS,selo,brasao,botaoBrasao,guardiao,barraPontos,CEN,ERROS,abrir,pedir,ranking,chave,botaoTopo,get logado(){return!!ses},get perfil(){return perfil},get posicoes(){return posicoes},get pontos(){return pontos}};
}
