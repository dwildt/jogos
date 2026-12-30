import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, startStaticServer, openChromePage, sleep } from './chrome.mjs';

const world = JSON.parse(fs.readFileSync(path.join(repoRoot, 'paises', 'world.json'), 'utf8'));
const flags = JSON.parse(fs.readFileSync(path.join(repoRoot, 'paises', 'bandeiras.json'), 'utf8'));
const byName = Object.fromEntries(world.countries.map(c => [c.n, c]));
const key = arr => arr.slice().map(s => s.toLowerCase()).sort().join('|');
const hexToRgb = h => {
  const n = h.replace('#', '');
  return `rgb(${parseInt(n.slice(0, 2), 16)}, ${parseInt(n.slice(2, 4), 16)}, ${parseInt(n.slice(4, 6), 16)})`;
};
const PAL_ORDER = ['verde', 'amarelo', 'azul', 'vermelho', 'branco', 'preto', 'laranja', 'marrom', 'roxo'];
const listPt = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
const COUNTS = { W: 197, A: 54, N: 23, S: 12, Z: 48, E: 46, O: 14 };
const CONT_NAMES = { A: 'África', N: 'América do Norte e Central', S: 'América do Sul', Z: 'Ásia', E: 'Europa', O: 'Oceania', W: 'Mundo' };

let evalJS;
const errors = [];
const badUrls = [];
const server = await startStaticServer();
let page;

async function assert(cond, msg) {
  const ok = typeof cond === 'function' ? await cond() : cond;
  if (!ok) throw new Error('FALHOU: ' + msg);
  console.log('OK  ' + msg);
}

async function waitFor(expr, timeout = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await evalJS(expr)) return true;
    await sleep(120);
  }
  return false;
}

async function readQuestion() {
  const info = await evalJS(`(() => {
    const q = document.querySelector('#panel .q') ? document.querySelector('#panel .q').textContent : '';
    const opts = [...document.querySelectorAll('#panel .opts .opt')].map(b => ({
      cnames: b.querySelector('.cnames') ? b.querySelector('.cnames').textContent.trim() : '',
      bgs: [...b.querySelectorAll('.stack i')].map(seg => getComputedStyle(seg).backgroundColor),
      ariaLabel: b.getAttribute('aria-label') || '',
      hasStack: !!b.querySelector('.stack'),
      hasPalstack: !!b.querySelector('.palstack')
    }));
    return { q, opts };
  })()`);
  info.opts.forEach(o => { o.names = o.cnames.split('·').map(s => s.trim()).filter(Boolean); });
  info.name = info.q.replace(/: quais são as cores da bandeira\?$/, '').trim();
  info.country = byName[info.name];
  info.colors = info.country ? flags[info.country.id].cores.map(c => c.nome) : [];
  info.optNames = info.opts.map(o => o.names);
  info.correctIdx = info.optNames.findIndex(cols => key(cols) === key(info.colors));
  return info;
}

async function assertQuestionValid(label, cont) {
  const info = await readQuestion();
  if (!info.country) throw new Error('País não reconhecido no heading: ' + info.q);
  if (cont && cont !== 'W') await assert(info.country.c === cont, label + ': país pertence a ' + CONT_NAMES[cont]);
  await assert(info.opts.length === 4, label + ': 4 alternativas');
  await assert(new Set(info.optNames.map(key)).size === 4, label + ': conjuntos de cores distintos');
  await assert(info.correctIdx >= 0 && info.optNames.filter(cols => key(cols) === key(info.colors)).length === 1, label + ': exatamente uma alternativa correta');
  await assert(info.opts.every(o => o.hasPalstack && o.hasStack && o.bgs.length === o.names.length && o.names.length > 0), label + ': faixa-stack e nomes abaixo');
  await assert(info.opts.every((o, idx) => o.ariaLabel === 'Opção ' + (idx + 1) + ': ' + listPt(o.names)), label + ': aria-label com número e cores');
  const orderOf = n => { const k = PAL_ORDER.indexOf(n); return k < 0 ? 99 : k; };
  await assert(info.optNames.every(names => names.every((n, i) => i === 0 || orderOf(names[i - 1]) <= orderOf(n))), label + ': ordem canônica da paleta');
  const expected = Object.fromEntries(flags[info.country.id].cores.map(c => [c.nome, hexToRgb(c.hex)]));
  const correct = info.opts[info.correctIdx];
  await assert(correct.names.length === info.colors.length && correct.names.every((n, j) => expected[n] === correct.bgs[j]), label + ': tons das opções batem com a bandeira');
  await assert(await evalJS("document.querySelectorAll('#panel .opt.right').length === 0"), label + ': opções sem feedback antes de responder');
  return info;
}

async function answerCorrect(info) {
  await evalJS(`document.querySelectorAll('#panel .opts .opt')[${info.correctIdx}].click()`);
  await sleep(120);
  if (!(await evalJS("!!document.querySelector('#panel .fb.ok')"))) throw new Error('Resposta correta não aceita: ' + info.name);
  if (!(await evalJS("(()=>{const i=document.querySelector('.flagimg'); return !!i && i.complete && i.naturalWidth > 0})()"))) {
    throw new Error('Bandeira não carregou: ' + info.name);
  }
  if (!(await evalJS(`document.querySelectorAll('.swi').length === ${info.colors.length}`))) {
    throw new Error('Cores corretas divergem: ' + info.name);
  }
  if (!(await evalJS("document.querySelectorAll('#map path[data-s=\"right\"]').length >= 1"))) {
    throw new Error('Mapa não destacou acerto: ' + info.name);
  }
  await evalJS("document.querySelector('#fnext').click()");
  await sleep(110);
}

try {
  page = await openChromePage({
    width: 1200,
    height: 800,
    profilePrefix: 'chrome-testes',
    onEvent: (method, params) => {
      if (method === 'Runtime.exceptionThrown') {
        errors.push('EXCEPTION: ' + (params.exceptionDetails.exception?.description || params.exceptionDetails.text));
      } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
        if (!/Failed to load resource/.test(params.entry.text)) errors.push('LOG: ' + params.entry.text);
      } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
        errors.push('CONSOLE: ' + params.args.map(a => a.value || a.description).join(' '));
      } else if (method === 'Network.responseReceived' && params.response.status >= 400) {
        badUrls.push(params.response.status + ' ' + params.response.url);
      }
    }
  });
  evalJS = page.evalJS;
  await page.send('Log.enable');
  await page.send('Network.enable');
  await page.send('Page.navigate', { url: server.url + '/paises/index.html' });
  await assert(await waitFor("document.readyState==='complete' && !document.querySelector('#loading')"), 'página carrega os dados');

  // todas as bandeiras locais carregam
  const flagPaths = Object.values(flags).map(f => f.flag);
  const badFlags = await evalJS(`(async () => {
    const bad = [];
    for (const p of ${JSON.stringify(flagPaths)}) {
      await new Promise(res => {
        const im = new Image();
        im.onload = () => res();
        im.onerror = () => { bad.push(p); res(); };
        im.src = p;
      });
    }
    return bad;
  })()`);
  await assert(badFlags.length === 0, 'todas as 197 bandeiras locais carregam (' + JSON.stringify(badFlags) + ')');

  await evalJS("document.querySelector('#tab-flags').click()");
  await sleep(250);

  // chips contam os países por continente no modo Cores da bandeira
  const chipCounts = await evalJS(`Object.fromEntries([...document.querySelectorAll('#chips .chip')].map(c => [c.dataset.k, parseInt((c.querySelector('.cnt') || {}).textContent || '0', 10)]))`);
  for (const [k, n] of Object.entries(COUNTS)) await assert(chipCounts[k] === n, `chip ${CONT_NAMES[k]} mostra ${n}`);

  await assert(await evalJS("!document.querySelector('#fconfirm')"), 'sem botão Confirmar (alternativas)');
  await assert(await evalJS("[...document.querySelectorAll('#panel .opts .opt kbd')].map(k => k.textContent).join(',') === '1,2,3,4'"), 'atalhos 1–4');
  const first = await assertQuestionValid('mundo', 'W');

  // resposta errada por clique
  const wrong = (first.correctIdx + 1) % 4;
  await evalJS(`document.querySelectorAll('#panel .opts .opt')[${wrong}].click()`);
  await sleep(180);
  await assert(await evalJS("!!document.querySelector('#panel .fb.no')"), 'alternativa errada marca erro');
  await assert(await evalJS(`document.querySelectorAll('#panel .opts .opt')[${first.correctIdx}].classList.contains('right')`), 'alternativa correta destacada em verde');
  await assert(await evalJS(`document.querySelectorAll('#panel .opts .opt')[${wrong}].classList.contains('wrong')`), 'alternativa errada destacada em vermelho');
  await assert(await evalJS("(()=>{const i=document.querySelector('.flagimg'); return !!i && i.complete && i.naturalWidth > 0})()"), 'bandeira aparece no feedback');
  await assert(await evalJS("!!document.querySelector('#fnext')"), 'botão Próxima após responder');
  await evalJS("document.querySelector('#fnext').click()");
  await sleep(180);

  // resposta correta por teclado
  const second = await assertQuestionValid('mundo (teclado)', 'W');
  await evalJS(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '${second.correctIdx + 1}', bubbles: true }))`);
  await sleep(180);
  await assert(await evalJS("!!document.querySelector('#panel .fb.ok')"), 'tecla 1–4 responde corretamente');
  await evalJS("document.querySelector('#fnext').click()");
  await sleep(150);

  // amostra de 2 perguntas por continente novo (todas do continente)
  for (const cont of ['A', 'N', 'Z', 'E', 'O']) {
    await evalJS(`[...document.querySelectorAll('#chips .chip')].find(b => b.dataset.k === '${cont}').click()`);
    await sleep(180);
    await evalJS("document.querySelector('#fsegn button[data-n=\"0\"]').click()");
    await sleep(180);
    await assert(await evalJS(`document.querySelector('.stats').textContent.includes('de ${COUNTS[cont]}')`), `${CONT_NAMES[cont]}: opção Todos usa ${COUNTS[cont]} países`);
    const q1 = await assertQuestionValid(CONT_NAMES[cont] + ' 1', cont);
    await answerCorrect(q1);
    const q2 = await assertQuestionValid(CONT_NAMES[cont] + ' 2', cont);
    await answerCorrect(q2);
  }

  // rodada completa da América do Sul (12) e da Oceania (14)
  for (const cont of ['S', 'O']) {
    await evalJS(`[...document.querySelectorAll('#chips .chip')].find(b => b.dataset.k === '${cont}').click()`);
    await sleep(180);
    await evalJS("document.querySelector('#fsegn button[data-n=\"0\"]').click()");
    await sleep(180);
    for (let q = 1; q <= COUNTS[cont]; q++) {
      const info = await assertQuestionValid(`${CONT_NAMES[cont]} ${q}/${COUNTS[cont]}`, cont);
      await answerCorrect(info);
    }
    await assert(await evalJS(`document.querySelector('.summary') && document.querySelector('.summary').textContent.includes('${COUNTS[cont]} / ${COUNTS[cont]} · 100%')`), `${CONT_NAMES[cont]}: rodada completa termina 100%`);
    await assert(await evalJS("document.querySelector('.summary').textContent.includes('Perfeito, nenhum erro.')"), `${CONT_NAMES[cont]}: resumo de rodada perfeita`);
    await evalJS("document.querySelector('#fagain').click()");
    await sleep(150);
  }

  // modos antigos
  await evalJS("document.querySelector('#tab-quiz').click()");
  await sleep(150);
  await assert(await evalJS("document.querySelector('#panel').textContent.includes('Qual é o país destacado?')"), 'modo Qual é este país? continua funcionando');
  await evalJS("document.querySelector('#tab-fill').click()");
  await sleep(150);
  await assert(await evalJS("!!document.querySelector('#guess')"), 'modo Preencher o mapa continua funcionando');

  await sleep(200);
  await assert(errors.length === 0, 'console sem erros de JS (' + JSON.stringify(errors) + ')');
  await assert(badUrls.every(u => u.includes('favicon.ico')), 'nenhum 404 além do favicon pré-existente (' + JSON.stringify(badUrls) + ')');
  console.log('\nTODOS OS TESTES PASSARAM');
} finally {
  try { if (page) await page.close(); } catch {}
  try { await server.close(); } catch {}
}
