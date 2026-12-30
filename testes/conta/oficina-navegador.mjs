// Oficina dos Mundos com navegadores de verdade e o banco local.
// PGRST=<postgrest> node testes/conta/oficina-navegador.mjs   (FOTOS=<pasta> guarda as telas)
import{createRequire}from'node:module';import http from'node:http';import fs from'node:fs';import path from'node:path';import assert from'node:assert/strict';import{randomUUID}from'node:crypto';import{subirBanco}from'./banco-local.mjs';
const{chromium}=createRequire(import.meta.url)('playwright'),RAIZ=path.resolve(import.meta.dirname,'../..'),B=await subirBanco(29000);
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'};
const srv=http.createServer((q,r)=>{let f=path.join(RAIZ,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);
const U='http://localhost:'+srv.address().port+'/',b=await chromium.launch(),erros=[];let semRede=false;
const pessoa=(assina=true)=>{const id=randomUUID();B.sql(`insert into auth.users(id) values('${id}')`);if(assina)B.sql(`insert into public.acessos(user_id,cenario,ate,origem) values('${id}','*',now()+interval '1 day','assinatura')`);return id};
async function tela(id,{w=1280,h=900,...op}={}){
  const c=await b.newContext({viewport:{width:w,height:h},locale:'pt-BR',serviceWorkers:'block',deviceScaleFactor:process.env.FOTOS?2:1,...op}),p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>erros.push(e.message));p.on('response',r=>r.status()===404&&erros.push('404 '+r.url()));
  if(id)await c.addInitScript(s=>localStorage.setItem('wako-sessao',s),JSON.stringify({a:'x.'+Buffer.from(JSON.stringify({sub:id})).toString('base64url')+'.x',r:'r',ate:Date.now()+36e5}));
  await p.addInitScript(()=>{window.WAKO_FALTAM=new Set()});
  await p.route('**/jogar/online/config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.WAKO_ONLINE={url:location.origin,chave:'t',conta:true,google:'',email:true,assinar:location.origin+'/x',votacao:true,oficina:true}"}));
  await p.route('**/functions/v1/conta',async r=>{await new Promise(s=>setTimeout(s,250));r.fulfill({json:{perfil:{apelido:'Torre',avatar:'agua-wN'},posicoes:{}}})});await p.route('**/auth/v1/**',r=>r.fulfill({json:{}}));
  await p.route('**/rest/v1/rpc/*',async r=>{if(semRede)return r.abort();const f=r.request().url().split('/').at(-1);if(!/ideia/.test(f))return r.fulfill({json:[]});
    const d=JSON.parse(r.request().postData()),quem=JSON.parse(Buffer.from(r.request().headers().authorization.split('.')[1],'base64url')).sub,a=d.ideia?`'${JSON.stringify(d.ideia).replace(/'/g,"''")}'`:d.qual?+d.qual:'';
    await r.fulfill({contentType:'application/json',body:B.sql(`set request.uid='${quem}';set role authenticated;select public.${f}(${a})`)})});
  return{p,foto:async(n,full=true)=>process.env.FOTOS&&p.screenshot({path:path.join(process.env.FOTOS,n+'.png'),fullPage:full}),t:()=>p.locator('main').innerText(),
    abrir:async(u='oficina/index.html')=>{await p.goto(U+u);await p.waitForTimeout(700);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem rolagem para o lado')}};
}
try{
  for(const[n,o]of[['pc',{}],['cel',{w:390,h:844}]]){
    const a=await tela(pessoa(),o),p=a.p;await a.abrir();assert.match(await a.t(),/Seu mundo[\s\S]*Mundo sugerido por Torre/);
    // cada campo que falta avisa, sem enviar
    await p.click('text=Enviar para a oficina');assert.match(await a.t(),/Dê um nome ao mundo/);
    await p.fill('#ofNome','Gelo');await p.fill('#ofG1','<b>Rei</b>');await p.fill('#ofG2','Coruja');await p.locator('[name=clima][value=noite]').check();await p.fill('#ofT','Uma ideia de teste.');assert.match(await p.locator('.placa').innerText(),/Gelo[\s\S]*<b>Rei<\/b> contra Coruja/);assert.match(await a.t(),/19 de 280/);
    await p.click('text=Enviar para a oficina');assert.match(await a.t(),/marque que a ideia é sua/);await p.check('#ofOk');await p.locator('[name=autor][value=outro]').check();await p.click('text=Enviar para a oficina');assert.match(await a.t(),/nome que deve aparecer/);await p.fill('#ofA','Ana');assert.match(await p.locator('.placa').innerText(),/sugerido por Ana/);
    // sem internet não perde o texto
    semRede=true;await p.click('text=Enviar para a oficina');await p.getByText('Sua ideia continua aqui').waitFor();semRede=false;assert.equal(await p.inputValue('#ofNome'),'Gelo');await a.foto(n+'-of-form');
    await p.locator('.wk-b:has-text("Enviar para a oficina")').dblclick();await p.getByText('Sua ideia chegou').waitFor();assert.equal(await p.locator('.minhas article').count(),1,'dois cliques, uma ideia');await a.foto(n+'-of-feito');
    // peça
    await p.click('text=Criar outra ideia');assert.equal(await p.inputValue('#ofNome'),'');await p.locator('[name=tipo][value=peca]').check();await p.selectOption('#ofM','egito');await p.selectOption('#ofQ','Q');await p.fill('#ofNova','Dama do Nilo');await p.fill('#ofT','Com uma serpente.');await p.check('#ofOk');await p.waitForTimeout(300);assert.ok(await p.evaluate(()=>document.querySelector('.retrato img').naturalWidth));await a.foto(n+'-of-peca',false);
    await p.click('text=Enviar para a oficina');await p.getByText('Sua ideia chegou').waitFor();assert.match(await p.locator('.minhas').innerText(),/Dama do Nilo\s+Dama, Egito/);
    // apagar pede certeza e vale depois de recarregar
    await p.locator('.minhas button').first().click();await p.click('text=Apagar mesmo?');await p.waitForTimeout(400);assert.equal(await p.locator('.minhas article').count(),1);await a.abrir();assert.equal(await p.locator('.minhas article').count(),1);
  }
  // visita, conta sem assinatura e inglês
  const v=await tela(null);await v.abrir();assert.match(await v.t(),/Quem assina também cria[\s\S]*Já assina/);await v.foto('pc-of-visita');const g=await tela(pessoa(false),{w:360,h:740});await g.abrir();assert.doesNotMatch(await g.t(),/Já assina/);
  for(const id of[null,pessoa()]){const en=await tela(id,{locale:'en-US'});await en.abrir();if(id)await en.p.click('text=Send to the forge');assert.match(await en.t(),id?/Name the world/:/Sunken Volcano/);await en.p.locator('footer').waitFor();const f=await en.p.evaluate(()=>[...WAKO_FALTAM].filter(t=>!/^(Wako|Chess|PT|EN|English|Português|Idioma \/ Language|Torre)$/.test(t)));assert.deepEqual(f,[]);await en.foto('pc-of-en'+(id?'':'-visita'))}
  await v.abrir('index.html');assert.ok(await v.p.locator('#vaOficina').isVisible());assert.deepEqual(erros,[]);console.log('ok: oficina no navegador');
}catch(e){for(const c of b.contexts())for(const p of c.pages())console.log('TELA:',(await p.locator('main').innerText()).slice(0,1500));throw e}finally{await b.close();srv.close();B.fechar()}
