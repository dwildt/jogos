import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  testDir: here,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  reporter: [['list']],
  outputDir: path.join(here, '..', 'test-results'),
  use: {
    baseURL: 'http://127.0.0.1:4174',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    trace: 'off',
    screenshot: 'off',
  },
  webServer: {
    command: `node ${JSON.stringify(path.join(here, 'static-server.mjs'))}`,
    url: 'http://127.0.0.1:4174/xadrez.html',
    reuseExistingServer: true,
    env: { PORT: '4174' },
    timeout: 20_000,
  },
});
