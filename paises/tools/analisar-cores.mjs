import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, tmpDir, startStaticServer, openChromePage } from './chrome.mjs';

const flagsDir = path.join(tmpDir, 'flags-all');
const outFile = path.join(tmpDir, 'flag-colors-raw.json');
const worldFile = path.join(repoRoot, 'paises', 'world.json');

if (!fs.existsSync(flagsDir)) {
  console.error('Pasta tmp/flags-all não encontrada. Rode antes: python3 paises/tools/baixar-bandeiras.py');
  process.exit(1);
}

const world = JSON.parse(fs.readFileSync(worldFile, 'utf8'));
const ids = world.countries.map(c => c.id);

const server = await startStaticServer({
  htmlRoutes: { '/analisar.html': '<!doctype html><meta charset="utf-8"><title>analisar</title>' }
});
const page = await openChromePage({
  url: server.url + '/analisar.html',
  width: 800,
  height: 600,
  profilePrefix: 'chrome-analise'
});

try {
  const expr = `(async () => {
    const ids = ${JSON.stringify(ids)};
    const out = {};
    const W = 160, H = 120;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    for (const id of ids) {
      const img = new Image();
      img.src = '/tmp/flags-all/' + id + '.svg';
      try { await img.decode(); } catch (e) { out[id] = { error: String(e) }; continue; }
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
      const data = ctx.getImageData(0, 0, W, H).data;
      const counts = {};
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 200) continue;
        const hex = '#' + [data[i], data[i + 1], data[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('');
        counts[hex] = (counts[hex] || 0) + 1;
      }
      const total = W * H;
      out[id] = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 14)
        .map(([hex, n]) => ({ hex, pct: +(100 * n / total).toFixed(2) }));
    }
    return out;
  })()`;
  const raw = await page.evalJS(expr);
  const errors = Object.entries(raw).filter(([, v]) => v && v.error);
  if (errors.length) throw new Error('Falha ao renderizar bandeiras: ' + JSON.stringify(errors.slice(0, 5)));
  fs.writeFileSync(outFile, JSON.stringify(raw, null, 2) + '\n');
  console.log(`Cores analisadas de ${Object.keys(raw).length} bandeiras -> ${path.relative(repoRoot, outFile)}`);
} finally {
  await page.close();
  await server.close();
}
