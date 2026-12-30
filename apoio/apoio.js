// Bloco de apoio: monta o Pix copia e cola e o QR Code a partir da chave em pix.js.
(() => {
  const $ = id => document.getElementById(id);
  // com a cobrança ligada em jogar/online/config.js, o botão Assinar abre a página da assinatura
  addEventListener('DOMContentLoaded', () => {
    const b = $('assinar');
    if (!b || !(window.WAKO_ONLINE || {}).assinar) return;
    const a = Object.assign(document.createElement('a'), { className: 'btn', id: 'assinar', href: 'assinar/index.html', textContent: 'Assinar' });
    b.replaceWith(a);
  });
  const cfg = window.WAKO_PIX || {};
  const botao = $('apoiarPix'), janela = $('pix');
  if (!botao || !janela) return;

  let chave = String(cfg.chave || '').trim();
  // o CNPJ entra no Pix sem pontos, barra e traço
  if (/^[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}$/i.test(chave)) chave = chave.replace(/[.\/-]/g, '').toUpperCase();
  if (!chave) return; // sem chave, o botão continua "em breve"

  const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
  const limpa = (s, max) => String(s).normalize('NFD').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().slice(0, max).trim();
  const crc16 = s => {
    let c = 0xFFFF;
    for (const ch of s) {
      c ^= ch.charCodeAt(0) << 8;
      for (let i = 0; i < 8; i++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xFFFF;
    }
    return c.toString(16).toUpperCase().padStart(4, '0');
  };
  // padrão BR Code do Banco Central, sem valor: quem apoia escolhe quanto
  const base = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave)) +
    campo('52', '0000') + campo('53', '986') + campo('58', 'BR') +
    campo('59', limpa(cfg.nome || '', 25) || 'WAKO CHESS') + campo('60', limpa(cfg.cidade || '', 15) || 'BRASIL') +
    campo('62', campo('05', '***')) + '6304';
  const codigo = base + crc16(base);

  botao.disabled = false;
  botao.classList.remove('ghost');
  botao.querySelector('.breve').remove();
  $('pixChave').textContent = chave;

  const qr = () => {
    if ($('pixQr').firstChild) return;
    const s = document.createElement('script');
    s.src = 'apoio/qrcode.js';
    s.onload = () => {
      const q = window.qrcode(0, 'M');
      q.addData(codigo);
      q.make();
      $('pixQr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
    };
    s.onerror = () => { $('pixQr').hidden = true; };
    document.head.append(s);
  };
  botao.addEventListener('click', () => { qr(); janela.showModal(); });
  $('pixFechar').addEventListener('click', () => janela.close());
  janela.addEventListener('click', e => { if (e.target === janela) janela.close(); });

  const copiar = $('pixCopiar'), texto = copiar.textContent;
  copiar.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(codigo);
      copiar.textContent = 'Código copiado';
      setTimeout(() => { copiar.textContent = texto; }, 2500);
    } catch {
      const t = $('pixTexto');
      t.value = codigo; t.hidden = false; t.focus(); t.select();
      copiar.textContent = 'Copie o código abaixo';
    }
  });
})();
