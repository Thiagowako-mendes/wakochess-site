// Votação do próximo mundo. Só desenha a tela: quem confere a assinatura e o voto único é o banco (migration 20270101000000_votacao.sql).
// Desligada enquanto jogar/online/config.js não tiver "votacao:true". Nenhuma contagem de votos chega aqui, de propósito.
{
const CFG=window.WAKO_ONLINE||{},C=window.WakoConta,cx=document.getElementById('vt');
// mundo, no/na, nome, guardiões, texto: iguais aos da página inicial (o teste testes/conta/votacao.test.mjs confere)
const M=[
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
  const ERROS={rede:'Sem conexão com o servidor. Confira sua internet e tente de novo.',nao_assina:'Só quem assina pode votar, e sua assinatura não está ativa.',fechada:'Esta rodada acabou de fechar. Seu último voto continua valendo.',mundo:'Esse mundo não está nesta rodada. Escolha outro.'};
  const foto=(m,alt)=>el('img',{src:'../img/board-'+m[0]+'.webp',width:1280,height:720,alt:alt?'Tabuleiro '+m[2]:''});
  // cada pessoa vê os mundos em uma ordem, para o primeiro da lista não levar vantagem
  const ordem=M.map(m=>[Math.random(),m]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  let est=null,sel=null,vez=0,relogio=0;const calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const topo=(t,p)=>el('div',{className:'abre'},el('h1',{textContent:t}),el('p',{textContent:p}));
  const aviso=c=>c?el('p',{className:'wk-erro',role:'alert',textContent:ERROS[c]||ERROS.rede}):null;
  const mostra=(...f)=>cx.replaceChildren(...f.filter(Boolean));

  async function abrir(erro){
    const n=++vez;
    try{const e=await C.votacao();if(n!==vez)return;est=e;erro=typeof erro==='string'?erro:'';
      if(!e)mostra(topo('Qual mundo ganha vida primeiro?','A votação ainda não abriu.'));
      else if(!e.aberta)fim(erro);else if(e.meu)votou(erro);else escolher(erro)}
    catch(x){if(n===vez)mostra(topo('Qual mundo ganha vida primeiro?','Não deu para carregar a votação.'),aviso('rede'),el('p',{},botao('Tentar de novo',abrir)))}
  }
  function escolher(erro){
    const lista=ordem.filter(m=>est.opcoes.includes(m[0])),pode=est.assina;if(!lista.some(m=>m[0]===sel))sel=est.meu||lista[0][0];
    const fotos=el('div',{className:'vt-fotos'}),txt=el('div',{className:'vt-txt'+(pode?' vt-votando':'')}),palco=el('div',{className:'vt-palco'},el('div',{className:'vt-vitrine'},fotos),txt);
    const grade=el('div',{className:'vt-mundos',role:'group','aria-label':'Mundos na disputa'},...lista.map(m=>el('button',{type:'button','data-k':m[0],onclick:()=>{para();ir(m[0]);palco.scrollIntoView({block:'nearest',behavior:calmo?'auto':'smooth'})}},foto(m),el('span',{textContent:m[2]}))));
    // vitrine: passa pelos mundos sozinha até a pessoa escolher um. Quem já votou, ou pediu menos movimento no aparelho, começa parado
    let anda=!calmo&&!est.meu&&!erro&&lista.length>1,espera=false,mudou=0;
    const ir=k=>{if(k===sel)return;sel=k;pinta()},passo=d=>ir(lista[(lista.findIndex(m=>m[0]===sel)+d+lista.length)%lista.length][0]);
    const toca=el('button',{type:'button',className:'vt-toca',onclick:()=>{anda=!anda;espera=false;estado()}});
    const estado=()=>{toca.textContent=(anda?'❚❚':'▶')+'\uFE0E';toca.setAttribute('aria-label',C.T(anda?'Parar de passar os mundos':'Passar os mundos sozinho'));txt.setAttribute('aria-live',anda?'off':'polite')};
    const para=()=>{if(anda){anda=false;estado()}};
    clearInterval(relogio);relogio=setInterval(()=>{if(!palco.isConnected)return clearInterval(relogio);if(anda&&!espera&&!document.hidden&&!document.querySelector('dialog[open]')){mudou=Date.now();passo(1)}},4000);
    // com o mouse ou o teclado no texto e no botão, espera: o mundo não pode trocar na hora do clique
    txt.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')espera=true});txt.addEventListener('pointerleave',()=>{espera=false});txt.addEventListener('focusin',para);txt.addEventListener('pointerdown',para);
    if(lista.length>1)palco.firstChild.append(el('div',{className:'vt-setas'},el('button',{type:'button','aria-label':'Mundo anterior',textContent:'←',onclick:()=>{para();passo(-1)}}),toca,el('button',{type:'button','aria-label':'Próximo mundo',textContent:'→',onclick:()=>{para();passo(1)}})));
    const pinta=c=>{
      const m=M.find(x=>x[0]===sel),nova=foto(m,true),velhas=[...fotos.children];fotos.append(nova);
      if(velhas.length&&!calmo){nova.classList.add('vt-entra');setTimeout(()=>velhas.forEach(f=>f.remove()),700)}else velhas.forEach(f=>f.remove());
      const acao=pode?botao(est.meu===sel?'Manter meu voto':'Votar '+m[1]+' '+m[2],votar,'vt-acao'):CFG.assinar?el('a',{className:'wk-b vt-acao',href:'../assinar/index.html',textContent:'Assine para votar'}):null;
      txt.replaceChildren(...[el('h2',{textContent:m[2]}),el('p',{className:'vt-gd',textContent:m[3]}),el('p',{className:'vt-hist',textContent:m[4]}),acao,
        pode?el('p',{className:'vt-obs',textContent:'Dá para trocar o voto até a rodada fechar.'}):C.logado?null:el('button',{type:'button',className:'vt-link',textContent:'Já assina? Entre na sua conta.',onclick:()=>C.abrir(abrir)}),aviso(c)].filter(Boolean));
      for(const b of grade.children)b.setAttribute('aria-pressed',String(b.dataset.k===sel));
    };
    estado();
    async function votar(e){
      // a vitrine acabou de trocar de mundo debaixo do dedo: só para, sem votar no mundo errado
      if(Date.now()-mudou<700)return para();
      const b=e.currentTarget;if(est.meu===sel)return votou();b.disabled=true;
      // enquanto o voto vai, não dá para mudar de mundo: a confirmação tem de ser do que foi enviado
      grade.inert=palco.firstChild.inert=true;const n=++vez;
      try{const r=await C.votacao(est.rodada,sel);if(n!==vez)return;if(r.erro==='nao_assina'||r.erro==='fechada')return abrir(r.erro);if(r.erro)throw r.erro;est=r;votou();scrollTo(0,0)}
      catch(x){if(n===vez){grade.inert=palco.firstChild.inert=false;pinta(typeof x==='string'?x:'rede')}}
    }
    mostra(topo('Qual mundo ganha vida primeiro?',pode?'Estes mundos já estão desenhados e esperam a animação. O mais votado é o próximo. Toque em um para ver de perto.':'Aqui, quem assina escolhe o próximo mundo. Estes já estão desenhados e esperam a animação.'),palco,grade);pinta(erro);
  }
  function votou(erro){
    const m=M.find(x=>x[0]===est.meu);
    mostra(el('div',{className:'vt-palco'},foto(m,true),el('div',{},el('h1',{textContent:'Você votou '+m[1]+' '+m[2]}),el('p',{textContent:'Seu voto está guardado. Quando a rodada fechar, você vê aqui os três mundos mais pedidos.'}),est.assina?botao('Trocar meu voto',()=>{sel=est.meu;escolher();scrollTo(0,0)},'claro'):null,aviso(erro))));
  }
  function fim(erro){
    const l=est.mais_pedidos.map(k=>M.find(m=>m[0]===k)).filter(Boolean),p=l[0];
    mostra(topo(l.length===3?'Os três mundos mais pedidos':'Os mundos mais pedidos','Os assinantes escolheram. '+(p[1]==='na'?'A ':'O ')+p[2]+' é o próximo a ganhar animação, e os outros mundos voltam na próxima rodada.'),aviso(erro),
      el('ol',{className:'vt-podio'},...l.map((m,i)=>el('li',{className:'vt-l'+(i+1)},foto(m,true),el('div',{},el('span',{className:'vt-n',textContent:(i+1)+'º'}),el('h2',{textContent:m[2]}),el('p',{textContent:m[3]}),i?null:el('strong',{textContent:'O próximo a ganhar vida'}))))));
  }
  mostra(topo('Qual mundo ganha vida primeiro?','Carregando a votação…'));
  let dono=C.dono();addEventListener('wako-conta',()=>{if(dono!==C.dono()){dono=C.dono();abrir()}});abrir();
}
}
