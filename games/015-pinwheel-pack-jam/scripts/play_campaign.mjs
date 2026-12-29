import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const levels = JSON.parse(readFileSync('qa_report/solver_report.json')).levels;
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 768, height: 1024 }, hasTouch: true });
  // Optional deterministic 20 Hz frame clock. Exercise the actual app's
  // frames and real touch input without waiting on display refresh.
  const virtual = process.argv.includes('--clock');
  if (virtual)
    await page.addInitScript(() => {
      let time;
      const frames = new Map();
      let next = 0;
      window.requestAnimationFrame = (callback) => {
        frames.set(++next, callback);
        return next;
      };
      window.cancelAnimationFrame = (id) => frames.delete(id);
      window.advanceFrames = (ms) => {
        time = Math.max(time || 0, performance.now());
        for (let i = 0; i < ms; i += 50) {
          time += Math.min(50, ms - i);
          const callbacks = Array.from(frames.values());
          frames.clear();
          for (const cb of callbacks) cb(time);
        }
      };
    });
  const pause = (ms) =>
    virtual ? page.evaluate((ms) => window.advanceFrames(ms), ms) : page.waitForTimeout(ms);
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
  if (virtual) {
    await page.waitForFunction(
      () => window.__GAME_DEBUG__ && [...document.fonts].every((f) => f.status === 'loaded'),
      undefined,
      { polling: 40 },
    );
    await pause(300);
    assert((await state()).elapsedSec > 0);
  } else await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().elapsedSec > 0.1);
  const count = Number(process.argv.slice(2).find((s) => s !== '--clock') ?? 1);
  assert(Number.isInteger(count) && count >= 1 && count <= levels.length);
  if (count > 1) await page.evaluate((n) => window.__GAME_DEBUG__.loadLevel(n), count);
  const screens = {
    8: [844, 390],
    14: [360, 640],
    20: [1440, 620],
    23: [1280, 720],
    31: [390, 844],
    41: [768, 1024],
    48: [390, 844],
  };
  for (const { level, solution, goal, chains } of levels.slice(count - 1)) {
    assert.equal((await state()).level, level);
    if (screens[level]) {
      const [width, height] = screens[level];
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(120);
      await pause(350);
    }
    for (const { hand, cell } of solution) {
      for (const k of hand) {
        let t = (await items()).find((t) => t.kind === k);
        if (!t) {
          await tap((await items()).find((t) => t.id === 'shake'));
          await pause(2050);
          t = (await items()).find((t) => t.kind === k);
        }
        assert(t, 'missing accessible toy L' + level);
        await tap(t);
      }
      assert.deepEqual((await state()).hand, hand);
      const tray = (await items()).find((t) => t.id === 'cell-' + cell);
      assert(tray.legal);
      await tap(tray);
      if (virtual) {
        for (let ms = 0; ms < 8500 && (await state()).busy; ms += 500) await pause(500);
        assert(!(await state()).busy, 'stuck on ' + level);
      } else await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().busy);
    }
    const win = await state();
    assert.equal(win.status, 'won');
    assert(win.packed >= goal);
    const best = Math.max(...chains);
    assert.equal(await page.locator('.best').textContent(), best + (best === 1 ? ' box' : ' boxes') + ' in 1 drop');
    assert.match(await page.locator('.challenge').textContent(), /^Beat my \d+\.\ds!$/);
    assert.match(await page.locator('.tally').textContent(), new RegExp('^' + win.packed + ' boxes · ' + win.moves + ' drop'));
    assert(await page.locator('dialog').evaluate((d) => d.scrollHeight <= d.clientHeight && d.scrollWidth <= d.clientWidth));
    const progress = await page.evaluate(() => window.__GAME_DEBUG__.save.get());
    assert(progress['stars' + level] >= 2);
    assert(progress['best' + level] >= win.score);
    assert.equal(progress.currentLevel, Math.min(level + 1, levels.length));
    assert.equal(progress.highestUnlockedLevel, progress.currentLevel);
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
    if (level < levels.length) {
      await tap((await items()).find((t) => t.id === 'next'));
    }
  }
  await tap((await items()).find((t) => t.id === 'next'));
  assert.equal((await state()).level, 1);
  const save = await page.evaluate(() => window.__GAME_DEBUG__.save.get());
  assert.equal(save.highestUnlockedLevel, levels.length);
  assert.equal(save.currentLevel, 1);
  console.log('campaign complete', await page.evaluate(() => window.__GAME_DEBUG__.getTelemetry()));
} finally {
  await browser.close();
  server.httpServer.close();
}
