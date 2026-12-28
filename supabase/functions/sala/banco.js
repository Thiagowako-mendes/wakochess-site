// Banco e aviso em tempo real das salas, falando com o Supabase pela chave de serviço.
// Usado pelo juiz na Cloudflare (cloudflare/online) e pela função "sala" do Supabase.
export function ligarSupabase(url,chave){
  const H={apikey:chave,'Content-Type':'application/json'};
  if(chave.startsWith('eyJ'))H.Authorization='Bearer '+chave; // só as chaves antigas são JWT
  const antes=ms=>new Date(Date.now()-ms).toISOString();
  async function rest(caminho,op={}){
    const r=await fetch(url+'/rest/v1/'+caminho,{...op,headers:{...H,...op.headers}});
    if(!r.ok&&r.status!==409)throw new Error('banco '+r.status+' '+await r.text());
    return r;
  }
  const banco={
    async ler(codigo){return(await(await rest(`salas?codigo=eq.${codigo}&select=versao,estado`)).json())[0]??null},
    async criar(codigo,estado,origem){
      const r=await rest('salas',{method:'POST',body:JSON.stringify({codigo,estado,origem})});
      await r.body?.cancel();return r.status!==409;
    },
    async trocar(codigo,versao,estado){
      const r=await rest(`salas?codigo=eq.${codigo}&versao=eq.${versao}&select=versao`,{method:'PATCH',headers:{Prefer:'return=representation'},
        body:JSON.stringify({versao:versao+1,estado,atualizada_em:new Date().toISOString()})});
      return(await r.json()).length===1;
    },
    async contar(origem){return(await(await rest(`salas?origem=eq.${origem}&criada_em=gt.${antes(36e5)}&select=codigo&limit=30`)).json()).length},
    // salas paradas há mais de 7 dias são apagadas
    async limpar(){await(await rest(`salas?atualizada_em=lt.${antes(7*864e5)}`,{method:'DELETE'})).body?.cancel()},
  };
  // O aviso só diz "mudou"; o jogo busca o estado no juiz, então um aviso falso não engana ninguém.
  async function avisar(canal,versao){
    try{
      const r=await fetch(url+'/realtime/v1/api/broadcast',{method:'POST',headers:H,body:JSON.stringify({messages:[{topic:'sala:'+canal,event:'mudou',payload:{versao}}]})});
      if(!r.ok)console.error('aviso',r.status,await r.text());else await r.body?.cancel();
    }catch(x){console.error('aviso',x)}
  }
  return{rest,banco,avisar};
}
