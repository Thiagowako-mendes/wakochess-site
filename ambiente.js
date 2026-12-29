// Site de testes (homologação): teste.wakochess.com.br e as prévias dos PRs na Cloudflare.
// Mostra a etiqueta TESTE para ninguém confundir com o site oficial. No site oficial não faz nada.
// A mesma regra de endereço está em jogar/online/config.js (servidor de testes) e em pix.js (Pix desligado).
if (/^teste\.wakochess\.com\.br$|\.wakochess-site\.pages\.dev$/.test(location.hostname)) {
  const marca = () => {
    const e = document.createElement('div');
    e.textContent = document.documentElement.lang.startsWith('en') ? 'TEST SITE' : 'SITE DE TESTES';
    e.setAttribute('translate', 'no');
    e.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;' +
      'background:#ffd23f;color:#1a1300;font:700 11px/1 system-ui,sans-serif;letter-spacing:.08em;padding:4px 10px 5px;border-radius:0 0 8px 8px';
    document.body.append(e);
  };
  document.body ? marca() : addEventListener('DOMContentLoaded', marca);
}
