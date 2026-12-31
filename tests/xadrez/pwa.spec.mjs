import { test, expect } from '@playwright/test';
import { openXadrez, checkPwa } from '../helpers.mjs';

test.describe('Relógio de Xadrez — PWA', () => {
  test('manifest, ícones e service worker', async ({ page }) => {
    await openXadrez(page);
    const info = await checkPwa(page, {
      manifestPath: './xadrez.webmanifest',
      name: 'Relógio de Xadrez',
      startUrl: './xadrez.html',
      cacheName: 'xadrez-v1',
      mainAsset: 'xadrez.html',
      iconPrefix: './xadrez/',
    });
    expect(info.appleTitle).toContain('Relógio');
    expect(info.theme).toBe('#000000');
  });

  test('abre offline depois de instalar o cache', async ({ page, context }) => {
    await openXadrez(page);
    await page.waitForFunction(() => navigator.serviceWorker.ready.then(r => !!r.active));
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#setup h1')).toContainText('Relógio de Xadrez');
    await page.locator('#startBtn').click();
    await expect(page.locator('#clock')).toBeVisible();
    await context.setOffline(false);
  });
});
