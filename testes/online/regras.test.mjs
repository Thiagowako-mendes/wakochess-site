// node --test testes/online/regras.test.mjs
import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';
import*as M from'../../supabase/functions/sala/motor.js';
import{atender,LIMITE_SALAS}from'../../supabase/functions/sala/servico.js';
import{PAUSA_DUELO,PAUSA_LANCE,ehBullet,repassar}from'../../supabase/functions/sala/partida.js';
const raiz=new URL('../../',import.meta.url);

test('motor do servidor igual ao do jogo',()=>{
  const a=fs.readFileSync(new URL('jogar/index.html',raiz),'utf8'),b=fs.readFileSync(new URL('supabase/functions/sala/motor.js',raiz),'utf8');
  const corte=s=>s.slice(s.indexOf('function start(){'),s.indexOf('const key=')+90).split('const key=')[0];
  assert.equal(corte(b),corte(a));
  for(const l of['const key=','function insufficient(','const KN=','const KG=','const DI=']){const f=s=>s.split('\n').find(x=>x.startsWith(l));assert.equal(f(b),f(a),l)}
});
test('perft',()=>{const pf=(p,d)=>d?M.legal(p).reduce((s,m)=>s+pf(M.make(p,m),d-1),0):1;assert.equal(pf(M.start(),3),8902)});

function mesa(){
  let t=1e12,avisos=0;const s=new Map();
  const banco={async ler(c){return structuredClone(s.get(c)??null)},async criar(c,estado,o){s.set(c,{versao:1,estado:structuredClone(estado),o});return true},
    async trocar(c,v,e){const x=s.get(c);if(x.versao!==v)return false;s.set(c,{...x,versao:v+1,estado:structuredClone(e)});return true},async contar(){return s.size},async limpar(){}};
  const A=crypto.randomUUID(),B=crypto.randomUUID();
  const p=async(chave,acao,d)=>(await atender(new Request('http://x',{method:'POST',body:JSON.stringify({acao,chave,...d})}),{banco,avisar:async()=>{avisos++},segredo:'x',relogio:()=>t})).json();
  return{A,B,p,s,anda:ms=>t+=ms,agora:()=>t,
    async abre(d={}){const o=await p(A,'criar',{ritmo:'5+0',cor:'w',duelo:true,cenario:'agua',...d});this.c=o.codigo;await p(B,'entrar',{codigo:o.codigo});return o},
    async lances(txt,ms=1000){let o;for(const l of txt.split(' ')){const e=await p(A,'estado',{codigo:this.c});t+=ms;const n=e.lances.length,w=n%2===0;o=await p((e.cor==='w')===w?A:B,'lance',{codigo:this.c,lance:l,n,partida:e.partida});assert.ok(!o.erro,l+' '+o.erro)}return o}};
}
test('tempos: prontos e personalizados',async()=>{
  for(const[ritmo,ms]of[['1+0',6e4],['3+2',18e4],['10+0',6e5],['30+0',18e5],['180+60',108e5],['7+4',42e4],['livre',null]]){const o=await mesa().abre({ritmo});assert.deepEqual(o.rel,ms&&{w:ms,b:ms},ritmo)}
  const m=mesa();await m.abre({ritmo:'7+4'});const o=await m.lances('e2e4 e7e5 g1f3');assert.equal(o.rel.w,42e4+4000-1000+PAUSA_LANCE);
});
test('mate, revanche com cores trocadas',async()=>{
  const m=mesa();await m.abre();const f=await m.lances('f2f3 e7e5 g2g4 d8h4');
  assert.deepEqual(f.fim,{t:'mate',w:'b'});
  await m.p(m.A,'revanche',{codigo:m.c});const r=await m.p(m.B,'revanche',{codigo:m.c});
  assert.equal(r.cor,'w');assert.equal(r.partida,2);assert.equal(r.status,'jogando');assert.deepEqual(r.lances,[]);
});
test('recusa lance ilegal, fora da vez e intruso; aceita reenvio',async()=>{
  const m=mesa();await m.abre();const c={codigo:m.c,partida:1};
  assert.equal((await m.p(m.A,'lance',{...c,lance:'e2e5',n:0})).erro,'lance_ilegal');
  assert.equal((await m.p(m.B,'lance',{...c,lance:'e7e5',n:0})).erro,'fora_de_vez');
  assert.equal((await m.p(crypto.randomUUID(),'estado',c)).erro,'nao_participa');
  assert.equal((await m.p(crypto.randomUUID(),'entrar',c)).erro,'cheia');
  await m.p(m.A,'lance',{...c,lance:'e2e4',n:0});const r=await m.p(m.A,'lance',{...c,lance:'e2e4',n:0});assert.deepEqual(r.lances,['e2e4']);
  for(const v of Object.values(r))assert.notEqual(v,m.A);assert.ok(!('jog'in r));
});
test('relógio: começa após 1 lance de cada, para no duelo, incremento e tempo esgotado',async()=>{
  const m=mesa();await m.abre({ritmo:'10+5'});
  let o=await m.lances('e2e4 d7d5',90000);assert.deepEqual(o.rel,{w:600000,b:600000});
  o=await m.lances('e4d5',10000);assert.equal(o.rel.w,600000-10000+PAUSA_LANCE+5000);assert.equal(o.em,m.agora()+PAUSA_DUELO);
  o=await m.lances('d8d5',PAUSA_DUELO-1000);assert.equal(o.rel.b,605000,'duelo não gasta tempo');
  m.anda(700000);o=await m.p(m.B,'estado',{codigo:m.c});assert.deepEqual(o.fim,{t:'tempo',w:'b'});assert.equal(o.rel.w,0);
});
test('com ou sem animação é de cada um: o relógio só espera quem assiste à luta',async()=>{
  const m=mesa(),A=m.A,B=m.B;let o=await m.p(A,'criar',{ritmo:'10+0',cor:'w',duelo:true,cenario:'agua'});const c={codigo:m.c=o.codigo};
  o=await m.p(B,'entrar',{...c,duelo:false});assert.deepEqual(o.anim,{w:true,b:false});assert.ok(!('ve'in o));
  await m.lances('e2e4 d7d5');o=await m.lances('e4d5');assert.equal(o.em,m.agora()+PAUSA_LANCE,'B não vê a luta: o relógio dele já corre');
  const fimLuta=m.agora()+PAUSA_DUELO;o=await m.lances('g8f6',2000);assert.equal(o.em,fimLuta+PAUSA_LANCE,'A ainda assiste à luta anterior');
  o=await m.lances('b1c3',20000);o=await m.lances('f6d5');assert.equal(o.em,m.agora()+PAUSA_DUELO,'A assiste à captura de B');
  o=await m.p(A,'animacao',{...c,liga:false});assert.deepEqual(o.anim,{w:false,b:false});o=await m.lances('c3d5',20000);assert.equal(o.em,m.agora()+PAUSA_LANCE);
  o=await m.p(B,'animacao',{...c,liga:true});o=await m.lances('d8d5');assert.equal(o.em,m.agora()+PAUSA_LANCE);
  assert.equal((await m.p(B,'animacao',{...c,liga:'sim'})).erro,'pedido_invalido');
  await m.p(A,'desistir',c);await m.p(A,'revanche',c);o=await m.p(B,'revanche',c);assert.deepEqual(o.anim,{w:true,b:false},'a escolha acompanha a pessoa quando as cores trocam');
});
test('Bullet é sempre sem animação, para os dois',async()=>{
  for(const[r,sim]of[['1+0',1],['2+0',1],['2+1',1],['2+2',0],['3+0',0],['1+60',0],['10+0',0],['livre',0]])assert.equal(ehBullet(r),!!sim,r);
  const m=mesa();let o=await m.abre({ritmo:'1+0'});assert.deepEqual(o.anim,{w:false,b:false});o=await m.p(m.A,'animacao',{codigo:m.c,liga:true});assert.deepEqual(o.anim,{w:false,b:false});
  o=await m.lances('e2e4 d7d5 e4d5');assert.equal(o.em,m.agora()+PAUSA_LANCE);
});
test('sala antiga, sem a escolha de cada um, segue a da sala',async()=>{
  const m=mesa();await m.abre();delete m.s.get(m.c).estado.anim;const o=await m.lances('e2e4 d7d5 e4d5');assert.equal(o.em,m.agora()+PAUSA_DUELO);
});
test('ausência: 60 s, e quem volta cancela',async()=>{
  const m=mesa();await m.abre({ritmo:'livre'});const c={codigo:m.c};
  let o=await m.p(m.A,'ausente',c);assert.equal(o.aus.b,null,'não vale antes dos primeiros lances');
  await m.lances('e2e4 e7e5');await m.p(m.A,'ausente',c);m.anda(59000);o=await m.p(m.A,'ausente',c);assert.equal(o.fim,null);
  await m.p(m.B,'estado',c);m.anda(5000);o=await m.p(m.A,'ausente',c);assert.equal(o.fim,null);
  m.anda(60000);o=await m.p(m.A,'ausente',c);assert.deepEqual(o.fim,{t:'abandono',w:'w'});
});
test('empate por acordo, recusa e desistência',async()=>{
  const m=mesa();await m.abre();const c={codigo:m.c};await m.lances('e2e4 e7e5');
  await m.p(m.A,'empate',c);await m.p(m.B,'recusar',c);assert.equal((await m.p(m.A,'empate',c)).erro,'espere_para_propor');
  await m.p(m.B,'empate',c);assert.deepEqual((await m.p(m.A,'empate',c)).fim,{t:'acordo'});
  const n=mesa();await n.abre();assert.deepEqual((await n.p(n.B,'desistir',{codigo:n.c})).fim,{t:'desistencia',w:'w'});
});
test('repetição tripla',async()=>{const m=mesa();await m.abre();const o=await m.lances('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8');assert.deepEqual(o.fim,{t:'rep'})});
test('limites e entradas ruins',async()=>{
  const m=mesa();for(const d of[...['0+5','181+0','5+61','05+0','5+05','5','5+0 ','toString',null,['5+0']].map(ritmo=>({ritmo})),{cenario:'../x'},{cor:'x'}])assert.equal((await m.p(m.A,'criar',{ritmo:'5+0',cor:'w',cenario:'agua',...d})).erro,'pedido_invalido');
  assert.equal((await m.p('x','criar',{})).erro,'pedido_invalido');assert.equal((await m.p(m.A,'entrar',{codigo:"WK-'or1"})).erro,'nao_existe');
  for(let i=0;i<LIMITE_SALAS;i++)await m.p(m.A,'criar',{ritmo:'5+0',cor:'s',cenario:'agua'});
  assert.equal((await m.p(m.A,'criar',{ritmo:'5+0',cor:'s',cenario:'agua'})).erro,'muitas_salas');
  const n=mesa();const o=await n.p(n.A,'criar',{ritmo:'5+0',cor:'w',cenario:'agua'});await n.p(n.A,'desistir',{codigo:o.codigo});assert.equal((await n.p(n.B,'entrar',{codigo:o.codigo})).erro,'nao_existe');
  const q=mesa();const z=await q.p(q.A,'criar',{ritmo:'5+0',cor:'w',cenario:'agua'});assert.equal((await q.p(q.B,'entrar',{codigo:z.codigo.slice(3).toLowerCase()})).cor,'b');
});
test('refazer a partida pelo texto dá o mesmo que pelas regras',()=>{
  const lt=m=>M.sqName(m.f)+M.sqName(m.t)+(m.pr||''),visto={ep:0,castle:0,pr:0,dbl:0};let s=5;const r=n=>((s=(Math.imul(s,1103515245)+12345)&0x7fffffff)>>12)%n;
  for(let j=0;j<150;j++){
    const lances=[],ps=[M.start()];
    for(let i=0;i<160;i++){const p=ps.at(-1),ms=M.legal(p);if(!ms.length)break;
      const raro=ms.filter(m=>m.ep||m.castle||m.pr),m=raro.length&&r(2)?raro[r(raro.length)]:ms[r(ms.length)];
      for(const k in visto)if(m[k])visto[k]++;lances.push(lt(m));ps.push(M.make(p,m))}
    assert.deepEqual(repassar({lances}),ps);
  }
  assert.ok(Object.values(visto).every(n=>n>20),JSON.stringify(visto));
});
