// Abre o jogo e o modo Aprender em inglês num navegador e lista os textos que ficaram em português.
// Precisa do Playwright e do site servido na raiz (python3 -m http.server 8123):  node ferramentas/testar-ingles.mjs [endereço]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const B = process.argv[2] || 'http://localhost:8123/', fotos = process.env.FOTOS;
const nav = await chromium.launch(), falhas = [], erros = [];
const confere = (ok, nome) => { console.log((ok ? 'ok    ' : 'FALHA ') + nome); if (!ok) falhas.push(nome); };
async function abre(locale, extra = {}) {
  const c = await nav.newContext({ locale, viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', ...extra });
  await c.addInitScript(() => { window.WAKO_FALTAM = new Set(); });
  const p = await c.newPage(); p.on('pageerror', e => erros.push(e.message)); return p;
}
const foto = async (p, n) => { if (fotos) await p.screenshot({ path: fotos + '/' + n + '.png' }); };
let textosAprender = [];
const soltos = new Set(), junta = async p => { for (const s of await p.evaluate(() => [...window.WAKO_FALTAM])) soltos.add(s); };

// as três partes não dependem uma da outra: rodam juntas
await Promise.all([(async () => {
/* idioma certo em cada caso */
let p = await abre('en-US'); await p.goto(B); await p.waitForURL('**/en/');
confere(await p.locator('h1').innerText() === 'Real chess on living boards.', 'aparelho em inglês abre a página em inglês'); await foto(p, 'site-en');
await p.click('.idioma a'); await p.waitForURL(u => !u.pathname.includes('/en/'));
confere(/^Xadrez/.test(await p.locator('h1').innerText()), 'botão PT volta ao português');
await p.goto(B); await p.waitForTimeout(400); confere(!p.url().includes('/en/'), 'a escolha PT fica guardada');
await p.goto(B + 'jogar/index.html'); confere(await p.locator('#newG').innerText() === 'Novo jogo', 'o jogo respeita a escolha PT');
p = await abre('pt-BR'); await p.goto(B); await p.waitForTimeout(400); confere(!p.url().includes('/en/'), 'aparelho em português fica em português'); await foto(p, 'site-pt');
await p.click('.idioma a'); await p.waitForURL('**/en/'); await p.click('.hero .btn'); await p.waitForURL('**/jogar/**');
confere(await p.locator('#newG').innerText() === 'New game', 'quem escolhe EN no site joga em inglês');
p = await abre('en-US', { userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }); await p.goto(B); await p.waitForTimeout(400); confere(!p.url().includes('/en/'), 'o Google continua vendo a página em português');

})(), (async () => {
/* jogo */
let p = await abre('en-US'); await p.goto(B + 'jogar/index.html'); await p.waitForFunction(() => window.WK && WK.pos && document.getElementById('load').hidden);
await foto(p, 'jogo-en');
const joga = l => p.evaluate(async l => {
  const nome = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
  for (const u of l.split(' ')) { while (__arena.busy) await new Promise(r => setTimeout(r, 60)); const m = __arena.legal().find(m => nome(m.f) + nome(m.t) === u.slice(0, 4)); if (!m) throw Error('lance ' + u); await WK.play(m); }
}, l);
await p.click('#modeSeg [data-v="2p"]'); await p.waitForTimeout(300); await p.evaluate(() => { document.getElementById('giroT').click(); });
await joga('g1f3 b8c6 h1g1');
const lances = (await p.locator('#moves').innerText()).replace(/\s+/g, ' ');
confere(/1\. Nf3 Nc6 2\. Rg1/.test(lances), 'lances na notação em inglês (' + lances + ')');
await p.click('.idioma [data-l=pt]'); await p.waitForTimeout(200);
const pt = (await p.locator('#moves').innerText()).replace(/\s+/g, ' ');
confere(/Cf3 Cc6/.test(pt) && await p.locator('#newG').innerText() === 'Novo jogo', 'trocar para PT no meio da partida mantém o jogo (' + pt + ')');
await p.click('.idioma [data-l=en]'); await p.waitForTimeout(200);
confere(/Nf3 Nc6/.test(await p.locator('#moves').innerText().then(s => s.replace(/\s+/g, ' '))), 'e volta para EN');
await p.click('#newG'); await p.click('#novoS'); await joga('f2f3 e7e5 g2g4 d8h4');
await p.waitForFunction(() => !document.getElementById('endOv').hidden, null, { timeout: 40000 }); confere(await p.locator('#endT').innerText() === 'Checkmate!', 'xeque-mate em inglês'); await foto(p, 'mate-en');
await p.click('#look'); await p.click('#medB'); await foto(p, 'medalhas-en'); await p.click('#medD [data-x]');
await p.click('#tabSeg [data-v=historico]'); await p.click('#hxBox [data-g]'); await foto(p, 'historico-en');
await p.click('#hxBox [data-n=ant]');
const baixa = p.waitForEvent('download'); await p.click('#hxBox [data-n=pgn]');
const pgn = await (await import('node:fs/promises')).readFile(await (await baixa).path(), 'utf8'); confere(/\[White "White"\]/.test(pgn) && /Qh4#/.test(pgn), 'arquivo da partida em inglês');
await p.click('#tabSeg [data-v=puzzles]'); await p.waitForSelector('#pzBox [data-a=dica]'); await p.waitForTimeout(1500); await p.click('#pzBox [data-a=dica]'); await p.click('#pzBox [data-a=sol]');
await p.waitForFunction(() => !document.getElementById('diaOv').hidden, null, { timeout: 60000 }); await foto(p, 'puzzle-en');
const zap = decodeURIComponent(await p.locator('#diaCard .zap').getAttribute('href')); confere(/en\/puzzle\//.test(zap) && !/[ãçõê]|dia nº/.test(zap), 'resultado para compartilhar em inglês');
await p.click('#diaCard [data-a=ver]'); await p.click('#pzBox [data-modo=treino]'); await p.waitForTimeout(1500);
await junta(p);
// textos que só aparecem em situações raras: confere direto na lista
for (const s of await p.evaluate(async () => {
  const src = (await Promise.all(['index.html', 'extras.js', 'familia.js', 'conquistas.js', 'replay/replay.js', 'online/online.js', 'analise/analise.js', 'analise/treinador.js'].map(u => fetch(u).then(r => r.text())))).join('\n').replace(/^\s*(\/\/|\/?\*).*$/gm, '').replace(/ \/\/ .*$/gm, '').replace(/<style[\s\S]*?<\/style>/, '');
  window.WAKO_FALTAM.clear();
  for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*[à-ú][^'\n]*)'/gi)) if (!/[<>{}=]|^[ ,.:]|[ (]$/.test(m[1])) tr(m[1]);
  return [...WAKO_FALTAM];
})) soltos.add(s);

})(), (async () => {
/* aprender: todos os textos das lições */
let p = await abre('en-US'); await p.goto(B + 'aprender/index.html'); await foto(p, 'aprender-en');
await p.evaluate(() => { for (const l of LICOES) { for (const s of [l.grupo, l.nome, l.resumo]) tr(s); for (const x of l.passos) { for (const k of ['titulo', 'texto', 'certo', 'erro', 'ilegal']) if (typeof x[k] === 'string') tr(x[k]); if (typeof x.erro === 'function') for (const m of String(x.erro).matchAll(/'([^']{9,})'/g)) tr(m[1]); } } for (const t of TRILHAS) for (const k of ['nivel', 'nome', 'ideia']) tr(t[k]); });
for (const id of await p.evaluate(() => LICOES.map(l => l.id))) { await p.evaluate(i => { location.hash = i; }, id); await p.waitForTimeout(60); }
await p.evaluate(() => { location.hash = 'torre'; }); await p.waitForTimeout(700); await foto(p, 'licao-en');
for (const h of ['exercicios', 't-garfo', 't-garfo-1']) { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(1600); await foto(p, h + '-en'); }
await p.click('#dica'); await p.click('#solucao'); await p.waitForFunction(() => !document.getElementById('vai').disabled);
textosAprender = await p.evaluate(() => Object.values(WAKO_EN_MAIS));
await junta(p);
})()]);
// o que já saiu em inglês passa de novo pelo tradutor e não interessa aqui
const ING = await (async () => { const vm = await import('node:vm'), fs = await import('node:fs'), c = { window: {} }; vm.runInNewContext(fs.readFileSync(new URL('../idioma/en.js', import.meta.url), 'utf8'), c); return Object.values(c.window.WAKO_EN.textos).concat(textosAprender).join('\n').replace(/<[^>]+>/g, ''); })();
const SO_TESTE = ['No grátis é 1 análise por dia.', 'o peão', 'peões', '% de precisão.', 'viu a solução', 'Guarda o cenário e as lutas neste aparelho', 'vídeo sem som']; // pedaços de frases e aviso do console
const pts = [...soltos].filter(s => !ING.includes(s) && !SO_TESTE.includes(s) && !/^(PT|EN|Wako|Chess|Wako Chess|VS|Português|English|Idioma \/ Language|abcdefgh|https:.*|\d+ MB|\d+ min( \+ \d+ s)?|WK-7F3QX|\d+ h \d+ min)$/.test(s));
confere(!pts.length, 'nada em português no modo inglês'); if (pts.length) console.log(pts.map(s => '   - ' + s).join('\n'));
confere(!erros.length, 'sem erros na página ' + erros.join(' | '));
await nav.close(); process.exit(falhas.length ? 1 : 0);
