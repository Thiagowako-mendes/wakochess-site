// Regras do apelido e do personagem. O apelido aparece para todo mundo, inclusive crianças.
export const CENARIOS=['agua','castelo','ceu','coliseu','cristal','deserto','egito','floresta','fortaleza','gelo','industria','selva'];
export const avatarOk=a=>{const m=/^([a-z]+)-[wb][PRNBQK]$/.exec(typeof a==='string'?a:'');return!!m&&CENARIOS.includes(m[1])};
// sem acento, maiúscula nem sinal
export const chaveDe=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const RESERVADOS=/^(wako(chess|project|digital|360)?|oficial|admin\w*|administrador|suporte|support|moderador|moderator|mod|staff|sistema|system|computador|computer|adversario|opponent|voce|you|anonimo|null|undefined)\d*$/;
// procurados em qualquer parte do nome
const FORTES=['caralho','porra','buceta','boceta','merda','foder','fodase','fodido','piroca','punheta','putaria','putinha','filhodaputa','cuzao','arrombad','viado','boquete','xoxota','estupr','pedofil','nazis','hitler','macaconegr','fuck','shit','bitch','cunt','nigger','nigga','faggot','penis','vagina','porn','rapist','whore','slut','asshole','dickhead','blowjob'];
// só quando o nome é isso mesmo
const EXATOS=['puta','puto','cu','cuzinho','pinto','rola','pau','cock','dick','sex','sexo','anal','anus','rape','kkk','ss88','bicha','tits','pussy'];
const letras=s=>s.replace(/0/g,'o').replace(/1/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/7/g,'t').replace(/@/g,'a');
export function conferirApelido(s){
  s=typeof s==='string'?s.normalize('NFC').trim():'';
  if(!/^[\p{Script=Latin}\d](?:[\p{Script=Latin}\d_.-]{1,14})[\p{Script=Latin}\d]$/u.test(s))return{erro:'apelido_formato'};
  const k=chaveDe(s);
  if(k.length<3||!/[a-z]/.test(k))return{erro:'apelido_formato'};
  if((k.match(/\d/g)||[]).length>=7)return{erro:'apelido_telefone'};
  if(RESERVADOS.test(k)||RESERVADOS.test(letras(k)))return{erro:'apelido_reservado'};
  for(const v of new Set([k,letras(k),letras(k).replace(/(.)\1+/g,'$1'),k.replace(/\d+/g,'')]))if(FORTES.some(x=>v.includes(x))||EXATOS.includes(v))return{erro:'apelido_improprio'};
  return{apelido:s,chave:k};
}
