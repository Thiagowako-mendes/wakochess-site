// Lógica pura de uma sala on-line: não conhece banco nem rede, só recebe o estado e devolve o novo.
// O servidor é o juiz: valida cada lance, controla o relógio e decide o resultado.
import{start,make,legal,key,inCheck,insufficient,opp,sqName}from'./motor.js';

// "minutos+acréscimo por lance em segundos" (1 a 180 min, 0 a 60 s) ou "livre", sem relógio
export function lerRitmo(t){
  if(t==='livre')return null;
  const m=/^([1-9]\d{0,2})\+(0|[1-9]\d?)$/.exec(typeof t==='string'?t:'');
  if(!m||+m[1]>180||+m[2]>60)throw new Erro('pedido_invalido');
  return[+m[1],+m[2]];
}
// Bullet: menos de 3 minutos para cada um, contando o acréscimo de 40 lances (a mesma conta está em jogar/online/online.js). É sempre sem animação
export const ehBullet=t=>{const r=lerRitmo(t);return!!r&&r[0]*60+r[1]*40<180};
export const CENARIOS=['agua','castelo','ceu','coliseu','cristal','deserto','egito','floresta','fortaleza','gelo','industria','selva'];
export const PAUSA_DUELO=11000;   // vídeo de 5 s + entrada e saída dos personagens + folga para carregar
export const PAUSA_LANCE=500;     // a peça deslizando
export const AUSENCIA=60000;      // tempo para voltar depois de cair

export class Erro extends Error{constructor(cod){super(cod);this.cod=cod}}
const lanceTxt=m=>sqName(m.f)+sqName(m.t)+(m.pr||'');

function relogioNovo(ritmo){const r=lerRitmo(ritmo);return r?{w:r[0]*60000,b:r[0]*60000}:null}
export function criar({ritmo,cor,duelo,cenario,canal},eu,sorte){
  if(!CENARIOS.includes(cenario)||!['w','b','s'].includes(cor))throw new Erro('pedido_invalido');
  const c=cor==='s'?(sorte<.5?'w':'b'):cor;
  return{canal,status:'esperando',ritmo,duelo:!!duelo,anim:{w:!!duelo,b:!!duelo},cenario,jog:{w:null,b:null,[c]:eu},partida:1,lances:[],rel:relogioNovo(ritmo),em:null,fim:null,empate:null,empateEm:{w:-1,b:-1},revanche:null,aus:{w:null,b:null}};
}
export const corDe=(e,eu)=>e.jog.w===eu?'w':e.jog.b===eu?'b':null;
export const vez=e=>e.lances.length%2?'b':'w';

// Com ou sem animação é de cada um (anim). Sala criada antes disso só tem "duelo", igual para os dois.
const animDe=e=>ehBullet(e.ritmo)?{w:false,b:false}:e.anim||{w:e.duelo,b:e.duelo};
// Até quando o relógio de `outro` espera depois do lance de `cor`: só para enquanto a tela dele mostra a luta.
// Se quem jogou está sem animação, pode responder antes de o outro terminar de ver a luta anterior (ve): conta o que falta.
function soltaRelogio(e,cor,outro,cap,agora){
  const a=animDe(e),ve=e.ve||{w:0,b:0},base=a[outro]&&!a[cor]?Math.max(agora,ve[outro]):agora;
  const em=base+(cap&&a[outro]?PAUSA_DUELO:PAUSA_LANCE);
  if(cap)e.ve={[cor]:a[cor]?agora+PAUSA_DUELO:0,[outro]:a[outro]?em:0};
  return em;
}
export function entrar(e,eu,duelo){
  const c=corDe(e,eu);if(c)return c;
  if(e.status!=='esperando')throw new Erro(e.fim&&e.fim.t==='cancelada'?'nao_existe':'cheia');
  const l=e.jog.w?'b':'w';e.jog[l]=eu;if(typeof duelo==='boolean')e.anim={...animDe(e),[l]:duelo};e.status='jogando';return l;
}
// Os lances guardados já foram conferidos: cada um é montado direto do texto, sem procurar entre os possíveis.
// O juiz tem só 10 ms de processador por pedido na Cloudflare grátis, e procurar passava disso em partida longa.
const casa=t=>(8-t[1])*8+t.charCodeAt(0)-97;
function lerLance(pos,x){
  const f=casa(x),t=casa(x.slice(2)),p=pos.b[f].toLowerCase(),alvo=pos.b[t],m={f,t,cap:alvo?alvo.toLowerCase():null};
  if(x[4])m.pr=x[4];
  if(p==='p'){if(Math.abs(t-f)===16)m.dbl=1;else if((t-f)%8&&!alvo){m.ep=1;m.cap='p'}}
  else if(p==='k'&&Math.abs(t-f)===2)m.castle=1;
  return m;
}
// todas as posições da partida, da primeira à atual
export function repassar(e){
  const ps=[start()];for(const x of e.lances)ps.push(make(ps[ps.length-1],lerLance(ps[ps.length-1],x)));
  return ps;
}
function terminar(e,fim){e.status='fim';e.fim=fim;e.em=null;e.empate=null;e.revanche=null;e.aus={w:null,b:null}}
function conferirRelogio(e,agora){
  if(e.status!=='jogando'||!e.rel||!e.em)return false;
  const v=vez(e),sobra=e.rel[v]-Math.max(0,agora-e.em);
  if(sobra>0)return false;
  e.rel[v]=0;
  // quem só tem o rei não pode dar mate: tempo esgotado contra ele é empate
  const soRei=!repassar(e).pop().b.some(p=>p&&p.toLowerCase()!=='k'&&(p===p.toUpperCase()?'w':'b')===opp(v));
  terminar(e,soRei?{t:'tempo_empate'}:{t:'tempo',w:opp(v)});return true;
}

// Aplica uma ação do jogador `cor`. Devolve true se algo mudou. Lança Erro se não pode.
export function agir(e,cor,acao,d,agora){
  let mudou=false;
  if(e.aus[cor]){e.aus[cor]=null;mudou=true}
  if(conferirRelogio(e,agora))return true;
  const outro=opp(cor),jogando=e.status==='jogando';
  switch(acao){
    case'estado':return mudou;
    case'lance':{
      const t=String(d.lance||'');
      if(d.partida===e.partida&&Number.isInteger(d.n)&&e.lances[d.n]===t)return mudou; // reenvio do mesmo lance
      if(!jogando)throw new Erro('nao_esta_em_jogo');
      if(d.partida!==e.partida||d.n!==e.lances.length||vez(e)!==cor)throw new Erro('fora_de_vez');
      const ps=repassar(e),pos=ps[ps.length-1],m=legal(pos).find(x=>lanceTxt(x)===t);
      if(!m)throw new Erro('lance_ilegal');
      if(e.rel&&e.em)e.rel[cor]+=lerRitmo(e.ritmo)[1]*1000-Math.max(0,agora-e.em);
      e.lances.push(t);if(e.empate===outro)e.empate=null;
      const np=make(pos,m);
      // uma posição só se repete depois da última captura ou lance de peão
      const k=key(np),iguais=np.half<8?0:ps.slice(-np.half).filter(x=>key(x)===k).length;
      if(!legal(np).length)terminar(e,inCheck(np)?{t:'mate',w:cor}:{t:'stale'});
      else if(np.half>=100)terminar(e,{t:'50'});
      else if(iguais>=2)terminar(e,{t:'rep'});
      else if(insufficient(np.b))terminar(e,{t:'mat'});
      // o relógio só começa depois que os dois fizeram o primeiro lance
      else e.em=e.rel&&e.lances.length>=2?soltaRelogio(e,cor,outro,!!m.cap,agora):null;
      return true}
    case'animacao':{
      const a=animDe(e);if(typeof d.liga!=='boolean')throw new Erro('pedido_invalido');if(a[cor]===d.liga||ehBullet(e.ritmo))return mudou;
      e.anim={...a,[cor]:d.liga};return true}
    case'desistir':
      if(e.status==='esperando'){terminar(e,{t:'cancelada'});return true}
      if(!jogando)return mudou;
      terminar(e,{t:'desistencia',w:outro});return true;
    case'empate':
      if(!jogando)throw new Erro('nao_esta_em_jogo');
      if(e.empate===outro){terminar(e,{t:'acordo'});return true}
      if(e.empate===cor)return mudou;
      // uma proposta por lance, para ninguém insistir sem parar
      if(e.lances.length<2||e.empateEm[cor]===e.lances.length)throw new Erro('espere_para_propor');
      e.empate=cor;e.empateEm[cor]=e.lances.length;return true;
    case'recusar':if(e.empate!==outro)return mudou;e.empate=null;return true;
    case'ausente':
      if(!jogando||e.lances.length<2)return mudou;
      if(!e.aus[outro]){e.aus[outro]=agora;return true}
      if(agora-e.aus[outro]>=AUSENCIA){terminar(e,{t:'abandono',w:cor});return true}
      return mudou;
    case'revanche':
      if(e.status!=='fim'||!e.jog.w||!e.jog.b)throw new Erro('nao_esta_em_jogo');
      if(e.revanche!==outro){if(e.revanche===cor)return mudou;e.revanche=cor;return true}
      Object.assign(e,{status:'jogando',jog:{w:e.jog.b,b:e.jog.w},anim:{w:animDe(e).b,b:animDe(e).w},ve:null,partida:e.partida+1,lances:[],rel:relogioNovo(e.ritmo),em:null,fim:null,empate:null,empateEm:{w:-1,b:-1},revanche:null,aus:{w:null,b:null}});
      return true;
  }
  throw new Erro('pedido_invalido');
}
export function publico(e,cor,codigo,versao,agora){
  const{jog,empateEm,ve,...r}=e;return{...r,anim:animDe(e),cor,codigo,versao,agora};
}
