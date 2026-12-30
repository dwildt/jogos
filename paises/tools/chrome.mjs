import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, '..', '..');
export const tmpDir = path.join(repoRoot, 'tmp');

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function findChrome() {
  const env = process.env.CHROME || process.env.CHROME_PATH;
  const candidates = [
    env,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  for (const p of candidates) if (fs.existsSync(p)) return p;
  throw new Error('Chrome não encontrado. Defina CHROME ou CHROME_PATH com o caminho do executável.');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

export async function startStaticServer({ root = repoRoot, htmlRoutes = {} } = {}) {
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (Object.prototype.hasOwnProperty.call(htmlRoutes, url.pathname)) {
        res.writeHead(200, { 'content-type': MIME['.html'] });
        res.end(htmlRoutes[url.pathname]);
        return;
      }
      let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      if (!rel) rel = 'index.html';
      const file = path.resolve(root, rel);
      if (!file.startsWith(root + path.sep) && file !== root) {
        res.writeHead(403); res.end('403'); return;
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404); res.end('404'); return;
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    } catch {
      res.writeHead(500); res.end('500');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  return {
    url: `http://127.0.0.1:${port}`,
    port,
    close: () => new Promise(resolve => server.close(resolve))
  };
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
  });
}

export async function openChromePage({ url, width = 1200, height = 800, profilePrefix = 'chrome', onEvent } = {}) {
  const chromePath = findChrome();
  const debugPort = await freePort();
  fs.mkdirSync(tmpDir, { recursive: true });
  const profile = path.join(tmpDir, `${profilePrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`, 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      const page = list.find(t => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) wsUrl = page.webSocketDebuggerUrl;
    } catch {}
    if (!wsUrl) await sleep(150);
  }
  if (!wsUrl) {
    try { chrome.kill('SIGTERM'); } catch {}
    throw new Error('Não foi possível conectar ao Chrome headless.');
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('WebSocket do Chrome falhou.'));
  });

  let seq = 0;
  const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    } else if (m.method && onEvent) {
      onEvent(m.method, m.params);
    }
  };

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });

  async function evalJS(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    }
    return r.result.value;
  }

  const close = async () => {
    try { ws.close(); } catch {}
    try { chrome.kill('SIGTERM'); } catch {}
    await sleep(100);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  };

  await send('Page.enable');
  await send('Runtime.enable');
  if (url) await send('Page.navigate', { url });

  return { send, evalJS, close };
}
