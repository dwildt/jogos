import { expect } from '@playwright/test';

export async function openTatu(page) {
  await page.goto('/tatudobem/index.html?test');
  await expect(page.locator('#menu h1')).toHaveText('Tatu do Bem');
  await page.waitForFunction(() => !!window.__tatuTest);
}

export async function startTatuLevel(page, index) {
  await page.evaluate(i => window.__tatuTest.startLevel(i), index);
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#lvlNum')).toHaveText(`Fase ${index + 1}`);
}

export function tatuState(page) {
  return page.evaluate(() => {
    const S = window.__tatuTest.S;
    return {
      levelIdx: S.levelIdx,
      remaining: S.remaining,
      total: S.total,
      started: S.started,
      boostLeft: S.boostLeft,
      boost: S.boost,
      finished: S.finished && S.finished.result,
      slots: S.slots.map(b => (b ? { c: b.c, n: b.n, pending: b.pending } : null)),
      tray: S.tray.map(b => ({ id: b.id, c: b.c, n: b.n })),
      capys: S.capys.map(k => ({ c: k.color, r: k.r, c2: k.c, phase: k.phase, pathLen: k.path.length })),
      gridW: S.gridW,
      gridH: S.gridH,
      powerUsed: S.powerUsed,
    };
  });
}

export async function accelerateTime(page, factor = 6) {
  await page.addInitScript(f => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => raf(t => cb(t * f));
  }, factor);
}

export async function playTatuLevel(page, index, { boost = true } = {}) {
  await startTatuLevel(page, index);
  if (boost) await page.locator('#btnSpeed').click();
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const res = await page.evaluate(() => {
      const T = window.__tatuTest;
      if (T.S.finished) return { finished: T.S.finished.result, remaining: T.S.remaining, boostLeft: T.S.boostLeft };
      const exposed = new Set(T.exposedColors());
      if (T.S.slots.includes(null)) {
        const cand = T.S.tray.filter(b => exposed.has(b.c)).sort((a, b) => b.n - a.n)[0];
        if (cand) T.placeBlock(cand.id);
      }
      return null;
    });
    if (res) return res;
    await page.waitForTimeout(80);
  }
  return null;
}

export async function openXadrez(page) {
  await page.goto('/xadrez.html');
  await expect(page.locator('#setup h1')).toContainText('Relógio de Xadrez');
}

export async function checkPwa(page, { manifestPath, name, startUrl, cacheName, mainAsset, iconPrefix = './', shortName }) {
  const info = await page.evaluate(async ({ cacheName }) => {
    const q = s => document.querySelector(s);
    const manHref = q('link[rel="manifest"]')?.getAttribute('href');
    const m = await (await fetch(manHref)).json();
    const dims = {};
    for (const ic of m.icons) {
      if (ic.type === 'image/png') {
        const r = await fetch(ic.src);
        const bmp = await createImageBitmap(await r.blob());
        dims[ic.src] = { w: bmp.width, h: bmp.height, purpose: ic.purpose, status: r.status };
      }
    }
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise(r => setTimeout(() => r(null), 8000)),
    ]);
    const keys = await caches.keys();
    let urls = [];
    if (keys.includes(cacheName)) {
      const cache = await caches.open(cacheName);
      urls = (await cache.keys()).map(r => new URL(r.url).pathname);
    }
    return {
      manifestHref: manHref,
      manifest: m,
      iconHref: q('link[rel="icon"]')?.getAttribute('href'),
      appleHref: q('link[rel="apple-touch-icon"]')?.getAttribute('href'),
      appleTitle: q('meta[name="apple-mobile-web-app-title"]')?.content,
      theme: q('meta[name="theme-color"]')?.content,
      dims,
      swActive: !!(reg && reg.active),
      keys,
      urls,
    };
  }, { cacheName });
  expect(info.manifestHref).toBe(manifestPath);
  expect(info.manifest.name).toBe(name);
  expect(info.manifest.short_name).toBe(shortName || name);
  expect(info.manifest.start_url).toBe(startUrl);
  expect(info.manifest.display).toBe('standalone');
  expect(info.iconHref).toBe(`${iconPrefix}icon.svg`);
  expect(info.appleHref).toBe(`${iconPrefix}apple-touch-icon.png`);
  expect(info.dims[`${iconPrefix}icon-192.png`]).toMatchObject({ w: 192, h: 192 });
  expect(info.dims[`${iconPrefix}icon-512.png`]).toMatchObject({ w: 512, h: 512 });
  expect(info.dims[`${iconPrefix}icon-maskable-512.png`]).toMatchObject({ w: 512, h: 512, purpose: 'maskable' });
  expect(info.swActive).toBe(true);
  expect(info.keys).toContain(cacheName);
  expect(info.urls.some(u => u.endsWith('/' + mainAsset))).toBe(true);
  const icon512Path = `${iconPrefix}icon-512.png`.replace(/^\./, '');
  expect(info.urls.some(u => u.endsWith(icon512Path))).toBe(true);
  return info;
}
