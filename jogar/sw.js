// Wako Chess: guarda o jogo para abrir sem internet depois da primeira visita.
const C='wako-chess-v87';
// OFF: arquivos que a pessoa baixou para jogar sem internet (familia.js usa o mesmo nome)
const OFF='wako-offline-1';
// MOTOR: Stockfish da análise (7 MB). Fica num cache próprio para não baixar de novo a cada versão do jogo
const MOTOR='wako-motor-18.0.8';
// pega sempre do servidor: sem isso o navegador podia guardar aqui uma página velha que ele ainda tinha
const novos=l=>l.map(u=>new Request(u,{cache:'reload'}));
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(novos(['./','manifest.webmanifest','icons/icon-192.png','../idioma/idioma.js','../idioma/en.js']))))});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const velhos=(await caches.keys()).filter(n=>n!==C&&n!==OFF&&n!==MOTOR&&!n.startsWith('wako-premio'));await Promise.all(velhos.map(n=>caches.delete(n)));
  await(await caches.open(C)).addAll(novos(['premio.js','sons.js','sons/mapa.js','sons/choques.js','extras.js','familia.js','conquistas.js','conquistas.css','analise/analise.js','analise/treinador.js','analise/analise.css','../liberados.js','../plano.js']));
  // v41: peças novas do Egito. Quem baixou o cenário para jogar sem internet recebe as novas no lugar das antigas
  if(velhos.some(n=>+n.replace('wako-chess-v','')<41)&&await caches.has(OFF)){const o=await caches.open(OFF);
    await Promise.all((await o.keys()).filter(r=>/\/boards\/egito\/(coroadas\/)?[wb][A-Z]\.webp$/.test(r.url)).map(r=>fetch(r.url,{cache:'reload'}).then(n=>n.ok&&o.put(r.url,n)).catch(()=>{})))}
  await self.clients.claim();
  // havia uma versão antiga: a aba aberta recarrega sozinha, uma vez, já com a nova
  if(velhos.some(n=>n.startsWith('wako-chess-')))for(const w of await self.clients.matchAll({type:'window'}))w.navigate(w.url).catch(()=>{});
})()));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
  // download para jogar sem internet: familia.js guarda sozinho, não duplicar aqui
  if(r.cache==='reload'&&r.mode!=='navigate'){e.stopImmediatePropagation();return}
  // vídeos são pedidos aos pedaços: se o arquivo inteiro está guardado, devolve o pedaço
  if(r.headers.has('range')){e.stopImmediatePropagation();e.respondWith(pedaco(r));return}
  // lutas no tabuleiro: só ficam guardadas para quem escolheu baixar o cenário
  if(u.pathname.includes('/tabuleiro/')){e.stopImmediatePropagation();e.respondWith(caches.match(r.url).then(g=>g||fetch(r)));return}
  if(u.pathname.includes('/analise/stockfish/')){e.stopImmediatePropagation();e.respondWith(caches.open(MOTOR).then(async c=>{const g=await c.match(u.pathname);if(g)return g;const res=await fetch(r);if(res.ok)c.put(u.pathname,res.clone()).catch(()=>{});return res}));return}
  // página e código vêm da rede primeiro, para as novidades chegarem na hora; sem internet, valem os guardados
  if(r.mode==='navigate'||/\.(html|js|css)$/.test(u.pathname)){e.stopImmediatePropagation();e.respondWith(redePrimeiro(r))}
});
// a hospedagem encurta /jogar/index.html para /jogar/, e o navegador recusa resposta com desvio em navegação: refaz a resposta sem a marca
const limpa=res=>res.redirected?new Response(res.body,{status:res.status,statusText:res.statusText,headers:res.headers}):res;
async function redePrimeiro(r){
  const c=await caches.open(C),g=await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'?await c.match('./'):undefined);
  const rede=fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(limpa).then(res=>{if(res.ok)c.put(r,res.clone()).catch(()=>{});return res});
  if(!g)return rede;
  return Promise.race([rede.catch(()=>g),new Promise(ok=>setTimeout(ok,4000,g))]);
}
async function pedaco(r){
  const m=/bytes=(\d+)-(\d*)/.exec(r.headers.get('range'));let g=await caches.match(r.url);if(!g||g.status!==200||!m)g=await fetch(r);
  if(g.status!==200||!m)return g; // 206: o servidor já mandou o pedaço
  const b=await g.blob(),i=+m[1],f=m[2]?Math.min(+m[2],b.size-1):b.size-1;
  return new Response(b.slice(i,f+1),{status:206,headers:{'Content-Type':g.headers.get('Content-Type')||'video/mp4','Content-Range':'bytes '+i+'-'+f+'/'+b.size,'Content-Length':String(f-i+1),'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  // a lista de cenários liberados e os limites do plano vêm sempre da rede primeiro, para liberar sem esperar o cache
  if(/\/(liberados|plano)\.js$/.test(e.request.url)){e.respondWith(fetch(e.request).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{});return res}).catch(()=>caches.match(e.request)));return}
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{});return res})))});
