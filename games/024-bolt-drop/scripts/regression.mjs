// Exercise high-speed input, overlays and actual first clicks inside a restricted iframe.
// This supplements the shared test runner and does not award a playtest certification.
import report from '../qa_report/solver_report.json' with { type: 'json' };
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const errors = [];
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
context.on('weberror', (error) => errors.push(error.error().message));
const root = resolve('dist');
const url = 'http://localhost/';
await context.route('**/*', (r) => {
  const path = new URL(r.request().url()).pathname;
  if (path === '/host')
    return r.fulfill({
      contentType: 'text/html',
      body: '<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style><iframe sandbox="allow-scripts" width="390" height="844" style="border:0" src="/"></iframe>',
    });
  const asset = resolve(root, '.' + (path === '/' ? '/index.html' : path));
  assert(asset.startsWith(root + '/'));
  return r.fulfill({ path: asset, headers: { 'Access-Control-Allow-Origin': '*' } });
});
try {
  const page = await context.newPage();
  const tap = async (frame, id) => {
    const p = await frame.evaluate(
      (id) => window.__GAME_DEBUG__.getInteractiveTargets().find((t) => id == null || t.id === id),
      id,
    );
    assert(p && p.x >= 0 && p.y >= 0 && p.x < 390 && p.y < 844, 'on-screen bolt required');
    await page.touchscreen.tap(p.x, p.y);
  };
  const state = (frame) =>
    frame.evaluate(() => {
      const d = window.__GAME_DEBUG__,
        s = d.getState();
      return {
        level: s.level,
        status: s.status,
        paused: s.paused,
        suspended: s.suspended,
        guide: s.guide,
        time: s.time,
        removed: s.removed,
        total: s.total,
        fast: s.fast,
        drops: s.drops,
        packed: s.packed,
        save: d.save.get(),
        haptics: d.getHapticsLog().length,
        sounds: d.getAudioLog().length,
        muted: d.getTelemetry().muted,
      };
    });
  await page.goto(url + 'host');
  const frame = page.frames()[1];
  await frame.waitForFunction(() => window.__GAME_DEBUG__);
  await tap(frame);
  assert.equal((await state(frame)).removed, 1, 'first touch activates in iframe');
  await page.goto(url);
  await page.waitForFunction(() => window.__GAME_DEBUG__);
  await tap(page);
  await page.tap('#help');
  let s = await state(page);
  assert(s.paused && s.muted);
  await page.waitForTimeout(300);
  assert.equal((await state(page)).time, s.time);
  await page.tap('#close');
  await page.tap('#speed');
  await page.tap('#sound');
  await page.tap('#haptics');
  await tap(page);
  assert((await state(page)).fast);
  await page.reload();
  await page.waitForFunction(() => window.__GAME_DEBUG__);
  s = await state(page);
  assert(s.muted && !s.save.hapticsEnabled && s.fast);
  await page.tap('#sound');
  await page.tap('#haptics');
  await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(30));
  await tap(page);
  await page.tap('#help');
  await page.tap('#tutorial');
  assert((await state(page)).guide);
  await page.tap('#skip');
  s = await state(page);
  assert(s.removed === 1 && s.level === 30 && s.save.currentLevel === 30);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  s = await state(page);
  assert(s.suspended && s.muted);
  await page.waitForTimeout(200);
  assert.deepEqual(await state(page), s);
  await page.evaluate(() => dispatchEvent(new Event('focus')));
  const times = await page.evaluate(() => {
    const d = window.__GAME_DEBUG__;
    return Array.from({ length: 8 }, () => {
      const t = performance.now();
      d.resetLevel();
      return Math.round(10 * (performance.now() - t)) / 10;
    });
  });
  console.log('Level 30 restart (ms)', times);
  assert(Math.max(...times) < 300);
  for (const id of report.levels[29].deterministicSolution) await tap(page, id);
  await page.waitForSelector('#next', { timeout: 4000 });
  s = await state(page);
  assert(s.status === 'won' && s.removed === 42 && s.packed === 14);
  await page.tap('#next');
  s = await state(page);
  assert(s.level === 1 && s.save.highestUnlockedLevel === 30 && !s.guide);
  assert.deepEqual(errors, []);
  console.log('PASS iframe, pause, settings, replay and return, blur, 2x, level 30 and wrap');
} finally {
  await browser.close();
}
