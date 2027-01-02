// Aviso de renovação do Pix (conta/conta.js) e o caminho até o código, com navegador de verdade e servidor simulado.
// node testes/conta/renovar-navegador.mjs   (FOTOS=<pasta> guarda as telas)
import{createRequire}from'node:module';import http from'node:http';import fs from'node:fs';import path from'node:path';import assert from'node:assert/strict';
const{chromium}=createRequire(import.meta.url)('playwright'),RAIZ=path.resolve(import.meta.dirname,'../..'),DIA=864e5;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.mp4':'video/mp4','.mp3':'audio/mpeg'};
const srv=http.createServer((q,r)=>{let f=path.join(RAIZ,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);
const U='http://localhost:'+srv.address().port+'/',b=await chromium.launch(),erros=[],iso=d=>new Date(Date.now()+d*DIA).toISOString();
async function tela({dias,pix=true,guardado,w=390,h=844,locale='pt-BR',dolar=false}){
  const c=await b.newContext({viewport:{width:w,height:h},locale,serviceWorkers:'block',deviceScaleFactor:process.env.FOTOS?2:1}),p=await c.newPage(),idas=[];p.on('pageerror',e=>erros.push(e.message));
  await c.addInitScript(([s,g])=>{localStorage.setItem('wako-sessao',s);if(g&&!localStorage.getItem('wako-renovar'))localStorage.setItem('wako-renovar',g);window.WAKO_FALTAM=new Set()},[JSON.stringify({a:'x.'+Buffer.from('{"sub":"eu"}').toString('base64url')+'.x',r:'r',ate:Date.now()+36e5}),guardado&&JSON.stringify(guardado)]);
  await c.route('**/jogar/online/config.js',r=>r.fulfill({contentType:'text/javascript',body:`window.WAKO_ONLINE={url:location.origin,chave:'t',conta:true,google:'',email:true,assinar:location.origin+'/cobra',dolar:${dolar}}`}));
  await c.route('**/functions/v1/conta',r=>r.fulfill({json:{perfil:{apelido:'Torre',avatar:'agua-wN'},posicoes:{}}}));await c.route('**/auth/v1/**',r=>r.fulfill({json:{}}));
  await c.route('**/rest/v1/rpc/*',r=>r.fulfill({json:/meus_cenarios/.test(r.request().url())&&dias>0?[{cenario:'*',ate:iso(dias),prova:false}]:[]}));
  await c.route('**/cobra',r=>{const a=JSON.parse(r.request().postData()).acao;idas.push(a);r.fulfill({json:a==='pix'?{pix:{id:'1',valor:9.9,codigo:'000201PIXDEMENTIRA',vence:iso(.04)}}:{valor:9.9,fundador:true,normal:14.9,ate:dias>0?iso(dias):null,cartao:null,desistir:null,renovar:pix&&dias<10&&dias>-7?{ate:iso(dias),valor:9.9,garante:iso(dias+7)}:null}})});
  return{p,idas,foto:n=>process.env.FOTOS&&p.screenshot({path:path.join(process.env.FOTOS,n+'.png')}),abrir:async u=>{await p.goto(U+u);await p.waitForTimeout(1500);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem rolagem para o lado')}};
}
try{
  for(const[n,o]of[['cel',{}],['pc',{w:1280,h:800}]])for(const[q,u]of[['jogo','jogar/'],['inicio','index.html']]){
    const a=await tela({dias:3,...o});await a.abrir(u);assert.match(await a.p.textContent('.wk-faixa'),/termina em 3 dias/);await a.foto(n+'-'+q);
    if(q!=='jogo')continue;
    await a.p.click('.wk-faixa .wk-b');await a.p.waitForSelector('.as-codigo');assert.equal(a.idas.filter(x=>x==='pix').length,1);assert.ok(!/renovar/.test(a.p.url()),'atualizar a página não pede outro');await a.p.waitForTimeout(600);await a.foto(n+'-pix');
    assert.equal(await a.p.locator('.wk-faixa').count(),0);
    await a.abrir(u);await a.p.click('.wk-faixa .wk-x');await a.abrir(u);assert.equal(await a.p.locator('.wk-faixa').count(),0,'fechou: só volta amanhã');
  }
  for(const[dias,re]of[[.0001,/termina hoje/],[1,/termina amanhã/]]){const a=await tela({dias});await a.abrir('ranking/');assert.match(await a.p.textContent('.wk-faixa'),re)}
  const v=await tela({dias:-2,guardado:{dono:'eu',ate:iso(-2)},w:1280});await v.abrir('jogar/');assert.match(await v.p.textContent('.wk-faixa'),/terminou\. Renove em até 5 dias para manter seu preço/);await v.foto('pc-venceu');
  // quem não deve ver: longe do fim, cartão ou cortesia, outra conta no aparelho, mais de 7 dias depois
  for(const[o,idas]of[[{dias:20},0],[{dias:3,pix:false},1],[{dias:-2,guardado:{dono:'outra',ate:iso(-2)}},0],[{dias:-9,guardado:{dono:'eu',ate:iso(-9)}},0],[{dias:-2},0]]){const a=await tela(o);await a.abrir('jogar/');assert.equal(await a.p.locator('.wk-faixa').count(),0,JSON.stringify(o));assert.equal(a.idas.length,idas,JSON.stringify(o))}
  const e=await tela({dias:3,locale:'en-US',dolar:true,w:1280});await e.abrir('jogar/');assert.match(await e.p.textContent('.wk-faixa'),/Your subscription ends in 3 days\. Your remaining days are added\.Renew with Pix/);
  await e.p.click('.wk-faixa .wk-b');await e.p.waitForSelector('.as-codigo');
  assert.deepEqual(erros,[]);console.log('ok');
}finally{await b.close();srv.close()}
