// Contas pelo juiz da Cloudflare com banco de verdade: perfil, vitórias nos 3 níveis, partida inventada e apagar.
// 1) npx wrangler dev --port 8787 --var SUPABASE_URL:http://127.0.0.1:8321 --var SUPABASE_CHAVE:sb_secret_teste (em cloudflare/online)
// 2) JUIZ=http://localhost:8787 PGRST=<postgrest> WS_DE=<pasta com ws>/x node testes/conta/juiz-conta.mjs
import assert from'node:assert/strict';import{subirTudo}from'./servidor.mjs';
import*as M from'../../supabase/functions/sala/motor.js';import{bestMove}from'../../supabase/functions/conta/ia.js';import{sorteio}from'../../supabase/functions/conta/conferir.js';
const DIFICIL='e2e4 g8f6 e4e5 f6d5 c2c4 d5b6 a2a4 d7d6 e5d6 d8d6 d2d4 d6e6 f1e2 e6e4 a4a5 b6c4 b1c3 e4g2 e2f3 g2g6 d1a4 b8c6 a4c4 g6f6 c1g5 f6g5 f3c6 e8d8 c6e4 e7e6 g1f3 g5f6 a5a6 a8b8 f3e5 f8d6 a6b7 c8b7 c4b5 c7c6 e4c6 a7a6 b5d3 f6e7 h1g1 d6e5 d4e5 d8c8 c6b7 b8b7 d3a6 h8g8 g1g4 e7d7 a6a8 b7b8 g4c4 d7c7 a8a6 b8b7 c4c7 c8c7 a6d6 c7c8 a1a8 b7b8 a8b8';
const J=process.env.JUIZ;assert.ok(J,'falta JUIZ');const T=await subirTudo(8321),lt=m=>M.sqName(m.f)+M.sqName(m.t)+(m.pr||'');
try{
  const id=T.B.sql("insert into auth.users(email) values('j@x') returning id"),tk=T.sessao(id).access_token;
  const p=async(acao,d,t=tk)=>{const r=await fetch(J+'/jogadores',{method:'POST',headers:{'Content-Type':'text/plain',...(t&&{Authorization:'Bearer '+t})},body:JSON.stringify({acao,...d})});return{s:r.status,...await r.json()}};
  assert.equal((await p('eu',{},null)).s,401);assert.equal((await p('eu',{},'a.b.c')).s,401);
  assert.equal((await p('eu')).perfil,null);assert.equal((await p('salvar',{apelido:'Zeca',avatar:'agua-wK',chave:crypto.randomUUID()})).perfil.apelido,'Zeca');
  let conta=0;
  for(const nivel of[1,2,3]){
    // no difícil, uma vitória gravada; nos outros, quem joga usa a busca do médio até ganhar
    const b=await p('bilhete');let l=DIFICIL.split(' ');
    for(let s=1,ganhou=nivel===3;!ganhou&&s<60;s++){
      T.B.sql(`update partidas set semente=${s} where id='${b.id}'`);let pos=M.start();l=[];
      for(let n=0;n<160&&M.legal(pos).length&&pos.half<100;n++){const m=pos.turn==='w'?bestMove(pos,2,sorteio(s+7,n)):bestMove(pos,nivel,sorteio(s,n));l.push(lt(m));pos=M.make(pos,m)}
      ganhou=!M.legal(pos).length&&M.inCheck(pos)&&pos.turn==='b'&&l.length>30;await new Promise(r=>setTimeout(r,100)); // a conta acima trava o Node: deixa fechar as conexões paradas
    }
    assert.ok((await p('comecar',{id:b.id,nivel,cor:'w'})).ok);
    assert.equal((await p('terminar',{id:b.id,lances:'e2e5'})).erro,'partida_invalida');
    T.B.sql(`update partidas set comecou_em=now()-interval '5 min' where id='${b.id}'`);
    const t=performance.now(),r=await p('terminar',{id:b.id,lances:l.join(' ')});assert.equal(r.conta,true,JSON.stringify(r));conta++;
    console.log('ok nível',nivel,l.length,'lances,',Math.round(performance.now()-t),'ms');
    await p('terminar',{id:b.id,lances:l.join(' ')});assert.equal(+T.B.sql("select vitorias from placar where modo='ai' and periodo=periodo_de('geral')"),conta,'a mesma partida não conta duas vezes');
  }
  assert.equal(conta,3);
  assert.equal((await p('apagar')).erro,'pedido_invalido');
  console.log('TUDO OK');
}finally{T.fechar()}
process.exit();
