// Um com animação e o outro sem, na mesma sala: WS_DE=<pasta com ws>/x node testes/online/animacao.mjs [pasta das telas]
// SITE=https://teste.wakochess.com.br joga no site de testes já publicado
import assert from'node:assert/strict';import{createRequire}from'node:module';import{subir}from'./servidor.mjs';
const{chromium,devices}=createRequire(import.meta.url)('playwright');
const SITE=process.env.SITE||'http://localhost:8124';if(!process.env.SITE)await subir(8124);
const FOTOS=process.argv[2],b=await chromium.launch(),erros=[];
const foto=(p,n)=>FOTOS&&p.screenshot({path:FOTOS+'/'+n+'.png'});
async function pessoa(nome,op,sem){const c=await b.newContext({serviceWorkers:'block',locale:'pt-BR',...op}),p=await c.newPage();p.on('pageerror',e=>erros.push(nome+': '+e.message));if(sem)await p.addInitScript(()=>{if(!localStorage.getItem('arena-chess-v3'))localStorage.setItem('arena-chess-v3','{"duel":false}')});return p}
const A=await pessoa('A',{viewport:{width:1280,height:800}}),B=await pessoa('B',devices['Pixel 7'],true);
const pronto=p=>p.waitForFunction(()=>document.getElementById('load').hidden&&window.__online,null,{timeout:60000});
const espera=(p,f,a,t=25000)=>p.waitForFunction(f,a,{timeout:t});
async function toca(p,sq){const i=(8-sq[1])*8+'abcdefgh'.indexOf(sq[0]);const[x,y]=await p.evaluate(i=>{document.getElementById('stage').scrollIntoView({block:'nearest'});const a=__arena.scr(i),b=__arena.scr(i<32?i+8:i-8);return[a[0],a[1]-Math.abs(a[1]-b[1])*.3]},i);await p.mouse.click(x,y)}
const joga=async(p,l)=>{await toca(p,l.slice(0,2));await p.waitForTimeout(80);await toca(p,l.slice(2))};
const n=(p,k)=>espera(p,k=>WakoJogo.lances().length===k&&!WakoJogo.ocupado&&__online.estado.lances.length===k,k);
await A.goto(SITE+'/jogar/');await pronto(A);await A.click('#onModo');await A.click('#onOpts button:text-is("Brancas")');await A.click('#onCriar');await A.waitForSelector('.on-codigo');
await B.goto(A.url());await pronto(B);for(const p of[A,B])await espera(p,()=>__online.estado?.status==='jogando'&&__online.ligado);
assert.deepEqual(await A.evaluate(()=>__online.estado.anim),{w:true,b:false});assert.equal(await B.evaluate(()=>WakoJogo.duelo),false);
await joga(A,'e2e4');await n(B,1);await n(A,1);await joga(B,'d7d5');await n(A,2);await n(B,2);
await joga(A,'e4d5');await espera(A,()=>!document.getElementById('cine').hidden);await n(B,3);
assert.ok(await A.evaluate(()=>WakoJogo.ocupado),'A ainda vê a luta');assert.ok(await B.evaluate(()=>document.getElementById('cine').hidden),'B não vê');
await A.waitForTimeout(1500);await foto(A,'sala-com');await foto(B,'sala-sem');assert.match(await A.textContent('.on-aviso'),/xadrez puro/);console.log('ok cada um na sua tela');
// B responde no meio da luta de A: a luta de A é pulada e ninguém espera
const t0=Date.now();await joga(B,'g8f6');await n(A,4);assert.ok(Date.now()-t0<3500,'pulou: '+(Date.now()-t0));console.log('ok resposta rápida pula a luta',Date.now()-t0);
await joga(A,'b1c3');await n(B,5);await n(A,5);await joga(B,'f6d5');await espera(A,()=>!document.getElementById('cine').hidden);await A.waitForTimeout(1200);
// A tira a animação no meio da luta: a luta some, a partida segue
await A.evaluate(()=>document.getElementById('lutT').click());await A.waitForTimeout(1500);assert.ok(await A.evaluate(()=>document.getElementById('cine').hidden));await n(A,6);
await espera(B,()=>__online.estado.anim.w===false);console.log('ok tirou no meio da luta');
// B liga a dele e vê a própria captura; A não
await B.evaluate(()=>document.getElementById('lutT').click());await espera(A,()=>__online.estado.anim.b===true);
await joga(A,'g1f3');await n(B,7);await n(A,7);await joga(B,'d5c3');await espera(B,()=>!document.getElementById('cine').hidden);await n(A,8);assert.ok(await A.evaluate(()=>document.getElementById('cine').hidden));await n(B,8);console.log('ok ligou no meio da partida');
await A.reload();await pronto(A);await n(A,8);assert.equal(await A.evaluate(()=>WakoJogo.duelo),false,'a escolha fica guardada');
// Bullet: os dois sem animação, e a escolha de cada um volta ao sair
const C=await pessoa('C',{viewport:{width:1280,height:800}}),D=await pessoa('D',devices['Pixel 7']);
await C.goto(SITE+'/jogar/');await pronto(C);await C.click('#onModo');await foto(C,'tempos');await C.click('#onOpts button:text-is("1 min")');await C.click('#onOpts button:text-is("Brancas")');await foto(C,'bullet');await C.click('#onCriar');await C.waitForSelector('.on-codigo');
await D.goto(C.url());await pronto(D);for(const p of[C,D])await espera(p,()=>__online.estado?.status==='jogando'&&__online.ligado&&!WakoJogo.duelo);
await joga(C,'e2e4');await n(D,1);await n(C,1);await joga(D,'d7d5');await n(C,2);await n(D,2);await joga(C,'e4d5');for(const p of[C,D])await n(p,3);
for(const p of[C,D])assert.match(await p.textContent('#duelNote'),/No Bullet/);assert.ok(await C.evaluate(()=>document.getElementById('duelSeg').inert));await foto(C,'bullet-partida');
// desistir, revanche e desistir de novo
for(const x of[1,2]){await C.click('text=Desistir');await C.click('text=Confirmar desistência');await espera(D,()=>WakoJogo.over?.t==='desistencia');for(const p of[C,D])await espera(p,()=>!document.getElementById('endOv').hidden,null,15000);
  if(x===1){await C.click('#again');await espera(D,()=>document.getElementById('again').textContent==='Aceitar revanche');await D.click('#again');for(const p of[C,D])await espera(p,()=>__online.estado.partida===2&&!WakoJogo.over&&!WakoJogo.duelo)}}
console.log('ok desistir e revanche');await C.click('#look');await C.click('text=Sair da sala');await espera(C,()=>WakoJogo.duelo);assert.ok(!await C.evaluate(()=>document.getElementById('duelSeg').inert));console.log('ok bullet');
assert.deepEqual(erros,[]);console.log('tudo certo');await b.close();process.exit(0);
