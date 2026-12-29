// Regras do banco para os cenários protegidos: node --test testes/conta/acessos.test.mjs (precisa só do Postgres 16)
import test from'node:test';import assert from'node:assert/strict';import{execFileSync}from'node:child_process';import fs from'node:fs';import os from'node:os';import path from'node:path';
const BIN=process.env.PGBIN||'/usr/lib/postgresql/16/bin',root=process.getuid&&process.getuid()===0,dir=fs.mkdtempSync(path.join(os.tmpdir(),'wako-ac-')),porta='54391';
if(root)execFileSync('chown',['postgres',dir]);
const como=(c,a,o={})=>root?execFileSync('runuser',['-u','postgres','--',c,...a],{cwd:'/',stdio:'ignore',...o}):execFileSync(c,a,{stdio:'ignore',...o});
const sql=t=>execFileSync('psql',['-h','127.0.0.1','-p',porta,'-U','postgres','-v','ON_ERROR_STOP=1','-Atq'],{input:t,stdio:['pipe','pipe','pipe']}).toString().trim();
const A='11111111-1111-1111-1111-111111111111',B='22222222-2222-2222-2222-222222222222',como_=(u,q)=>sql(`set request.uid='${u}';set role authenticated;${q}`);
test.before(()=>{como(BIN+'/initdb',['-D',dir+'/d','-U','postgres','-A','trust','-E','UTF8']);como(BIN+'/pg_ctl',['-D',dir+'/d','-l',dir+'/log','-w','-o',`-p ${porta} -k ${dir} -c listen_addresses=127.0.0.1`,'start']);
  sql(`create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;create schema auth;create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.uid',true),'')::uuid$$;grant usage on schema auth,public to anon,authenticated,service_role;
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;insert into auth.users values('${A}'),('${B}');`);
  for(const m of['20261230000000_acessos','20261231120000_partida_de_prova'])sql(fs.readFileSync(new URL('../../supabase/migrations/'+m+'.sql',import.meta.url),'utf8'))});
test.after(()=>{try{como(BIN+'/pg_ctl',['-D',dir+'/d','-m','immediate','stop'])}catch{}fs.rmSync(dir,{recursive:true,force:true})});
test('cada pessoa só vê o que é dela e ainda vale',()=>{
  sql(`set role service_role;insert into public.acessos(user_id,cenario,ate,origem) values('${A}','*',now()+interval '1 day','assinatura'),('${A}','selva',now()-interval '1 day','assinatura'),('${A}','gelo',now()+interval '1 day','assinatura'),('${A}','gelo',null,'premio')`);
  assert.equal(como_(A,'select cenario,ate is null from public.meus_cenarios() order by 1'),'*|f\ngelo|t');assert.equal(como_(B,'select * from public.meus_cenarios()'),'');
});
test('ninguém lê, grava nem se dá acesso pelo navegador',()=>{
  for(const q of['select * from public.acessos',`insert into public.acessos(user_id,cenario,origem) values('${B}','*','cortesia')`,'update public.acessos set ate=null','delete from public.acessos'])assert.throws(()=>como_(B,q),/permission denied/);
  assert.throws(()=>sql('set role anon;select * from public.meus_cenarios()'),/permission denied/);
});
test('partida de prova: uma por pessoa em cada cenário, até acabar',()=>{
  const ve=u=>como_(u,"select cenario,ate>now(),prova from public.meus_cenarios() where cenario='selva'"),comeca=(u,k='selva')=>como_(u,`select public.comecar_prova('${k}')>now()+interval '3 hours'`);
  assert.equal(comeca(B),'t');assert.equal(ve(B),'selva|t|t');assert.equal(comeca(B),'t','recarregar a página continua a mesma');
  como_(B,"select public.encerrar_prova('selva')");assert.equal(ve(B),'selva|f|t');
  assert.equal(comeca(B),'','não repete');assert.equal(comeca(B,'gelo'),'','cenário fora da lista');
  sql(`insert into public.acessos(user_id,cenario,origem) values('${B}','selva','premio')`);assert.equal(como_(B,"select ate is null,prova from public.meus_cenarios()"),'t|f','prêmio abre de vez');
  for(const f of["comecar_prova('selva')","encerrar_prova('selva')"])assert.throws(()=>sql('set role anon;select public.'+f),/permission denied/);
});
test('apagar a conta apaga os acessos',()=>{sql(`delete from auth.users where id='${A}'`);assert.equal(sql(`select count(*) from public.acessos where user_id='${A}'`),'0')});
