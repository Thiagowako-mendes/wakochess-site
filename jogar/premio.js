// Cenários que não são de todos (assinatura ou prêmio). Os vídeos deles NÃO ficam neste repositório, que é público:
// moram em um repositório privado, e o servidor de cenários só entrega a quem tem acesso (tabela "acessos" do Supabase).
// Quem joga grátis tem 1 partida em cada cenário novo, com a conta aberta (a "prova").
// Desligado enquanto jogar/online/config.js não tiver "cenarios" com o endereço do servidor.
{
const CFG=window.WAKO_ONLINE||{},LISTA=window.WAKO_PREMIO||[],URLB=CFG.cenarios||'',GUARDA='wako-premio-1',CH='wako-acessos';
// só os vídeos são protegidos: a foto do tabuleiro e as peças já aparecem no "Em breve"
const RE=/(?:^|\/)boards\/([a-z]+)\/(.+\.(?:mp4|webm))$/;
let meus=[],acabou=null;
const vale=a=>!a.ate||Date.parse(a.ate)>Date.now();
const linha=k=>meus.filter(a=>a.cenario===k||a.cenario==='*');
const tem=k=>LISTA.includes(k)&&linha(k).some(vale);
const naProva=k=>tem(k)&&linha(k).filter(vale).every(a=>a.prova);
const usada=k=>meus.some(a=>a.cenario===k&&a.prova&&!vale(a));
const vencer=k=>{for(const a of meus)if(a.cenario===k&&a.prova&&vale(a))a.ate=new Date(Date.now()-1).toISOString()};
const guardar=()=>{try{meus.length?localStorage.setItem(CH,JSON.stringify(meus)):localStorage.removeItem(CH)}catch(e){}};
const limpar=()=>{if(!acabou&&!meus.some(vale))caches.delete(GUARDA).catch(()=>{})};
function aplicar(){if(window.WK&&WK.premio)WK.premio(LISTA.filter(tem),Object.fromEntries(LISTA.map(k=>[k,usada(k)?'Assinantes':'1 partida grátis'])))}
async function conferir(){
  const C=window.WakoConta;if(!URLB||!C||!C.ativo)return;
  if(!C.logado){meus=[];guardar()}
  else try{meus=await C.meusCenarios();guardar()}
  catch(e){try{meus=JSON.parse(localStorage.getItem(CH)||'[]')}catch(_){meus=[]}} // sem internet: vale o que já se sabia, até vencer
  if(acabou)vencer(acabou); // o aviso de fim pode ainda não ter chegado ao servidor
  limpar();aplicar();
}
// troca o fetch só para os vídeos dos cenários protegidos; o resto segue igual
async function pega(src){
  const m=RE.exec(src);if(!URLB||!m||!LISTA.includes(m[1]))return fetch(src);
  // as lutas mais nítidas ficam em pasta separada, para valer primeiro só no site de testes (config: nitidas)
  const nome=m[1]+'/'+(CFG.nitidas?m[2].replace(/^tabuleiro\//,'tabuleiro-nitido/'):m[2]),chave='/premio/'+nome;let c=null;
  if(!tem(m[1])&&acabou!==m[1])return new Response(null,{status:403});
  try{c=await caches.open(GUARDA);const g=await c.match(chave);if(g)return g}catch(e){}
  if(!tem(m[1]))return new Response(null,{status:403});
  const token=await window.WakoConta.token();
  // POST com texto simples: o navegador não precisa fazer um pedido de permissão antes de cada arquivo
  const r=await fetch(URLB,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({arquivo:nome,token})});
  if(r.ok&&c)c.put(chave,r.clone()).catch(()=>{});
  return r;
}

/* ---------- a partida de prova ---------- */
let dlg=null;
function oferta(k){
  const C=window.WakoConta,{el,botao}=C,nome=document.querySelector('#thSeg [data-v="'+k+'"]>span').textContent;
  if(!dlg){dlg=el('dialog',{className:'wk-conta','aria-labelledby':'prT'});document.body.append(dlg);dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()})}
  const gasta=usada(k),erro=el('p',{className:'wk-erro',role:'alert',hidden:true}),ac=el('div',{className:'wk-acoes'});
  const assinar=CFG.assinar?el('a',{className:'wk-b'+(gasta?'':' claro'),href:C.RAIZ+'assinar/',textContent:'Assinar'}):null;
  if(gasta)ac.append(...[assinar,botao('Agora não',()=>dlg.close(),'claro')].filter(Boolean));
  else if(!C.logado)ac.append(botao('Entrar ou criar conta grátis',()=>{dlg.close();C.abrir(()=>conferir().then(()=>tem(k)?WK.abrirCenario(k):oferta(k)))}));
  else{const b=botao('Começar minha partida',async()=>{
      b.disabled=true;erro.hidden=true;
      try{
        const ate=await C.provar('comecar',k);
        await conferir();
        if(!ate||!tem(k))return oferta(k);
        dlg.close();await WK.abrirCenario(k);
      }catch(e){erro.textContent=C.T('Não deu para começar agora. Confira a internet e tente de novo.');erro.hidden=false;b.disabled=false}});
    ac.append(...[b,assinar].filter(Boolean))}
  dlg.replaceChildren(...[el('button',{type:'button',className:'wk-x','aria-label':C.T('Fechar'),textContent:'✕',onclick:()=>dlg.close()}),el('h2',{id:'prT',textContent:nome}),
    el('p',{className:'wk-lead',textContent:gasta?'Você já jogou sua partida grátis neste cenário. Quem assina joga nele quantas vezes quiser.':'Cenário novo! Com a conta grátis, você joga 1 partida nele. Quem assina joga quantas vezes quiser.'}),
    !gasta&&WK.hist.length&&!WK.over?el('p',{className:'wk-mini',textContent:'A partida que está no tabuleiro será encerrada.'}):null,erro,ac].filter(Boolean));
  if(!dlg.open)dlg.showModal();
}
function terminou(){ // fim da partida: a prova acaba, mas o tabuleiro fica até a pessoa começar outra
  const k=WK.S.board;if(!LISTA.includes(k)||!naProva(k))return;
  acabou=k;vencer(k);guardar();encerrar(k);
  const p=document.getElementById('provaFim');p.textContent=window.WakoConta.T('Essa foi sua partida grátis neste cenário. Quem assina joga nele quantas vezes quiser.');p.hidden=false;
}
async function encerrar(k){for(let i=0;i<4;i++)try{return await window.WakoConta.provar('encerrar',k)}catch(e){await new Promise(s=>setTimeout(s,3000*(i+1)))}}

window.WakoPremio={pega,tem,conferir};
addEventListener('wako-conta',conferir);
addEventListener('wako-assinante',conferir);
addEventListener('DOMContentLoaded',()=>{
  if(!URLB||!window.WK||!window.WakoConta||!WakoConta.ativo)return;
  document.getElementById('thSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&LISTA.includes(b.dataset.v)&&!tem(b.dataset.v)&&b.classList.contains('lock')){e.stopImmediatePropagation();oferta(b.dataset.v)}},true);
  const novo=WK.onNew,fim=WK.onEnd,lance=WK.onMove;let antes=0;
  WK.onEnd=()=>{if(fim)fim();terminou()};
  // desistir no meio (10 lances de cada lado) e começar outra também gasta a prova; antes disso, foi só um recomeço
  WK.onMove=()=>{if(lance)lance();antes=WK.hist.length};
  WK.onNew=()=>{if(antes>=20)terminou();antes=0;document.getElementById('provaFim').hidden=true;if(novo)novo();if(acabou){acabou=null;limpar();aplicar()}};
  aplicar();conferir();
});
}
