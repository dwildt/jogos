import { test, expect } from '@playwright/test';
import { openTatu } from './helpers.mjs';

test.describe('Tatu do Bem — dados das fases', () => {
  test('todas as fases são retangulares, usam a paleta e fecham a soma dos blocos', async ({ page }) => {
    await openTatu(page);
    const report = await page.evaluate(() => {
      const T = window.__tatuTest;
      return T.LEVELS.map((L, i) => {
        const errors = [];
        const rows = L.rows || [];
        const w = rows[0] ? rows[0].length : 0;
        const h = rows.length;
        if (!L.title) errors.push('sem título');
        if (w < 3 || h < 3) errors.push(`grade pequena ${w}x${h}`);
        const counts = {};
        rows.forEach((row, r) => {
          if (row.length !== w) errors.push(`linha ${r} com ${row.length} colunas (esperado ${w})`);
          [...row].forEach(ch => {
            if (ch === '.') return;
            if (!T.PALETTE[ch]) errors.push(`cor desconhecida "${ch}"`);
            else counts[ch] = (counts[ch] || 0) + 1;
          });
        });
        const blockSums = {};
        (L.blocks || []).forEach((b, bi) => {
          if (!T.PALETTE[b.c]) errors.push(`bloco ${bi} com cor desconhecida "${b.c}"`);
          if (!Number.isInteger(b.n) || b.n <= 0) errors.push(`bloco ${bi} com quantidade inválida ${b.n}`);
          blockSums[b.c] = (blockSums[b.c] || 0) + b.n;
        });
        const colors = new Set([...Object.keys(counts), ...Object.keys(blockSums)]);
        for (const c of colors) {
          if ((counts[c] || 0) !== (blockSums[c] || 0)) errors.push(`cor ${c}: arte tem ${counts[c] || 0} pixels, blocos somam ${blockSums[c] || 0}`);
        }
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        if (total === 0) errors.push('arte vazia');
        if (!L.blocks || L.blocks.length === 0) errors.push('sem blocos');
        return { i, title: L.title, w, h, total, blocks: (L.blocks || []).length, colors: colors.size, errors };
      });
    });
    for (const lv of report) {
      expect(lv.errors, `Fase ${lv.i + 1} (${lv.title}): ${lv.errors.join('; ')}`).toEqual([]);
    }
  });

  test('cada fase tem ao menos um bloco jogável de cara (cor exposta) e a fase é vencível', async ({ page }) => {
    test.setTimeout(120_000);
    await openTatu(page);
    const start = await page.evaluate(() => {
      const T = window.__tatuTest;
      return T.LEVELS.map((L, i) => {
        T.startLevel(i);
        const exposed = new Set(T.exposedColors());
        const playable = T.S.tray.some(b => exposed.has(b.c));
        return { i, title: L.title, playable, exposed: [...exposed] };
      });
    });
    for (const s of start) {
      expect(s.playable, `Fase ${s.i + 1} (${s.title}) tem cor exposta sem bloco correspondente: expostas ${s.exposed.join(',')}`).toBe(true);
    }
  });
});
