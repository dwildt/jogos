import { test, expect } from '@playwright/test';
import { openTatu } from './helpers.mjs';

test.describe('Capivárias — dados das fases', () => {
  test('todas as fases são retangulares, usam a paleta, têm filas consistentes e fecham a soma dos blocos', async ({ page }) => {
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
        if (L.categoria !== 'iniciante' && L.categoria !== 'avancado') errors.push(`categoria inválida ${L.categoria}`);
        if (L.categoria === 'avancado' && (w !== 45 || h !== 45)) errors.push(`avançado deveria ser 45x45, tem ${w}x${h}`);
        if (L.categoria === 'iniciante' && w > 24) errors.push(`iniciante grande demais ${w}x${h}`);
        const counts = {};
        rows.forEach((row, r) => {
          if (row.length !== w) errors.push(`linha ${r} com ${row.length} colunas (esperado ${w})`);
          [...row].forEach(ch => {
            if (ch === '.') return;
            if (!T.PALETTE[ch]) errors.push(`cor desconhecida "${ch}"`);
            else counts[ch] = (counts[ch] || 0) + 1;
          });
        });
        const expectedFilas = L.categoria === 'avancado' ? 4 : 3;
        if (!Array.isArray(L.filas) || L.filas.length !== expectedFilas) {
          errors.push(`${L.categoria} deveria ter ${expectedFilas} filas, tem ${L.filas ? L.filas.length : 'nenhuma'}`);
        }
        const flat = [];
        (L.filas || []).forEach((f, fi) => {
          if (!Array.isArray(f)) { errors.push(`fila ${fi} inválida`); return; }
          f.forEach(b => flat.push(b));
        });
        const blockSums = {};
        flat.forEach((b, bi) => {
          if (!T.PALETTE[b.c]) errors.push(`bloco ${bi} com cor desconhecida "${b.c}"`);
          if (!Number.isInteger(b.n) || b.n <= 0) errors.push(`bloco ${bi} com quantidade inválida ${b.n}`);
          if (b.n > (L.categoria === 'avancado' ? 50 : 25)) errors.push(`bloco ${bi} grande demais (${b.n})`);
          blockSums[b.c] = (blockSums[b.c] || 0) + b.n;
        });
        const colors = new Set([...Object.keys(counts), ...Object.keys(blockSums)]);
        for (const c of colors) {
          if ((counts[c] || 0) !== (blockSums[c] || 0)) errors.push(`cor ${c}: arte tem ${counts[c] || 0} pixels, blocos somam ${blockSums[c] || 0}`);
        }
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        if (total === 0) errors.push('arte vazia');
        if (!flat.length) errors.push('sem blocos');
        return { i, title: L.title, cat: L.categoria, w, h, total, blocks: flat.length, colors: colors.size, errors };
      });
    });
    for (const lv of report) {
      expect(lv.errors, `Fase ${lv.i + 1} (${lv.title}): ${lv.errors.join('; ')}`).toEqual([]);
    }
    expect(report.some(l => l.cat === 'iniciante')).toBe(true);
    expect(report.some(l => l.cat === 'avancado')).toBe(true);
  });

  test('cada fase tem ao menos um bloco de topo jogável de cara', async ({ page }) => {
    await openTatu(page);
    const start = await page.evaluate(() => {
      const T = window.__tatuTest;
      return T.LEVELS.map((L, i) => {
        T.startLevel(i);
        const exposed = new Set(T.playableColors());
        const tops = T.S.filas.map(f => f[0]).filter(Boolean);
        const playable = tops.some(b => exposed.has(b.c));
        return { i, title: L.title, playable, exposed: [...exposed], tops: tops.map(b => b.c) };
      });
    });
    for (const s of start) {
      expect(s.playable, `Fase ${s.i + 1} (${s.title}) sem bloco de topo exposto: expostas ${s.exposed.join(',')} / topos ${s.tops.join(',')}`).toBe(true);
    }
  });

  test('fallback automático de filas preserva todos os blocos', async ({ page }) => {
    await openTatu(page);
    const res = await page.evaluate(() => {
      const blocks = [
        { c: 'K', n: 25 }, { c: 'K', n: 25 }, { c: 'K', n: 25 },
        { c: 'R', n: 25 }, { c: 'R', n: 10 }, { c: 'W', n: 5 },
      ];
      const filas3 = window.__tatuTest.dividirEmFilas(blocks, 3);
      const filas4 = window.__tatuTest.dividirEmFilas(blocks, 4);
      const soma = fs => fs.flat().reduce((s, b) => s + b.n, 0);
      const porCor = fs => fs.flat().reduce((m, b) => { m[b.c] = (m[b.c] || 0) + b.n; return m; }, {});
      return {
        len3: filas3.length, len4: filas4.length,
        soma3: soma(filas3), soma4: soma(filas4),
        cor3: porCor(filas3), cor4: porCor(filas4),
        topos3: filas3.map(f => f[0].c),
      };
    });
    expect(res).toMatchObject({ len3: 3, len4: 4, soma3: 115, soma4: 115 });
    expect(res.cor3).toEqual({ K: 75, R: 35, W: 5 });
    expect(res.cor4).toEqual({ K: 75, R: 35, W: 5 });
    expect(new Set(res.topos3).size).toBeGreaterThan(1);
  });

  test('paleta tem cores novas com letras únicas', async ({ page }) => {
    await openTatu(page);
    const pal = await page.evaluate(() => window.__tatuTest.PALETTE);
    expect(Object.keys(pal)).toHaveLength(17);
    for (const k of ['D', 'L', 'A', 'M', 'V', 'F']) expect(pal[k].hex).toMatch(/^#[0-9a-f]{6}$/i);
    expect(new Set(Object.values(pal).map(c => c.name)).size).toBe(17);
  });
});
