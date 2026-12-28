// Idioma do Wako Chess. O jogo é escrito em português; quando a pessoa usa inglês, este arquivo troca os textos na tela
// usando a lista de en.js (português -> inglês). Texto novo no jogo: acrescente a tradução em idioma/en.js
// e rode "node ferramentas/ingles.mjs", que avisa o que falta e refaz as páginas de en/.
// Quem usa inglês: aparelho que não está em português, ou quem tocou no botão EN. A escolha fica guardada.
(() => {
  const CH = 'wako-idioma', html = document.documentElement, base = document.currentScript.src.replace(/[^/]*$/, '');
  const url = new URL(location.href), pedido = url.searchParams.get('lang');
  let guardado = null;
  const guarda = l => { try { localStorage.setItem(CH, l); } catch (e) {} };
  try { guardado = localStorage.getItem(CH); } catch (e) {}
  if (pedido === 'pt' || pedido === 'en') {
    guarda(guardado = pedido);
    url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
  }
  // buscadores leem cada página no idioma dela: sem isso o Google perderia a página em português
  const robo = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp/i.test(navigator.userAgent);
  let lang = guardado === 'pt' || guardado === 'en' ? guardado : robo || /^pt\b/i.test(navigator.language || 'pt') ? 'pt' : 'en';

  // a página inicial tem uma versão pronta em inglês: <html data-en="en/">
  if (html.dataset.en) {
    if (lang === 'en') location.replace(html.dataset.en + url.search + url.hash);
    return;
  }

  /* ---------- tradução de um texto ---------- */
  const PECA = { R: 'K', D: 'Q', T: 'R', B: 'B', C: 'N' };
  const LANCE = /^(?:[RDTBC]?[a-h]?[1-8]?x?[a-h][1-8](?:=[DTBC])?|O-O(?:-O)?)[+#]?$/;
  const cache = new Map();
  function busca(s) {
    const L = window.WAKO_EN;
    if (Object.hasOwn(L.textos, s)) return L.textos[s];
    if (LANCE.test(s)) return s.replace(/[RDTBC]/g, c => PECA[c]);
    if (s.includes(' · ')) return s.split(' · ').map(traduz).join(' · ');
    for (const [re, por] of L.modelos) { const m = re.exec(s); if (m) return typeof por === 'string' ? s.replace(re, por) : por(m, traduz); }
    if (window.WAKO_FALTAM && /[A-Za-zÀ-ú]{2}/.test(s)) window.WAKO_FALTAM.add(s); // usado só no teste
    return s;
  }
  function traduz(s) {
    if (lang !== 'en' || !window.WAKO_EN) return s;
    s = String(s);
    const meio = s.trim();
    if (!meio) return s;
    if (!cache.has(meio)) { if (cache.size > 3000) cache.clear(); cache.set(meio, busca(meio)); }
    const i = s.indexOf(meio);
    return s.slice(0, i) + cache.get(meio) + s.slice(i + meio.length);
  }
  window.tr = traduz;

  /* ---------- troca na tela ---------- */
  const ATR = ['aria-label', 'title', 'alt', 'placeholder'];
  // guarda o original e o que foi escrito, para voltar ao português e para não traduzir duas vezes
  const feitos = new WeakMap();
  function troca(no, k, ler, por) {
    let m = feitos.get(no);
    const agora = ler();
    if (m && m[k] && m[k].en === agora) return;
    const en = traduz(agora);
    if (en === agora) { if (m) delete m[k]; return; }
    if (!m) feitos.set(no, m = {});
    m[k] = { pt: agora, en };
    por(en);
  }
  // translate=no: apelidos ficam como a pessoa escreveu
  const texto = n => { const p = n.parentNode; if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA' || p.translate === false)) return; troca(n, 'txt', () => n.data, v => { n.data = v; }); };
  const atributos = e => { for (const a of ATR) if (e.hasAttribute(a)) troca(e, a, () => e.getAttribute(a), v => e.setAttribute(a, v)); };
  function varre(raiz, fn, fa) {
    if (raiz.nodeType === 3) return fn(raiz);
    if (raiz.nodeType !== 1 && raiz.nodeType !== 9) return;
    if (raiz.nodeType === 1) fa(raiz);
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (w.nextNode()) (w.currentNode.nodeType === 3 ? fn : fa)(w.currentNode);
  }
  const olho = new MutationObserver(l => {
    for (const r of l) {
      if (r.type === 'childList') for (const n of r.addedNodes) varre(n, texto, atributos);
      else if (r.type === 'characterData') texto(r.target);
      else atributos(r.target);
    }
  });
  const volta = n => { const m = feitos.get(n); if (!m) return; for (const k in m) if (k === 'txt') { if (n.data === m[k].en) n.data = m[k].pt; } else if (n.getAttribute(k) === m[k].en) n.setAttribute(k, m[k].pt); feitos.delete(n); };
  function liga() {
    varre(document, texto, atributos);
    olho.observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATR });
  }
  // textos desenhados no tabuleiro e no vídeo da partida
  const cx = CanvasRenderingContext2D.prototype;
  for (const f of ['fillText', 'measureText']) { const o = cx[f]; cx[f] = function (s, ...r) { return o.call(this, traduz(s), ...r); }; }

  const Idioma = window.WakoIdioma = {
    get lang() { return lang; },
    get local() { return lang === 'en' ? 'en-US' : 'pt-BR'; },
    async muda(l) {
      if (l === lang) return;
      if (l === 'en' && !window.WAKO_EN) await new Promise((ok, erro) => { const s = document.createElement('script'); s.src = base + 'en.js'; s.onload = ok; s.onerror = erro; document.head.append(s); });
      guarda(l); lang = l; html.lang = Idioma.local; cache.clear();
      if (l === 'en') liga(); else { olho.disconnect(); varre(document, volta, volta); }
      pinta();
      dispatchEvent(new Event('wako-idioma')); // quem monta texto com tr() se redesenha
    }
  };

  /* ---------- botão PT/EN ---------- */
  let botoes = [];
  const pinta = () => { for (const b of botoes) b.setAttribute('aria-pressed', String(b.dataset.l === lang)); };
  addEventListener('DOMContentLoaded', () => {
    const h = document.querySelector('header');
    if (!h) return;
    const st = document.createElement('style');
    st.textContent = '.idioma{display:inline-flex;align-self:center;padding:3px;border-radius:999px;background:#14211c14}' +
      '.idioma button{all:unset;box-sizing:border-box;min-width:40px;min-height:36px;padding:0 10px;border-radius:999px;font:700 14px/36px Figtree,system-ui,sans-serif;text-align:center;color:#46534b!important;cursor:pointer}' +
      '.idioma button[aria-pressed=true]{background:#1f7a55;color:#fff!important}.idioma button:focus-visible{outline:3px solid #1f7a55;outline-offset:2px}' +
      // celular: no jogo divide a linha com a frase; no Aprender o nome da marca sai para caber
      '@media(max-width:700px){#medB~.idioma,.brand~.idioma{order:4;margin-left:auto}.brand~p{flex:1 1 150px;width:auto!important}}' +
      '.marca img{flex:none}@media(max-width:420px){header .marca{font-size:0}}';
    document.head.append(st);
    const d = document.createElement('div');
    d.className = 'idioma'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Idioma / Language');
    botoes = [['pt', 'PT', 'Português'], ['en', 'EN', 'English']].map(([l, t, n]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.l = l; b.lang = l; b.textContent = t; b.setAttribute('aria-label', n);
      b.onclick = () => Idioma.muda(l).catch(() => {});
      d.append(b); return b;
    });
    h.append(d); pinta();
  });

  if (lang === 'en') {
    html.lang = 'en-US';
    window.WAKO_LIGA = liga; // en.js chama assim que carrega, antes de o resto da página aparecer
    document.write('<script src="' + base + 'en.js"><\/script><script>window.WAKO_EN&&WAKO_LIGA()<\/script>');
  }
})();
