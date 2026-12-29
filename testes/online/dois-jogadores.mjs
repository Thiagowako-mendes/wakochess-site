// Dois navegadores jogando entre si: WS_DE=<pasta com ws>/x node testes/online/dois-jogadores.mjs [pasta das telas]
// REAL=1 usa o servidor de verdade, o do jogar/online/config.js (a espera do abandono vira 60 s reais)
// SITE=https://teste.wakochess.com.br joga no site de testes já publicado, com o banco e o juiz dele
import assert from'node:assert/strict';import{createRequire}from'node:module';import{subir}from'./servidor.mjs';
const{chromium,devices}=createRequire(import.meta.url)('playwright');
const SITE=process.env.SITE||'http://localhost:8123',REAL=process.env.REAL||process.env.JUIZ||process.env.SITE; // relógio de verdade: não dá para adiantar
const S=await subir(8123),FOTOS=process.argv[2],b=await chromium.launch(),erros=[];
const foto=(p,n)=>FOTOS&&p.screenshot({path:FOTOS+'/'+n+'.png'});
async function pessoa(nome,op){const c=await b.newContext({serviceWorkers:'block',locale:'pt-BR',...op}),p=await c.newPage();p.on('pageerror',e=>erros.push(nome+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text()))erros.push(nome+': '+m.text())});p.c=c;return p}
const A=await pessoa('A',{viewport:{width:1280,height:800}}),B=await pessoa('B',devices['Pixel 7']);
const pronto=p=>p.waitForFunction(()=>document.getElementById('load').hidden&&window.__online,null,{timeout:60000});
const lances=p=>p.evaluate(()=>WakoJogo.lances().join(' '));
const espera=(p,f,a,t=25000)=>p.waitForFunction(f,a,{timeout:t}).catch(async e=>{console.log(await p.evaluate(()=>JSON.stringify([__online,__online.estado,WakoJogo.lances(),WakoJogo.ocupado])),erros);throw new Error(f+' '+e.message)});
async function toca(p,sq){const i=(8-sq[1])*8+'abcdefgh'.indexOf(sq[0]);const[x,y]=await p.evaluate(i=>{document.getElementById('stage').scrollIntoView({block:'nearest'});const a=__arena.scr(i),b=__arena.scr(i<32?i+8:i-8);return[a[0],a[1]-Math.abs(a[1]-b[1])*.3]},i);await p.mouse.click(x,y)} // um pouco acima do centro: a peça da frente é alta e cobre a casa
async function joga(p,o,l){await espera(p,()=>!WakoJogo.ocupado&&!WakoJogo.over&&__online.estado.lances.length===WakoJogo.lances().length);const n=(await lances(p)).split(' ').filter(Boolean).length;
  await toca(p,l.slice(0,2));await p.waitForTimeout(80);await toca(p,l.slice(2,4));if(l[4]){await p.click('#promo button:nth-child('+('qrbn'.indexOf(l[4])+1)+')')}
  for(const q of[p,o])await espera(q,n=>WakoJogo.lances().length>n&&!WakoJogo.ocupado,n)}

await A.goto(SITE+'/jogar/');await pronto(A);
await A.click('#onModo');await A.click('#onOpts button:text-is("Brancas")');await foto(A,'1-opcoes');
await A.click('#onCriar');await A.waitForSelector('.on-codigo');await A.waitForTimeout(600);await foto(A,'2-sala');
const link=A.url();assert.match(link,/\?sala=WK-/);
await B.goto(link);await pronto(B);
for(const p of[A,B])await espera(p,()=>__online.estado?.status==='jogando'&&__online.ligado);
console.log('ok entrou');
await joga(A,B,'e2e4');await joga(B,A,'d7d5');
// captura: duelo nos dois, relógio parado
await toca(A,'e4');await A.waitForTimeout(80);await toca(A,'d5');
await espera(B,()=>WakoJogo.ocupado);await B.waitForTimeout(3500);await foto(A,'3-duelo-A');await foto(B,'3-duelo-B');
assert.ok(await B.evaluate(()=>document.querySelector('#botBar .clk').classList.contains('pausa')),'relógio parado no duelo');
assert.match(await B.textContent('.on-aviso'),/Relógio parado/);
for(const p of[A,B])await espera(p,()=>WakoJogo.lances().length===3&&!WakoJogo.ocupado);
console.log('ok duelo');
await A.click('.on-emojis button:nth-child(5)');await B.waitForSelector('.on-emoji.dele');await foto(A,'4-partida-A');await foto(B,'4-partida-B');
// empate recusado
await A.click('text=Propor empate');await B.click('text=Continuar jogando');await espera(A,()=>__online.estado.empate===null);
// B recarrega a página e volta para a mesma partida
await B.reload();await pronto(B);await espera(B,()=>WakoJogo.lances().length===3&&__online.ligado);assert.equal(await B.evaluate(()=>__online.estado.cor),'b');
console.log('ok recarregou');
// queda de internet curta: B joga sem rede e o lance chega depois
await B.c.setOffline(true);await espera(B,()=>!WakoJogo.ocupado);await toca(B,'g8');await B.waitForTimeout(80);await toca(B,'f6');await B.waitForTimeout(1500);assert.match(await B.textContent('.on-aviso'),/Sem conexão/);
await B.c.setOffline(false);await espera(A,()=>WakoJogo.lances().length===4&&!WakoJogo.ocupado);console.log('ok queda curta');
// queda longa: A vê a contagem e vence por abandono
await B.close();await espera(A,()=>/O adversário caiu/.test(document.querySelector('.on-aviso').textContent),null,20000);await foto(A,'5-caiu');
// o jogo só avisa a ausência depois de 60 s no relógio dele: adianta os dois lados
if(!REAL){S.adiantar(61000);await A.evaluate(()=>{const d=Date.now;Date.now=()=>d()+61000})}await espera(A,()=>WakoJogo.over?.t==='abandono',null,REAL?95000:30000);await A.waitForTimeout(500);await foto(A,'6-fim');console.log('ok abandono');
// revanche com B de volta; cores trocadas; mate do louco
const B2=await B.c.newPage();B2.on('pageerror',e=>erros.push('B2: '+e.message));await B2.goto(link);await pronto(B2);await espera(B2,()=>WakoJogo.over);
await A.click('#again');await espera(B2,()=>document.getElementById('again').textContent==='Aceitar revanche');await B2.click('#again');
for(const p of[A,B2])await espera(p,()=>__online.estado.partida===2&&!WakoJogo.over);
assert.equal(await A.evaluate(()=>__online.estado.cor),'b');assert.ok(await A.evaluate(()=>WakoJogo.virado));
await joga(B2,A,'f2f3');await joga(A,B2,'e7e5');await joga(B2,A,'g2g4');await joga(A,B2,'d8h4');
for(const p of[A,B2])assert.deepEqual(await p.evaluate(()=>__online.estado.fim),{t:'mate',w:'b'});
await espera(A,()=>!document.getElementById('endOv').hidden,null,60000);await foto(A,'7-mate');assert.match(await A.textContent('#endP'),/Você venceu/);console.log('ok revanche e mate');
// terceira partida: desistência em dois toques e volta ao modo normal
await espera(B2,()=>!document.getElementById('endOv').hidden,null,60000);await B2.click('#again');await A.click('#again');for(const p of[A,B2])await espera(p,()=>__online.estado.partida===3);
await A.click('text=Desistir');await A.click('text=Confirmar desistência');await espera(B2,()=>WakoJogo.over?.t==='desistencia');assert.match(await B2.textContent('#endT'),/Você venceu/);
await A.click('#look');await A.click('text=Sair da sala');assert.ok(!A.url().includes('sala='));
await A.click('#modeSeg button[data-v=ai]');await toca(A,'e2');await toca(A,'e4');await espera(A,()=>WakoJogo.lances().length>=2);console.log('ok saiu e joga contra o computador');
await A.goto(SITE+'/jogar/?sala=WK-ZZZZZ');await pronto(A);await espera(A,()=>/não existe mais/.test(document.querySelector('.on-aviso').textContent));
assert.deepEqual(erros,[]);console.log('TUDO OK');await b.close();S.fechar();process.exit(0);
