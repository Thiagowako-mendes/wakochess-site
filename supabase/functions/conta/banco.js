// Consultas da função "conta". rest(caminho, opções) fala com o PostgREST usando a chave de serviço.
export function bancoRest(rest,apagarUsuario){
  const um=async(c,o)=>(await(await rest(c,o)).json())[0]??null;
  const rpc=async(n,b)=>(await rest('rpc/'+n,{method:'POST',body:JSON.stringify(b)})).json();
  const volta={Prefer:'return=representation'};
  return{
    conta:id=>um(`contas?user_id=eq.${id}`),
    async salvar(id,novo,criar){
      const r=await rest(criar?'contas':`contas?user_id=eq.${id}`,{method:criar?'POST':'PATCH',headers:volta,body:JSON.stringify(criar?{user_id:id,...novo}:novo)});
      if(r.status===409){await r.body?.cancel();return null}
      return(await r.json())[0];
    },
    async donoDoAparelho(h){const r=await um(`aparelhos?chave_hash=eq.${h}&select=user_id,contas(apelido,avatar)`);return r&&{user_id:r.user_id,...r.contas}},
    async ligarAparelho(h,id){await(await rest('aparelhos?on_conflict=chave_hash',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify({chave_hash:h,user_id:id})})).body?.cancel()},
    async soltarAparelho(h,id){await(await rest(`aparelhos?chave_hash=eq.${h}&user_id=eq.${id}`,{method:'DELETE'})).body?.cancel()},
    posicoes:id=>rpc('posicoes',{quem:id}),
    pontos:id=>rpc('pontos',{quem:id}),
    // um bilhete em aberto por pessoa: pedir de novo devolve o mesmo, para ninguém escolher o sorteio
    async bilhete(id){
      const b=await um(`partidas?user_id=eq.${id}&modo=eq.ai&comecou_em=is.null&select=id,semente&order=criada_em&limit=1`);if(b)return b;
      // partidas largadas no meio não servem para nada depois de 7 dias
      await(await rest(`partidas?user_id=eq.${id}&fim_em=is.null&criada_em=lt.${new Date(Date.now()-7*864e5).toISOString()}`,{method:'DELETE'})).body?.cancel();
      return um('partidas?select=id,semente',{method:'POST',headers:volta,body:JSON.stringify({user_id:id,modo:'ai',semente:crypto.getRandomValues(new Int32Array(1))[0]})});
    },
    async comecar(id,quem,d){return!!await um(`partidas?id=eq.${id}&user_id=eq.${quem}&modo=eq.ai&comecou_em=is.null&select=id`,{method:'PATCH',headers:volta,body:JSON.stringify({...d,comecou_em:new Date().toISOString()})})},
    partida:(id,quem)=>um(`partidas?id=eq.${id}&user_id=eq.${quem}`),
    async partidaOnline(quem,d){
      const r=await rest('partidas?select=id',{method:'POST',headers:volta,body:JSON.stringify({user_id:quem,modo:'online',...d})});
      if(r.status!==409)return(await r.json())[0].id;
      await r.body?.cancel();return(await um(`partidas?user_id=eq.${quem}&sala=eq.${encodeURIComponent(d.sala)}&select=id`)).id;
    },
    registrar:(id,res,txt,motivo,dificil)=>rpc('registrar_partida',{partida:id,res,txt,motivo_previo:motivo,dificil}),
    sala:c=>um(`salas?codigo=eq.${c}&select=estado`),
    apagar:apagarUsuario
  };
}
// Login: o próprio Supabase confere e diz quem é. apagar() remove a conta e tudo o que é dela.
export function loginRest(url,chave){
  const H={apikey:chave,'Content-Type':'application/json'};
  if(chave.startsWith('eyJ'))H.Authorization='Bearer '+chave; // só as chaves antigas são JWT
  return{
    async apagar(id){const r=await fetch(url+'/auth/v1/admin/users/'+id,{method:'DELETE',headers:H});if(!r.ok)throw new Error('apagar '+r.status);await r.body?.cancel()},
    async usuario(req){
      const a=req.headers.get('authorization')||'';if(!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(a))return null;
      const r=await fetch(url+'/auth/v1/user',{headers:{apikey:chave,Authorization:a}});
      if(!r.ok){await r.body?.cancel();if(r.status>=500||r.status===429)throw new Error('login '+r.status);return null}
      const u=await r.json();return u.id?{id:u.id}:null;
    }
  };
}
