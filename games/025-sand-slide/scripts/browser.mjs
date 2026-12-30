import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import assert from 'node:assert/strict';
export const { chromium } = createRequire(import.meta.url)('playwright');
export async function serve(root = 'dist') {
  const server = createServer(async (req, res) => {
    const file = req.url === '/' ? 'index.html' : req.url.slice(1);
    if (!/^(assets\/[\w.-]+|index.html)$/.test(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const types = {
      '.html': 'text/html',
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.woff2': 'font/woff2',
    };
    try {
      const content = await readFile(root + '/' + file);
      res.writeHead(200, { 'content-type': types[extname(file)] });
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  return {
    browser,
    url: 'http://127.0.0.1:' + server.address().port + '/',
    async close() {
      await browser.close();
      server.close();
    },
  };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const desktop = { width: 1280, height: 720 },
  mobile = { width: 390, height: 844 };
export const targets = (page) => page.evaluate(() => __GAME_DEBUG__.getInteractiveTargets());
export const state = (page) => page.evaluate(() => __GAME_DEBUG__.getState());
export async function finger(page, touch) {
  const session = touch && (await page.context().newCDPSession(page));
  const send = (type, p) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
  return async function drag(target, duration = 365) {
    const a = target.path;
    assert(a.length >= 2);
    if (touch) await send('touchStart', a[0]);
    else {
      await page.mouse.move(a[0].x, a[0].y);
      await page.mouse.down();
    }
    for (let i = 1; i < a.length; i++) {
      const m = a[i - 1],
        n = a[i],
        t = performance.now(),
        len = Math.hypot(n.x - m.x, n.y - m.y);
      const ms = duration * (0.76 + Math.min(1.35, len / 430));
      const steps = Math.max(2, Math.floor(ms / 22));
      for (let j = 1; j <= steps; j++) {
        const k = j / steps,
          x = m.x + (n.x - m.x) * k,
          y = m.y + (n.y - m.y) * k;
        await sleep(Math.max(0, t + ms * k - performance.now()));
        if (touch) await send('touchMove', { x, y });
        else await page.mouse.move(x, y);
      }
    }
    if (touch) await send('touchEnd');
    else await page.mouse.up();
  };
}
