import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, tmpDir, startStaticServer, openChromePage, sleep } from './chrome.mjs';

const server = await startStaticServer();
let page;

try {
  page = await openChromePage({ width: 1200, height: 900, profilePrefix: 'chrome-screenshot' });
  await page.send('Page.navigate', { url: server.url + '/paises/index.html' });
  for (let i = 0; i < 80; i++) {
    if (await page.evalJS("document.readyState==='complete' && !document.querySelector('#loading')")) break;
    await sleep(150);
  }
  await page.evalJS("document.querySelector('#tab-flags').click()");
  await sleep(300);
  // erra de propósito para capturar o estado de feedback
  await page.evalJS("document.querySelectorAll('#panel .opts .opt')[0].click()");
  await sleep(500);

  await page.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 1000, deviceScaleFactor: 1, mobile: false });
  await sleep(200);
  let shot = await page.send('Page.captureScreenshot', { format: 'png' });
  const desktop = path.join(tmpDir, 'paises-flags2-desktop.png');
  fs.writeFileSync(desktop, Buffer.from(shot.data, 'base64'));

  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 1200, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  shot = await page.send('Page.captureScreenshot', { format: 'png' });
  const mobile = path.join(tmpDir, 'paises-flags2-mobile.png');
  fs.writeFileSync(mobile, Buffer.from(shot.data, 'base64'));

  console.log('Screenshots salvos em:', path.relative(repoRoot, desktop), 'e', path.relative(repoRoot, mobile));
} finally {
  try { if (page) await page.close(); } catch {}
  try { await server.close(); } catch {}
}
