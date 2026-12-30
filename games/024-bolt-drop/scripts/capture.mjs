import { createRequire } from 'node:module';
import { resolve, extname } from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const root = resolve('dist'),
    path = resolve(root, '.' + (req.url === '/' ? '/index.html' : req.url));
  if (!path.startsWith(root + '/') || !fs.existsSync(path)) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': mime[extname(path)] });
  res.end(fs.readFileSync(path));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch();
fs.mkdirSync('test-results', { recursive: true });
try {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
  ]) {
    const mobile = width === 390;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('http://127.0.0.1:' + server.address().port + '/');
    await page.evaluate(() => document.fonts.ready);
    const snap = (name) => page.screenshot({ path: 'test-results/' + name + '.jpg', quality: 94 });
    const tap = async () => {
      const t = await page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets()[0]);
      if (mobile) await page.touchscreen.tap(t.x, t.y);
      else await page.mouse.click(t.x, t.y);
    };
    if (!mobile) {
      await snap('desktop');
      await page.click('#skip');
      await tap();
      await page.waitForTimeout(220);
      await snap('swing');
      await tap();
      await page.waitForTimeout(150);
      await snap('release');
      await page.waitForTimeout(300);
      await tap();
      await page.waitForTimeout(300);
      await snap('box');
      for (const delay of [60, 105, 150, 215]) {
        await page.click('#reset');
        await tap();
        await page.waitForTimeout(delay);
        await tap();
        await page.waitForTimeout(112);
        await snap('quick-' + delay);
      }
      await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(26));
      await page.waitForTimeout(200);
      await snap('climax');
    } else {
      await snap('phone');
      await page.tap('#help');
      await snap('rules');
      await page.tap('#close');
      for (let i = 0; i < 18; i++) {
        await tap();
        await page.waitForTimeout(760);
      }
      await page.waitForSelector('#next');
      await snap('card');
      const download = page.waitForEvent('download');
      await page.tap('#share');
      await (await download).saveAs('test-results/challenge.png');
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
