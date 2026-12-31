import { test, expect } from '@playwright/test';
import { openXadrez } from './helpers.mjs';

test.describe('Relógio de Xadrez — ajustes e controles', () => {
  test.beforeEach(async ({ page }) => {
    await openXadrez(page);
  });

  test('presets e passos de tempo atualizam os dois jogadores', async ({ page }) => {
    await page.locator('.preset').nth(1).click();
    const wMin = page.locator('.player[data-p="w"] input[data-f="min"]');
    const wInc = page.locator('.player[data-p="w"] input[data-f="inc"]');
    const bMin = page.locator('.player[data-p="b"] input[data-f="min"]');
    await expect(wMin).toHaveValue('3');
    await expect(wInc).toHaveValue('2');
    await expect(bMin).toHaveValue('3');
    await page.locator('.player[data-p="w"] button[data-step="5"][data-f="sec"]').click();
    await expect(page.locator('.player[data-p="b"] input[data-f="sec"]')).toHaveValue('5');
    await page.locator('#swSame').click();
    await expect(page.locator('#swSame')).not.toHaveClass(/on/);
    await page.evaluate(() => {
      const inp = document.querySelector('.player[data-p="b"] input[data-f="min"]');
      inp.value = '7';
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(bMin).toHaveValue('7');
    await expect(wMin).toHaveValue('3');
  });

  test('cor bordô usa texto claro no destaque', async ({ page }) => {
    await page.locator('#colorOpts .color-opt[data-color="#800020"]').click();
    await page.locator('#startBtn').click();
    await page.locator('#sideBlack').dispatchEvent('pointerdown');
    const style = await page.locator('#sideWhite').evaluate(el => ({
      bg: getComputedStyle(el).backgroundColor,
      color: getComputedStyle(el).color,
    }));
    expect(style.bg).toBe('rgb(128, 0, 32)');
    expect(style.color).toBe('rgb(255, 255, 255)');
  });

  test('pausar congela o tempo e retomar continua', async ({ page }) => {
    await page.locator('#startBtn').click();
    await page.locator('#sideBlack').dispatchEvent('pointerdown');
    await expect(page.locator('#sideWhite')).toHaveClass(/active/);
    await page.locator('#btnPause').click();
    await expect(page.locator('#icoPlay')).toBeVisible();
    await expect(page.locator('#icoPause')).toBeHidden();
    await expect(page.locator('#sWhite')).toHaveText('Pausado');
    const before = await page.locator('#tWhite').textContent();
    await page.waitForTimeout(500);
    expect(await page.locator('#tWhite').textContent()).toBe(before);
    await page.locator('#btnPause').click();
    await expect(page.locator('#icoPause')).toBeVisible();
    await expect(page.locator('#sWhite')).toHaveText('Sua vez');
    await expect(page.locator('#tWhite')).not.toHaveText(before, { timeout: 3000 });
  });

  test('reiniciar pede confirmação só com partida em andamento', async ({ page }) => {
    await page.locator('#startBtn').click();
    await page.locator('#btnReset').click();
    await expect(page.locator('#dialog')).toBeHidden();
    await page.locator('#sideBlack').dispatchEvent('pointerdown');
    await page.locator('#btnReset').click();
    await expect(page.locator('#dialog')).toBeVisible();
    await expect(page.locator('#dlgText')).toHaveText('Reiniciar a partida?');
    await page.locator('#dlgNo').click();
    await expect(page.locator('#dialog')).toBeHidden();
    await expect(page.locator('#sWhite')).toHaveText('Pausado');
    await page.locator('#btnReset').click();
    await page.locator('#dlgYes').click();
    await expect(page.locator('#dialog')).toBeHidden();
    await expect(page.locator('#sBlack')).toHaveText('Toque para iniciar');
    await expect(page.locator('#sWhite')).toHaveText('');
  });

  test('tempo esgotado marca bandeira e vitória no tempo', async ({ page }) => {
    await page.evaluate(() => {
      const set = (f, v) => {
        const inp = document.querySelector(`.player[data-p="w"] input[data-f="${f}"]`);
        inp.value = v;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      };
      set('min', '0');
      set('sec', '1');
      set('inc', '0');
    });
    await page.locator('#startBtn').click();
    await page.locator('#sideBlack').dispatchEvent('pointerdown');
    await expect(page.locator('#sideWhite')).toHaveClass(/flag/, { timeout: 4000 });
    await expect(page.locator('#sWhite')).toHaveText('Tempo esgotado');
    await expect(page.locator('#sBlack')).toHaveText('Vitória no tempo');
  });
});
