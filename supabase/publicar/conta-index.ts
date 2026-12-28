// ../../home/user/wakochess-site/supabase/functions/sala/motor.js
var KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
var KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
var DI = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
var OR = [[-1, 0], [1, 0], [0, -1], [0, 1]];
var isW = (p) => p === p.toUpperCase();
var sideOf = (p) => p ? isW(p) ? "w" : "b" : null;
var opp = (s) => s === "w" ? "b" : "w";
var sqName = (i) => "abcdefgh"[i & 7] + (8 - (i >> 3));
function start() {
  const b = Array(64).fill(null);
  const back = "rnbqkbnr";
  for (let c = 0; c < 8; c++) {
    b[c] = back[c];
    b[8 + c] = "p";
    b[48 + c] = "P";
    b[56 + c] = back[c].toUpperCase();
  }
  return { b, turn: "w", cast: "KQkq", ep: -1, half: 0, full: 1 };
}
function attacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7, W = by === "w";
  const at = (rr, cc) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8 ? b[rr * 8 + cc] : void 0;
  const pr = W ? r + 1 : r - 1, P = W ? "P" : "p";
  if (at(pr, c - 1) === P || at(pr, c + 1) === P) return true;
  const N = W ? "N" : "n", K = W ? "K" : "k", B = W ? "B" : "b", Rk = W ? "R" : "r", Q = W ? "Q" : "q";
  for (const [dr, dc] of KN) if (at(r + dr, c + dc) === N) return true;
  for (const [dr, dc] of KG) if (at(r + dr, c + dc) === K) return true;
  for (const [dr, dc] of DI) {
    let rr = r + dr, cc = c + dc, p;
    while ((p = at(rr, cc)) !== void 0) {
      if (p) {
        if (p === B || p === Q) return true;
        break;
      }
      rr += dr;
      cc += dc;
    }
  }
  for (const [dr, dc] of OR) {
    let rr = r + dr, cc = c + dc, p;
    while ((p = at(rr, cc)) !== void 0) {
      if (p) {
        if (p === Rk || p === Q) return true;
        break;
      }
      rr += dr;
      cc += dc;
    }
  }
  return false;
}
function inCheck(pos, side) {
  side = side || pos.turn;
  const k = pos.b.indexOf(side === "w" ? "K" : "k");
  return k >= 0 && attacked(pos.b, k, opp(side));
}
function gen(pos, capsOnly) {
  const b = pos.b, s = pos.turn, ms = [];
  const add = (f, t, o) => {
    const cap = b[t];
    ms.push(Object.assign({ f, t, cap: cap ? cap.toLowerCase() : null }, o));
  };
  for (let f = 0; f < 64; f++) {
    const p = b[f];
    if (!p || sideOf(p) !== s) continue;
    const k = p.toLowerCase(), r = f >> 3, c = f & 7;
    if (k === "p") {
      const d = s === "w" ? -1 : 1, sr = s === "w" ? 6 : 1, lr = s === "w" ? 0 : 7;
      const pushP = (t, o) => {
        if (t >> 3 === lr) for (const pr of "qrbn") add(f, t, Object.assign({ pr }, o));
        else add(f, t, o);
      };
      const t1 = f + d * 8;
      if (!capsOnly && t1 >= 0 && t1 < 64 && !b[t1]) {
        pushP(t1);
        const t2 = f + d * 16;
        if (r === sr && !b[t2]) add(f, t2, { dbl: 1 });
      }
      for (const dc of [-1, 1]) {
        const cc = c + dc;
        if (cc < 0 || cc > 7) continue;
        const t = (r + d) * 8 + cc;
        if (b[t] && sideOf(b[t]) !== s) pushP(t);
        else if (t === pos.ep) {
          ms.push({ f, t, ep: 1, cap: "p" });
        }
      }
      continue;
    }
    const step = (dirs, slide) => {
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const t = rr * 8 + cc;
          if (b[t]) {
            if (sideOf(b[t]) !== s) add(f, t);
            break;
          }
          if (!capsOnly) add(f, t);
          if (!slide) break;
          rr += dr;
          cc += dc;
        }
      }
    };
    if (k === "n") step(KN, 0);
    else if (k === "b") step(DI, 1);
    else if (k === "r") step(OR, 1);
    else if (k === "q") {
      step(DI, 1);
      step(OR, 1);
    } else if (k === "k") {
      step(KG, 0);
      if (!capsOnly) {
        const o = opp(s), base = s === "w" ? 56 : 0, K = s === "w" ? "K" : "Q", Qc = s === "w" ? "Q" : "q", Kc = s === "w" ? "K" : "k";
        if (f === base + 4 && !attacked(b, f, o)) {
          if (pos.cast.includes(Kc) && !b[base + 5] && !b[base + 6] && b[base + 7] === (s === "w" ? "R" : "r") && !attacked(b, base + 5, o) && !attacked(b, base + 6, o)) add(f, base + 6, { castle: 1 });
          if (pos.cast.includes(Qc) && !b[base + 3] && !b[base + 2] && !b[base + 1] && b[base] === (s === "w" ? "R" : "r") && !attacked(b, base + 3, o) && !attacked(b, base + 2, o)) add(f, base + 2, { castle: 1 });
        }
      }
    }
  }
  return ms;
}
var CR = { 60: "KQ", 4: "kq", 63: "K", 56: "Q", 7: "k", 0: "q" };
function make(pos, m) {
  const b = pos.b.slice(), p = b[m.f], W = isW(p);
  b[m.t] = m.pr ? W ? m.pr.toUpperCase() : m.pr : p;
  b[m.f] = null;
  if (m.ep) b[W ? m.t + 8 : m.t - 8] = null;
  if (m.castle) {
    const rk = { 62: [63, 61], 58: [56, 59], 6: [7, 5], 2: [0, 3] }[m.t];
    b[rk[1]] = b[rk[0]];
    b[rk[0]] = null;
  }
  let cast = pos.cast;
  for (const sq of [m.f, m.t]) if (CR[sq]) for (const ch of CR[sq]) cast = cast.replace(ch, "");
  return { b, turn: opp(pos.turn), cast, ep: m.dbl ? (m.f + m.t) / 2 : -1, half: p.toLowerCase() === "p" || m.cap ? 0 : pos.half + 1, full: pos.full + (pos.turn === "b" ? 1 : 0) };
}
function legal(pos) {
  return gen(pos).filter((m) => !inCheck(make(pos, m), pos.turn));
}
var key = (pos) => pos.b.map((x) => x || ".").join("") + pos.turn + pos.cast + pos.ep;
function insufficient(b) {
  const o = b.filter((p) => p && p.toLowerCase() !== "k");
  return o.length === 0 || o.length === 1 && "nb".includes(o[0].toLowerCase());
}

// ../../home/user/wakochess-site/supabase/functions/conta/ia.js
var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
var R5 = [-5, 0, 0, 0, 0, 0, 0, -5];
var PST = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, ...R5, ...R5, ...R5, ...R5, ...R5, 0, 0, 0, 5, 5, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20]
};
function evalW(b) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const k = p.toLowerCase();
    if (isW(p)) s += VAL[k] + PST[k][i];
    else s -= VAL[k] + PST[k][i ^ 56];
  }
  return s;
}
var evalSide = (pos) => pos.turn === "w" ? evalW(pos.b) : -evalW(pos.b);
var order = (ms) => ms.sort((a, b) => (b.cap ? VAL[b.cap] * 10 : 0) + (b.pr ? 800 : 0) - ((a.cap ? VAL[a.cap] * 10 : 0) + (a.pr ? 800 : 0)));
var MATE = 1e6;
function qs(pos, a, be, d) {
  const st = evalSide(pos);
  if (st >= be) return be;
  if (st > a) a = st;
  if (d >= 5) return a;
  for (const m of order(gen(pos, true))) {
    const np = make(pos, m);
    if (inCheck(np, pos.turn)) continue;
    const v = -qs(np, -be, -a, d + 1);
    if (v >= be) return be;
    if (v > a) a = v;
  }
  return a;
}
function ab(pos, depth, a, be, ply, useQ) {
  const ms = legal(pos);
  if (!ms.length) return inCheck(pos) ? -(MATE - ply) : 0;
  if (depth === 0) return useQ ? qs(pos, a, be, 0) : evalSide(pos);
  for (const m of order(ms)) {
    const v = -ab(make(pos, m), depth - 1, -be, -a, ply + 1, useQ);
    if (v >= be) return be;
    if (v > a) a = v;
  }
  return a;
}
function bestMove(pos, lvl, rnd = Math.random) {
  const ms = order(legal(pos));
  if (!ms.length) return null;
  const depth = lvl === 1 ? 1 : lvl === 2 ? 2 : 4, noise = lvl === 1 ? 140 : lvl === 2 ? 20 : 0, useQ = lvl > 1;
  let best = null, bv = -Infinity;
  for (const m of ms) {
    const v = -ab(make(pos, m), depth - 1, -Infinity, best && !noise ? -bv : Infinity, 1, useQ) + rnd() * noise;
    if (v > bv) {
      bv = v;
      best = m;
    }
  }
  return best;
}

// ../../home/user/wakochess-site/supabase/functions/conta/conferir.js
var LANCES_MINIMOS = 15;
var TEMPO_MINIMO = 3e4;
var lanceTxt = (m) => sqName(m.f) + sqName(m.t) + (m.pr || "");
function sorteio(semente, n) {
  let a = (semente ^ Math.imul(n + 1, 2654435761)) >>> 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function repassar(txt) {
  let pos = start();
  const antes = [], chaves = [key(pos)];
  for (const t of txt) {
    const m = legal(pos).find((x) => lanceTxt(x) === t);
    if (!m) return null;
    antes.push({ pos, m });
    pos = make(pos, m);
    chaves.push(key(pos));
  }
  let fim = null;
  if (!legal(pos).length) fim = inCheck(pos) ? { t: "mate", w: opp(pos.turn) } : { t: "stale" };
  else if (pos.half >= 100) fim = { t: "50" };
  else if (chaves.filter((k) => k === chaves.at(-1)).length >= 3) fim = { t: "rep" };
  else if (insufficient(pos.b)) fim = { t: "mat" };
  return { antes, fim };
}
function dificilOk(pos, m, acabou = () => false) {
  const ms = order(legal(pos)), i = ms.findIndex((x) => lanceTxt(x) === lanceTxt(m)), v = -ab(make(pos, m), 3, -Infinity, Infinity, 1, true);
  for (let k = 0; k < ms.length; k++) {
    if (k === i) continue;
    if (acabou()) return true;
    const alvo = k < i ? v - 1 : v;
    if (-ab(make(pos, ms[k]), 3, -alvo - 1, -alvo, 1, true) > alvo) return false;
  }
  return true;
}
function conferirAI({ lances, nivel, cor, semente }, { prazo = 600, agora = () => performance.now(), acaso = Math.random } = {}) {
  const r = repassar(lances);
  if (!r || !r.fim) return null;
  const res = !r.fim.w ? "e" : r.fim.w === cor ? "v" : "d";
  if (res !== "v") return { res, motivo: null };
  if (Math.ceil(lances.length / 2) < LANCES_MINIMOS) return { res, motivo: "curta" };
  const dele = r.antes.map((x, n) => ({ ...x, n })).filter((x) => x.pos.turn !== cor), ultimo = dele.pop();
  for (let i = dele.length - 1; i > 0; i--) {
    const j = Math.floor(acaso() * (i + 1));
    [dele[i], dele[j]] = [dele[j], dele[i]];
  }
  const t0 = agora(), acabou = () => agora() - t0 > prazo;
  for (const { pos, m, n } of [ultimo, ...dele]) {
    const ok = nivel === 3 ? dificilOk(pos, m, acabou) : lanceTxt(bestMove(pos, nivel, sorteio(semente, n))) === lanceTxt(m);
    if (!ok) return { res, motivo: "nao_confere" };
    if (acabou()) break;
  }
  return { res, motivo: null };
}

// ../../home/user/wakochess-site/supabase/functions/conta/apelido.js
var CENARIOS = ["agua", "castelo", "ceu", "coliseu", "cristal", "deserto", "egito", "floresta", "fortaleza", "gelo", "industria", "selva"];
var avatarOk = (a) => {
  const m = /^([a-z]+)-[wb][PRNBQK]$/.exec(typeof a === "string" ? a : "");
  return !!m && CENARIOS.includes(m[1]);
};
var chaveDe = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
var RESERVADOS = /^(wako(chess|project|digital|360)?|oficial|admin\w*|administrador|suporte|support|moderador|moderator|mod|staff|sistema|system|computador|computer|adversario|opponent|voce|you|anonimo|null|undefined)\d*$/;
var FORTES = ["caralho", "porra", "buceta", "boceta", "merda", "foder", "fodase", "fodido", "piroca", "punheta", "putaria", "putinha", "filhodaputa", "cuzao", "arrombad", "viado", "boquete", "xoxota", "estupr", "pedofil", "nazis", "hitler", "macaconegr", "fuck", "shit", "bitch", "cunt", "nigger", "nigga", "faggot", "penis", "vagina", "porn", "rapist", "whore", "slut", "asshole", "dickhead", "blowjob"];
var EXATOS = ["puta", "puto", "cu", "cuzinho", "pinto", "rola", "pau", "cock", "dick", "sex", "sexo", "anal", "anus", "rape", "kkk", "ss88", "bicha", "tits", "pussy"];
var letras = (s) => s.replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/@/g, "a");
function conferirApelido(s) {
  s = typeof s === "string" ? s.normalize("NFC").trim() : "";
  if (!/^[\p{Script=Latin}\d](?:[\p{Script=Latin}\d_.-]{1,14})[\p{Script=Latin}\d]$/u.test(s)) return { erro: "apelido_formato" };
  const k = chaveDe(s);
  if (k.length < 3 || !/[a-z]/.test(k)) return { erro: "apelido_formato" };
  if ((k.match(/\d/g) || []).length >= 7) return { erro: "apelido_telefone" };
  if (RESERVADOS.test(k) || RESERVADOS.test(letras(k))) return { erro: "apelido_reservado" };
  for (const v of /* @__PURE__ */ new Set([k, letras(k), letras(k).replace(/(.)\1+/g, "$1"), k.replace(/\d+/g, "")])) if (FORTES.some((x) => v.includes(x)) || EXATOS.includes(v)) return { erro: "apelido_improprio" };
  return { apelido: s, chave: k };
}

// ../../home/user/wakochess-site/supabase/functions/conta/servico.js
var CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
var json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });
async function hash(t) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
var Erro = class extends Error {
  constructor(cod, status = 400) {
    super(cod);
    this.cod = cod;
    this.status = status;
  }
};
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
var TROCA_APELIDO = 7 * 864e5;
var perfil = (c) => c && { apelido: c.apelido, avatar: c.avatar, desde: c.criada_em, apelidoLivreEm: Date.parse(c.apelido_em) + TROCA_APELIDO };
var chaveHash = (d) => {
  if (!UUID.test(d.chave || "")) throw new Erro("pedido_invalido");
  return hash(d.chave);
};
async function atender(req, { banco, usuario: usuario2, relogio = Date.now }) {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ erro: "pedido_invalido" }, 405);
  try {
    const txt = await req.text();
    if (txt.length > 8e3) throw new Erro("pedido_invalido");
    let d;
    try {
      d = JSON.parse(txt);
    } catch {
      throw new Erro("pedido_invalido");
    }
    if (!d || typeof d !== "object") throw new Erro("pedido_invalido");
    if (d.acao === "jogadores") {
      const { e, cor } = await sala(d);
      const de = async (c2) => {
        const h = e.jog[c2], p = h && await banco.donoDoAparelho(h);
        return p ? { apelido: p.apelido, avatar: p.avatar } : null;
      };
      return json({ eu: await de(cor), outro: await de(cor === "w" ? "b" : "w") });
    }
    const u = await usuario2(req);
    if (!u) throw new Erro("sem_login", 401);
    const c = await banco.conta(u.id);
    if (d.acao === "eu") {
      if (c && d.chave) await banco.ligarAparelho(await chaveHash(d), u.id);
      return json({ perfil: perfil(c), posicoes: c ? await banco.posicoes(u.id) : null });
    }
    if (d.acao === "salvar") return json({ perfil: perfil(await salvar(u, c, d)), posicoes: await banco.posicoes(u.id) });
    if (d.acao === "sair") {
      await banco.soltarAparelho(await chaveHash(d), u.id);
      return json({ ok: true });
    }
    if (d.acao === "apagar") {
      if (d.confirma !== "APAGAR") throw new Erro("pedido_invalido");
      await banco.apagar(u.id);
      return json({ ok: true });
    }
    if (!c) throw new Erro("sem_perfil");
    if (d.acao === "bilhete") return json(await banco.bilhete(u.id));
    if (d.acao === "comecar") {
      if (!UUID.test(d.id || "") || ![1, 2, 3].includes(d.nivel) || !["w", "b"].includes(d.cor)) throw new Erro("pedido_invalido");
      if (!await banco.comecar(d.id, u.id, { nivel: d.nivel, cor: d.cor })) throw new Erro("partida_invalida");
      return json({ ok: true });
    }
    if (d.acao === "terminar") {
      if (!UUID.test(d.id || "") || typeof d.lances !== "string") throw new Erro("pedido_invalido");
      const g = await banco.partida(d.id, u.id);
      if (!g || !g.comecou_em || g.modo !== "ai") throw new Erro("partida_invalida");
      let r = { conta: false, motivo: null };
      if (g.fim_em) r = await banco.registrar(g.id, g.resultado, g.lances, null, false);
      else {
        const lances = d.lances.split(" "), v = conferirAI({ lances, nivel: g.nivel, cor: g.cor, semente: g.semente });
        if (!v) throw new Erro("partida_invalida");
        const m = v.res !== "v" ? null : v.motivo || (d.ajuda ? "ajuda" : relogio() - Date.parse(g.comecou_em) < TEMPO_MINIMO ? "rapida" : null);
        r = await banco.registrar(g.id, v.res, d.lances, m, g.nivel === 3);
      }
      return json({ ...r, posicoes: await banco.posicoes(u.id), bilhete: await banco.bilhete(u.id) });
    }
    if (d.acao === "online") {
      const { e, cor, codigo } = await sala(d);
      if (e.status !== "fim" || !e.fim || e.fim.t === "cancelada") throw new Erro("nao_terminou");
      const w = e.jog.w && await banco.donoDoAparelho(e.jog.w), b = e.jog.b && await banco.donoDoAparelho(e.jog.b), donos = { w, b };
      let meu = null;
      for (const l of ["w", "b"]) {
        const eu = donos[l], outro = donos[l === "w" ? "b" : "w"];
        if (!eu) continue;
        const res = !e.fim.w ? "e" : e.fim.w === l ? "v" : "d";
        const motivo = res !== "v" ? null : !outro ? "amigo_sem_conta" : outro.user_id === eu.user_id ? "mesma_conta" : Math.ceil(e.lances.length / 2) < LANCES_MINIMOS ? "curta" : null;
        const id = await banco.partidaOnline(eu.user_id, { sala: codigo + "#" + e.partida, cor: l, adversario: outro && outro.user_id !== eu.user_id ? outro.user_id : null });
        const r = await banco.registrar(id, res, e.lances.join(" "), motivo, true);
        if (l === cor && eu.user_id === u.id) meu = { ...r, res };
        if (outro && outro.user_id === eu.user_id) break;
      }
      return json({ ...meu || { conta: false, motivo: "sem_conta" }, posicoes: await banco.posicoes(u.id) });
    }
    throw new Erro("pedido_invalido");
  } catch (x) {
    if (x instanceof Erro) return json({ erro: x.cod }, x.status);
    console.error(x);
    return json({ erro: "falha" }, 500);
  }
  async function sala(d) {
    const h = await chaveHash(d);
    if (!/^WK-[A-Z0-9]{5}$/.test(d.codigo || "")) throw new Erro("pedido_invalido");
    const s = await banco.sala(d.codigo), e = s && s.estado, cor = e && (e.jog.w === h ? "w" : e.jog.b === h ? "b" : null);
    if (!cor) throw new Erro("nao_participa");
    return { e, cor, codigo: d.codigo };
  }
  async function salvar(u, c, d) {
    const novo = {};
    if (d.avatar !== void 0 || !c) {
      if (!avatarOk(d.avatar)) throw new Erro("avatar_invalido");
      novo.avatar = d.avatar;
    }
    if (!c || d.apelido !== void 0 && d.apelido !== c.apelido) {
      const a = conferirApelido(d.apelido);
      if (a.erro) throw new Erro(a.erro);
      if (c && a.chave !== c.apelido_chave && relogio() - Date.parse(c.apelido_em) < TROCA_APELIDO && relogio() - Date.parse(c.criada_em) > 36e5) throw new Erro("apelido_recente");
      novo.apelido = a.apelido;
      novo.apelido_chave = a.chave;
      if (c && a.chave !== c.apelido_chave) novo.apelido_em = new Date(relogio()).toISOString();
    }
    if (!Object.keys(novo).length) return c;
    const r = await banco.salvar(u.id, novo, !c);
    if (!r) throw new Erro("apelido_usado");
    if (d.chave) await banco.ligarAparelho(await chaveHash(d), u.id);
    return r;
  }
}

// ../../home/user/wakochess-site/supabase/functions/conta/banco.js
function bancoRest(rest2, apagarUsuario) {
  const um = async (c, o) => (await (await rest2(c, o)).json())[0] ?? null;
  const rpc = async (n, b) => (await rest2("rpc/" + n, { method: "POST", body: JSON.stringify(b) })).json();
  const volta = { Prefer: "return=representation" };
  return {
    conta: (id) => um(`contas?user_id=eq.${id}`),
    async salvar(id, novo, criar) {
      const r = await rest2(criar ? "contas" : `contas?user_id=eq.${id}`, { method: criar ? "POST" : "PATCH", headers: volta, body: JSON.stringify(criar ? { user_id: id, ...novo } : novo) });
      if (r.status === 409) {
        await r.body?.cancel();
        return null;
      }
      return (await r.json())[0];
    },
    async donoDoAparelho(h) {
      const r = await um(`aparelhos?chave_hash=eq.${h}&select=user_id,contas(apelido,avatar)`);
      return r && { user_id: r.user_id, ...r.contas };
    },
    async ligarAparelho(h, id) {
      await (await rest2("aparelhos?on_conflict=chave_hash", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ chave_hash: h, user_id: id }) })).body?.cancel();
    },
    async soltarAparelho(h, id) {
      await (await rest2(`aparelhos?chave_hash=eq.${h}&user_id=eq.${id}`, { method: "DELETE" })).body?.cancel();
    },
    posicoes: (id) => rpc("posicoes", { quem: id }),
    // um bilhete em aberto por pessoa: pedir de novo devolve o mesmo, para ninguém escolher o sorteio
    async bilhete(id) {
      const b = await um(`partidas?user_id=eq.${id}&modo=eq.ai&comecou_em=is.null&select=id,semente&order=criada_em&limit=1`);
      if (b) return b;
      await (await rest2(`partidas?user_id=eq.${id}&fim_em=is.null&criada_em=lt.${new Date(Date.now() - 7 * 864e5).toISOString()}`, { method: "DELETE" })).body?.cancel();
      return um("partidas?select=id,semente", { method: "POST", headers: volta, body: JSON.stringify({ user_id: id, modo: "ai", semente: crypto.getRandomValues(new Int32Array(1))[0] }) });
    },
    async comecar(id, quem, d) {
      return !!await um(`partidas?id=eq.${id}&user_id=eq.${quem}&modo=eq.ai&comecou_em=is.null&select=id`, { method: "PATCH", headers: volta, body: JSON.stringify({ ...d, comecou_em: (/* @__PURE__ */ new Date()).toISOString() }) });
    },
    partida: (id, quem) => um(`partidas?id=eq.${id}&user_id=eq.${quem}`),
    async partidaOnline(quem, d) {
      const r = await rest2("partidas?select=id", { method: "POST", headers: volta, body: JSON.stringify({ user_id: quem, modo: "online", ...d }) });
      if (r.status !== 409) return (await r.json())[0].id;
      await r.body?.cancel();
      return (await um(`partidas?user_id=eq.${quem}&sala=eq.${encodeURIComponent(d.sala)}&select=id`)).id;
    },
    registrar: (id, res, txt, motivo, dificil) => rpc("registrar_partida", { partida: id, res, txt, motivo_previo: motivo, dificil }),
    sala: (c) => um(`salas?codigo=eq.${c}&select=estado`),
    apagar: apagarUsuario
  };
}

// ../../home/user/wakochess-site/supabase/functions/conta/index.ts
var URL_BASE = Deno.env.get("SUPABASE_URL");
var CHAVE = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
var H = { apikey: CHAVE, "Content-Type": "application/json" };
if (CHAVE.startsWith("eyJ")) H.Authorization = "Bearer " + CHAVE;
async function rest(caminho, op = {}) {
  const r = await fetch(URL_BASE + "/rest/v1/" + caminho, { ...op, headers: { ...H, ...op.headers } });
  if (!r.ok && r.status !== 409) throw new Error("banco " + r.status + " " + await r.text());
  return r;
}
async function apagar(id) {
  const r = await fetch(URL_BASE + "/auth/v1/admin/users/" + id, { method: "DELETE", headers: H });
  if (!r.ok) throw new Error("apagar " + r.status);
  await r.body?.cancel();
}
async function usuario(req) {
  const a = req.headers.get("authorization") || "";
  if (!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(a)) return null;
  const r = await fetch(URL_BASE + "/auth/v1/user", { headers: { apikey: CHAVE, Authorization: a } });
  if (!r.ok) {
    await r.body?.cancel();
    if (r.status >= 500) throw new Error("login " + r.status);
    return null;
  }
  const u = await r.json();
  return u.id ? { id: u.id } : null;
}
Deno.serve((req) => atender(req, { banco: bancoRest(rest, apagar), usuario }));
