import { test, expect } from '@playwright/test';

const URL_TOOL = '/pixelart/';

// Roda dentro da página: cria imagem sintética (fundo branco, faixa vermelha e azul) e gera o resultado.
function runInPage(params) {
  const T = window.__conversorTest;
  const c = document.createElement('canvas');
  c.width = 120; c.height = 120;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 120, 120);
  g.fillStyle = '#d94a3d';
  g.fillRect(30, 30, 60, 30);
  g.fillStyle = '#3d7fc2';
  g.fillRect(30, 70, 60, 20);
  T.setParams(params);
  T.setImage(c, null);
  return T.getResult();
}

test.describe('Capivárias — conversor imagem → pixel art', () => {
  test('carrega sem erros de console nem requisições externas', async ({ page }) => {
    const errors = [];
    const external = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('http://localhost')) external.push(r.url()); });
    await page.goto(URL_TOOL);
    await expect(page.locator('h1')).toHaveText('Conversor imagem → pixel art');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });

  test('quantiza para a paleta e remove fundo branco', async ({ page }) => {
    await page.goto(URL_TOOL);
    const res = await page.evaluate(runInPage, { title: 'Teste', n: 12, removeBg: true, bgTol: 36 });
    expect(res.rows).toHaveLength(12);
    expect(res.rows.every(r => r.length === 12)).toBe(true);
    expect(res.rows[0][0]).toBe('.');
    expect(res.counts.R).toBeGreaterThan(0);
    expect(res.counts.B).toBeGreaterThan(0);
    expect(res.counts.W).toBeUndefined();
    expect(res.total).toBe(res.rows.join('').replace(/\./g, '').length);
  });

  test('sem remoção de fundo, branco vira W', async ({ page }) => {
    await page.goto(URL_TOOL);
    const res = await page.evaluate(runInPage, { title: 'Teste', n: 12, removeBg: false });
    expect(res.counts.W).toBeGreaterThan(0);
    expect(res.rows[0][0]).toBe('W');
  });

  test('blocks: soma por cor igual ao total de pixels e n ≤ 25', async ({ page }) => {
    await page.goto(URL_TOOL);
    const res = await page.evaluate(runInPage, { title: 'Teste', n: 24, removeBg: false });
    const sums = {};
    for (const b of res.blocks) sums[b.c] = (sums[b.c] || 0) + b.n;
    expect(sums).toEqual(res.counts);
    expect(Math.max(...res.blocks.map(b => b.n))).toBeLessThanOrEqual(25);
    expect(Math.min(...res.blocks.map(b => b.n))).toBeGreaterThan(0);
  });

  test('retoque por clique atualiza grade, contagens e saída', async ({ page }) => {
    await page.goto(URL_TOOL);
    const after = await page.evaluate(() => {
      const T = window.__conversorTest;
      T.setParams({ title: 'Teste', n: 12, removeBg: true });
      const c = document.createElement('canvas');
      c.width = 120; c.height = 120;
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 120, 120);
      g.fillStyle = '#d94a3d';
      g.fillRect(30, 30, 60, 30);
      T.setImage(c, null);
      const before = T.getResult().counts.R;
      T.paint(0, 0, 'G');
      const res = T.getResult();
      return { before, after: res.counts.R, green: res.counts.G, row0: res.rows[0], out: T.getOutput() };
    });
    expect(after.before).toBeGreaterThan(0);
    expect(after.after).toBe(after.before);
    expect(after.green).toBe(1);
    expect(after.row0.startsWith('G')).toBe(true);
    expect(after.out).toContain("'G");
  });

  test('saída contém trecho de arte copiável com filas e preview é desenhado', async ({ page }) => {
    await page.goto(URL_TOOL);
    await page.evaluate(runInPage, { title: 'Tucano Teste', n: 12, removeBg: true });
    const out = await page.locator('#out').inputValue();
    expect(out).toContain("globalThis.TATU_ARTES['tucano-teste']");
    expect(out).toContain("title:'Tucano Teste'");
    expect(out).toContain("categoria:'iniciante'");
    expect(out).toContain('rows:[');
    expect(out).toContain("blocks:[ { c:'");
    expect(out).toContain('filas:[');
    await expect(page.locator('#pixCanvas')).toBeVisible();
    await expect(page.locator('#btnCopy')).toBeEnabled();
    await expect(page.locator('#btnDownload')).toBeEnabled();
    await expect(page.locator('#stats')).toContainText('Grade 12×12');
    await expect(page.locator('#stats')).toContainText('blocos');
    await expect(page.locator('#stats')).toContainText('3 filas');
  });

  test('grade 45x45 gera categoria avançado, 4 filas e blocos até 50', async ({ page }) => {
    await page.goto(URL_TOOL);
    const res = await page.evaluate(runInPage, { title: 'Avançada Teste', n: 45, removeBg: false });
    expect(res.rows).toHaveLength(45);
    expect(res.rows.every(r => r.length === 45)).toBe(true);
    expect(res.categoria).toBe('avancado');
    expect(res.filas).toHaveLength(4);
    expect(res.filas.every(f => Array.isArray(f))).toBe(true);
    const flat = res.filas.flat();
    expect(flat.length).toBe(res.blocks.length);
    const sums = {};
    for (const b of flat) sums[b.c] = (sums[b.c] || 0) + b.n;
    expect(sums).toEqual(res.counts);
    expect(Math.max(...flat.map(b => b.n))).toBeLessThanOrEqual(50);
    const out = await page.locator('#out').inputValue();
    expect(out).toContain("categoria:'avancado'");
  });

  test('paleta com 17 cores e legenda com letras; botões de tamanho e letras na prévia', async ({ page }) => {
    await page.goto(URL_TOOL);
    await expect(page.locator('#swatches .sw')).toHaveCount(18);
    await expect(page.locator('#legend .chip')).toHaveCount(17);
    await expect(page.locator('#swatches .sw[aria-label="Pincel K: Preto"]')).toHaveText('K');
    await page.evaluate(runInPage, { title: 'Teste', n: 20, removeBg: true });
    await page.locator('#sizeAva').click();
    await expect(page.locator('#sizeVal')).toHaveText('45×45');
    await page.locator('#showLetters').check();
    expect(await page.evaluate(() => window.__conversorTest.state.showLetters)).toBe(true);
    await page.locator('#sizeIni').click();
    await expect(page.locator('#sizeVal')).toHaveText('20×20');
  });
});
