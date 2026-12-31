import { test, expect } from '@playwright/test';
import { openTatu, startTatuLevel, tatuState, pickExposedBlock, pickHiddenTrayBlock } from './helpers.mjs';

async function openLevel1(page) {
  await page.locator('#btnPlay').click();
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#lvlNum')).toHaveText('Fase 1');
}

test.describe('Tatu do Bem — regras e tabuleiro', () => {
  test.beforeEach(async ({ page }) => {
    await openTatu(page);
  });

  test('menu lista as fases dos dados, só a primeira liberada', async ({ page }) => {
    const levels = await page.evaluate(() => window.__tatuTest.LEVELS.map(L => ({ title: L.title })));
    await expect(page.locator('#menu h1')).toHaveText('Tatu do Bem');
    await expect(page.locator('#btnPlay')).toHaveText('Jogar');
    const btns = page.locator('#levelGrid .lvl-btn');
    await expect(btns).toHaveCount(levels.length);
    await expect(btns.nth(0)).toBeEnabled();
    for (let i = 1; i < levels.length; i++) await expect(btns.nth(i)).toBeDisabled();
    const labels = await btns.evaluateAll(els => els.map(e => e.getAttribute('aria-label')));
    expect(labels[0]).toBe(`Fase 1: ${levels[0].title}`);
    if (levels.length > 1) expect(labels[1]).toBe(`Fase 2: ${levels[1].title} (bloqueada)`);
    expect(labels[levels.length - 1]).toBe(`Fase ${levels.length}: ${levels[levels.length - 1].title} (bloqueada)`);
  });

  test('fase 1: estado inicial, dica, acessibilidade e margem de 1 célula', async ({ page }) => {
    await openLevel1(page);
    const info = await page.evaluate(() => {
      const T = window.__tatuTest;
      const L = T.LEVELS[0];
      const counts = {};
      for (const row of L.rows) for (const ch of row) if (ch !== '.') counts[ch] = (counts[ch] || 0) + 1;
      return {
        title: L.title,
        total: Object.values(counts).reduce((a, b) => a + b, 0),
        tray: L.blocks.length,
        names: L.blocks.map(b => T.PALETTE[b.c].name),
        firstN: L.blocks[0].n,
        firstColor: T.PALETTE[L.blocks[0].c].name,
      };
    });
    await expect(page.locator('#timer')).toHaveText('2:00');
    await expect(page.locator('#remaining')).toHaveText(`${info.total} pixels`);
    await expect(page.locator('#tray .tray-block')).toHaveCount(info.tray);
    await expect(page.locator('#slots .slot')).toHaveCount(4);
    await expect(page.locator('#hint')).toBeVisible();
    await expect(page.locator('#btnPower')).toBeEnabled();
    await expect(page.locator('#btnSpeed')).toBeEnabled();
    expect(await page.locator('#tray .tray-block .cname').allTextContents()).toEqual(info.names);
    await expect(page.locator('#tray .tray-block').first()).toHaveAttribute('aria-label', `Bloco ${info.firstColor}, ${info.firstN} pixels`);
    await expect(page.locator('#board')).toHaveAttribute('aria-label', `Arte em pixel art: ${info.title}, ${info.total} de ${info.total} pixels restantes`);
    const st = await tatuState(page);
    expect(st).toMatchObject({ boostLeft: 120000, boost: false, started: false });
    expect(st.gridW).toBeGreaterThanOrEqual(3);
    expect(st.gridH).toBeGreaterThanOrEqual(3);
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
    const pick = await pickExposedBlock(page);
    expect(pick).not.toBeNull();
    const total = await page.evaluate(() => window.__tatuTest.S.total);
    const trayCount = await page.locator('#tray .tray-block').count();
    await page.locator(`#tray .tray-block[data-id="${pick.id}"]`).click();
    await expect(page.locator('#tray .tray-block')).toHaveCount(trayCount - 1);
    await expect(page.locator('#slots .slot.filled')).toHaveCount(1);
    await expect(page.locator('#slots .slot').first()).toHaveAttribute('aria-label', new RegExp(`^Nicho 1: bloco ${pick.label}, \\d+ pixels restantes$`));
    await expect(page.locator('#hint')).toBeHidden();
    await expect.poll(async () => (await tatuState(page)).remaining).toBeLessThan(total);
    await expect(page.locator('#slots .slot .num')).not.toHaveText(String(pick.n));
  });

  test('capivaras andam em passos ortogonais só por espaços vazios', async ({ page }) => {
    await openLevel1(page);
    const pick = await pickExposedBlock(page);
    expect(pick).not.toBeNull();
    await page.evaluate(id => window.__tatuTest.placeBlock(id), pick.id);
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
    expect(info.color).toBe(pick.c);
  });

  test('capivaras saem da casinha uma por vez', async ({ page }) => {
    await openLevel1(page);
    const pick = await pickExposedBlock(page, 3);
    test.skip(!pick, 'a fase 1 não tem cor com 3 pixels expostos de início');
    await page.evaluate(id => window.__tatuTest.placeBlock(id), pick.id);
    await page.waitForFunction(() => window.__tatuTest.S.capys.length > 0);
    const first = await page.evaluate(() => ({
      n: window.__tatuTest.S.capys.length,
      cooldown: window.__tatuTest.S.spawnCooldown,
    }));
    expect(first.n).toBe(1);
    expect(first.cooldown).toBeGreaterThan(0);
    await expect.poll(async () => (await tatuState(page)).capys.length).toBeGreaterThan(1);
  });

  test('várias capivaras da mesma cor saem quando há pixels livres', async ({ page }) => {
    await openLevel1(page);
    const pick = await pickExposedBlock(page, 2);
    test.skip(!pick, 'a fase 1 não tem cor com 2 pixels expostos de início');
    await page.evaluate(id => window.__tatuTest.placeBlock(id), pick.id);
    await expect.poll(async () => {
      const st = await tatuState(page);
      return st.capys.filter(k => k.c === pick.c).length;
    }).toBeGreaterThan(1);
    const st = await tatuState(page);
    expect(st.capys.filter(k => k.c === pick.c).length).toBeGreaterThan(1);
    expect(st.capys.every(k => k.c === pick.c)).toBe(true);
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
    const total = (await tatuState(page)).total;
    const trayCount = (await tatuState(page)).tray.length;
    const hidden = await pickHiddenTrayBlock(page);
    test.skip(!hidden, 'a fase 1 não tem cor inicialmente escondida');
    await page.evaluate(id => {
      const T = window.__tatuTest;
      const block = T.S.tray.find(b => b.id === id);
      T.S.tray = [block];
      T.placeBlock(block.id);
    }, hidden.id);
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Sem saída!');
    await expect(page.locator('#modalBox .btn')).toHaveText(['Tentar de novo', 'Menu']);
    await expect(page.locator('#slots .slot .block')).toHaveAttribute('data-color', hidden.c);
    await page.locator('#modalBox .btn', { hasText: 'Tentar de novo' }).click();
    await expect(page.locator('#modal')).toBeHidden();
    const st = await tatuState(page);
    expect(st).toMatchObject({ remaining: total, boostLeft: 120000, boost: false, finished: null, started: false });
    expect(st.slots).toHaveLength(4);
    expect(st.tray).toHaveLength(trayCount);
    await expect(page.locator('#btnPower')).toBeEnabled();
    await expect(page.locator('#timer')).toHaveText('2:00');
  });
});
