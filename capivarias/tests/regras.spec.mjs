import { test, expect } from '@playwright/test';
import { openTatu, startTatuLevel, tatuState, pickExposedBlock, pickHiddenTrayBlock } from './helpers.mjs';

async function openLevel1(page) {
  await page.locator('#btnPlay').click();
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#lvlNum')).toHaveText('Fase 1');
}

test.describe('Capivárias — regras e tabuleiro', () => {
  test.beforeEach(async ({ page }) => {
    await openTatu(page);
  });

  test('menu tem categorias Iniciante/Avançado com fases e travas por categoria', async ({ page }) => {
    const cats = await page.evaluate(() => {
      const T = window.__tatuTest;
      return {
        ini: T.CAT_LEVELS.iniciante.map(i => T.LEVELS[i].title),
        ava: T.CAT_LEVELS.avancado.map(i => T.LEVELS[i].title),
      };
    });
    expect(cats.ini.length).toBeGreaterThanOrEqual(1);
    expect(cats.ava.length).toBeGreaterThanOrEqual(1);
    await expect(page.locator('#menu h1')).toHaveText('Capivárias');
    await expect(page.locator('#btnPlay')).toHaveText('Jogar');
    await expect(page.locator('#categoriaTabs .tab')).toHaveCount(2);
    await expect(page.locator('#categoriaTabs .tab.on')).toHaveAttribute('data-cat', 'iniciante');
    const btns = page.locator('#levelGrid .lvl-btn');
    await expect(btns).toHaveCount(cats.ini.length);
    await expect(btns.nth(0)).toBeEnabled();
    for (let i = 1; i < cats.ini.length; i++) await expect(btns.nth(i)).toBeDisabled();
    await expect(btns.first()).toHaveAttribute('aria-label', `Fase 1: ${cats.ini[0]}`);
    await page.locator('#categoriaTabs .tab[data-cat="avancado"]').click();
    await expect(page.locator('#categoriaTabs .tab.on')).toHaveAttribute('data-cat', 'avancado');
    await expect(page.locator('#levelGrid .lvl-btn')).toHaveCount(cats.ava.length);
    await expect(page.locator('#levelGrid .lvl-btn').nth(0)).toBeEnabled();
    for (let i = 1; i < cats.ava.length; i++) await expect(page.locator('#levelGrid .lvl-btn').nth(i)).toBeDisabled();
    await expect(page.locator('#levelGrid .lvl-btn').first()).toHaveAttribute('aria-label', `Fase 1: ${cats.ava[0]}`);
  });

  test('fase 1: estado inicial, filas, dica, acessibilidade e margem de 1 célula', async ({ page }) => {
    await openLevel1(page);
    const info = await page.evaluate(() => {
      const T = window.__tatuTest;
      const L = T.LEVELS[0];
      const counts = {};
      for (const row of L.rows) for (const ch of row) if (ch !== '.') counts[ch] = (counts[ch] || 0) + 1;
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      const flat = L.filas.flat();
      const top = L.filas[0][0];
      return {
        title: L.title,
        total,
        filas: L.filas.length,
        blocks: flat.length,
        topCount: L.filas.filter(f => f.length).length,
        topLabel: T.PALETTE[top.c].name,
        topN: top.n,
      };
    });
    expect(info.filas).toBe(3);
    await expect(page.locator('#timer')).toHaveText('2:00');
    await expect(page.locator('#remaining')).toHaveText(`${info.total} pixels`);
    await expect(page.locator('#tray .fila')).toHaveCount(3);
    await expect(page.locator('#tray .tray-block')).toHaveCount(info.blocks);
    await expect(page.locator('#tray .tray-block.top')).toHaveCount(info.topCount);
    await expect(page.locator('#tray .tray-block:disabled')).toHaveCount(info.blocks - info.topCount);
    await expect(page.locator('#slots .slot')).toHaveCount(4);
    await expect(page.locator('#hint')).toBeVisible();
    await expect(page.locator('#btnPower')).toBeEnabled();
    await expect(page.locator('#btnSpeed')).toBeEnabled();
    await expect(page.locator('#tray .fila').first().locator('.tray-block.top')).toHaveAttribute('aria-label', `Fila 1, bloco ${info.topLabel}, ${info.topN} pixels`);
    await expect(page.locator('#board')).toHaveAttribute('aria-label', `Arte em pixel art: ${info.title}, ${info.total} de ${info.total} pixels restantes`);
    const st = await tatuState(page);
    expect(st).toMatchObject({ boostLeft: 120000, boost: false, started: false, cat: 'iniciante', catIdx: 0 });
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

  test('só o bloco do topo de cada fila pode ser selecionado', async ({ page }) => {
    await openLevel1(page);
    const before = await tatuState(page);
    const nonTopId = await page.evaluate(() => {
      const f = window.__tatuTest.S.filas.find(f => f.length > 1);
      return f ? f[1].id : null;
    });
    expect(nonTopId).not.toBeNull();
    await expect(page.locator(`#tray .tray-block[data-id="${nonTopId}"]`)).toBeDisabled();
    await page.evaluate(id => window.__tatuTest.placeBlock(id), nonTopId);
    const st = await tatuState(page);
    expect(st.slots.every(s => s === null)).toBe(true);
    expect(st.filas).toEqual(before.filas);
    const topId = await page.evaluate(() => window.__tatuTest.S.filas.find(f => f.length)[0].id);
    await page.locator(`#tray .tray-block[data-id="${topId}"]`).click();
    await expect(page.locator('#slots .slot.filled')).toHaveCount(1);
    await expect(page.locator(`#tray .tray-block[data-id="${topId}"]`)).toHaveCount(0);
  });

  test('fase avançada tem 4 filas e grade 45x45', async ({ page }) => {
    const res = await page.evaluate(() => {
      const T = window.__tatuTest;
      const idx = T.CAT_LEVELS.avancado[0];
      T.startLevel(idx);
      return { filas: T.S.filas.length, w: T.S.gridW - 2, h: T.S.gridH - 2, cat: T.S.cat };
    });
    await expect(page.locator('#tray .fila')).toHaveCount(4);
    expect(res).toEqual({ filas: 4, w: 45, h: 45, cat: 'avancado' });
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
    const blocksBefore = await page.locator('#tray .tray-block').count();
    await page.locator(`#tray .tray-block[data-id="${pick.id}"]`).click();
    await expect(page.locator('#tray .tray-block')).toHaveCount(blocksBefore - 1);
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
    test.skip(!pick, 'a fase 1 não tem topo com 3 pixels expostos de início');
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
    test.skip(!pick, 'a fase 1 não tem topo com 2 pixels expostos de início');
    await page.evaluate(id => window.__tatuTest.placeBlock(id), pick.id);
    await expect.poll(async () => {
      const st = await tatuState(page);
      return st.capys.filter(k => k.c === pick.c).length;
    }).toBeGreaterThan(1);
    const st = await tatuState(page);
    expect(st.capys.filter(k => k.c === pick.c).length).toBeGreaterThan(1);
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
    const info = await startTatuLevel(page, 0);
    const total = (await tatuState(page)).total;
    const stateBefore = await tatuState(page);
    const blocksBefore = stateBefore.filas.flat().length;
    const hidden = await pickHiddenTrayBlock(page);
    test.skip(!hidden, 'a fase 1 não tem cor inicialmente escondida na fila');
    await page.evaluate(id => {
      const T = window.__tatuTest;
      let found = null;
      for (const f of T.S.filas) for (const b of f) if (b.id === id) found = b;
      T.S.filas = [[found]];
      T.placeBlock(found.id);
    }, hidden.id);
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Sem saída!');
    await expect(page.locator('#modalBox .btn')).toHaveText(['Tentar de novo', 'Menu']);
    await expect(page.locator('#slots .slot .block')).toHaveAttribute('data-color', hidden.c);
    await page.locator('#modalBox .btn', { hasText: 'Tentar de novo' }).click();
    await expect(page.locator('#modal')).toBeHidden();
    const st = await tatuState(page);
    expect(st).toMatchObject({ remaining: total, boostLeft: 120000, boost: false, finished: null, started: false, cat: info.categoria, catIdx: info.catIdx });
    expect(st.slots).toHaveLength(4);
    expect(st.filas.flat()).toHaveLength(blocksBefore);
    expect(st.filas).toHaveLength(3);
    await expect(page.locator('#btnPower')).toBeEnabled();
    await expect(page.locator('#timer')).toHaveText('2:00');
  });

  test('travamento com nichos cheios sugere abrir o nicho extra e retoma a fase', async ({ page }) => {
    await startTatuLevel(page, 0);
    const hidden = await pickHiddenTrayBlock(page);
    test.skip(!hidden, 'a fase 1 não tem cor inicialmente escondida na fila');
    await page.evaluate(({ c }) => {
      const T = window.__tatuTest;
      const S = T.S;
      const fake = id => ({ id, c, n: 1, pending: 0 });
      S.filas = [[fake(9001), fake(9002)]];
      S.slots = [null, fake(9101), fake(9102), fake(9103)];
      T.placeBlock(9001);
    }, { c: hidden.c });
    await expect(page.locator('#modal')).toBeVisible();
    await expect(page.locator('#modalTitle')).toHaveText('Sem saída!');
    await expect(page.locator('#modalBox .btn')).toHaveText(['Abrir nicho extra', 'Tentar de novo', 'Menu']);
    await page.locator('#modalBox .btn', { hasText: 'Abrir nicho extra' }).click();
    await expect(page.locator('#modal')).toBeHidden();
    await expect(page.locator('#slots .slot')).toHaveCount(5);
    await expect(page.locator('#btnPower')).toBeDisabled();
    const st = await tatuState(page);
    expect(st.powerUsed).toBe(true);
    expect(st.finished).toBe(null);
    await page.evaluate(() => window.__tatuTest.placeBlock(9002));
    expect((await tatuState(page)).slots[4]).toMatchObject({ c: hidden.c, n: 1 });
  });
});
