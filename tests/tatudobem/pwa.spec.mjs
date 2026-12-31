import { test, expect } from '@playwright/test';
import { openTatu, checkPwa } from '../helpers.mjs';

test.describe('Tatu do Bem — PWA', () => {
  test('manifest, ícones e service worker', async ({ page }) => {
    await openTatu(page);
    const info = await checkPwa(page, {
      manifestPath: './manifest.webmanifest',
      name: 'Tatu do Bem',
      startUrl: './index.html',
      cacheName: 'tatudobem-v1',
      mainAsset: 'tatudobem/index.html',
    });
    expect(info.appleTitle).toBe('Tatu do Bem');
    expect(info.theme).toBe('#b9824e');
  });

  test('abre offline depois de instalar o cache', async ({ page, context }) => {
    await openTatu(page);
    await page.waitForFunction(() => navigator.serviceWorker.ready.then(r => !!r.active));
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#menu h1')).toHaveText('Tatu do Bem');
    await page.locator('#btnPlay').click();
    await expect(page.locator('#game')).toBeVisible();
    await expect(page.locator('#tray .tray-block')).toHaveCount(5);
    await context.setOffline(false);
  });
});
