// Servidor local para testar o modo on-line sem Supabase: node testes/online/servidor.mjs [porta]
// JUIZ=http://localhost:8787 joga pelo juiz da Cloudflare (ver cloudflare/online/LEIA-ME.md).
// Usa a mesma lógica da função "sala", com as salas na memória e um tempo real mínimo.
import http from'node:http';import fs from'node:fs';import path from'node:path';import{createRequire}from'node:module';
import{atender}from'../../supabase/functions/sala/servico.js';
const{WebSocketServer}=createRequire(process.env.WS_DE||import.meta.url)('ws');
const RAIZ=path.resolve(import.meta.dirname,'../..');
const TIPO={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.mp4':'video/mp4','.webm':'video/webm','.webmanifest':'application/json'};
// o cliente manda os broadcasts em quadro binário: tipo, 5 tamanhos, codificação, textos e o conteúdo
function binario(b){let i=7;const ler=n=>b.subarray(i,i+=n).toString(),jr=ler(b[1]),ref=ler(b[2]),t=ler(b[3]),event=ler(b[4]);ler(b[5]);return[jr,ref,t,'broadcast',{type:'broadcast',event,payload:JSON.parse(b.subarray(i))}]}
// extra(url, Request): outras rotas, como as contas; config: conteúdo do jogar/online/config.js
export function subir(porta,{extra,config}={}){
  const salas=new Map(),socks=new Set();let adianta=0;
  const banco={
    async ler(c){const s=salas.get(c);return s?structuredClone(s):null},
    async criar(c,estado,origem){if(salas.has(c))return false;salas.set(c,{versao:1,estado:structuredClone(estado),origem});return true},
    async trocar(c,v,estado){const s=salas.get(c);if(s.versao!==v)return false;s.versao++;s.estado=structuredClone(estado);return true},
    async contar(o){return[...salas.values()].filter(s=>s.origem===o).length},async limpar(){}};
  const manda=(s,topico,ev,payload,ref=null,jr=null)=>{if(s.readyState===1)s.send(JSON.stringify([jr,ref,topico,ev,payload]))};
  const avisar=async(canal,versao)=>{for(const s of socks)if(s.topicos.has('realtime:sala:'+canal))manda(s,'realtime:sala:'+canal,'broadcast',{type:'broadcast',event:'mudou',payload:{versao}})};
  const presenca=t=>{const st={};for(const s of socks){const k=s.topicos.get(t);if(k&&k.on)st[k.chave]={metas:[{phx_ref:k.chave}]}}for(const s of socks)if(s.topicos.has(t))manda(s,t,'presence_state',st)};
  const srv=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://x');
    if(u.pathname==='/functions/v1/sala'){const b=[];for await(const c of req)b.push(c);
      const r=await atender(new Request('http://x/',{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(b):undefined}),{banco,avisar,segredo:'teste',relogio:()=>Date.now()+adianta});
      res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return}
    // o banco visto de fora, para o juiz da Cloudflare rodando com "wrangler dev" (JUIZ=<endereço dele>)
    if(process.env.JUIZ&&/^\/(rest\/v1\/salas|realtime\/v1\/api\/broadcast)$/.test(u.pathname)){
      const b=[];for await(const c of req)b.push(c);const d=b.length?JSON.parse(Buffer.concat(b)):null,q=k=>(u.searchParams.get(k)||'').replace(/^eq\./,''),c=q('codigo'),m=req.method;let r=[],st=200;
      if(u.pathname.endsWith('broadcast')){for(const x of d.messages)await avisar(x.topic.slice(5),x.payload.versao);st=202}
      else if(m==='POST')st=await banco.criar(d.codigo,d.estado,d.origem)?201:409;
      else if(m==='PATCH')r=await banco.trocar(c,+q('versao'),d.estado)?[{versao:d.versao}]:[];
      else if(m==='GET')r=q('origem')?Array(await banco.contar(q('origem'))).fill({}):[await banco.ler(c)].filter(Boolean);
      res.writeHead(st,{'Content-Type':'application/json'});res.end(JSON.stringify(r));return}
    if(extra&&/^\/(functions|rest|auth)\//.test(u.pathname)){const b=[];for await(const c of req)b.push(c);const r=await extra(u,new Request(u,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(b):undefined}));if(r){res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text());return}}
    let p=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;
    if(p==='/jogar/online/config.js'){res.writeHead(200,{'Content-Type':TIPO['.js']});res.end(config?config:process.env.REAL?fs.readFileSync(path.join(RAIZ,p)):`window.WAKO_ONLINE={url:location.origin,chave:'teste',juiz:'${process.env.JUIZ||''}'}`);return}
    p=path.join(RAIZ,path.normalize(decodeURIComponent(p)));
    if(!p.startsWith(RAIZ+path.sep)||!fs.existsSync(p)){res.writeHead(404);res.end();return}
    const tam=fs.statSync(p).size,m=/bytes=(\d+)-(\d*)/.exec(req.headers.range||''),h={'Content-Type':TIPO[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'};
    if(m){const a=+m[1],z=m[2]?+m[2]:tam-1;res.writeHead(206,{...h,'Content-Range':`bytes ${a}-${z}/${tam}`,'Content-Length':z-a+1});fs.createReadStream(p,{start:a,end:z}).pipe(res)}
    else{res.writeHead(200,{...h,'Content-Length':tam});fs.createReadStream(p).pipe(res)}
  });
  new WebSocketServer({server:srv,path:'/realtime/v1/websocket'}).on('connection',s=>{
    s.topicos=new Map();socks.add(s);
    s.on('close',()=>{socks.delete(s);for(const t of s.topicos.keys())presenca(t)});
    s.on('message',(b,bin)=>{const[jr,ref,t,ev,p]=bin?binario(b):JSON.parse(b);
      if(ev==='phx_join'){s.topicos.set(t,{chave:p.config?.presence?.key||'?',on:false});manda(s,t,'phx_reply',{status:'ok',response:{postgres_changes:[]}},ref,jr);presenca(t)}
      else if(ev==='phx_leave'){s.topicos.delete(t);manda(s,t,'phx_reply',{status:'ok',response:{}},ref,jr);presenca(t)}
      else if(ev==='heartbeat')manda(s,t,'phx_reply',{status:'ok',response:{}},ref,jr);
      else if(ev==='presence'){s.topicos.get(t).on=p.event==='track';manda(s,t,'phx_reply',{status:'ok',response:{}},ref,jr);presenca(t)}
      else if(ev==='broadcast')for(const o of socks)if(o!==s&&o.topicos.has(t))manda(o,t,'broadcast',p)})});
  return new Promise(ok=>srv.listen(porta,()=>ok({salas,adiantar:ms=>adianta+=ms,fechar:()=>{for(const s of socks)s.terminate();srv.close()}})));
}
if(process.argv[1]===import.meta.filename){const p=+process.argv[2]||8080;await subir(p);console.log('http://localhost:'+p+'/jogar/')}
