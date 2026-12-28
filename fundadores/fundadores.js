// Lista de espera dos Fundadores. O e-mail vai para a função entrar_na_lista() do Supabase
// (supabase/migrations/20261228000000_lista_fundadores.sql): o navegador só consegue acrescentar, nunca ler a lista.
(() => {
  const $ = id => document.getElementById(id), S = window.WAKO_ONLINE, f = $('lista'), d = f.dataset;
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('email').value.trim(), aviso = $('aviso'), bt = f.querySelector('button');
    const erro = m => { aviso.textContent = m; aviso.className = 'aviso erro'; };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { erro(d.invalido); $('email').focus(); return; }
    aviso.textContent = ''; bt.disabled = true;
    try {
      // campo escondido: só robô preenche
      if (!$('site').value) {
        const r = await fetch(S.url + '/rest/v1/rpc/entrar_na_lista', { method: 'POST', signal: AbortSignal.timeout(15000),
          headers: { 'Content-Type': 'application/json', apikey: S.chave }, body: JSON.stringify({ p_email: email, p_idioma: d.idioma }) });
        if (!r.ok) throw r.status;
      }
      f.hidden = true; $('feito').hidden = false; $('feito').focus();
    } catch (x) { erro(d.falha); } finally { bt.disabled = false; }
  });
})();
