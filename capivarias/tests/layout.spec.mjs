import { test, expect } from '@playwright/test';
import { openTatu, startTatuLevel, tatuState } from './helpers.mjs';

test.describe('Capivárias — layout e acessibilidade', () => {
  test('tela pequena (375x667): sem rolagem horizontal e filas roláveis na maior fase', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openTatu(page);
    await page.locator('#btnPlay').click();
    await expect(page.locator('#game')).toBeVisible();
    const last = await page.evaluate(() => window.__tatuTest.LEVELS.length - 1);
    await startTatuLevel(page, last);
    await page.waitForTimeout(150);
    const m = await page.evaluate(() => {
      const q = s => document.querySelector(s);
      const r = s => q(s).getBoundingClientRect();
      return {
        scrollW: document.documentElement.scrollWidth,
        innerW: innerWidth,
        gameScrollH: q('#game').scrollHeight,
        innerH: innerHeight,
        canvas: r('#board'),
        top: r('.topbar'),
        trayClient: q('#tray').clientHeight,
        trayScroll: q('#tray').scrollHeight,
        overflow: getComputedStyle(q('#tray')).overflowY,
        cols: document.querySelectorAll('#tray .fila').length,
      };
    });
    expect(m.scrollW).toBeLessThanOrEqual(m.innerW);
    expect(m.gameScrollH).toBeLessThanOrEqual(m.innerH + 1);
    expect(m.canvas.left).toBeGreaterThanOrEqual(0);
    expect(m.canvas.right).toBeLessThanOrEqual(m.innerW);
    expect(m.canvas.top).toBeGreaterThanOrEqual(m.top.bottom);
    expect(['auto', 'scroll']).toContain(m.overflow);
    expect(m.cols).toBe(4);
  });

  test('prefers-reduced-motion: o jogo continua consumindo pixels', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openTatu(page);
    await page.locator('#btnPlay').click();
    await expect(page.locator('#game')).toBeVisible();
    const total = await page.evaluate(() => window.__tatuTest.S.total);
    await page.evaluate(() => {
      const T = window.__tatuTest;
      const exposed = new Set(T.playableColors());
      const cand = T.S.filas.map(f => f[0]).find(b => b && exposed.has(b.c));
      T.placeBlock(cand.id);
    });
    await expect.poll(async () => (await tatuState(page)).remaining, { timeout: 5000 }).toBeLessThan(total);
  });

  test('botões principais têm rótulos acessíveis', async ({ page }) => {
    await openTatu(page);
    await expect(page.locator('#btnPlay')).toBeVisible();
    await expect(page.locator('#btnSoundMenu')).toHaveAttribute('aria-label', 'Desligar som');
    await expect(page.locator('#categoriaTabs .tab[data-cat="iniciante"]')).toHaveAttribute('role', 'tab');
    await page.locator('#btnPlay').click();
    await expect(page.locator('#btnHome')).toHaveAttribute('aria-label', 'Voltar ao menu');
    await expect(page.locator('#btnSound')).toHaveAttribute('aria-label', 'Desligar som');
    await expect(page.locator('#btnSpeed')).toHaveAttribute('aria-label', 'Ativar turbo 2x');
    await expect(page.locator('#btnPower')).toHaveAttribute('aria-label', 'Tatu-Bola: abrir um nicho extra');
    await expect(page.locator('#board')).toHaveAttribute('aria-label', /Arte em pixel art: .+, \d+ de \d+ pixels restantes/);
    const tray = await page.locator('#tray .tray-block').first().getAttribute('aria-label');
    expect(tray).toMatch(/^Fila \d+, bloco .+, \d+ pixels$/);
  });
});
