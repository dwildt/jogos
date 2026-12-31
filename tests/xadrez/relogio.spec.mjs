import { test, expect } from '@playwright/test';
import { openXadrez } from '../helpers.mjs';

test.describe('Relógio de Xadrez — configuração e partida', () => {
  test.beforeEach(async ({ page }) => {
    await openXadrez(page);
  });

  test('padrões: Rápida 10 min, cor laranja, 6 cores e orientação em pé', async ({ page }) => {
    await expect(page.locator('.preset.on')).toContainText('10');
    await expect(page.locator('.preset.on')).toContainText('Rápida');
    expect(await page.locator('.preset').count()).toBe(6);
    await expect(page.locator('#colorOpts .color-opt')).toHaveCount(6);
    await expect(page.locator('#colorOpts .color-opt.on')).toHaveAttribute('data-color', '#fb923c');
    await expect(page.locator('#colorOpts .color-opt[data-color="#fb923c"]')).toHaveAttribute('aria-label', 'Laranja');
    await expect(page.locator('#colorOpts .color-opt[data-color="#800020"]')).toHaveAttribute('aria-label', 'Bordô');
    await expect(page.locator('#orientOpts button.on')).toHaveAttribute('data-layout', 'v');
    expect(await page.locator('#orientOpts button').count()).toBe(2);
    const mins = await page.locator('.player input[data-f="min"]').evaluateAll(els => els.map(e => e.value));
    expect(mins).toEqual(['10', '10']);
  });

  test('escolher cor azul, deitado e recarregar mantém as escolhas', async ({ page }) => {
    await page.locator('#colorOpts .color-opt[data-color="#60a5fa"]').click();
    await page.locator('#orientOpts button[data-layout="h"]').click();
    await expect(page.locator('#clock')).toHaveClass(/colors/);
    await expect(page.locator('#clock')).toHaveClass(/horiz/);
    await page.reload();
    await expect(page.locator('#colorOpts .color-opt.on')).toHaveAttribute('data-color', '#60a5fa');
    await expect(page.locator('#orientOpts button.on')).toHaveAttribute('data-layout', 'h');
    await expect(page.locator('#clock')).toHaveClass(/horiz/);
  });

  test('modo deitado: relógios lado a lado, mesma orientação, barra vertical', async ({ page }) => {
    await page.locator('#colorOpts .color-opt[data-color="#60a5fa"]').click();
    await page.locator('#orientOpts button[data-layout="h"]').click();
    await page.locator('#startBtn').click();
    await expect(page.locator('#clock')).toBeVisible();
    const layout = await page.evaluate(() => {
      const q = s => document.querySelector(s);
      const r = s => q(s).getBoundingClientRect();
      const cb = r('#sideBlack'), cw = r('#sideWhite'), bar = r('#bar');
      return {
        dir: getComputedStyle(q('#clock')).flexDirection,
        transformBlack: getComputedStyle(q('#sideBlack')).transform,
        blackLeft: cb.right <= bar.left + 1,
        whiteRight: cw.left >= bar.right - 1,
        barW: bar.width,
        barDir: getComputedStyle(q('#bar')).flexDirection,
      };
    });
    expect(layout.dir).toBe('row');
    expect(layout.transformBlack).toBe('none');
    expect(layout.blackLeft).toBe(true);
    expect(layout.whiteRight).toBe(true);
    expect(layout.barW).toBe(64);
    expect(layout.barDir).toBe('column');
  });

  test('destaque colorido acompanha quem está com o relógio', async ({ page }) => {
    await page.locator('#colorOpts .color-opt[data-color="#60a5fa"]').click();
    await page.locator('#startBtn').click();
    await page.locator('#sideBlack').dispatchEvent('pointerdown');
    await expect(page.locator('#sideWhite')).toHaveClass(/active/);
    await expect(page.locator('#sideBlack')).toHaveClass(/idle/);
    const bgWhite = await page.locator('#sideWhite').evaluate(el => getComputedStyle(el).backgroundColor);
    const bgBlack = await page.locator('#sideBlack').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(bgWhite).toBe('rgb(96, 165, 250)');
    expect(bgBlack).toBe('rgb(22, 22, 22)');
    await expect(page.locator('#sWhite')).toHaveText('Sua vez');
    await expect(page.locator('#tWhite')).not.toHaveText('10:00', { timeout: 3000 });
    await page.locator('#sideWhite').dispatchEvent('pointerdown');
    await expect(page.locator('#sideBlack')).toHaveClass(/active/);
    const bgBlack2 = await page.locator('#sideBlack').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(bgBlack2).toBe('rgb(96, 165, 250)');
    await expect(page.locator('#mWhite')).toHaveText('1 lance');
  });

  test('modo em pé: preto em cima virado 180° e clássico sem cores', async ({ page }) => {
    await page.locator('#swColors').click();
    await page.locator('#startBtn').click();
    await expect(page.locator('#clock')).not.toHaveClass(/colors/);
    const layout = await page.evaluate(() => {
      const q = s => document.querySelector(s);
      const r = s => q(s).getBoundingClientRect();
      const cb = r('#sideBlack'), cw = r('#sideWhite'), bar = r('#bar');
      return {
        dir: getComputedStyle(q('#clock')).flexDirection,
        transformBlack: getComputedStyle(q('#sideBlack')).transform,
        blackAbove: cb.bottom <= bar.top + 1,
        whiteBelow: cw.top >= bar.bottom - 1,
      };
    });
    expect(layout.dir).toBe('column');
    expect(layout.transformBlack).toBe('matrix(-1, 0, 0, -1, 0, 0)');
    expect(layout.blackAbove && layout.whiteBelow).toBe(true);
    await page.locator('#sideBlack').dispatchEvent('pointerdown');
    const style = await page.locator('#sideWhite').evaluate(el => ({
      bg: getComputedStyle(el).backgroundColor,
      shadow: getComputedStyle(el).boxShadow,
    }));
    expect(style.bg).toBe('rgb(255, 255, 255)');
    expect(style.shadow).toContain('inset');
  });
});
