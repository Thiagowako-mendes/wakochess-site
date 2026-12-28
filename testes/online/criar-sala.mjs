// O convite aparece na tela depois de "Criar sala", em cada tamanho: WS_DE=<pasta com ws>/x node testes/online/criar-sala.mjs [pasta das telas]
import assert from'node:assert/strict';import{createRequire}from'node:module';import{subir}from'./servidor.mjs';
const{chromium}=createRequire(import.meta.url)('playwright');
const S=await subir(8124),b=await chromium.launch(),FOTOS=process.argv[2];
await Promise.all([[1280,800],[900,600],[700,500],[390,700],[360,640]].map(async([width,height])=>{
  const n=width+'x'+height,c=await b.newContext({viewport:{width,height},serviceWorkers:'block',locale:'pt-BR'}),p=await c.newPage();
  const naTela=sel=>p.waitForFunction(s=>{const e=document.querySelector(s);if(!e)return false;const q=e.getBoundingClientRect(),x=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return q.height>0&&q.top>=0&&q.bottom<=innerHeight&&e.contains(x)},sel,{timeout:6000}).catch(async()=>{if(FOTOS)await p.screenshot({path:FOTOS+'/falha-'+n+'.png'});assert.fail(sel+' fora da tela em '+n)});
  await p.goto('http://localhost:8124/jogar/');await p.waitForFunction(()=>document.getElementById('load').hidden&&window.__online,null,{timeout:30000});
  await p.click('#onModo');
  await p.route('**/functions/v1/sala',r=>r.abort());await p.click('#onCriar');await naTela('.on-aviso');await p.unroute('**/functions/v1/sala');
  await p.click('#onCriar');for(const s of['.on-codigo','.on-zap','.on-botoes button'])await naTela(s);
  if(FOTOS)await p.screenshot({path:FOTOS+'/criar-'+n+'.png'});console.log('ok',n);
}));
await b.close();S.fechar();process.exit(0);
