import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const levels = JSON.parse(readFileSync('qa_report/solver_report.json')).levels;
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 768, height: 1024 }, hasTouch: true });
  const problems = [];
  page.on('pageerror', (err) => problems.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(msg.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(r.url());
  });
  await page.goto(server.resolvedUrls.local[0]);
  const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState());
  const items = () => page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets());
  const tap = (t) => page.touchscreen.tap(t.x, t.y);
  await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().elapsedSec > 0.1);
  const count = Number(process.argv[2] ?? 1);
  assert(Number.isInteger(count) && count >= 1 && count <= levels.length);
  if (count > 1) await page.evaluate((n) => window.__GAME_DEBUG__.loadLevel(n), count);
  for (const { level, solution, goal } of levels.slice(count - 1)) {
    assert.equal((await state()).level, level);
    if (level === 8 || level === 14 || level === 20) {
      await page.setViewportSize(
        level === 8
          ? { width: 844, height: 390 }
          : level === 14
            ? { width: 360, height: 640 }
            : { width: 1440, height: 620 },
      );
      await page.waitForTimeout(350);
    }
    for (const { hand, cell } of solution) {
      for (const k of hand) {
        let t = (await items()).find((t) => t.kind === k);
        if (!t) {
          await tap((await items()).find((t) => t.id === 'shake'));
          await page.waitForTimeout(1500);
          t = (await items()).find((t) => t.kind === k);
        }
        assert(t, 'missing accessible toy L' + level);
        await tap(t);
      }
      assert.deepEqual((await state()).hand, hand);
      const tray = (await items()).find((t) => t.id === 'cell-' + cell);
      assert(tray.legal);
      await tap(tray);
      await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().busy);
    }
    const win = await state();
    assert.equal(win.status, 'won');
    assert(win.packed >= goal);
    assert.deepEqual(problems, []);
    console.log(
      JSON.stringify({
        level,
        moves: win.moves,
        packed: win.packed,
        score: win.score,
        viewport: page.viewportSize(),
        errors: problems.length,
      }),
    );
    if (level < 20) {
      await tap((await items()).find((t) => t.id === 'next'));
    }
  }
  await tap((await items()).find((t) => t.id === 'next'));
  assert.equal((await state()).level, 1);
  console.log('campaign complete', await page.evaluate(() => window.__GAME_DEBUG__.getTelemetry()));
} finally {
  await browser.close();
  server.httpServer.close();
}
