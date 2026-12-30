// Votação do próximo mundo. Só desenha a tela: quem confere a assinatura e o voto único é o banco (migration 20270101000000_votacao.sql).
// Desligada enquanto jogar/online/config.js não tiver "votacao:true". Nenhuma contagem de votos chega aqui, de propósito.
{
const CFG=window.WAKO_ONLINE||{},C=window.WakoConta,cx=document.getElementById('vt');
// mundo, no/na, nome, guardiões, texto: iguais aos da página inicial (o teste testes/conta/votacao.test.mjs confere)
let M=[
  ['coliseu','no','Coliseu','Leão e Minotauro','A arena acordou com fome. O leão mostra as garras, o minotauro ergue a arma, e Roma só aplaude quem fica de pé.'],
  ['floresta','na','Floresta','Lobo e Fera de Madeira','Aqui até as raízes têm dentes. O lobo caça à luz dos cogumelos, e a mata criou a própria fera para responder.'],
  ['castelo','no','Castelo','Gárgula e Cão Infernal','O rei se foi, os guardas ficaram. A gárgula deixou a pedra, o cão infernal fareja cada passo no salão.'],
  ['fortaleza','na','Fortaleza','Salamandra e Dragão','A lava corre e ninguém recua. A salamandra arde por dentro, o dragão vigia do alto da rocha.'],
  ['cristal','no','Cristal','Golem e Fera Alada','No fundo da caverna, a luz tem dono. O golem protege os cristais azuis, a fera alada reclama os roxos.'],
  ['gelo','no','Gelo','Urso Polar e Golem de Gelo','O frio vence quem hesita. O urso polar ruge entre as ruínas, e o golem de gelo desperta para calar esse rugido.'],
  ['industria','na','Indústria','Rinoceronte a Vapor e Robô','As máquinas aprenderam a odiar. O rinoceronte a vapor abaixa o chifre, o robô marcha com a fornalha acesa no peito.'],
  ['ceu','no','Céu','Grifo e Dragão Azul','Acima das nuvens não há onde se esconder. O grifo defende as ilhas, o dragão azul veio tomá-las.'],
  ['deserto','no','Deserto','Aranha e Naja','A areia esconde quem perdeu. A aranha sente cada passo, a naja se ergue antes do bote.'],
  ['pantano','no','Pântano das Almas','Sapo e Corvo','A névoa guarda quem não voltou. O sapo espera imóvel na margem, o corvo conta as almas do alto do galho.'],
  ['japao','no','Templo do Dragão','Raposa de Nove Caudas e Carpa-Dragão','As cerejeiras florescem sobre um duelo antigo. A raposa branca abre as nove caudas, a carpa virou dragão e quer o templo.'],
  ['esgoto','no','Reino do Esgoto','Barata e Rato','Debaixo da cidade também há um trono. A barata sobreviveu a todos os reis, o rato já afiou os dentes para o próximo.']];
if(CFG.votacao&&C&&C.ativo){
  const{el,botao}=C;document.querySelector('header .wk-b').before(C.botaoTopo());
  const ERROS={rede:'Sem conexão com o servidor. Confira sua internet e tente de novo.',nao_assina:'Só quem assina pode votar, e sua assinatura não está ativa.',fechada:'Esta rodada acabou de fechar. Seu último voto continua valendo.',mundo:'Essa opção não está nesta rodada. Escolha outra.'};
  const foto=(m,alt)=>el('img',{src:'../'+(m[5]||'img/board-'+m[0]+'.webp'),width:1280,height:720,alt:!alt?'':m[5]?m[2]:'Tabuleiro '+m[2]});
  // cada pessoa vê os mundos em uma ordem, para o primeiro da lista não levar vantagem
  const sorte={},ordem=()=>[...M].sort((a,b)=>(sorte[a[0]]??=Math.random())-(sorte[b[0]]??=Math.random()));
  // a rodada pode ter outro tema: aí a pergunta, os textos e as imagens vêm do banco (fichas)
  const MUNDOS=M,TITULO='Qual mundo ganha vida primeiro?',regras=[...document.querySelectorAll('.vt-regras li')],textos=regras.map(l=>l.textContent);
  const tema=(mundo,outro)=>est&&est.fichas?outro:mundo;
  let est=null,sel=new URLSearchParams(location.search).get('mundo'),vez=0,relogio=0;const calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const topo=(t,p)=>el('div',{className:'abre'},el('h1',{textContent:t}),el('p',{textContent:p}));
  const aviso=c=>c?el('p',{className:'wk-erro',role:'alert',textContent:ERROS[c]||ERROS.rede}):null;
  // cronômetro: conta pela hora do servidor (est.agora). Nas últimas 24 horas muda de cor; quando zera, a página se atualiza
  let dif=0,conta=0;
  // nos 10 minutos finais a tela escurece e o relógio cresce; no último minuto pulsa; nos 10 segundos a contagem toma a tela
  let festa=false;const corpo=document.body,gigante=el('div',{className:'vt-gigante',hidden:true,'aria-hidden':'true'});corpo.append(gigante);
  const brilho=n=>{if(!calmo)n.animate([{transform:'scale(1.12)'},{transform:'none'}],{duration:500,easing:'ease-out'})};
  function cronometro(titulo,quando,ultima){
    const fim=Date.parse(quando),d=new Date(fim),z=n=>String(n).padStart(2,'0'),nums=['dias','horas','minutos','segundos'].map(n=>{const b=el('b',{textContent:'00'});return[b,el('span',{},b,el('small',{textContent:n}))]});
    const cx=el('section',{className:'vt-crono',role:'timer','aria-live':'off'},el('h2',{textContent:titulo}),el('div',{className:'vt-nums'},...nums.map(x=>x[1])),el('p',{textContent:z(d.getDate())+'/'+z(d.getMonth()+1)+', às '+z(d.getHours())+':'+z(d.getMinutes())+', no seu horário'}));
    const anda=()=>{
      const s=Math.max(0,Math.ceil((fim-Date.now()-dif)/1000)),v=[Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60];
      v.forEach((n,i)=>{const t=z(n);if(nums[i][0].textContent!==t)nums[i][0].textContent=t});nums[0][1].hidden=!v[0];cx.classList.toggle('vt-reta',s<=86400);
      if(ultima){const f=s<=600;corpo.classList.toggle('vt-final',f);nums[1][1].hidden=f;if(s<=60&&s>10)brilho(nums[3][0]);gigante.hidden=s>10;if(s<=10){festa=true;gigante.textContent=s||'';if(s)brilho(gigante)}}
      if(!s){clearInterval(conta);setTimeout(()=>{if(cx.isConnected)abrir()},300+Math.random()*(ultima?900:3000))}
    };
    clearInterval(conta);conta=setInterval(anda,1000);anda();return cx;
  }
  const fecha=()=>cronometro(est.desempate?'O desempate fecha em':'A votação fecha em',est.fecha_em,true);
  const mostra=(...f)=>cx.replaceChildren(...f.filter(Boolean));

  // só no site de testes: votar/?ver=… mostra cada fase com dados de exemplo, sem gravar nada (&s= muda os segundos que faltam)
  const busca=new URLSearchParams(location.search),ver=/^(teste\.|localhost)/.test(location.hostname)&&busca.get('ver');
  const FASES={vivo:['Pódio ao vivo',3e5],dia:['Último dia',8e4],dez:['10 minutos finais',605],minuto:['Último minuto e pódio',65],empate:['Empate no fim',15],podio:['Pódio final',-9]};
  const carga=Date.now(),hora=s=>new Date(carga+s*1000).toISOString();let meuEx=null;
  const exemplo=async(r,m)=>{
    if(m)meuEx=m;let f=+busca.get('s')||FASES[ver][1];const s=(Date.now()-carga)/1000,emp=ver==='empate'&&s>=f;if(emp)f+=86400;
    return{rodada:0,aberta:s<f,desempate:emp,agora:new Date().toISOString(),abre_em:hora(f-6e5),fecha_em:hora(f),resultado_em:hora(f),segredo:s<f&&f-s<=86400,parcial:f-s>86400&&!emp?['gelo','japao','ceu']:[],mais_pedidos:s<f?[]:['gelo','japao','ceu'],opcoes:emp?['gelo','japao']:MUNDOS.map(x=>x[0]),meu:!emp||['gelo','japao'].includes(meuEx)?meuEx:null,assina:true};
  };
  const consulta=FASES[ver]?exemplo:C.votacao;
  if(FASES[ver])cx.before(el('nav',{className:'vt-ex',translate:'no'},el('p',{nome:'Exemplo do site de testes, com resultado inventado. Veja cada fase:'}),...Object.entries(FASES).map(([k,[t]])=>el('a',{href:'?ver='+k,nome:t,...(k===ver?{'aria-current':'page'}:{})})),el('a',{href:'./',nome:'Votação de verdade'})));

  const lugar=(m,i,extra)=>el('li',{className:'vt-l'+(i+1)},foto(m,true),el('div',{},el('span',{className:'vt-n',textContent:(i+1)+'º'}),el('h2',{textContent:m[2]}),el('p',{textContent:m[3]}),extra)),mundo=k=>M.find(m=>m[0]===k);
  // pódio ao vivo: a cada minuto pergunta de novo ao servidor. Só chega a ordem, nunca votos ou porcentagem
  function parcial(){
    const cx=el('section',{className:'vt-vivo'}),pinta=()=>{
      const l=est.parcial.map(mundo).filter(Boolean),m=est.meu&&mundo(est.meu),i=l.indexOf(m);dia=['domingo','segunda','terça','quarta','quinta','sexta','sábado'][new Date(est.resultado_em).getDay()];cx.hidden=!l.length&&!m&&!est.segredo;
      cx.replaceChildren(...[est.segredo?el('div',{className:'vt-segredo'},el('h2',{textContent:'Resultado em segredo até '+dia}),el('p',{textContent:'No último dia, o pódio some. Ele só volta com o vencedor, e ainda dá tempo de virar.'})):null,l.length?el('h2',{textContent:'O pódio agora'}):null,l.length?el('ol',{className:'vt-podio'},...l.map((x,n)=>lugar(x,n,x===m?el('strong',{textContent:'Seu voto'}):null))):null,
        m?el('div',{className:'vt-chama'},el('p',{textContent:!l.length?'Chame mais gente para votar com você.':i<0?tema('Seu mundo ainda está fora do pódio. Chame mais gente para votar nele.','Seu voto ainda está fora do pódio. Chame mais gente para votar com você.'):i?'Seu voto está no pódio, mas ainda não em primeiro. Chame mais gente para votar com você.':'Você está na frente. Chame mais gente para continuar assim.'}),botao('Chamar para votar '+(m[1]||'em')+' '+m[2],()=>chamar(m))):null].filter(Boolean));
    };
    pinta();const t=setInterval(async()=>{if(!cx.isConnected)return clearInterval(t);if(document.hidden||cx.contains(document.activeElement))return;const n=vez;try{const e=await consulta();if(n===vez&&cx.isConnected&&e&&e.rodada===est.rodada&&e.aberta){est.parcial=e.parcial;est.segredo=e.segredo;pinta()}}catch(x){}},60000);
    return cx;
  }
  // imagem para Stories e link que abre a votação já no mundo escolhido
  const ingles=()=>document.documentElement.lang.startsWith('en');let dl=null;
  async function cartaz(m){
    const W=1080,H=1920,cv=el('canvas',{width:W,height:H}),x=cv.getContext('2d'),img=u=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=u});
    const[f,logo]=await Promise.all([img('../'+(m[5]||'img/board-'+m[0]+'.webp')),img('../brand/icon-192.png'),document.fonts.load('700 100px Fraunces','V'),document.fonts.load('700 40px Figtree','a')]);
    const txt=(t,y,n,fam,c)=>{x.font='700 '+n+'px '+fam;const w=x.measureText(t).width;if(w>W-120)x.font='700 '+Math.floor(n*(W-120)/w)+'px '+fam;x.fillStyle=c;x.fillText(t,W/2,y)},FR='Fraunces, serif',FG='Figtree, sans-serif';
    x.fillStyle='#14211c';x.fillRect(0,0,W,H);x.textAlign='center';
    x.save();x.beginPath();x.arc(W/2,250,60,0,7);x.clip();x.drawImage(logo,W/2-60,190,120,120);x.restore();
    txt(C.T(tema('Sexta dos Mundos','Votação dos assinantes')),410,64,FR,'#8fd3b0');
    const a=Math.round(W*9/16),k=Math.max(W/f.width,a/f.height);x.save();x.beginPath();x.rect(0,500,W,a);x.clip();x.drawImage(f,(W-f.width*k)/2,500+(a-f.height*k)/2,f.width*k,f.height*k);x.restore();
    txt(C.T('Vote no meu mundo'),1240,58,FG,'#d3dbd6');txt(C.T(m[2]),1385,140,FR,'#fbf8f2');txt(C.T(m[3]),1465,46,FG,'#8fd3b0');
    x.fillStyle='#1f7a55';x.beginPath();x.roundRect?x.roundRect(170,1550,W-340,110,55):x.rect(170,1550,W-340,110);x.fill();txt((ingles()?'wakochess.com':'wakochess.com.br')+'/votar',1623,52,FG,'#fff');
    return new Promise(r=>cv.toBlob(b=>r([cv,new File([b],'wako-chess-'+m[0]+'.png',{type:'image/png'})]),'image/png'));
  }
  function chamar(m){
    if(!dl){dl=el('dialog',{className:'wk-conta wk-comp','aria-labelledby':'vtC'});document.body.append(dl);dl.addEventListener('click',e=>{if(e.target===dl)dl.close()})}
    const link=(/(^|\.)wakochess\.com(\.br)?$/.test(location.hostname)&&!/^teste\./.test(location.hostname)?'https://wakochess.com'+(ingles()?'':'.br'):location.origin)+'/votar/?mundo='+m[0],texto=C.T(tema('Vote '+m[1]+' '+m[2]+' na Sexta dos Mundos do Wako Chess!','Vote em '+m[2]+' no Wako Chess!'))+' '+link;
    let arq=null;const quadro=el('div',{className:'wk-quadro'}),bC=botao('Compartilhar imagem',async()=>{try{await navigator.share({files:[arq],text:texto})}catch(e){if(e.name!=='AbortError')baixa()}}),bB=botao('Baixar imagem',()=>baixa(),'claro'),bL=botao('Copiar link',async()=>{let ok=true;try{await navigator.clipboard.writeText(texto)}catch(e){ok=false}bL.textContent=C.T(ok?'Link copiado':'Não consegui copiar');setTimeout(()=>bL.textContent=C.T('Copiar link'),2500)},'claro');
    const baixa=()=>{const u=URL.createObjectURL(arq),a=el('a',{href:u,download:arq.name});a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)};
    quadro.dataset.f='alto';bC.hidden=true;bB.disabled=true;
    dl.replaceChildren(el('button',{type:'button',className:'wk-x','aria-label':C.T('Fechar'),textContent:'✕',onclick:()=>dl.close()}),el('h2',{id:'vtC',textContent:'Chame para votar'}),quadro,el('div',{className:'wk-acoes'},bC,bB,bL),el('p',{className:'wk-mini',textContent:'Quem abrir o link cai direto neste mundo. Só assinantes votam.'}));if(!dl.open)dl.showModal();
    cartaz(m).then(([cv,f])=>{if(!quadro.isConnected)return;arq=f;cv.setAttribute('role','img');cv.setAttribute('aria-label',texto);quadro.replaceChildren(cv);bB.disabled=false;bC.hidden=!(navigator.canShare&&navigator.canShare({files:[f]}))}).catch(()=>quadro.replaceChildren(el('p',{textContent:'Não consegui montar a imagem. Confira a internet e tente de novo.'})));
  }

  async function abrir(erro){
    const n=++vez;
    try{const e=await consulta();if(n!==vez)return;est=e;M=e&&e.fichas?Object.entries(e.fichas).map(([k,f])=>[k,'',f.nome,f.sub||'',f.texto||'',f.img]):MUNDOS;const pergunta=e&&e.pergunta||TITULO;if(e&&e.fichas)regras.forEach((l,i)=>{l.textContent=C.T([textos[0],'Cada assinante tem um voto por rodada. Dá para trocar enquanto ela estiver aberta.','Vence a opção mais votada. Se der empate em primeiro lugar, a votação fica aberta mais um dia, só entre as empatadas.',textos[3],''][i]);l.hidden=i===4});if(e)dif=Date.parse(e.agora)-Date.now();clearInterval(conta);const fogos=festa&&e&&(e.desempate||e.mais_pedidos.length);festa=false;gigante.hidden=true;corpo.classList.remove('vt-final');
      if(fogos&&e.aberta&&e.desempate){corpo.classList.add('vt-final');gigante.replaceChildren(el('b',{textContent:'EMPATE!'}),el('span',{textContent:'Mais 24 horas'}));gigante.hidden=false;brilho(gigante);await new Promise(r=>setTimeout(r,3500));gigante.hidden=true;corpo.classList.remove('vt-final');if(n!==vez)return}erro=typeof erro==='string'?erro:'';
      if(!e)mostra(topo(TITULO,'A votação ainda não abriu.'));
      else if(!e.aberta&&Date.parse(e.agora)<Date.parse(e.abre_em))mostra(topo(pergunta,tema('A votação já tem hora para abrir. Os assinantes escolhem o próximo mundo.','A votação já tem hora para abrir. Quem decide são os assinantes.')),cronometro(tema('A Sexta dos Mundos começa em','A votação abre em'),e.abre_em));
      else if(!e.aberta&&Date.parse(e.agora)<Date.parse(e.resultado_em))mostra(topo('Votação encerrada','Os votos estão guardados. Quando o relógio zerar, o pódio aparece aqui.'),aviso(erro),cronometro('O pódio sai em',e.resultado_em));
      else if(!e.aberta)e.mais_pedidos.length?fim(erro,fogos):mostra(topo(TITULO,'A votação ainda não abriu.'));else if(e.meu)votou(erro);else escolher(erro)}
    catch(x){if(n===vez)mostra(topo(TITULO,'Não deu para carregar a votação.'),aviso('rede'),el('p',{},botao('Tentar de novo',abrir)))}
  }
  function escolher(erro){
    const lista=ordem().filter(m=>est.opcoes.includes(m[0])),pode=est.assina;if(!lista.some(m=>m[0]===sel))sel=est.meu||lista[0][0];
    const fotos=el('div',{className:'vt-fotos'}),txt=el('div',{className:'vt-txt'+(pode?' vt-votando':'')}),palco=el('div',{className:'vt-palco'},el('div',{className:'vt-vitrine'},fotos),txt);
    const grade=el('div',{className:'vt-mundos',role:'group','aria-label':'Opções da votação'},...lista.map(m=>el('button',{type:'button','data-k':m[0],onclick:()=>{para();ir(m[0]);palco.scrollIntoView({block:'nearest',behavior:calmo?'auto':'smooth'})}},foto(m),el('span',{textContent:m[2]}))));
    // vitrine: passa pelos mundos sozinha até a pessoa escolher um. Quem já votou, ou pediu menos movimento no aparelho, começa parado
    const convite=lista.some(m=>m[0]===new URLSearchParams(location.search).get('mundo'));let anda=!calmo&&!convite&&!est.meu&&!erro&&lista.length>1,espera=false,mudou=0;
    const ir=k=>{if(k===sel)return;sel=k;pinta()},passo=d=>ir(lista[(lista.findIndex(m=>m[0]===sel)+d+lista.length)%lista.length][0]);
    const toca=el('button',{type:'button',className:'vt-toca',onclick:()=>{anda=!anda;espera=false;estado()}});
    const estado=()=>{toca.textContent=(anda?'❚❚':'▶')+'\uFE0E';toca.setAttribute('aria-label',C.T(anda?'Parar de passar as imagens':'Passar as imagens sozinho'));txt.setAttribute('aria-live',anda?'off':'polite')};
    const para=()=>{if(anda){anda=false;estado()}};
    clearInterval(relogio);relogio=setInterval(()=>{if(!palco.isConnected)return clearInterval(relogio);if(anda&&!espera&&!document.hidden&&!document.querySelector('dialog[open]')){mudou=Date.now();passo(1)}},4000);
    // com o mouse ou o teclado no texto e no botão, espera: o mundo não pode trocar na hora do clique
    txt.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')espera=true});txt.addEventListener('pointerleave',()=>{espera=false});txt.addEventListener('focusin',para);txt.addEventListener('pointerdown',para);
    if(lista.length>1)palco.firstChild.append(el('div',{className:'vt-setas'},el('button',{type:'button','aria-label':'Anterior',textContent:'←',onclick:()=>{para();passo(-1)}}),toca,el('button',{type:'button','aria-label':'Próximo',textContent:'→',onclick:()=>{para();passo(1)}})));
    const pinta=c=>{
      const m=M.find(x=>x[0]===sel),nova=foto(m,true),velhas=[...fotos.children];fotos.append(nova);
      if(velhas.length&&!calmo){nova.classList.add('vt-entra');setTimeout(()=>velhas.forEach(f=>f.remove()),700)}else velhas.forEach(f=>f.remove());
      const acao=pode?botao(est.meu===sel?'Manter meu voto':tema('Votar '+m[1]+' '+m[2],'Votar em '+m[2]),votar,'vt-acao'):CFG.assinar?el('a',{className:'wk-b vt-acao',href:'../assinar/index.html',textContent:'Assine para votar'}):null;
      txt.replaceChildren(...[el('h2',{textContent:m[2]}),el('p',{className:'vt-gd',textContent:m[3]}),el('p',{className:'vt-hist',textContent:m[4]}),acao,
        pode?el('p',{className:'vt-obs',textContent:'Dá para trocar o voto até a rodada fechar.'}):C.logado?null:botao('Já assina? Entre para votar',()=>C.abrir(abrir),'claro vt-entrar'),aviso(c)].filter(Boolean));
      for(const b of grade.children)b.setAttribute('aria-pressed',String(b.dataset.k===sel));
    };
    estado();
    async function votar(e){
      // a vitrine acabou de trocar de mundo debaixo do dedo: só para, sem votar no mundo errado
      if(Date.now()-mudou<700)return para();
      const b=e.currentTarget;if(est.meu===sel)return votou();b.disabled=true;
      // enquanto o voto vai, não dá para mudar de mundo: a confirmação tem de ser do que foi enviado
      grade.inert=palco.firstChild.inert=true;const n=++vez;
      try{const r=await consulta(est.rodada,sel);if(n!==vez)return;if(r.erro==='nao_assina'||r.erro==='fechada')return abrir(r.erro);if(r.erro)throw r.erro;est=r;votou();scrollTo(0,0)}
      catch(x){if(n===vez){grade.inert=palco.firstChild.inert=false;pinta(typeof x==='string'?x:'rede')}}
    }
    const t=est.desempate?topo(tema('Deu empate. Quem ganha vida primeiro?','Deu empate. O seu voto decide.'),pode?tema('Estes mundos empataram em primeiro lugar. A votação fica aberta mais um dia, só entre eles, e o seu voto decide.','A votação fica aberta mais um dia, só entre as opções empatadas.'):tema('Estes mundos empataram em primeiro lugar. Os assinantes têm mais um dia para decidir, só entre eles.','A votação fica aberta mais um dia, só entre as opções empatadas.')):est.fichas?topo(est.pergunta,pode?'Toque em uma opção para ver de perto. A mais votada vence.':'Quem assina escolhe. Veja as opções de perto.'):topo(TITULO,pode?'Estes mundos já estão desenhados e esperam a animação. O mais votado é o próximo. Toque em um para ver de perto.':'Aqui, quem assina escolhe o próximo mundo. Estes já estão desenhados e esperam a animação.');
    mostra(t,fecha(),palco,grade,parcial());pinta(erro);
  }
  function votou(erro){
    const m=M.find(x=>x[0]===est.meu);
    mostra(el('div',{className:'vt-palco'},foto(m,true),el('div',{},el('h1',{textContent:tema('Você votou '+m[1]+' '+m[2],'Seu voto: '+m[2])}),el('p',{textContent:est.desempate?tema('Deu empate em primeiro lugar, e o seu voto está valendo no desempate. Quando ele fechar, você vê aqui os três mundos mais pedidos.','Deu empate em primeiro lugar, e o seu voto está valendo no desempate.'):tema('Seu voto está guardado. Quando a rodada fechar, você vê aqui os três mundos mais pedidos.','Seu voto está guardado. Quando a rodada fechar, você vê o resultado aqui.')}),est.assina?botao('Trocar meu voto',()=>{sel=est.meu;escolher();scrollTo(0,0)},'claro'):null,aviso(erro))),parcial(),fecha());
  }
  // quem acompanhou a contagem vê o pódio aos poucos: 3º, 2º e, por último, o campeão com a festa
  async function fim(erro,revela){
    const l=est.mais_pedidos.map(mundo).filter(Boolean),p=l[0],n=vez,espera=t=>new Promise(r=>setTimeout(r,t));
    const titulo=()=>est.fichas?topo('Os mais votados',est.pergunta):topo(l.length===3?'Os três mundos mais pedidos':'Os mundos mais pedidos','Os assinantes escolheram. '+(p[1]==='na'?'A ':'O ')+p[2]+' é o próximo a ganhar animação, e os outros mundos voltam na próxima rodada.');
    const itens=l.map((m,i)=>lugar(m,i,i?null:el('strong',{textContent:tema('O próximo a ganhar vida','O escolhido dos assinantes')}))),lista=el('ol',{className:'vt-podio'},...itens);
    if(!revela)return mostra(titulo(),aviso(erro),lista);
    const abre=topo('E o resultado é…','');corpo.classList.add('vt-final');itens.forEach(i=>i.classList.add('vt-oculto'));mostra(abre,lista);lista.scrollIntoView({block:'center'});
    for(let i=l.length-1;i>=0;i--){await espera(i?1600:2600);if(n!==vez)return;itens[i].classList.remove('vt-oculto');if(!calmo)itens[i].animate([{transform:'translateY(60px)',opacity:0},{transform:'none',opacity:1}],{duration:700,easing:'cubic-bezier(.2,.9,.3,1.1)'})}
    abre.replaceWith(titulo());confete();await espera(6000);if(n===vez)corpo.classList.remove('vt-final');
  }
  function confete(){
    if(calmo)return;const cv=el('canvas',{className:'vt-confete',width:innerWidth,height:innerHeight,'aria-hidden':'true'}),x=cv.getContext('2d'),W=cv.width,H=cv.height,cores=['#ffd23f','#8fd3b0','#fbf8f2','#e2563f','#4aa3df'],t0=performance.now();corpo.append(cv);
    const ps=Array.from({length:170},(_,i)=>({x:W*(i%2?.05:.95),y:H*.75,vx:(i%2?1:-1)*(.15+Math.random()*.75)*W/900,vy:-(.5+Math.random()*.75)*H/850,g:Math.random()*6,l:6+Math.random()*8,c:cores[i%5]}));
    (function quadro(t){const s=t-t0;x.clearRect(0,0,W,H);for(const p of ps){x.save();x.translate(p.x+p.vx*s*Math.exp(-s/4000),p.y+p.vy*s+.00028*H/850*s*s);x.rotate(p.g+s/300);x.fillStyle=p.c;x.fillRect(-p.l/2,-p.l/4,p.l,p.l/2*Math.abs(Math.cos(s/200+p.g))+1);x.restore()}if(s<6000)requestAnimationFrame(quadro);else cv.remove()})(t0);
  }
  mostra(topo(TITULO,'Carregando a votação…'));
  let dono=C.dono();addEventListener('wako-conta',()=>{if(dono!==C.dono()){dono=C.dono();abrir()}});abrir();
}
}
