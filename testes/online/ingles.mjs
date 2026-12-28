// Jogo por link entre um aparelho em inglês e um em português: WS_DE=<pasta com ws>/x node testes/online/ingles.mjs [pasta das telas]
import assert from'node:assert/strict';import{createRequire}from'node:module';import{subir}from'./servidor.mjs';
const{chromium,devices}=createRequire(import.meta.url)('playwright');
const S=await subir(8124),RAIZ='http://localhost:8124/',FOTOS=process.argv[2],b=await chromium.launch(),erros=[];
const foto=(p,n)=>FOTOS&&p.screenshot({path:FOTOS+'/'+n+'.png'});
async function pessoa(nome,op){const c=await b.newContext({serviceWorkers:'block',...op});await c.addInitScript(()=>{window.WAKO_FALTAM=new Set();Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.copiado=t}}})});const p=await c.newPage();p.on('pageerror',e=>erros.push(nome+': '+e.message));return p}
const A=await pessoa('A',{...devices['Pixel 7'],locale:'en-US'}),B=await pessoa('B',{viewport:{width:1280,height:800},locale:'pt-BR'});
const pronto=p=>p.waitForFunction(()=>document.getElementById('load')?.hidden&&window.__online,null,{timeout:60000});
const espera=(p,f,a)=>p.waitForFunction(f,a,{timeout:40000});
// toca um pouco acima do centro: a peça da frente é alta e cobre a casa
async function toca(p,sq){const i=(8-sq[1])*8+'abcdefgh'.indexOf(sq[0]);const[x,y]=await p.evaluate(i=>{document.getElementById('stage').scrollIntoView({block:'nearest'});const a=__arena.scr(i),b=__arena.scr(i<32?i+8:i-8);return[a[0],a[1]-Math.abs(a[1]-b[1])*.3]},i);await p.mouse.click(x,y)}
const lance=async(p,l)=>{await toca(p,l.slice(0,2));await p.waitForTimeout(80);await toca(p,l.slice(2))};

await A.goto(RAIZ+'jogar/');await pronto(A);await A.click('#onModo');await foto(A,'1-opcoes');
assert.match(await A.innerText('#onOpts'),/Time for each player[\s\S]*Create a room and invite a friend/);
await A.click('#onOpts button:text-is("White")');await A.click('#onCriar');await A.waitForSelector('.on-codigo');await foto(A,'2-sala');
const zap=decodeURIComponent(await A.getAttribute('.on-zap','href'));assert.match(zap,/I challenge you .*\/en\/jogar\/\?sala=WK-/);
await A.click('text=Copy link');const link=await A.evaluate(()=>copiado);
// trocar o idioma refaz o convite
await A.click('.idioma [data-l=pt]');assert.match(decodeURIComponent(await A.getAttribute('.on-zap','href')),/Te desafio .*[^n]\/jogar\/\?sala=WK-/);await A.click('.idioma [data-l=en]');
console.log('ok convite: '+zap.split('text=')[1]);
// quem recebe em português joga em português, na mesma sala; em inglês, abre em inglês
await B.goto(link);await B.waitForURL('**/jogar/?sala=*');await pronto(B);
for(const p of[A,B])await espera(p,()=>__online.estado?.status==='jogando'&&__online.ligado);
assert.equal(await B.innerText('#onBar button:text-is("Desistir")'),'Desistir');assert.ok(await A.isVisible('text=Resign'));
const C=await pessoa('C',{locale:'en-US'});await C.goto(link);await pronto(C);await espera(C,()=>/already has two players/.test(document.querySelector('.on-aviso').textContent));await C.close();
console.log('ok cada um no seu idioma');
await lance(A,'e2e4');await espera(B,()=>WakoJogo.lances().length===1&&!WakoJogo.ocupado);await lance(B,'b8c6');await espera(A,()=>WakoJogo.lances().length===2&&!WakoJogo.ocupado);await foto(A,'3-partida');
await B.click('text=Propor empate');await A.waitForSelector('text=Your opponent is offering a draw.');await A.click('text=Keep playing');
await espera(B,()=>__online.estado.empate===null);
await B.click('text=Desistir');await B.click('text=Confirmar desistência');await espera(A,()=>!document.getElementById('endOv').hidden);await foto(A,'4-fim');
assert.match(await A.innerText('#endOv'),/You won![\s\S]*Your opponent resigned\.[\s\S]*Rematch/);
await A.evaluate(()=>{navigator.share=undefined;document.getElementById('shareB').click()});await espera(A,()=>/Wako Chess game/.test(window.copiado));
const res=await A.evaluate(()=>copiado);assert.match(res,/White wins in 1 move\.\n\n1\. e4 Nc6\n\nhttp.*\/en\/$/);console.log('ok resultado: '+JSON.stringify(res));
// todos os textos do modo on-line têm tradução
const faltam=await A.evaluate(()=>{for(const t of['mate','desistencia','tempo','abandono','tempo_empate','acordo','stale','50','rep','mat'])for(const w of['w','b'])for(const s of __online.fim({t,w}))tr(s);for(const s of['O adversário caiu. Esperando ele voltar (12 s)','9,5','empate em 30 lances'])tr(s);return[...WAKO_FALTAM].filter(s=>!/^(PT|EN|Wako Chess|Chess|Wako|VS|WK-\w+|English|Português|Idioma \/ Language|\d+ min( \+ \d+ s)?)$/.test(s))});
const EN=await A.evaluate(()=>Object.values(WAKO_EN.textos).join('\n'));
assert.deepEqual(faltam.filter(s=>!EN.includes(s)),[]);
assert.deepEqual(erros,[]);console.log('TUDO OK');await b.close();S.fechar();process.exit(0);
