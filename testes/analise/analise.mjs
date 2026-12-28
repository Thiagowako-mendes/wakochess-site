// Análise com treinador: joga uma partida curta no navegador, analisa com o Stockfish de verdade e confere a tela.
// Precisa do Playwright e do site servido na raiz (python3 -m http.server 8123):  node testes/analise/analise.mjs [endereço]
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const B = process.argv[2] || 'http://localhost:8123/', fotos = process.env.FOTOS;
const nav = await chromium.launch(), falhas = [];
const confere = (ok, nome) => { console.log((ok ? 'ok    ' : 'FALHA ') + nome); if (!ok) falhas.push(nome); };
const foto = async (p, n) => { if (fotos) await p.screenshot({ path: fotos + '/' + n + '.png' }); };
async function abre(op, antes) {
  const c = await nav.newContext({ locale: 'pt-BR', serviceWorkers: 'block', ...op }), p = await c.newPage();
  await c.addInitScript(() => { window.WAKO_FALTAM = new Set(); });
  p.on('pageerror', e => confere(false, 'erro na página: ' + e.message));
  if (antes) await antes(c, p);
  await p.goto(B + 'jogar/index.html'); await p.waitForFunction(() => window.WK && WK.pos && document.getElementById('load').hidden);
  return p;
}
const joga = (p, l) => p.evaluate(async l => {
  const nome = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
  for (const u of l.split(' ')) { while (__arena.busy) await new Promise(r => setTimeout(r, 40)); await WK.play(__arena.legal().find(m => nome(m.f) + nome(m.t) === u)); }
}, l);
const fala = async p => (await p.locator('#anTxt').innerText()).replace(/\s+/g, ' ');
const LEGAL = 'e2e4 e7e5 g1f3 d7d6 f1c4 c8g4 b1c3 g7g6 f3e5 g4d1 c4f7 e8e7 c3d5'; // mate de Légal

await Promise.all([(async () => {
  const p = await abre({ viewport: { width: 1280, height: 900 } });
  await p.click('#duelSeg [data-v=false]'); await p.click('#modeSeg [data-v="2p"]'); await p.evaluate(() => document.getElementById('giroT').click());
  await joga(p, 'e2e4 e7e5'); await p.click('#tabSeg [data-v=historico]'); await p.click('#hxBox [data-g]');
  confere(!await p.locator('#hxBox [data-n=an]').count(), 'partida em andamento não pode ser analisada');
  await p.click('#tabSeg [data-v=jogar]'); await p.click('#newG'); await joga(p, LEGAL);
  await p.waitForSelector('#endOv:not([hidden])'); await foto(p, 'fim-pc'); await p.click('#anEnd');
  await p.waitForSelector('#anGraf', { timeout: 60000 }); await foto(p, 'resumo-pc');
  let t = await fala(p); confere(/A partida virou no lance 5, com Bxd1/.test(t), 'acha a virada do mate de Légal: ' + t);
  confere(await p.locator('.an-treino').getAttribute('href') === '../aprender/index.html#t-mate2', 'manda para a trilha do ponto fraco');
  await p.locator('.an-lista button', { hasText: 'Bxd1' }).click(); t = await fala(p);
  confere(/permite xeque-mate em 2 lances, começando com Bxf7\+/.test(t), 'explica o erro: ' + t); await foto(p, 'erro-pc');
  const antes = await p.evaluate(() => JSON.stringify(WK.pos));
  await p.click('#anBox [data-k=resposta]'); await p.waitForSelector('#anBox [data-k=volta]', { timeout: 15000 });
  confere(await p.evaluate(() => WK.hist.at(-1).s) === 'Cd5#', 'mostra a resposta no tabuleiro até o mate');
  await p.click('#anBox [data-k=volta]'); confere(await p.evaluate(() => JSON.stringify(WK.pos)) === antes, 'volta à posição da partida');
  await p.click('#anBox [data-k=melhor]'); await p.waitForSelector('#anBox [data-k=volta]', { timeout: 15000 }); await p.click('#anBox [data-k=volta]');
  await p.keyboard.press('ArrowLeft'); confere(/Lance 5 Cxe5/.test(await fala(p)), 'as setas do teclado andam na partida');
  await p.click('.idioma [data-l=en]'); await p.waitForTimeout(200);
  for (let i = 0; i <= 13; i++) { await p.evaluate(i => WK.historico.irPara(i), i); await p.waitForTimeout(20); }
  await p.locator('.an-lista button', { hasText: 'Bxd1' }).click(); t = await fala(p); confere(/allows checkmate in 2 moves, starting with Bxf7\+/.test(t), 'em inglês: ' + t);
  await p.click('#tabSeg [data-v=puzzles]'); confere(await p.locator('#anBox').isHidden() && await p.locator('#status').isVisible(), 'trocar de aba fecha a análise');
  await p.click('#tabSeg [data-v=jogar]'); confere(await p.evaluate(() => WK.hist.length) === 13, 'a partida continua lá na aba Jogar');
})(), (async () => {
  const p = await abre({ ...devices['Pixel 7'], locale: 'pt-BR' });
  await p.click('#duelSeg [data-v=false]'); await p.click('#modeSeg [data-v="2p"]'); await p.evaluate(() => document.getElementById('giroT').click());
  await joga(p, LEGAL); await p.waitForSelector('#endOv:not([hidden])'); await foto(p, 'fim-cel'); await p.click('#anEnd');
  await p.waitForSelector('#anGraf', { timeout: 60000 }); await p.click('#anBox [data-k=rever]'); await p.waitForTimeout(500); await foto(p, 'erro-cel');
  confere(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nada passa da largura do celular');
  await p.click('#anBox [data-k=sair]'); confere(/Ver análise/.test(await p.locator('#hxBox [data-n=an]').innerText()), 'análise pronta fica guardada');
  await p.click('#hxBox [data-n=an]'); confere(await p.locator('#anGraf').isVisible(), 'e reabre sem gastar outra');
  await p.click('#tabSeg [data-v=jogar]'); await p.click('#newG'); await joga(p, 'f2f3 e7e5 a2a3 b8c6 g2g4 d8h4'); await p.waitForSelector('#endOv:not([hidden])'); await p.click('#anEnd');
  confere(/Análises ilimitadas/.test(await p.locator('#anBox').innerText()), 'segunda análise do dia mostra o limite do grátis'); await foto(p, 'limite-cel');
})(), (async () => {
  const p = await abre({ viewport: { width: 1280, height: 900 } }, c => c.route('**/*.wasm', r => r.abort()));
  await p.click('#duelSeg [data-v=false]'); await p.click('#modeSeg [data-v="2p"]'); await p.evaluate(() => document.getElementById('giroT').click());
  await joga(p, LEGAL); await p.waitForSelector('#endOv:not([hidden])'); await p.click('#anEnd');
  await p.waitForSelector('#anBox [data-k=denovo]', { timeout: 20000 }).catch(() => {});
  confere(await p.locator('#anBox [data-k=denovo]').isVisible(), 'sem internet: avisa e oferece tentar de novo');
  confere(!await p.evaluate(() => localStorage.getItem('wako-analise-dia')), 'análise que falhou não conta no limite');
})()]);
await nav.close(); process.exit(falhas.length ? 1 : 0);
