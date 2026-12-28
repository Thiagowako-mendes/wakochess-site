// Dois jogadores com conta numa partida on-line, personagens nas barras, ranking e textos em inglês.
// PGRST=<postgrest> WS_DE=<pasta com ws>/x node testes/conta/navegador.mjs [pasta das telas]
import assert from'node:assert/strict';import{createRequire}from'node:module';import{subirTudo}from'./servidor.mjs';
const{chromium,devices}=createRequire(import.meta.url)('playwright');
const PORTA=8311,U=`http://localhost:${PORTA}/`,T=await subirTudo(PORTA),FOTOS=process.argv[2],b=await chromium.launch(),erros=[];
const foto=(p,n)=>FOTOS&&p.screenshot({path:FOTOS+'/'+n+'.png'});
async function pessoa(op){const c=await b.newContext({locale:'pt-BR',serviceWorkers:'block',...op});await c.addInitScript(()=>{window.WAKO_FALTAM=new Set()});const p=await c.newPage();p.on('pageerror',e=>erros.push(e.message));return p}
async function entrar(p,email,cen,av,nome){await p.click('.wk-topo-b');await p.fill('#wkMail',email);await p.click('.wk-conta form .wk-b');await p.fill('#wkCod','123456');await p.click('.wk-conta form .wk-b');await p.waitForSelector('#wkNome');
  await p.click(`[data-c=${cen}]`);await p.click(`[data-a="${av}"]`);await p.fill('#wkNome',nome);await p.click('.wk-fim .wk-b');await p.waitForSelector('.wk-pos');await foto(p,'perfil-'+nome);await p.click('.wk-x')}
const pronto=p=>p.waitForFunction(()=>document.getElementById('load').hidden&&window.__online,null,{timeout:60000});
const A=await pessoa({viewport:{width:1280,height:800}}),B=await pessoa(devices['Pixel 7']),C=await pessoa({locale:'en-US',viewport:{width:1280,height:900}});
async function online(){
  await A.goto(U+'jogar/');await pronto(A);await foto(A,'jogo-sem-conta-pc');
  await entrar(A,'a@x.com','fortaleza','fortaleza-bK','Torre');
  await A.click('#duelSeg [data-v=false]');await A.click('#onModo');await A.click('#onOpts button:text-is("Brancas")');await A.click('#onCriar');await A.waitForSelector('.on-codigo');
  await B.goto(A.url());await pronto(B);await A.waitForFunction(()=>__online.estado.status==='jogando');
  await A.waitForSelector('#topBar .wk-av');assert.match(await A.textContent('#topBar b'),/Adversário/,'amigo sem conta');await foto(A,'online-amigo-sem-conta');
  await entrar(B,'b@x.com','floresta','floresta-wN','CervoVerde');
  await A.waitForFunction(()=>/CervoVerde/.test(document.querySelector('#topBar b').textContent),null,{timeout:25000});
  // 15 lances de cada, sem captura nem repetição, e desistência
  const L='e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 h2h3 h7h6 a2a4 a7a6 b1d2 c8e6 d1e2 d8e7 a1b1 a8b8 b2b3 b7b6 g2g3 g7g6 h1h2 h8h7 e2d1 e7d8 d1e2 d8e7'.split(' ');
  for(const[i,l]of L.entries()){const p=i%2?B:A,o=i%2?A:B;await p.waitForFunction(n=>WakoJogo.lances().length===n&&__online.estado.lances.length===n&&!WakoJogo.ocupado,i,{timeout:20000});
    const q=s=>'abcdefgh'.indexOf(s[0])+(8-s[1])*8;for(const s of[l.slice(0,2),l.slice(2)]){const[x,y]=await p.evaluate(i=>{document.getElementById('stage').scrollIntoView({block:'nearest'});const a=__arena.scr(i),b=__arena.scr(i<32?i+8:i-8);return[a[0],a[1]-Math.abs(a[1]-b[1])*.3]},q(s));await p.mouse.click(x,y);await p.waitForTimeout(40)}
    await p.waitForFunction(n=>WakoJogo.lances().length>n,i,{timeout:20000}).catch(async()=>{throw new Error('lance '+l)});if(i===7){await A.waitForTimeout(700);await foto(A,'online-pc');await B.evaluate(()=>scrollTo(0,0));await foto(B,'online-cel')}}
  await A.waitForFunction(()=>__online.estado.lances.length===30);
  assert.match(await B.textContent('#topBar b'),/Torre · brancas/);assert.equal(await B.getAttribute('#topBar .wk-av','data-a'),'fortaleza-bK');
  await B.click('text=Desistir');await B.click('text=Confirmar desistência');await A.waitForFunction(()=>/Você está em 1º/.test(document.getElementById('rkFim').textContent),null,{timeout:20000});await foto(A,'online-fim');
  console.log('ok partida on-line contou');
  await B.goto(U+'ranking/');await B.waitForFunction(()=>/Torre/.test(document.querySelector('.rk-l1').textContent));await foto(B,'ranking-um');console.log('ok página do ranking');
}
async function ingles(){
  await C.goto(U);await C.waitForURL('**/en/');await C.waitForSelector('.rk-podio');await C.waitForTimeout(500);await C.locator('#ranking').scrollIntoViewIfNeeded();await foto(C,'home-en');
  const soltos=new Set();const olha=async()=>{for(const s of await C.evaluate(()=>[...document.querySelectorAll('#ranking,.wk-conta')].map(e=>e.innerText).join('\n')).then(t=>t.split('\n')))if(/[ãçõêáéíóú]|\b(sem|com|você|vitória)\b/i.test(s))soltos.add(s)};await olha();
  await C.click('.wk-topo-b');await olha();await foto(C,'entrar-en');await C.click('.wk-x');
  await C.goto(U+'jogar/');await pronto(C);await entrar(C,'c@x.com','cristal','cristal-wQ','Dama');assert.equal(await C.innerText('#botBar b span'),'Dama','apelido não é traduzido');
  await C.click('.wk-topo-b');await C.waitForTimeout(400);await foto(C,'perfil-en');await C.click('text=Change character');await C.click('.wk-x');
  for(const x of['ranking/','privacidade/'])await C.goto(U+x),await C.waitForTimeout(700),await foto(C,x.slice(0,-1)+'-en'),(await C.evaluate(()=>[...WAKO_FALTAM])).forEach(s=>/^(Wako|Chess|PT|EN|English|Português|Idioma \/ Language|wakochess@gmail.com)$/.test(s)||soltos.add(s));
  assert.deepEqual([...soltos],[]);console.log('ok inglês');
}
try{const r=await Promise.allSettled([online(),ingles()]);for(const x of r)if(x.reason)console.log('FALHOU',x.reason.message);assert.deepEqual(erros,[]);if(r.every(x=>!x.reason))console.log('TUDO OK');else process.exitCode=1}finally{await b.close();T.fechar()}
process.exit();
