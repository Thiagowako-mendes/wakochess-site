// Oficina dos Mundos: quem assina envia ideias de mundos e peças. Quem confere a assinatura e os campos é o banco (migration 20270104000000_oficina.sql).
// Desligada enquanto jogar/online/config.js não tiver "oficina:true".
{
const CFG=window.WAKO_ONLINE||{},C=window.WakoConta,cx=document.getElementById('of');
if(CFG.oficina&&C&&C.ativo){
document.getElementById('ofV').hidden=!CFG.votacao;
const{el,botao,T}=C,$=i=>document.getElementById(i);document.querySelector('header .wk-b').before(C.botaoTopo());
const v=n=>$('ofF').elements[n].value,limpo=i=>$(i).value.trim().replace(/\s+/g,' ');
// céu alto, céu baixo, montanha longe, montanha perto, casa clara, casa escura, moldura, luz
const CL={fogo:['Fogo',['#3a0f14','#e2592b','#7c1f1b','#33100f','#e8b98a','#5a1d17','#24100d','#ffc14d']],gelo:['Gelo',['#1d4a78','#bfe6f5','#86b9d6','#3d749b','#f1fafd','#3f7ea6','#1b3f5c','#ffffff']],mata:['Mata',['#123a2a','#9ccf7a','#3f7d4b','#143526','#e9e3bd','#2f6b3f','#2c2114','#e9ff9a']],mar:['Mar',['#062a45','#1fa3a8','#0f6076','#07324a','#d9f2ea','#147384','#0a2636','#8ff5e4']],deserto:['Deserto',['#d9793a','#fbdc9b','#d99a55','#9a5a2c','#fbecc9','#b5733a','#5c3318','#fff3c4']],noite:['Noite',['#0c0c2b','#5b3f8c','#332a63','#14122f','#d8cdf0','#4a3a7d','#181433','#e8dcff']]};
const MUNDOS=[...C.CEN],PECAS=[['N','Cavalo'],['K','Rei'],['Q','Dama'],['R','Torre'],['B','Bispo'],['P','Peão']],nome=(l,k)=>l.find(x=>x[0]===k)[1];
const ESTADOS={oficina:'Na oficina',votacao:'Na disputa da votação',jogo:'Já está no jogo'};
const ERROS={rede:'Sem conexão com o servidor. Sua ideia continua aqui. Tente de novo.',nao_assina:'Só quem assina pode enviar ideias, e sua assinatura não está ativa.',aceite:'Para enviar, marque que a ideia é sua e pode ser usada no jogo.',muitas:'Você já tem 5 ideias na oficina. Apague uma para enviar outra.',campos:'Confira os campos: algum está vazio, curto ou longo demais.'};
function cena(k){
  const c=CL[k][1],P=(x,y)=>{const t=y/8,w=250+t*300,yy=214+Math.pow(t,1.25)*216;return[400-w/2+x/8*w,yy].map(n=>n.toFixed(1)).join()};
  let q='';for(let y=0;y<8;y++)for(let x=0;x<8;x++)q+=`<path d="M${P(x,y)}L${P(x+1,y)}L${P(x+1,y+1)}L${P(x,y+1)}Z" fill="${c[(x+y)%2?5:4]}"/>`;
  const luz=Array.from({length:26},(_,i)=>`<circle cx="${(i*137)%800}" cy="${20+(i*71)%330}" r="${1.5+i%4}" fill="${c[7]}" opacity="${.35+i%5/10}"/>`).join('');
  return`<svg viewBox="0 0 800 480" role="img" aria-hidden="true"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset=".62" stop-color="${c[1]}"/></linearGradient><linearGradient id="n" x2="0" y2="1"><stop stop-color="${c[7]}" stop-opacity="0"/><stop offset="1" stop-color="${c[7]}" stop-opacity=".45"/></linearGradient></defs>
  <path fill="url(#s)" d="M0 0h800v480H0z"/><circle cx="560" cy="96" r="46" fill="${c[7]}" opacity=".85"/>
  <path fill="${c[2]}" d="M0 214C60 190 90 120 138 118c34 0 60 64 104 74 50 8 84-88 136-86 46 2 74 78 128 84 46 4 78-62 122-60 60 4 96 62 172 74L800 480H0z"/><path fill="url(#n)" d="M0 110h800v150H0z"/>
  <path fill="${c[3]}" d="M0 270c70-22 96-70 150-62 40 8 46 46 96 56h308c50-8 60-60 104-66 54-4 80 48 142 60v222H0z"/>
  <path d="M${P(0,0)}L${P(8,0)}L${P(8,8)}L${P(0,8)}Z" transform="translate(0 18)" fill="#0007" stroke="#0007" stroke-width="44" stroke-linejoin="round"/><path d="M${P(0,0)}L${P(8,0)}L${P(8,8)}L${P(0,8)}Z" fill="${c[6]}" stroke="${c[6]}" stroke-width="34" stroke-linejoin="round"/><path d="M${P(0,0)}L${P(8,0)}L${P(8,8)}L${P(0,8)}Z" fill="none" stroke="${c[7]}" stroke-width="5" opacity=".7"/>${q}${luz}</svg>`;
}

const op=(n,l,ini)=>el('div',{className:'op'},...l.map(([k,t,c])=>el('label',{},el('input',{type:'radio',name:n,value:k,defaultChecked:k===ini}),c?el('i',{style:'background:'+c[4]+';--b:'+c[5]}):null,el('span',t.nome?{nome:t.nome}:{textContent:t}))));
const campo=(id,t,max,dica)=>el('div',{},el('label',{className:'rot',htmlFor:id,textContent:t}),el('input',{type:'text',id,maxLength:max,autocomplete:'off',placeholder:dica?'Exemplo: '+dica:''}));
const escolha=(id,t,l)=>el('div',{},el('label',{className:'rot',htmlFor:id,textContent:t}),el('select',{id},...l.map(([k,n])=>el('option',{value:k,textContent:n}))));
let est=null,desenho='',vez=0,enviando=false;

// a mesma placa serve para quem escreve (ao vivo) e para a visita (com um exemplo)
function placa(d){
  const cenaEl=$('ofC'),chave=d.tipo==='mundo'?d.clima:d.mundo+d.peca,m=d.tipo==='mundo',poe=(e,filhos,vazio)=>{e.classList.toggle('vazio',!filhos.length);e.replaceChildren(...(filhos.length?filhos:[el('span',{textContent:vazio})]))},n=t=>el('span',{nome:t});
  if(chave!==desenho){desenho=chave;if(m)cenaEl.innerHTML=cena(chave);else cenaEl.replaceChildren(el('div',{className:'retrato'},el('img',{src:'../conta/guerra/g/'+d.mundo+'-w'+d.peca+'.webp',alt:'A peça de hoje'})))}
  const t=d.exemplo?x=>el('span',{textContent:x}):n;
  poe($('ofN'),d.nome?[t(d.nome)]:[],m?'Seu mundo':'Sua peça');
  poe($('ofG'),m?(d.g1||d.g2?[t(d.g1||'…'),' '+T('contra')+' ',t(d.g2||'…')]:[]):[el('span',{textContent:nome(PECAS,d.peca)}),', ',el('span',{textContent:nome(MUNDOS,d.mundo)}),'. ',el('span',{textContent:'Na imagem, a peça de hoje.'})],'Os dois guardiões');
  poe($('ofH'),d.texto?[t(d.texto)]:[],'A história da sua ideia aparece aqui.');
  $('ofP').hidden=!d.autor;$('ofP').replaceChildren(el('span',{textContent:m?'Mundo sugerido por':'Peça sugerida por'}),' ',el('b',{nome:d.autor||''}));
}
const apelido=()=>C.perfil&&C.perfil.apelido||'…';
const dados=()=>({tipo:v('tipo'),nome:limpo(v('tipo')==='mundo'?'ofNome':'ofNova'),g1:limpo('ofG1'),g2:limpo('ofG2'),clima:v('clima'),mundo:$('ofM').value,peca:$('ofQ').value,texto:limpo('ofT'),mostrar:v('autor'),autor:v('autor')==='apelido'?apelido():v('autor')==='outro'?limpo('ofA')||'…':''});
function pinta(){const m=v('tipo')==='mundo';$('qM').hidden=!m;$('qP').hidden=m;$('ofA').hidden=v('autor')!=='outro';$('ofL').textContent=T($('ofT').value.length+' de 280 letras');placa(dados())}
const diz=(id,c)=>{const e=$('ofE');e.textContent=T(c);e.hidden=false;if(id)$(id).focus();else e.scrollIntoView({block:'nearest'})};

function formulario(){
  const f=el('form',{id:'ofF',noValidate:true},
    el('fieldset',{className:'tipo'},el('legend',{textContent:'O que você quer criar?'}),op('tipo',[['mundo','Um mundo'],['peca','Uma peça']],'mundo')),
    el('div',{id:'qM',className:'grupo'},campo('ofNome','Nome do mundo',28,'Vulcão Submerso'),el('div',{className:'duo'},campo('ofG1','Guardião das brancas',26,'Lagosta de Lava'),campo('ofG2','Guardião das pretas',26,'Moreia de Pedra')),el('fieldset',{},el('legend',{textContent:'Clima do tabuleiro'}),op('clima',Object.entries(CL).map(([k,[t,c]])=>[k,t,c]),'fogo'))),
    el('div',{id:'qP',className:'grupo',hidden:true},el('div',{className:'duo'},escolha('ofM','De qual mundo?',MUNDOS),escolha('ofQ','Qual peça?',PECAS)),campo('ofNova','Nome da nova peça',28,'Cavaleiro do Abismo')),
    el('div',{},el('label',{className:'rot',htmlFor:'ofT',textContent:'Conte a ideia'}),el('textarea',{id:'ofT',maxLength:280}),el('p',{className:'dica',id:'ofL'})),
    el('fieldset',{},el('legend',{textContent:'Se a ideia for escolhida, quem aparece como autor?'}),op('autor',[['apelido',{nome:apelido()}],['outro','Outro nome'],['nada','Não mostrar']],'apelido'),el('input',{type:'text',id:'ofA',maxLength:24,autocomplete:'off',placeholder:'Nome que aparece','aria-label':'Nome que aparece',hidden:true})),
    el('div',{},el('label',{className:'aceite'},el('input',{type:'checkbox',id:'ofOk'}),el('span',{textContent:'A ideia é minha, e o Wako Chess pode usá-la e adaptá-la no jogo sem me pagar por isso.'})),el('p',{className:'dica',textContent:'Não vale personagem famoso, de filme, desenho ou outro jogo.'})),
    el('p',{className:'erro',id:'ofE',role:'alert',hidden:true}),el('div',{},el('button',{className:'wk-b',textContent:'Enviar para a oficina'})));
  f.addEventListener('input',()=>{$('ofE').hidden=true;pinta()});f.addEventListener('submit',enviar);return f;
}
async function enviar(e){
  e.preventDefault();if(enviando)return;const d=dados(),m=d.tipo==='mundo',b=e.target.querySelector('button');
  const falta=(m?[['ofNome','Dê um nome ao mundo.'],['ofG1','Escolha o guardião das brancas.'],['ofG2','Escolha o guardião das pretas.']]:[['ofNova','Dê um nome à peça.']]).concat([['ofT','Conte a ideia em uma ou duas frases.']],d.mostrar==='outro'?[['ofA','Escreva o nome que deve aparecer.']]:[]).find(([i])=>limpo(i).length<(i==='ofT'?3:2));
  if(falta)return diz(...falta);if(!$('ofOk').checked)return diz('ofOk',ERROS.aceite);
  enviando=b.disabled=true;
  try{const r=await C.ideias('enviar_ideia',{ideia:{...d,autor:d.mostrar==='outro'?d.autor:'',aceite:true}});if(r.erro)diz('',ERROS[r.erro]||ERROS.rede);else{est=r;lista();feito()}}
  catch(x){if(x.cod==='sem_login')abrir();else diz('',ERROS.rede)}
  enviando=b.disabled=false;
}
function feito(){
  const f=$('ofF'),s=el('section',{className:'feito',tabIndex:-1},el('h2',{textContent:'Sua ideia chegou à oficina'}),el('p',{textContent:'Obrigado por ajudar a criar o Wako Chess. Você acompanha tudo em “Suas ideias”, logo abaixo.'}),botao('Criar outra ideia',()=>{f.reset();s.replaceWith(f);pinta();f.querySelector('input').focus()}));
  f.replaceWith(s);s.focus({preventScroll:true});s.scrollIntoView({block:'center'});
}
function lista(){
  const l=est.ideias;$('ofMi').hidden=!l.length;
  $('ofLista').replaceChildren(...l.map(i=>el('article',{},el('div',{},el('h3',{nome:i.nome}),i.tipo==='mundo'?el('p',{},el('span',{nome:i.g1}),' '+T('contra')+' ',el('span',{nome:i.g2})):el('p',{},el('span',{textContent:nome(PECAS,i.peca)}),', ',el('span',{textContent:nome(MUNDOS,i.mundo)})),el('p',{className:'dica',nome:i.texto})),
    el('div',{className:'fim'},el('b',{className:i.estado==='oficina'?'':'sim',textContent:ESTADOS[i.estado]}),i.estado==='oficina'?apagar(i):null))));
}
function apagar(i){
  let certeza=false;const b=el('button',{type:'button',textContent:'Apagar',onclick:async()=>{
    if(!certeza){certeza=true;b.textContent=T('Apagar mesmo?');setTimeout(()=>{certeza=false;b.textContent=T('Apagar')},4000);return}
    b.disabled=true;try{est=await C.ideias('apagar_ideia',{qual:i.id});lista()}catch(x){b.disabled=false;b.textContent=T('Não deu. Tente de novo')}}});return b;
}
function monta(lado){
  desenho='';cx.replaceChildren(el('div',{className:'oficina'},el('section',{className:'placa','aria-label':'Como a sua ideia aparece'},el('div',{className:'cena',id:'ofC'}),el('div',{className:'txt'},el('h2',{id:'ofN'}),el('p',{className:'gd',id:'ofG'}),el('p',{className:'hist',id:'ofH'}),el('p',{className:'por',id:'ofP'}))),el('div',{},lado)));
}
const EXEMPLO={exemplo:true,tipo:'mundo',clima:'fogo',nome:'Vulcão Submerso',g1:'Lagosta de Lava',g2:'Moreia de Pedra',texto:'No fundo do mar, um vulcão ainda respira. A lagosta guarda o fogo, e a moreia quer apagá-lo.',autor:''};
async function abrir(){
  const n=++vez;$('ofMi').hidden=true;let falha=false;est=null;
  if(C.logado)try{est=await C.ideias('minhas_ideias',{})}catch(x){falha=x.cod!=='sem_login'}
  if(n!==vez)return;
  if(falha){monta(el('section',{className:'visita'},el('h2',{textContent:'Não deu para abrir a oficina'}),el('p',{textContent:'Confira sua internet e tente de novo.'}),botao('Tentar de novo',abrir)));return placa(EXEMPLO)}
  if(est&&est.assina){monta(formulario());pinta()}
  else{monta(el('section',{className:'visita'},el('h2',{textContent:'Quem assina também cria'}),el('p',{textContent:'As ideias dos assinantes podem virar mundos de verdade no jogo, com o nome de quem criou.'}),CFG.assinar?el('a',{className:'wk-b',href:'../assinar/index.html',textContent:'Assine para enviar ideias'}):null,C.logado?null:botao('Já assina? Entre na sua conta',()=>C.abrir(abrir),'claro')));placa(EXEMPLO)}
  if(est)lista();
}
// trocar de conta refaz a página; o apelido que chega depois só atualiza o botão, sem apagar o que foi escrito
let dono=C.dono();addEventListener('wako-conta',()=>{if(dono!==C.dono()){dono=C.dono();abrir()}else if($('ofF')){$('ofF').querySelector('[name=autor][value=apelido]').parentNode.querySelector('span').textContent=apelido();pinta()}});abrir();
}
}
