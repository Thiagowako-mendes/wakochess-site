// Postgres + PostgREST locais com as migrations do repositório, para testar as contas sem tocar no servidor de verdade.
// Precisa de Postgres 16 e do binário do PostgREST (PGRST=<caminho>). O login (auth) é simulado.
import{execFileSync,spawn}from'node:child_process';import fs from'node:fs';import os from'node:os';import path from'node:path';
import{bancoRest}from'../../supabase/functions/conta/banco.js';
const BIN=process.env.PGBIN||'/usr/lib/postgresql/16/bin',RAIZ=path.resolve(import.meta.dirname,'../..');
export async function subirBanco(porta){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wako-pg-')),root=process.getuid&&process.getuid()===0;
  if(root)execFileSync('chown',['postgres',dir]);
  const como=(c,a,o={})=>root?execFileSync('runuser',['-u','postgres','--',c,...a],{stdio:['pipe','pipe','pipe'],cwd:'/',...o}):execFileSync(c,a,{stdio:['pipe','pipe','pipe'],...o});
  como(BIN+'/initdb',['-D',dir+'/d','-U','postgres','-A','trust','-E','UTF8']);
  como(BIN+'/pg_ctl',['-D',dir+'/d','-l',dir+'/log','-w','-o',`-p ${porta} -k ${dir} -c listen_addresses=127.0.0.1 -c fsync=off`,'start'],{stdio:'ignore'});
  const sql=t=>execFileSync('psql',['-h','127.0.0.1','-p',porta,'-U','postgres','-v','ON_ERROR_STOP=1','-Atq'],{input:t}).toString().trim();
  sql(`create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;
    create schema auth;create table auth.users(id uuid primary key default gen_random_uuid(),email text unique,last_sign_in_at timestamptz);create table auth.sessions(user_id uuid,created_at timestamptz default now(),refreshed_at timestamp);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.uid',true),'')::uuid$$;grant usage on schema auth to anon,authenticated,service_role;
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
    grant usage on schema public to anon,authenticated,service_role;`);
  for(const f of fs.readdirSync(RAIZ+'/supabase/migrations').sort())sql(fs.readFileSync(RAIZ+'/supabase/migrations/'+f,'utf8'));
  const procs=[],api={};
  // uma porta com os poderes da função (service_role) e outra com os do navegador (anon)
  for(const[papel,p]of[['service_role',porta+1],['anon',porta+2]]){
    procs.push(spawn(process.env.PGRST||'postgrest',[],{stdio:'ignore',env:{...process.env,PGRST_DB_URI:`postgres://postgres@127.0.0.1:${porta}/postgres`,PGRST_DB_SCHEMAS:'public',PGRST_DB_ANON_ROLE:papel,PGRST_SERVER_PORT:String(p),PGRST_SERVER_HOST:'127.0.0.1'}}));
    api[papel]=`http://127.0.0.1:${p}/`;
    for(let i=0;;i++){try{if((await fetch(api[papel])).ok)break}catch{}if(i>100)throw new Error('PostgREST não subiu');await new Promise(r=>setTimeout(r,100))}
  }
  const rest=async(c,o={})=>{const r=await fetch(api.service_role+c,{...o,headers:{'Content-Type':'application/json',...o.headers}});if(!r.ok&&r.status!==409)throw new Error('banco '+r.status+' '+await r.text());return r};
  return{sql,api,banco:bancoRest(rest,async id=>{sql(`delete from auth.users where id='${id}'`)}),
    fechar(){for(const p of procs)p.kill();try{como(BIN+'/pg_ctl',['-D',dir+'/d','-m','immediate','stop'])}catch{}fs.rmSync(dir,{recursive:true,force:true})}};
}
