// Cenários que não são de todos (assinatura ou prêmio). Os vídeos deles NÃO ficam neste repositório, que é público:
// moram em um repositório privado, e o servidor de cenários só entrega a quem tem acesso (tabela "acessos" do Supabase).
// Desligado enquanto jogar/online/config.js não tiver "cenarios" com o endereço do servidor.
{
const CFG=window.WAKO_ONLINE||{},LISTA=window.WAKO_PREMIO||[],URLB=CFG.cenarios||'',GUARDA='wako-premio-1',CH='wako-acessos';
// só os vídeos são protegidos: a foto do tabuleiro e as peças já aparecem no "Em breve"
const RE=/(?:^|\/)boards\/([a-z]+)\/(.+\.(?:mp4|webm))$/;
let meus=[];
const vale=a=>!a.ate||Date.parse(a.ate)>Date.now();
const tem=k=>LISTA.includes(k)&&meus.some(a=>(a.cenario===k||a.cenario==='*')&&vale(a));
const guardar=()=>{try{meus.length?localStorage.setItem(CH,JSON.stringify(meus)):localStorage.removeItem(CH)}catch(e){}};
async function conferir(){
  const C=window.WakoConta;if(!URLB||!C||!C.ativo)return;
  if(!C.logado){meus=[];guardar();caches.delete(GUARDA).catch(()=>{})}
  else try{
    meus=await C.meusCenarios();guardar();
    if(!meus.length)caches.delete(GUARDA).catch(()=>{});
  }catch(e){try{meus=JSON.parse(localStorage.getItem(CH)||'[]')}catch(_){meus=[]}} // sem internet: vale o que já se sabia, até vencer
  if(window.WK&&WK.premio)WK.premio(LISTA.filter(tem));
}
// troca o fetch só para os vídeos dos cenários protegidos; o resto segue igual
async function pega(src){
  const m=RE.exec(src);if(!URLB||!m||!LISTA.includes(m[1]))return fetch(src);
  if(!tem(m[1]))return new Response(null,{status:403});
  const nome=m[1]+'/'+m[2],chave='/premio/'+nome;let c=null;
  try{c=await caches.open(GUARDA);const g=await c.match(chave);if(g)return g}catch(e){}
  const token=await window.WakoConta.token();
  // POST com texto simples: o navegador não precisa fazer um pedido de permissão antes de cada arquivo
  const r=await fetch(URLB,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({arquivo:nome,token})});
  if(r.ok&&c)c.put(chave,r.clone()).catch(()=>{});
  return r;
}
window.WakoPremio={pega,tem,conferir};
addEventListener('wako-conta',conferir);
addEventListener('DOMContentLoaded',conferir);
}
