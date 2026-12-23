// Mede a escada de força da campanha: cada degrau joga contra o anterior e deve ganhar a maioria.
// Uso, com o site servido em http://localhost:8000 (python3 -m http.server): node ferramentas/testar-campanha.js [partidas] [tempo do chefão em ms]
const{chromium}=require('playwright');
(async()=>{
  const N=+process.argv[2]||12,MS=+process.argv[3]||300,b=await chromium.launch();
  await Promise.all([1,2,3,4,5].map(async i=>{
    const p=await b.newPage();await p.goto('http://localhost:8000/jogar/');await p.waitForFunction(()=>window.WK&&WK.campanha&&document.getElementById('load').hidden);
    const r=await p.evaluate(async([i,N,MS])=>{
      const X=WK,F=X.campanha.FORCA.map(f=>f.ms?{...f,ms:MS}:f),pensa=new Function(X.motor()+';'+X.campanha.pensa+';return pensa')();
      const placar={ganhou:0,empatou:0,perdeu:0,lances:0};
      for(let g=0;g<N;g++){
        let pos=X.start(),keys=[X.key(pos)],w=null,forte=g%2?'w':'b';
        for(let n=0;n<240;n++){
          if(!X.legal(pos).length){w=X.inCheck(pos)?(pos.turn==='w'?'b':'w'):null;break}
          if(pos.half>=100||keys.filter(k=>k===keys[keys.length-1]).length>=3)break;
          const m=pensa(pos,keys.filter((k,i)=>keys.indexOf(k)!==i),F[pos.turn===forte?i:i-1]);
          pos=X.make(pos,m);keys.push(X.key(pos));placar.lances++;if(n%10===0)await new Promise(r=>setTimeout(r));
        }
        placar[!w?'empatou':w===forte?'ganhou':'perdeu']++;
      }
      return placar},[i,N,MS]);
    console.log('degrau '+(i+1)+' contra '+i+':',JSON.stringify(r));
  }));
  await b.close();
})();
