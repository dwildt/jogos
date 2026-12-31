import { test, expect } from '@playwright/test';
import { openTatu, startTatuLevel, tatuState } from '../helpers.mjs';

async function openLevel1(page) {
  await page.locator('#btnPlay').click();
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#lvlNum')).toHaveText('Fase 1');
}

test.describe('Tatu do Bem — regras e tabuleiro', () => {
  test.beforeEach(async ({ page }) => {
    await openTatu(page);
  });

  test('menu: 5 fases, só a primeira liberada', async ({ page }) => {
    await expect(page.locator('#menu h1')).toHaveText('Tatu do Bem');
    await expect(page.locator('#btnPlay')).toHaveText('Jogar');
    const btns = page.locator('#levelGrid .lvl-btn');
    await expect(btns).toHaveCount(5);
    await expect(btns.nth(0)).toBeEnabled();
    for (let i = 1; i < 5; i++) await expect(btns.nth(i)).toBeDisabled();
    const labels = await btns.evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
    expect(labels[0]).toBe('Fase 1: Tucano');
    expect(labels[1]).toBe('Fase 2: Gato (bloqueada)');
    expect(labels[4]).toBe('Fase 5: Praia (bloqueada)');
  });

  test('fase 1: estado inicial, dica, acessibilidade e margem de 1 célula', async ({ page }) => {
    await openLevel1(page);
    await expect(page.locator('#timer')).toHaveText('2:00');
    await expect(page.locator('#remaining')).toHaveText('84 pixels');
    await expect(page.locator('#tray .tray-block')).toHaveCount(5);
    await expect(page.locator('#slots .slot')).toHaveCount(4);
    await expect(page.locator('#hint')).toBeVisible();
    await expect(page.locator('#btnPower')).toBeEnabled();
    await expect(page.locator('#btnSpeed')).toBeEnabled();
    expect(await page.locator('#tray .tray-block .cname').allTextContents())
      .toEqual(['Preto', 'Laranja', 'Amarelo', 'Preto', 'Branco']);
    await expect(page.locator('#tray .tray-block').first()).toHaveAttribute('aria-label', 'Bloco Preto, 25 pixels');
    await expect(page.locator('#board')).toHaveAttribute('aria-label', 'Arte em pixel art: Tucano, 84 de 84 pixels restantes');
    const st = await tatuState(page);
    expect(st).toMatchObject({ boostLeft: 120000, boost: false, started: false, gridW: 14, gridH: 14 });
    const border = await page.evaluate(() => {
      const S = window.__tatuTest.S;
      return {
        top: S.grid[0].every(c => c === null),
        bottom: S.grid[S.gridH - 1].every(c => c === null),
        left: S.grid.every(r => r[0] === null),
        right: S.grid.every(r => r[S.gridW - 1] === null),
      };
    });
    expect(border).toEqual({ top: true, bottom: true, left: true, right: true });
  });

  test('todas as fases têm margem vazia conectada em volta', async ({ page }) => {
    const res = await page.evaluate(() => {
      const T = window.__tatuTest;
      return T.LEVELS.map((L, i) => {
        T.startLevel(i);
        const S = T.S;
        const W = S.gridW, H = S.gridH;
        const border = S.grid[0].every(c => c === null)
          && S.grid[H - 1].every(c => c === null)
          && S.grid.every(r => r[0] === null && r[W - 1] === null);
        const reach = S.reach.dist;
        return {
          i, w: W, h: H, rawW: L.rows[0].length, rawH: L.rows.length, border,
          reachBottomLeft: reach[(H - 1) * W] >= 0,
          reachTopLeft: reach[0] >= 0,
          reachTopRight: reach[W - 1] >= 0,
          reachBottomRight: reach[(H - 1) * W + W - 1] >= 0,
        };
      });
    });
    for (const r of res) {
      expect(r.w, `fase ${r.i + 1} largura`).toBe(r.rawW + 2);
      expect(r.h, `fase ${r.i + 1} altura`).toBe(r.rawH + 2);
      expect(r.border, `fase ${r.i + 1} borda vazia`).toBe(true);
      expect(r.reachBottomLeft && r.reachTopLeft && r.reachTopRight && r.reachBottomRight, `fase ${r.i + 1} borda alcançável`).toBe(true);
    }
  });

  test('tocar no bloco: vai para o 1º nicho, some a dica e começa a consumir', async ({ page }) => {
    await openLevel1(page);
    await page.locator('#tray .tray-block').first().click();
    await expect(page.locator('#tray .tray-block')).toHaveCount(4);
    await expect(page.locator('#slots .slot.filled')).toHaveCount(1);
    await expect(page.locator('#slots .slot').first()).toHaveAttribute('aria-label', /^Nicho 1: bloco Preto, \d+ pixels restantes$/);
    await expect(page.locator('#hint')).toBeHidden();
    await expect.poll(async () => (await tatuState(page)).remaining).toBeLessThan(84);
    await expect(page.locator('#slots .slot .num')).not.toHaveText('25');
  });

  test('capivaras andam em passos ortogonais só por espaços vazios', async ({ page }) => {
    await openLevel1(page);
    await page.locator('#tray .tray-block').first().click();
    await page.waitForFunction(() => window.__tatuTest.S.capys.length > 0);
    const info = await page.evaluate(() => {
      const T = window.__tatuTest;
      const S = T.S;
      const k = S.capys[0];
      const cell = S.view.cell;
      const pts = k.path;
      const ortho = pts.every((p, i) => i === 0 || Math.abs(p.x - pts[i - 1].x) < 0.01 || Math.abs(p.y - pts[i - 1].y) < 0.01);
      const cells = [];
      for (let i = 1; i < pts.length - 1; i++) {
        const c = Math.floor(pts[i].x / cell), r = Math.floor(pts[i].y / cell);
        if (r >= S.gridH || r < 0) { cells.push('yard'); continue; }
        cells.push(S.grid[r][c]);
      }
      const last = pts[pts.length - 1];
      const lastCell = [Math.floor(last.y / cell), Math.floor(last.x / cell)];
      return { n: pts.length, ortho, cells, target: [k.r, k.c], lastCell, color: k.color };
    });
    expect(info.n).toBeGreaterThanOrEqual(2);
    expect(info.ortho).toBe(true);
    expect(info.cells.every(v => v === null || v === 'yard')).toBe(true);
    expect(info.lastCell).toEqual(info.target);
    expect(info.color).toBe('K');
  });

  test('várias capivaras da mesma cor saem quando há pixels livres', async ({ page }) => {
    await openLevel1(page);
    await page.locator('#tray .tray-block').first().click();
    await expect.poll(async () => {
      const st = await tatuState(page);
      return st.capys.filter(k => k.c === 'K').length;
    }).toBeGreaterThan(1);
    const st = await tatuState(page);
    expect(st.capys.filter(k => k.c === 'K').length).toBeGreaterThan(1);
    expect(st.capys.every(k => k.c === 'K')).toBe(true);
  });

  test('power-up do tatu-bola abre um 5º nicho uma única vez', async ({ page }) => {
    await openLevel1(page);
    await page.locator('#btnPower').click();
    await expect(page.locator('#slots .slot')).toHaveCount(5);
    await expect(page.locator('#btnPower')).toBeDisabled();
    expect((await tatuState(page)).powerUsed).toBe(true);
    await page.evaluate(() => window.__tatuTest.usePower());
    expect(await page.locator('#slots .slot').count()).toBe(5);
  });

  test('bloco sem pixel exposto espera no nicho e travamento dá derrota', async ({ page }) => {
    await startTatuLevel(page, 0);
    const exposed = await page.evaluate(() => window.__tatuTest.exposedColors());
    expect(exposed).not.toContain('W');
    await page.evaluate(() => {
      const T = window.__tatuTest;
      T.S.tray = T.S.tray.filter(b => b.c === 'W');
      T.placeBlock(T.S.tray[0].id);
    });
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Sem saída!');
    await expect(page.locator('#modalBox .btn')).toHaveText(['Tentar de novo', 'Menu']);
    await expect(page.locator('#slots .slot .block')).toHaveAttribute('data-color', 'W');
    await page.locator('#modalBox .btn', { hasText: 'Tentar de novo' }).click();
    await expect(page.locator('#modal')).toBeHidden();
    const st = await tatuState(page);
    expect(st).toMatchObject({ remaining: 84, boostLeft: 120000, boost: false, finished: null, started: false });
    expect(st.slots).toHaveLength(4);
    expect(st.tray).toHaveLength(5);
    await expect(page.locator('#btnPower')).toBeEnabled();
    await expect(page.locator('#timer')).toHaveText('2:00');
  });
});
