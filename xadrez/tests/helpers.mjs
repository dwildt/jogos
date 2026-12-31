import { expect } from '@playwright/test';

export async function openXadrez(page) {
  await page.goto('/xadrez.html');
  await expect(page.locator('#setup h1')).toContainText('Relógio de Xadrez');
}

export async function checkXadrezPwa(page) {
  const info = await page.evaluate(async () => {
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
    if (keys.includes('xadrez-v1')) {
      const cache = await caches.open('xadrez-v1');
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
  });
  expect(info.manifestHref).toBe('./xadrez.webmanifest');
  expect(info.manifest.name).toBe('Relógio de Xadrez');
  expect(info.manifest.start_url).toBe('./xadrez.html');
  expect(info.manifest.display).toBe('standalone');
  expect(info.iconHref).toBe('./xadrez/icon.svg');
  expect(info.appleHref).toBe('./xadrez/apple-touch-icon.png');
  expect(info.appleTitle).toContain('Relógio');
  expect(info.theme).toBe('#000000');
  expect(info.dims['./xadrez/icon-192.png']).toMatchObject({ w: 192, h: 192 });
  expect(info.dims['./xadrez/icon-512.png']).toMatchObject({ w: 512, h: 512 });
  expect(info.dims['./xadrez/icon-maskable-512.png']).toMatchObject({ w: 512, h: 512, purpose: 'maskable' });
  expect(info.swActive).toBe(true);
  expect(info.keys).toContain('xadrez-v1');
  expect(info.urls.some(u => u.endsWith('/xadrez.html'))).toBe(true);
  expect(info.urls.some(u => u.endsWith('/xadrez/icon-512.png'))).toBe(true);
  return info;
}
