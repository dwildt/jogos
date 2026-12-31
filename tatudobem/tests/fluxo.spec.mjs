import { test, expect } from '@playwright/test';
import { openTatu, accelerateTime, playTatuLevel, startTatuLevel } from './helpers.mjs';

test.describe('Tatu do Bem — fluxo e persistência', () => {
  test('as fases são vencíveis, desbloqueiam a próxima e o progresso persiste', async ({ page }) => {
    test.setTimeout(240_000);
    await accelerateTime(page);
    await openTatu(page);
    const count = await page.evaluate(() => window.__tatuTest.LEVELS.length);
    for (let i = 0; i < count; i++) {
      const res = await playTatuLevel(page, i);
      expect(res && res.finished, `fase ${i + 1}`).toBe('win');
      const prog = await page.evaluate(() => window.__tatuTest.progress);
      expect(prog.done).toBeGreaterThanOrEqual(i + 1);
      expect(prog.unlocked).toBeGreaterThanOrEqual(Math.min(count, i + 2));
    }
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Fase concluída!');
    const buttons = await page.locator('#modalBox .btn').allTextContents();
    expect(buttons).toEqual(['Voltar ao início', 'Jogar de novo']);
    await page.locator('#modalBox .btn').first().click();
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#btnPlay')).toHaveText('Jogar de novo');
    const btns = page.locator('#levelGrid .lvl-btn');
    await expect(btns).toHaveCount(count);
    for (let i = 0; i < count; i++) await expect(btns.nth(i)).toBeEnabled();
    await page.reload();
    await expect(page.locator('#btnPlay')).toHaveText('Jogar de novo');
    const prog = await page.evaluate(() => window.__tatuTest.progress);
    expect(prog.done).toBe(count);
    expect(prog.unlocked).toBe(count);
  });

  test('vitória oferece próxima fase e reinicia o estado do turbo', async ({ page }) => {
    test.setTimeout(90_000);
    await accelerateTime(page);
    await openTatu(page);
    const count = await page.evaluate(() => window.__tatuTest.LEVELS.length);
    test.skip(count < 2, 'precisa de pelo menos duas fases');
    const res = await playTatuLevel(page, 0);
    expect(res && res.finished).toBe('win');
    await expect(page.locator('#modalTitle')).toHaveText('Fase concluída!');
    await expect(page.locator('#modalBox .btn')).toHaveText(['Próxima fase', 'Jogar de novo', 'Menu']);
    await page.locator('#modalBox .btn', { hasText: 'Próxima fase' }).click();
    await expect(page.locator('#lvlNum')).toHaveText('Fase 2');
    await expect(page.locator('#timer')).toHaveText('2:00');
    await expect(page.locator('#btnSpeed')).toBeEnabled();
    await expect(page.locator('#btnSpeed')).not.toHaveClass(/on/);
    const st = await page.evaluate(() => ({ boost: window.__tatuTest.S.boost, boostLeft: window.__tatuTest.S.boostLeft, finished: window.__tatuTest.S.finished }));
    expect(st).toEqual({ boost: false, boostLeft: 120000, finished: null });
  });

  test('mudo liga, salva e persiste após recarregar', async ({ page }) => {
    await openTatu(page);
    await page.locator('#btnSoundMenu').click();
    await expect(page.locator('#btnSoundMenu')).toHaveClass(/muted/);
    await expect(page.locator('#btnSoundMenu .sound-label')).toHaveText('Som desligado');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tatu-do-bem-v1')).muted)).toBe(true);
    await page.reload();
    await expect(page.locator('#btnSoundMenu')).toHaveClass(/muted/);
    await page.locator('#btnSoundMenu').click();
    await expect(page.locator('#btnSoundMenu .sound-label')).toHaveText('Som ligado');
  });

  test('botão de casinha volta ao menu', async ({ page }) => {
    await openTatu(page);
    await page.locator('#btnPlay').click();
    await expect(page.locator('#game')).toBeVisible();
    await startTatuLevel(page, 0);
    await page.locator('#btnHome').click();
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#game')).toBeHidden();
  });
});
