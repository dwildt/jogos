import { test, expect } from '@playwright/test';
import { openTatu, setSpeed, playTatuLevel, startTatuLevel } from './helpers.mjs';

test.describe('Capivárias — fluxo e persistência', () => {
  test('todas as fases são vencíveis por categoria, desbloqueiam a próxima e o progresso persiste', async ({ page }) => {
    test.setTimeout(420_000);
    await openTatu(page);
    await setSpeed(page, 30);
    const cats = await page.evaluate(() => {
      const T = window.__tatuTest;
      return { iniciante: [...T.CAT_LEVELS.iniciante], avancado: [...T.CAT_LEVELS.avancado] };
    });
    for (const cat of ['iniciante', 'avancado']) {
      const idxs = cats[cat];
      for (let li = 0; li < idxs.length; li++) {
        const res = await playTatuLevel(page, idxs[li]);
        expect(res && res.finished, `${cat} fase ${li + 1}`).toBe('win');
        const p = await page.evaluate(c => window.__tatuTest.progress.cats[c], cat);
        expect(p.done, `${cat} done`).toBeGreaterThanOrEqual(li + 1);
        expect(p.unlocked, `${cat} unlocked`).toBeGreaterThanOrEqual(Math.min(idxs.length, li + 2));
      }
      await expect(page.locator('#modal')).toBeVisible();
      await expect(page.locator('#modalTitle')).toHaveText('Fase concluída!');
      await expect(page.locator('#modalBox .btn')).toHaveText(['Voltar ao início', 'Jogar de novo']);
      await page.locator('#modalBox .btn').first().click();
      await expect(page.locator('#menu')).toBeVisible();
      if (cat === 'iniciante') {
        await page.locator('#categoriaTabs .tab[data-cat="avancado"]').click();
        await expect(page.locator('#levelGrid .lvl-btn')).toHaveCount(cats.avancado.length);
      }
    }
    await expect(page.locator('#btnPlay')).toHaveText('Jogar de novo');
    const btns = page.locator('#levelGrid .lvl-btn');
    await expect(btns).toHaveCount(cats.avancado.length);
    for (let i = 0; i < cats.avancado.length; i++) await expect(btns.nth(i)).toBeEnabled();
    await page.reload();
    await expect(page.locator('#btnPlay')).toHaveText('Jogar de novo');
    const prog = await page.evaluate(() => window.__tatuTest.progress);
    expect(prog.cats.iniciante.done).toBe(cats.iniciante.length);
    expect(prog.cats.iniciante.unlocked).toBe(cats.iniciante.length);
    expect(prog.cats.avancado.done).toBe(cats.avancado.length);
    expect(prog.cats.avancado.unlocked).toBe(cats.avancado.length);
    expect(prog.lastCat).toBe('avancado');
  });

  test('vitória oferece próxima fase e reinicia o estado do turbo', async ({ page }) => {
    test.setTimeout(90_000);
    await openTatu(page);
    await setSpeed(page, 20);
    const idxs = await page.evaluate(() => [...window.__tatuTest.CAT_LEVELS.iniciante]);
    test.skip(idxs.length < 2, 'precisa de pelo menos duas fases iniciantes');
    const res = await playTatuLevel(page, idxs[0]);
    expect(res && res.finished).toBe('win');
    await expect(page.locator('#modalTitle')).toHaveText('Fase concluída!');
    await expect(page.locator('#modalBox .btn')).toHaveText(['Próxima fase', 'Jogar de novo', 'Menu']);
    await page.locator('#modalBox .btn', { hasText: 'Próxima fase' }).click();
    await expect(page.locator('#lvlNum')).toHaveText('Fase 2');
    await expect(page.locator('#timer')).toHaveText('2:00');
    await expect(page.locator('#btnSpeed')).toBeEnabled();
    await expect(page.locator('#btnSpeed')).not.toHaveClass(/on/);
    const st = await page.evaluate(() => ({ boost: window.__tatuTest.S.boost, boostLeft: window.__tatuTest.S.boostLeft, finished: window.__tatuTest.S.finished, catIdx: window.__tatuTest.S.catIdx }));
    expect(st).toEqual({ boost: false, boostLeft: 120000, finished: null, catIdx: 1 });
  });

  test('mudo liga, salva e persiste após recarregar', async ({ page }) => {
    await openTatu(page);
    await page.locator('#btnSoundMenu').click();
    await expect(page.locator('#btnSoundMenu')).toHaveClass(/muted/);
    await expect(page.locator('#btnSoundMenu .sound-label')).toHaveText('Som desligado');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('capivarias-v1')).muted)).toBe(true);
    await page.reload();
    await expect(page.locator('#btnSoundMenu')).toHaveClass(/muted/);
    await page.locator('#btnSoundMenu').click();
    await expect(page.locator('#btnSoundMenu .sound-label')).toHaveText('Som ligado');
  });

  test('migra progresso do nome antigo tatu-do-bem-v1 para capivarias-v1', async ({ page }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('capivarias-v1')) {
        localStorage.setItem('tatu-do-bem-v1', JSON.stringify({ done: 2, unlocked: 3, muted: true }));
      }
    });
    await openTatu(page);
    const info = await page.evaluate(() => ({
      prog: window.__tatuTest.progress,
      novo: JSON.parse(localStorage.getItem('capivarias-v1') || 'null'),
    }));
    expect(info.prog.muted).toBe(true);
    expect(info.prog.cats.iniciante).toMatchObject({ done: 2, unlocked: 3 });
    expect(info.prog.cats.avancado).toMatchObject({ done: 0, unlocked: 1 });
    expect(info.novo.cats.iniciante).toMatchObject({ done: 2, unlocked: 3 });
    await expect(page.locator('#levelGrid .lvl-btn')).toHaveCount(await page.evaluate(() => window.__tatuTest.CAT_LEVELS.iniciante.length));
    await expect(page.locator('#levelGrid .lvl-btn').nth(2)).toBeEnabled();
    await expect(page.locator('#levelGrid .lvl-btn').nth(3)).toBeDisabled();
  });

  test('botão de casinha volta ao menu', async ({ page }) => {
    await openTatu(page);
    await page.locator('#btnPlay').click();
    await expect(page.locator('#game')).toBeVisible();
    await startTatuLevel(page, await page.evaluate(() => window.__tatuTest.CAT_LEVELS.iniciante[0]));
    await page.locator('#btnHome').click();
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#game')).toBeHidden();
  });
});
