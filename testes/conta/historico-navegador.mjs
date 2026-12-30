// Histórico na conta com dois aparelhos (navegadores separados), o jogo de verdade e o banco local.
// PGRST=<postgrest> node testes/conta/historico-navegador.mjs   (FOTOS=<pasta> guarda as telas)
import{createRequire}from'node:module';import http from'node:http';import fs from'node:fs';import path from'node:path';import assert from'node:assert/strict';import{randomUUID}from'node:crypto';import{subirBanco}from'./banco-local.mjs';
const{chromium}=createRequire(import.meta.url)('playwright'),RAIZ=path.resolve(import.meta.dirname,'../..'),B=await subirBanco(28600);
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const srv=http.createServer((q,r)=>{let f=path.join(RAIZ,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);
const U='http://localhost:'+srv.address().port+'/',b=await chromium.launch(),erros=[];let semRede=false,idas=[];
const nova=()=>{const id=randomUUID();B.sql(`insert into auth.users(id) values('${id}')`);return id};
const assina=(id,t)=>B.sql(`insert into public.acessos(user_id,cenario,ate,origem) values('${id}','*',now()+interval '${t}','assinatura') on conflict(user_id,cenario,origem) do update set ate=excluded.ate`);
async function aparelho(id,partidas=[]){
  const c=await b.newContext({viewport:{width:390,height:844},locale:'pt-BR',serviceWorkers:'block'}),p=await c.newPage();p.on('pageerror',e=>erros.push(e.message));
  const sessao=id=>JSON.stringify({a:'x.'+Buffer.from(JSON.stringify({sub:id})).toString('base64url')+'.x',r:'r',ate:Date.now()+36e5});
  await c.addInitScript(([s,l])=>{if(localStorage.getItem('pronto'))return;localStorage.setItem('pronto','1');if(s)localStorage.setItem('wako-sessao',s);if(l.length)localStorage.setItem('wako-historico',JSON.stringify({l}))},[id&&sessao(id),partidas]);
  await p.route('**/jogar/online/config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.WAKO_ONLINE={url:location.origin,chave:'t',conta:true,google:'',email:true,assinar:location.origin+'/x'}"}));
  await p.route('**/functions/v1/conta',r=>r.fulfill({json:{perfil:{apelido:'Jogador7',avatar:'agua-wN'},posicoes:{}}}));await p.route('**/auth/v1/**',r=>r.fulfill({json:{}}));
  await p.route('**/rest/v1/rpc/*',async r=>{if(semRede)return r.abort();const f=r.request().url().split('/').at(-1),d=JSON.parse(r.request().postData()),quem=JSON.parse(Buffer.from(r.request().headers().authorization.split('.')[1],'base64url')).sub;idas.push(f);
    const q=f==='guardar_historico'?`select public.guardar_historico($j$${JSON.stringify(d.jogos)}$j$)`:`select coalesce(json_agg(h),'[]') from public.${f}(${f==='meu_historico'?d.antes??'null':''}) h`;
    await r.fulfill({json:JSON.parse(B.sql(`set request.uid='${quem}';set role authenticated;${q}`))})});
  const ap={p,abrir:async()=>{await p.goto(U+'jogar/index.html');await p.waitForFunction(()=>window.WK&&WK.pos&&window.WakoConta);await p.waitForTimeout(700)},
    aba:async()=>{await p.click('#tabSeg [data-v=historico]');await p.waitForTimeout(500)},lista:()=>p.locator('.hx button').count(),texto:()=>p.locator('#hxBox').innerText(),
    trocar:async id=>{await p.evaluate(s=>{s?localStorage.setItem('wako-sessao',s):localStorage.removeItem('wako-sessao');localStorage.removeItem('wako-acessos')},id&&sessao(id));await ap.abrir()},
    foto:async n=>process.env.FOTOS&&p.screenshot({path:path.join(process.env.FOTOS,n+'.png')})};
  await ap.abrir();return ap;
}
const naConta=id=>+B.sql(`select count(*) from public.historico where user_id='${id}'`),T0=Date.now()-864e5*400;
const antigas=(n,m={})=>Array.from({length:n},(_,i)=>({id:T0+i*1e4,mode:'ai',lvl:1,me:'w',board:'agua',u:'e2e4 e7e5 g1f3',res:{t:'mate',w:'w'},...m}));
try{
  const eu=nova();
  // grátis: nada sobe, e a lista mostra 5
  const a=await aparelho(eu,antigas(7));await a.aba();assert.equal(await a.lista(),5);assert.match(await a.texto(),/Mais 2 partidas guardadas/);assert.match(await a.texto(),/neste navegador/);assert.equal(naConta(eu),0);assert.ok(!idas.includes('guardar_historico'));
  // passou a assinar: as antigas entram na conta
  assina(eu,'5 days');await a.abrir();assert.equal(naConta(eu),7);
  // joga uma partida de verdade: sobe quando termina, não antes
  await a.p.evaluate(()=>{WakoJogo.definirModo('2p');WakoJogo.novo()});await a.p.waitForTimeout(600);
  for(const l of['f2f3','e7e5','g2g4','d8h4']){assert.ok(await a.p.evaluate(l=>WakoJogo.jogar(l),l));await a.p.waitForFunction(()=>!WakoJogo.ocupado);if(l==='g2g4')assert.equal(naConta(eu),7)}
  await a.p.waitForTimeout(1500);assert.equal(naConta(eu),8,'a partida terminada subiu');
  // outro aparelho, vazio: vê tudo e consegue rever
  const c=await aparelho(eu);await c.aba();assert.equal(await c.lista(),8);assert.match(await c.texto(),/aparecem em qualquer aparelho/);await c.p.locator('.hx button').first().click();await c.p.waitForTimeout(300);assert.match(await c.p.locator('body').innerText(),/Lance 4 de 4/);await c.foto('historico-outro-aparelho');
  // limpou o navegador do primeiro: volta tudo
  await a.p.evaluate(()=>localStorage.removeItem('wako-historico'));await a.abrir();await a.aba();assert.equal(await a.lista(),8);
  // sem internet: avisa, e o botão resolve
  semRede=true;await c.abrir();await c.aba();assert.match(await c.texto(),/Não deu para buscar/);semRede=false;await c.p.click('#hxBox [data-n=denovo]');await c.p.waitForTimeout(400);assert.equal(await c.lista(),8);
  // outra pessoa no mesmo aparelho: não vê as da conta anterior, e as da anterior não sobem para a dela
  const outra=nova();assina(outra,'5 days');await a.p.evaluate(()=>localStorage.removeItem('wako-historico'));await a.trocar(outra);await a.aba();assert.equal(await a.lista(),0);assert.equal(naConta(outra),0);
  await a.trocar(null);await a.aba();assert.equal(await a.lista(),0);
  // assinatura vencida: volta ao grátis, e nada foi apagado
  assina(eu,'-1 day');await c.abrir();await c.aba();assert.equal(await c.lista(),0);assert.equal(naConta(eu),8);
  // muitas partidas: 100 por vez, sem repetir nem pular
  const m=nova();assina(m,'5 days');B.sql(`insert into public.historico select '${m}',${T0}+g*1000,'{"mode":"ai","lvl":1,"me":"w","u":"e2e4 e7e5"}' from generate_series(1,250) g`);
  const d=await aparelho(m,antigas(3).map((g,i)=>({...g,id:T0+i*1000+50500})));await d.aba();assert.equal(await d.lista(),100);
  for(let i=0;i<3&&await d.p.getByText('Ver partidas mais antigas').count();i++){await d.p.getByText('Ver partidas mais antigas').click();await d.p.waitForTimeout(500)}
  const ids=await d.p.locator('.hx button').evaluateAll(l=>l.map(e=>+e.dataset.g));assert.equal(ids.length,253);assert.equal(new Set(ids).size,253);assert.deepEqual(ids,[...ids].sort((a,b)=>b-a));
  assert.deepEqual(erros,[]);console.log('ok: histórico na conta com dois aparelhos');
}finally{await b.close();srv.close();B.fechar()}
