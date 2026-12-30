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
  return{p,foto,abrir,h:()=>p.locator('.vt-txt h2').innerText(),t:()=>p.locator('#vt').innerText()};
}
const votos=()=>B.sql('select mundo,votos from public.placar_da_votacao() where votos>0');
try{
  const eu=pessoa(),a=await tela(eu);await a.abrir();assert.match(await a.t(),/ainda não abriu/);
  // cronômetro: antes de abrir, aberta (relógio do aparelho errado não engana), últimas 24 horas, encerrada e pódio na hora, sem recarregar
  B.sql('select public.abrir_votacao()');const k=await tela(pessoa(),{w:390,h:844});await k.p.addInitScript(()=>{const D=Date.now;Date.now=()=>D()-72e5});await k.abrir();assert.match(await k.t(),/A Sexta dos Mundos começa em/);
  const poe=(a,f,r)=>B.sql(`update public.votacoes set aberta_em=now()+interval '${a}',fecha_em=now()+interval '${f}',resultado_em=now()+interval '${r}'`),nums=()=>k.p.locator('.vt-nums').innerText().then(t=>t.match(/\d+/g).map(Number));
  poe('-1 day','3 days 2 hours 10 seconds','4 days');await k.abrir();assert.match(await k.t(),/A votação fecha em/);assert.deepEqual((await nums()).slice(0,3),[3,2,0]);assert.equal(await k.p.locator('.vt-reta').count(),0);const s1=await nums();await k.p.waitForTimeout(2100);assert.ok((await nums())[3]<s1[3],'anda');await k.foto('cel-crono');
  poe('-1 day','23 hours','2 days');await k.abrir();assert.equal(await k.p.locator('.vt-reta').count(),1);assert.equal((await nums()).length,3,'sem os dias');assert.match(await k.t(),/Resultado em segredo até/);await k.foto('cel-crono-fim');
  await k.p.click('.vt-mundos [data-k=ceu]');await k.p.waitForTimeout(750);await k.p.click('.vt-acao');await k.p.getByText('Você votou no Céu').waitFor();
  poe('-1 day','2 seconds','9 seconds');await k.abrir();await k.p.getByText('Votação encerrada').waitFor({timeout:9000});assert.match(await k.t(),/O pódio sai em/);await k.foto('cel-encerrada');await k.p.getByText('O próximo a ganhar vida').waitFor({timeout:15000});B.sql('truncate public.votacoes restart identity cascade');
  B.sql('select public.abrir_votacao(null,now())');await a.abrir();assert.equal(await a.p.locator('.vt-mundos button').count(),12);await a.foto('pc-votar');
  // passa sozinho, a cada 4 segundos, e a grade acompanha
  const x=await a.h();await a.p.waitForTimeout(4100);const y=await a.h();assert.notEqual(x,y);assert.equal(await a.p.locator('.vt-mundos [aria-pressed=true]').innerText(),y);await a.p.waitForTimeout(700);assert.equal(await a.p.locator('.vt-fotos img').count(),1);
  // com o mouse no botão, espera; fora, volta a andar; tocou em um mundo, para de vez
  await a.p.hover('.vt-acao');const z=await a.h();await a.p.waitForTimeout(4600);assert.equal(await a.h(),z,'esperou o mouse');await a.p.mouse.move(5,5);await a.p.waitForTimeout(4200);assert.notEqual(await a.h(),z);
  await a.p.click('.vt-mundos [data-k=gelo]');await a.p.waitForTimeout(4600);assert.equal(await a.h(),'Gelo');
  await a.p.click('[aria-label="Próximo"]');assert.notEqual(await a.h(),'Gelo');await a.p.click('[aria-label="Anterior"]');assert.equal(await a.h(),'Gelo');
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
  for(const k of['gelo','japao','japao','fortaleza']){const id=pessoa();B.sql(`set request.uid='${id}';set role authenticated;select public.votar(1,'${k}')`)}
  // pódio ao vivo: ordem sem números, aviso de quem está fora, convite com imagem e link que cai no mundo
  {const u=await tela(pessoa(),{w:390,h:844});await u.abrir();assert.match(await u.t(),/O pódio agora/);assert.equal(await u.p.locator('.vt-vivo li').count(),3);await u.p.click('.vt-mundos [data-k=esgoto]');await u.p.waitForTimeout(750);await u.p.click('.vt-acao');await u.p.getByText('fora do pódio').waitFor();await u.foto('cel-vivo');
  await u.p.getByText('Chamar para votar no Reino do Esgoto').click();await u.p.locator('.wk-quadro canvas').waitFor();await u.foto('cel-chama');if(process.env.FOTOS)fs.writeFileSync(process.env.FOTOS+'/cartaz.png',Buffer.from((await u.p.evaluate(()=>document.querySelector('.wk-quadro canvas').toDataURL())).split(',')[1],'base64'));await u.p.click('.wk-x');
  const w=await tela(null);await w.abrir('votar/?mundo=esgoto');assert.equal(await w.h(),'Reino do Esgoto');await w.p.waitForTimeout(4300);assert.equal(await w.h(),'Reino do Esgoto');await w.foto('pc-vivo');B.sql("delete from public.votos where mundo='esgoto'")}
  // empate em primeiro: mais um dia, só entre os dois
  assert.match(B.sql('select public.encerrar_votacao()'),/empate/);await a.abrir();assert.match(await a.t(),/Você votou no Gelo[\s\S]*valendo no desempate[\s\S]*O desempate fecha em[\s\S]*\d\d\/\d\d, às \d\d:\d\d, no seu/);await a.foto('pc-desempate-votou');
  const d=await tela(pessoa());await d.abrir();assert.match(await d.t(),/Deu empate/);assert.equal(await d.p.locator('.vt-mundos button').count(),2);await d.foto('pc-desempate');
  const di=await tela(null,{locale:'en-US',w:390,h:844});await di.p.addInitScript(()=>{window.WAKO_FALTAM=new Set()});await di.abrir();assert.match(await di.t(),/It's a tie[\s\S]*closes in[\s\S]*\d\d\/\d\d at/);assert.deepEqual(await di.p.evaluate(()=>[...WAKO_FALTAM].filter(t=>/empat|voto/i.test(t))),[]);await di.foto('cel-desempate-en');
  await d.p.click('.vt-mundos [data-k=gelo]');await d.p.waitForTimeout(750);await d.p.click('.vt-acao');await d.p.getByText('Você votou no Gelo').waitFor();
  B.sql("update public.votacoes set fecha_em=now(),resultado_em=now() where fechada_em is null");
  await c.p.click('.vt-mundos [data-k=ceu]');await c.p.waitForTimeout(750);await c.p.click('.vt-acao');await c.p.getByText('acabou de fechar').waitFor();
  await a.abrir();assert.match(await a.t(),/O próximo a ganhar vida/);assert.equal(await a.p.locator('.vt-podio li').count(),3);await a.foto('pc-podio');await a2.abrir();await a2.foto('cel-podio');
  const en=await tela(null,{locale:'en-US'});await en.p.addInitScript(()=>{window.WAKO_FALTAM=new Set()});await en.abrir();assert.match(await en.t(),/Ice is the next world/);assert.match(await en.p.title(),/Battle of the Worlds/);B.sql('select public.abrir_votacao(null,now())');await en.abrir();await en.p.click('.vt-mundos [data-k=ceu]');assert.match(await en.t(),/Sky[\s\S]*Subscribe to vote/);assert.deepEqual(await en.p.evaluate(()=>[...WAKO_FALTAM].filter(t=>!/^(Wako|Chess|PT|EN|English|Português|Idioma \/ Language)$/.test(t))),[]);await en.foto('pc-en');
  // outro tema: pergunta, textos e imagens vêm da rodada
  B.sql(`update public.votacoes set fecha_em=now(),resultado_em=now() where fechada_em is null;select public.apurar_votacao();select public.abrir_votacao(null,now(),'Qual peça especial vem primeiro?','{"torre":{"nome":"Torre de Gelo","sub":"Peça especial","texto":"Fria.","img":"img/board-gelo.webp"},"dama":{"nome":"Dama do Céu","texto":"Alta.","img":"img/board-ceu.webp"}}')`);
  const o=await tela(pessoa());await o.abrir();assert.match(await o.t(),/Qual peça especial vem primeiro\?/);assert.equal(await o.p.locator('.vt-mundos button').count(),2);assert.ok(await o.p.evaluate(()=>[...document.querySelectorAll('#vt img')].every(i=>i.naturalWidth)));await o.p.click('.vt-mundos [data-k=torre]');await o.p.waitForTimeout(750);await o.foto('pc-outro-tema');assert.doesNotMatch(await o.t(),/mundo/i);await o.p.click('.vt-acao');await o.p.getByText('Seu voto: Torre de Gelo').waitFor();
  B.sql('select public.encerrar_votacao()');await o.abrir();assert.match(await o.t(),/Os mais votados[\s\S]*Torre de Gelo/);
  // exemplo do site de testes: do último segundo ao pódio, sem tocar no banco
  const ex=await tela(null,{w:390,h:844}),pc=await tela(null);let foi=0;ex.p.on('request',r=>foi+=/rpc\/vota/.test(r.url()));const tem=c=>ex.p.locator(c).count();
  await ex.abrir('votar/?ver=vivo');assert.equal(await tem('.vt-podio li'),3);await ex.abrir('votar/?ver=dia');assert.match(await ex.t(),/em segredo/);assert.equal(await tem('.vt-final'),0);
  await ex.abrir('votar/?ver=dez&s=590');assert.equal(await tem('body.vt-final'),1);await ex.p.waitForTimeout(900);await ex.foto('cel-dez');await pc.abrir('votar/?ver=dez&s=590');await pc.p.waitForTimeout(900);await pc.foto('pc-dez');
  await Promise.all([ex,pc].map(async(t,i)=>{const n=i?'pc':'cel';await t.abrir('votar/?ver=minuto&s=14');await t.p.locator('.vt-gigante:not([hidden])').waitFor({timeout:8000});await t.p.waitForTimeout(1300);await t.p.screenshot({path:(process.env.FOTOS||'/tmp')+'/'+n+'-gigante.png'});await t.p.getByText('E o resultado é').waitFor({timeout:14000});assert.doesNotMatch(await t.t(),/Gelo/,'o campeão só aparece no fim');await t.p.waitForTimeout(3900);await t.p.screenshot({path:(process.env.FOTOS||'/tmp')+'/'+n+'-revela.png'});await t.p.getByText('Os três mundos mais pedidos').waitFor({timeout:9000});await t.p.waitForTimeout(900);await t.p.screenshot({path:(process.env.FOTOS||'/tmp')+'/'+n+'-festa.png'});await t.p.waitForTimeout(6500);assert.equal(await t.p.locator('body.vt-final,.vt-confete').count(),0)}));
  await ex.abrir('votar/?ver=empate&s=4');await ex.p.getByText('Mais 24 horas').waitFor({timeout:9000});await ex.p.waitForTimeout(700);await ex.p.screenshot({path:(process.env.FOTOS||'/tmp')+'/cel-empate.png'});await ex.p.getByText('Deu empate').waitFor({timeout:9000});assert.equal(await tem('.vt-mundos button'),2);
  await ex.abrir('votar/?ver=podio');assert.equal(await tem('.vt-podio li'),3);assert.equal(foi,0);
  assert.ok(respostas.every(t=>!/votos|total|count/.test(t)),'nenhuma contagem sai do servidor');assert.deepEqual(erros,[]);console.log('ok: votação no navegador');
}finally{await b.close();srv.close();B.fechar()}
