import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openTatu } from './helpers.mjs';

const raizRepo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test.describe('Tatu do Bem — artes externas', () => {
  test('homologadas sem duplicados e todas presentes no registro, na ordem', async ({ page }) => {
    await openTatu(page);
    const info = await page.evaluate(() => ({
      ids: globalThis.TATU_HOMOLOGADAS,
      registrados: Object.keys(globalThis.TATU_ARTES),
      levels: window.__tatuTest.LEVELS.map(L => L.title),
      titulos: globalThis.TATU_HOMOLOGADAS.map(id => globalThis.TATU_ARTES[id].title),
    }));
    expect(new Set(info.ids).size).toBe(info.ids.length);
    for (const id of info.ids) expect(info.registrados).toContain(id);
    expect(info.levels).toEqual(info.titulos);
  });

  test('abre direto do disco (file://) com as fases no menu', async ({ page }) => {
    const erros = [];
    page.on('pageerror', e => erros.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
    await page.goto(`file://${path.join(raizRepo, 'tatudobem', 'index.html')}`);
    await expect(page.locator('#menu h1')).toHaveText('Tatu do Bem');
    await expect(page.locator('#levelGrid .lvl-btn')).toHaveCount(20);
    expect(erros).toEqual([]);
  });
});
