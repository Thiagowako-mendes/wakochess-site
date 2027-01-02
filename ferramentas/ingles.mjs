// Refaz as páginas em inglês (en/) a partir das páginas em português e avisa quais textos ainda não têm tradução.
// Rodar na raiz do site, sempre que mexer em index.html ou puzzle/index.html:  node ferramentas/ingles.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { window: {} };
vm.runInNewContext(readFileSync('idioma/en.js', 'utf8'), ctx);
const T = ctx.window.WAKO_EN.textos, faltam = new Set();
const t = s => {
  const m = s.trim();
  if (!m || !/[A-Za-zÀ-ú]{2}/.test(m)) return s;
  if (Object.hasOwn(T, m)) return s.replace(m, () => T[m]);
  if (!/^(Wako|Chess|© \d+ Wako Chess|wakochess@gmail\.com|PT|EN|English|Language|Português)$/.test(m)) faltam.add(m);
  return s;
};
const SITE = 'https://wakochess.com.br/';
// sobe: quantas pastas a página em inglês fica abaixo da original
function pagina(origem, destino, ajustes = h => h) {
  let h = ajustes(readFileSync(origem, 'utf8'));
  const partes = h.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->)/);
  h = partes.map((p, i) => {
    if (i % 2) return !/^<script(?![^>]*src=)/.test(p) ? p
      : p.replace(/'((?:[^'\\\n]|\\.)*)'/g, (a, s) => Object.hasOwn(T, s) ? JSON.stringify(T[s]) : a)
        .replace(/>(Em breve|Disponível)</g, (a, s) => '>' + T[s] + '<').replace("alt=\"Tabuleiro '+b[1]", "alt=\"'+b[1]+' board'").replace("', em breve'", "', coming soon'");
    return p.replace(/>([^<]+)</g, (a, s) => '>' + t(s) + '<').replace(/\b(alt|aria-label|title)="([^"]+)"/g, (a, k, s) => k + '="' + t(s) + '"')
      .replace(/(<meta (?:name="(?:description|claude:search)"|property="og:(?:title|description)") content=")([^"]+)"/g, (a, k, s) => k + t(s) + '"');
  }).join('');
  h = h.replace(/\b(src|href)="(?!https?:|#|mailto:|data:|")([^"]+)"/g, (a, k, u) => k + '="../' + u + '"')
    .replace(/\bsrcset="([^"]+)"/g, (a, l) => 'srcset="' + l.split(/,\s*/).map(u => '../' + u).join(', ') + '"');
  // quem vem da página em inglês continua em inglês no jogo
  h = h.replace(/href="((?:\.\.\/)+(?:jogar|aprender|votar|oficina)\/index\.html)(\?[^"]*)?"/g, (a, u, q) => 'href="' + u + (q ? q + '&amp;' : '?') + 'lang=en"');
  h = h.replace('<html lang="pt-BR"', '<html lang="en"').replace(' data-en="en/"', '').replace('content="pt_BR"', 'content="en_US"');
  mkdirSync(destino.replace(/[^/]*$/, ''), { recursive: true });
  writeFileSync(destino, h.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Feita por ferramentas/ingles.mjs a partir de ' + origem + '. Não editar aqui. -->'));
}
const endereco = (h, de, para) => h.replace('rel="canonical" href="' + SITE + de, 'rel="canonical" href="' + SITE + para).replace('property="og:url" content="' + SITE + de, 'property="og:url" content="' + SITE + para);

pagina('index.html', 'en/index.html', h => endereco(h, '', 'en/')
  .replace(/<script src="idioma\/idioma\.js"><\/script>\n?/, '')
  .replace('href="privacidade/index.html"', 'href="en/privacidade/index.html"') // escrita à mão em inglês
  .replace('img/capa.jpg', 'img/capa-en.jpg') // fotos sem a legenda em português
  // Pix só funciona com banco brasileiro: fica fora da página em inglês
  .replace(/<dialog class="pix"[\s\S]*?<\/dialog>\n*/, '').replace(/ *<button[^>]*id="apoiarPix"[\s\S]*?<\/button>\n/, '')
  .replace('<script src="apoio/apoio.js">', '<script src="en/assinar/botao.js">')
  .replace(/<script src="pix\.js"><\/script>\n?/, '')
  // o ranking é montado na hora e precisa da lista de traduções
  .replace('<script src="conta/conta.js">', '<script src="idioma/en.js"></script>\n<script src="conta/conta.js">')
  .replace(/<div class="idioma"[\s\S]*?<\/div>/, '<div class="idioma" role="group" aria-label="Language"><a href="?lang=pt" hreflang="pt-BR" lang="pt-BR" aria-label="Português">PT</a><span aria-current="true">EN</span></div>'));
pagina('puzzle/index.html', 'en/puzzle/index.html', h => endereco(h, 'puzzle/', 'en/puzzle/').replace('img/puzzle-do-dia.jpg', 'img/daily-puzzle.jpg')
  .replace("'../jogar/index.html?puzzle=dia'", "'../../jogar/index.html?puzzle=dia&lang=en'").replace('0;url=../jogar/index.html?puzzle=dia', '0;url=../../jogar/index.html?puzzle=dia&amp;lang=en'));

if (faltam.size) { console.log('Sem tradução em idioma/en.js:\n- ' + [...faltam].join('\n- ')); process.exitCode = 1; } else console.log('Páginas em inglês prontas, nada faltando.');
