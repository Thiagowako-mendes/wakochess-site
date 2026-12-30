// Votação do próximo mundo com navegadores de verdade e o banco local.
// PGRST=<postgrest> node testes/conta/votacao-navegador.mjs   (FOTOS=<pasta> guarda as telas)
import{createRequire}from'node:module';import http from'node:http';import fs from'node:fs';import path from'node:path';import assert from'node:assert/strict';import{randomUUID}from'node:crypto';import{subirBanco}from'./banco-local.mjs';
const{chromium}=createRequire(import.meta.url)('playwright'),RAIZ=path.resolve(import.meta.dirname,'../..'),B=await subirBanco(28800);
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'};
const srv=http.createServer((q,r)=>{let f=path.join(RAIZ,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);
const U='http://localhost:'+srv.address().port+'/',b=await chromium.launch(),erros=[],respostas=[];let semRede=false;
const pessoa=(assina=true)=>{const id=randomUUID();B.sql(`insert into auth.users(id) values('${id}')`);if(assina)B.sql(`insert into public.acessos(user_id,cenario,ate,origem) values('${id}','*',now()+interval '1 day','assinatura')`);return id};
async function tela(id,{w=1280,h=860,...op}={}){
  const c=await b.newContext({viewport:{width:w,height:h},locale:'pt-BR',serviceWorkers:'block',deviceScaleFactor:process.env.FOTOS?2:1,...op}),p=await c.newPage();p.on('pageerror',e=>erros.push(e.message));
  if(id)await c.addInitScript(s=>localStorage.setItem('wako-sessao',s),JSON.stringify({a:'x.'+Buffer.from(JSON.stringify({sub:id})).toString('base64url')+'.x',r:'r',ate:Date.now()+36e5}));
  await p.route('**/jogar/online/config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.WAKO_ONLINE={url:location.origin,chave:'t',conta:true,google:'',email:true,assinar:location.origin+'/x',votacao:true}"}));
  await p.route('**/functions/v1/conta',r=>r.fulfill({json:{perfil:{apelido:'Jogador7',avatar:'agua-wN'},posicoes:{}}}));await p.route('**/auth/v1/**',r=>r.fulfill({json:{}}));
  await p.route('**/rest/v1/rpc/*',async r=>{if(semRede)return r.abort();const f=r.request().url().split('/').at(-1).split('?')[0];if(!/^vota/.test(f))return r.fulfill({json:[]});
    const d=JSON.parse(r.request().postData()),a=r.request().headers().authorization,quem=a&&JSON.parse(Buffer.from(a.split('.')[1],'base64url')).sub;
    const t=B.sql(`${quem?`set request.uid='${quem}';set role authenticated`:'set role anon'};select public.${f}(${f==='votar'?`${+d.rodada},'${d.mundo}'`:''})`);respostas.push(t);await r.fulfill({contentType:'application/json',body:t||'null'})});
  const foto=async n=>process.env.FOTOS&&p.screenshot({path:path.join(process.env.FOTOS,n+'.png'),fullPage:w>600||/podio|site/.test(n)});
  const abrir=async(u='votar/index.html')=>{await p.goto(U+u);await p.waitForTimeout(600);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem rolagem para o lado')};
  return{p,foto,abrir,h:()=>p.locator('#vt h2').first().innerText(),t:()=>p.locator('#vt').innerText()};
}
const votos=()=>B.sql('select mundo,votos from public.placar_da_votacao() where votos>0');
try{
  const eu=pessoa(),a=await tela(eu);await a.abrir();assert.match(await a.t(),/ainda não abriu/);
  B.sql('select public.abrir_votacao()');await a.abrir();assert.equal(await a.p.locator('.vt-mundos button').count(),12);await a.foto('pc-votar');
  // passa sozinho, a cada 4 segundos, e a grade acompanha
  const x=await a.h();await a.p.waitForTimeout(4100);const y=await a.h();assert.notEqual(x,y);assert.equal(await a.p.locator('.vt-mundos [aria-pressed=true]').innerText(),y);await a.p.waitForTimeout(700);assert.equal(await a.p.locator('.vt-fotos img').count(),1);
  // com o mouse no botão, espera; fora, volta a andar; tocou em um mundo, para de vez
  await a.p.hover('.vt-acao');const z=await a.h();await a.p.waitForTimeout(4600);assert.equal(await a.h(),z,'esperou o mouse');await a.p.mouse.move(5,5);await a.p.waitForTimeout(4200);assert.notEqual(await a.h(),z);
  await a.p.click('.vt-mundos [data-k=gelo]');await a.p.waitForTimeout(4600);assert.equal(await a.h(),'Gelo');
  await a.p.click('[aria-label="Próximo mundo"]');assert.notEqual(await a.h(),'Gelo');await a.p.click('[aria-label="Mundo anterior"]');assert.equal(await a.h(),'Gelo');
  // sem internet não perde a escolha; depois vota
  semRede=true;await a.p.click('.vt-acao');await a.p.waitForTimeout(300);assert.match(await a.t(),/Sem conexão/);semRede=false;assert.equal(await a.h(),'Gelo');
  await a.p.getByText('Votar no Gelo').click();await a.p.getByText('Você votou no Gelo').waitFor();assert.equal(votos(),'gelo|1');await a.foto('pc-votou');
  // recarregar mantém; trocar substitui, e a mesma conta em outro aparelho não soma
  await a.abrir();assert.match(await a.t(),/Você votou no Gelo/);const a2=await tela(eu,{w:390,h:844});await a2.abrir();await a2.p.getByText('Trocar meu voto').click();assert.match(await a2.t(),/Manter meu voto/);await a2.p.waitForTimeout(4300);assert.equal(await a2.h(),'Gelo','quem já votou começa parado');
  await a2.p.click('.vt-mundos [data-k=floresta]');await a2.p.waitForTimeout(700);await a2.foto('cel-votar');await a2.p.getByText('Votar na Floresta').click();await a2.p.getByText('Você votou na Floresta').waitFor();assert.equal(votos(),'floresta|1');await a2.foto('cel-votou');
  // votos ao mesmo tempo, da mesma conta: continua um só
  await Promise.all(Array.from({length:8},(_,i)=>a.p.evaluate(k=>WakoConta.votacao(1,k),['gelo','ceu'][i%2])));assert.equal(B.sql(`select count(*) from public.votos where user_id='${eu}'`),'1');await a.p.evaluate(()=>WakoConta.votacao(1,'gelo'));
  // toque bem na hora da troca não vota no mundo errado
  const n=pessoa(),c=await tela(n,{w:390,h:844});await c.abrir();await c.p.evaluate(()=>new Promise(ok=>{const t=document.querySelector('.vt-txt');new MutationObserver((l,o)=>{o.disconnect();t.querySelector('.vt-acao').click();ok()}).observe(t,{childList:true})}));await c.p.waitForTimeout(300);assert.equal(B.sql(`select count(*) from public.votos where user_id='${n}'`),'0');
  // quem não assina, com e sem conta
  const v=await tela(null);await v.abrir();assert.match(await v.t(),/Assine para votar/);assert.match(await v.t(),/Já assina/);await v.foto('pc-visita');const g=await tela(pessoa(false),{w:360,h:740});await g.abrir();assert.match(await g.t(),/Assine para votar/);assert.doesNotMatch(await g.t(),/Já assina|Votar n/);
  // assinatura venceu com a página aberta
  const q=pessoa(),e=await tela(q);await e.abrir();await e.p.click('.vt-mundos [data-k=ceu]');B.sql(`update public.acessos set ate=now()-interval '1 day' where user_id='${q}'`);await e.p.click('.vt-acao');await e.p.getByText('Só quem assina').waitFor();
  // menos movimento: parado desde o começo
  const r=await tela(null,{reducedMotion:'reduce'});await r.abrir();const r1=await r.h();await r.p.waitForTimeout(4300);assert.equal(await r.h(),r1);
  // página inicial e inglês
  await v.abrir('index.html');assert.ok(await v.p.locator('#votar').isVisible());await v.p.locator('#votar').scrollIntoViewIfNeeded();await v.p.waitForTimeout(500);if(process.env.FOTOS)await v.p.locator('#votar').screenshot({path:process.env.FOTOS+'/site-chamada.png'});
  // fecha: pódio, sem números de voto
  for(const k of['gelo','gelo','japao','japao','fortaleza']){const id=pessoa();B.sql(`set request.uid='${id}';set role authenticated;select public.votar(1,'${k}')`)}
  assert.equal(B.sql('select public.encerrar_votacao()'),'{gelo,japao,fortaleza}');
  await c.p.click('.vt-mundos [data-k=ceu]');await c.p.waitForTimeout(750);await c.p.click('.vt-acao');await c.p.getByText('acabou de fechar').waitFor();
  await a.abrir();assert.match(await a.t(),/O próximo a ganhar vida/);assert.equal(await a.p.locator('.vt-podio li').count(),3);await a.foto('pc-podio');await a2.abrir();await a2.foto('cel-podio');
  const en=await tela(null,{locale:'en-US'});await en.p.addInitScript(()=>{window.WAKO_FALTAM=new Set()});await en.abrir();assert.match(await en.t(),/Ice is the next world/);B.sql('select public.abrir_votacao()');await en.abrir();await en.p.click('.vt-mundos [data-k=ceu]');assert.match(await en.t(),/Sky[\s\S]*Subscribe to vote/);assert.deepEqual(await en.p.evaluate(()=>[...WAKO_FALTAM].filter(t=>!/^(Wako|Chess|PT|EN|English|Português|Idioma \/ Language)$/.test(t))),[]);await en.foto('pc-en');
  assert.ok(respostas.every(t=>!/votos|total|count/.test(t)),'nenhuma contagem sai do servidor');assert.deepEqual(erros,[]);console.log('ok: votação no navegador');
}finally{await b.close();srv.close();B.fechar()}
