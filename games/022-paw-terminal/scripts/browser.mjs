import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve('dist');
export const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
export const js = path.join(
  root,
  'assets',
  fs.readdirSync(root + '/assets').find((f) => f.endsWith('.js')),
);
export async function test(task) {
  const server = createServer((req, res) => {
    const f = path.resolve(root, '.' + (req.url === '/' ? '/index.html' : req.url));
    if (!f.startsWith(root + '/') || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
      res.writeHead(404).end();
      return;
    }
    const mime = {
      '.html': 'text/html',
      '.js': 'text/javascript',
      '.woff2': 'font/woff2',
      '.css': 'text/css',
    };
    res.setHeader('Content-Type', mime[path.extname(f)]);
    res.end(fs.readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  try {
    await task(browser, 'http://127.0.0.1:' + server.address().port + '/');
  } finally {
    await browser.close();
    server.close();
  }
}
export const desktop = { width: 1280, height: 720 },
  mobile = { width: 390, height: 844 };
export async function press(page, id, touch = false) {
  const a = await page.evaluate((id) => {
    const d = window.__GAME_DEBUG__;
    return id ? d.getState().buttons.find((b) => b.id === id) : d.getInteractiveTargets()[0];
  }, id);
  if (!a) return false;
  if (touch) await page.touchscreen.tap(a.x, a.y);
  else await page.mouse.click(a.x, a.y);
  return true;
}
