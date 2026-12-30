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
  let est=null,sel=null,vez=0,relogio=0;const calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const topo=(t,p)=>el('div',{className:'abre'},el('h1',{textContent:t}),el('p',{textContent:p}));
  const aviso=c=>c?el('p',{className:'wk-erro',role:'alert',textContent:ERROS[c]||ERROS.rede}):null;
  // cronômetro: conta pela hora do servidor (est.agora). Nas últimas 24 horas muda de cor; quando zera, a página se atualiza
  let dif=0,conta=0;
  function cronometro(titulo,quando){
    const fim=Date.parse(quando),d=new Date(fim),z=n=>String(n).padStart(2,'0'),nums=['dias','horas','minutos','segundos'].map(n=>{const b=el('b',{textContent:'00'});return[b,el('span',{},b,el('small',{textContent:n}))]});
    const cx=el('section',{className:'vt-crono',role:'timer','aria-live':'off'},el('h2',{textContent:titulo}),el('div',{className:'vt-nums'},...nums.map(x=>x[1])),el('p',{textContent:z(d.getDate())+'/'+z(d.getMonth()+1)+', às '+z(d.getHours())+':'+z(d.getMinutes())+', no seu horário'}));
    const anda=()=>{
      const s=Math.max(0,Math.ceil((fim-Date.now()-dif)/1000)),v=[Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60];
      v.forEach((n,i)=>{const t=z(n);if(nums[i][0].textContent!==t)nums[i][0].textContent=t});nums[0][1].hidden=!v[0];cx.classList.toggle('vt-reta',s<=86400);
      if(!s){clearInterval(conta);setTimeout(()=>{if(cx.isConnected)abrir()},1500+Math.random()*2500)}
    };
    clearInterval(conta);conta=setInterval(anda,1000);anda();return cx;
  }
  const fecha=()=>cronometro(est.desempate?'O desempate fecha em':'A votação fecha em',est.fecha_em);
  const mostra=(...f)=>cx.replaceChildren(...f.filter(Boolean));

  // só no site de testes: votar/?ver=final, empate ou podio mostra cada fase com dados de exemplo, sem gravar nada
  const ver=/^(teste\.|localhost)/.test(location.hostname)&&new URLSearchParams(location.search).get('ver'),FASES={final:'Últimos segundos até o pódio',empate:'Empate',podio:'Pódio'};
  const carga=Date.now(),hora=s=>new Date(carga+s*1000).toISOString();let meuEx=null;
  const exemplo=async(r,m)=>{
    if(m)meuEx=m;const s=(Date.now()-carga)/1000,[f,p]={final:[15,25],empate:[86000,158000],podio:[-9,-9]}[ver];
    return{rodada:0,aberta:s<f,desempate:ver==='empate',agora:new Date().toISOString(),abre_em:hora(-6e5),fecha_em:hora(f),resultado_em:hora(p),mais_pedidos:s<p?[]:['gelo','japao','ceu'],opcoes:ver==='empate'?['gelo','japao']:MUNDOS.map(x=>x[0]),meu:meuEx,assina:true};
  };
  const consulta=FASES[ver]?exemplo:C.votacao;
  if(FASES[ver])cx.before(el('nav',{className:'vt-ex',translate:'no'},el('p',{nome:'Exemplo do site de testes, com resultado inventado. Veja cada fase:'}),...Object.entries(FASES).map(([k,t])=>el('a',{href:'?ver='+k,nome:t,...(k===ver?{'aria-current':'page'}:{})})),el('a',{href:'./',nome:'Votação de verdade'})));

  async function abrir(erro){
    const n=++vez;
    try{const e=await consulta();if(n!==vez)return;est=e;M=e&&e.fichas?Object.entries(e.fichas).map(([k,f])=>[k,'',f.nome,f.sub||'',f.texto||'',f.img]):MUNDOS;const pergunta=e&&e.pergunta||TITULO;if(e&&e.fichas)regras.forEach((l,i)=>{l.textContent=C.T([textos[0],'Cada assinante tem um voto por rodada. Dá para trocar enquanto ela estiver aberta.','Vence a opção mais votada. Se der empate em primeiro lugar, a votação fica aberta mais um dia, só entre as empatadas, e o pódio também sai um dia depois.',''][i]);l.hidden=i===3});if(e)dif=Date.parse(e.agora)-Date.now();clearInterval(conta);erro=typeof erro==='string'?erro:'';
      if(!e)mostra(topo(TITULO,'A votação ainda não abriu.'));
      else if(!e.aberta&&Date.parse(e.agora)<Date.parse(e.abre_em))mostra(topo(pergunta,tema('A votação já tem hora para abrir. Os assinantes escolhem o próximo mundo.','A votação já tem hora para abrir. Quem decide são os assinantes.')),cronometro(tema('A Sexta dos Mundos começa em','A votação abre em'),e.abre_em));
      else if(!e.aberta&&Date.parse(e.agora)<Date.parse(e.resultado_em))mostra(topo('Votação encerrada','Os votos estão guardados. Quando o relógio zerar, o pódio aparece aqui.'),aviso(erro),cronometro('O pódio sai em',e.resultado_em));
      else if(!e.aberta)e.mais_pedidos.length?fim(erro):mostra(topo(TITULO,'A votação ainda não abriu.'));else if(e.meu)votou(erro);else escolher(erro)}
    catch(x){if(n===vez)mostra(topo(TITULO,'Não deu para carregar a votação.'),aviso('rede'),el('p',{},botao('Tentar de novo',abrir)))}
  }
  function escolher(erro){
    const lista=ordem().filter(m=>est.opcoes.includes(m[0])),pode=est.assina;if(!lista.some(m=>m[0]===sel))sel=est.meu||lista[0][0];
    const fotos=el('div',{className:'vt-fotos'}),txt=el('div',{className:'vt-txt'+(pode?' vt-votando':'')}),palco=el('div',{className:'vt-palco'},el('div',{className:'vt-vitrine'},fotos),txt);
    const grade=el('div',{className:'vt-mundos',role:'group','aria-label':'Opções da votação'},...lista.map(m=>el('button',{type:'button','data-k':m[0],onclick:()=>{para();ir(m[0]);palco.scrollIntoView({block:'nearest',behavior:calmo?'auto':'smooth'})}},foto(m),el('span',{textContent:m[2]}))));
    // vitrine: passa pelos mundos sozinha até a pessoa escolher um. Quem já votou, ou pediu menos movimento no aparelho, começa parado
    let anda=!calmo&&!est.meu&&!erro&&lista.length>1,espera=false,mudou=0;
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
    mostra(t,fecha(),palco,grade);pinta(erro);
  }
  function votou(erro){
    const m=M.find(x=>x[0]===est.meu);
    mostra(el('div',{className:'vt-palco'},foto(m,true),el('div',{},el('h1',{textContent:tema('Você votou '+m[1]+' '+m[2],'Seu voto: '+m[2])}),el('p',{textContent:est.desempate?tema('Deu empate em primeiro lugar, e o seu voto está valendo no desempate. Quando ele fechar, você vê aqui os três mundos mais pedidos.','Deu empate em primeiro lugar, e o seu voto está valendo no desempate.'):tema('Seu voto está guardado. Quando a rodada fechar, você vê aqui os três mundos mais pedidos.','Seu voto está guardado. Quando a rodada fechar, você vê o resultado aqui.')}),est.assina?botao('Trocar meu voto',()=>{sel=est.meu;escolher();scrollTo(0,0)},'claro'):null,aviso(erro))),fecha());
  }
  function fim(erro){
    const l=est.mais_pedidos.map(k=>M.find(m=>m[0]===k)).filter(Boolean),p=l[0];
    mostra(est.fichas?topo('Os mais votados',est.pergunta):topo(l.length===3?'Os três mundos mais pedidos':'Os mundos mais pedidos','Os assinantes escolheram. '+(p[1]==='na'?'A ':'O ')+p[2]+' é o próximo a ganhar animação, e os outros mundos voltam na próxima rodada.'),aviso(erro),
      el('ol',{className:'vt-podio'},...l.map((m,i)=>el('li',{className:'vt-l'+(i+1)},foto(m,true),el('div',{},el('span',{className:'vt-n',textContent:(i+1)+'º'}),el('h2',{textContent:m[2]}),el('p',{textContent:m[3]}),i?null:el('strong',{textContent:tema('O próximo a ganhar vida','O escolhido dos assinantes')}))))));
  }
  mostra(topo(TITULO,'Carregando a votação…'));
  let dono=C.dono();addEventListener('wako-conta',()=>{if(dono!==C.dono()){dono=C.dono();abrir()}});abrir();
}
}
