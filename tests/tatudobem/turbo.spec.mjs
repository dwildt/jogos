import { test, expect } from '@playwright/test';
import { openTatu, tatuState } from '../helpers.mjs';

test.describe('Tatu do Bem — turbo 2x', () => {
  test.beforeEach(async ({ page }) => {
    await openTatu(page);
    await page.locator('#btnPlay').click();
    await expect(page.locator('#game')).toBeVisible();
  });

  test('o tempo de 2:00 não é limite de fase', async ({ page }) => {
    await expect(page.locator('#timer')).toHaveText('2:00');
    await page.locator('#tray .tray-block').first().click();
    await page.waitForTimeout(900);
    const st = await tatuState(page);
    expect(st.boostLeft).toBe(120000);
    expect(st.boost).toBe(false);
    expect(st.finished).toBeNull();
    await expect(page.locator('#timer')).toHaveText('2:00');
  });

  test('ligar o 2x consome o tempo; desligar pausa o consumo', async ({ page }) => {
    await page.locator('#btnSpeed').click();
    await expect(page.locator('#btnSpeed')).toHaveClass(/on/);
    await expect(page.locator('#btnSpeed')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await tatuState(page)).boostLeft, { timeout: 4000 }).toBeLessThan(119500);
    await expect(page.locator('#timer')).not.toHaveText('2:00');
    await page.locator('#btnSpeed').click();
    await expect(page.locator('#btnSpeed')).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(100);
    const a = (await tatuState(page)).boostLeft;
    await page.waitForTimeout(500);
    const b = (await tatuState(page)).boostLeft;
    expect(b).toBe(a);
  });

  test('quando o tempo acaba o turbo desliga sem derrota', async ({ page }) => {
    await page.evaluate(() => {
      const T = window.__tatuTest;
      T.S.boostLeft = 400;
      T.toggleBoost();
    });
    await expect.poll(async () => (await tatuState(page)).boostLeft, { timeout: 3000 }).toBe(0);
    const st = await tatuState(page);
    expect(st.boost).toBe(false);
    expect(st.finished).toBeNull();
    await expect(page.locator('#modal')).toBeHidden();
    await expect(page.locator('#timer')).toHaveText('0:00');
    await expect(page.locator('#btnSpeed')).toBeDisabled();
    await expect(page.locator('#game')).toBeVisible();
  });
});
