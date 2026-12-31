import { test, expect } from '@playwright/test';
import { openTatu, accelerateTime, playTatuLevel } from '../helpers.mjs';

test.describe('Tatu do Bem — fluxo e persistência', () => {
  test('as 5 fases são vencíveis e desbloqueiam a próxima', async ({ page }) => {
    test.setTimeout(120_000);
    await accelerateTime(page);
    await openTatu(page);
    for (let i = 0; i < 5; i++) {
      const res = await playTatuLevel(page, i);
      expect(res && res.finished, `fase ${i + 1}`).toBe('win');
      const prog = await page.evaluate(() => window.__tatuTest.progress);
      expect(prog.done).toBeGreaterThanOrEqual(i + 1);
      expect(prog.unlocked).toBeGreaterThanOrEqual(Math.min(5, i + 2));
    }
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Fase concluída!');
    await page.locator('#modalBox .btn').first().click();
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#btnPlay')).toHaveText('Jogar de novo');
    const btns = page.locator('#levelGrid .lvl-btn');
    await expect(btns).toHaveCount(5);
    for (let i = 0; i < 5; i++) await expect(btns.nth(i)).toBeEnabled();
    await page.reload();
    await expect(page.locator('#btnPlay')).toHaveText('Jogar de novo');
    expect(await page.evaluate(() => window.__tatuTest.progress)).toMatchObject({ done: 5, unlocked: 5 });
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
    await page.locator('#btnHome').click();
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#game')).toBeHidden();
  });
});
