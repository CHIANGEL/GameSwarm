// Sustained touch regression. Pass the URL of a local server serving dist/.
import report from '../qa_report/solver_report.json' with { type: 'json' };
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const failures = [];
  page.on('crash', () => failures.push('page crash'));
  page.on('pageerror', (e) => failures.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') failures.push(m.text());
  });
  await page.goto(process.argv[2] ?? 'http://127.0.0.1:18024/');
  await page.waitForFunction(() => window.__GAME_DEBUG__);
  await page.tap('#speed');
  let taps = 0,
    drops = 0,
    boxes = 0;
  for (let level = 1; level <= 30; level++) {
    await page.waitForFunction((n) => window.__GAME_DEBUG__.getState().level === n, level);
    const n = await page.evaluate(() => window.__GAME_DEBUG__.getState().total);
    for (let i = 0; i < n; i++) {
      const t = await page.evaluate(
        (id) => window.__GAME_DEBUG__.getInteractiveTargets().find((t) => t.id === id),
        report.levels[level - 1].deterministicSolution[i],
      );
      assert(t && t.x >= 0 && t.y >= 0 && t.x < 390 && t.y < 844);
      await page.touchscreen.tap(t.x, t.y);
      await page.waitForTimeout(46 + 12 * (i % 4));
    }
    await page.waitForSelector('#next', { timeout: 5000 });
    const stats = await page.evaluate(() => {
      const d = window.__GAME_DEBUG__;
      const { level, packed, drops, removed, status } = d.getState();
      return { level, packed, drops, removed, status, misses: d.getTelemetry().misses };
    });
    assert.equal(stats.removed, n);
    assert.equal(stats.packed * 3, n);
    assert.equal(stats.status, 'won');
    assert.equal(stats.misses, 0);
    taps += n;
    drops += stats.drops;
    boxes += stats.packed;
    console.log(level, 'won', taps, drops, boxes);
    await page.tap('#next');
  }
  await page.waitForFunction(() => window.__GAME_DEBUG__.getState().level === 1);
  const progress = await page.evaluate(() => window.__GAME_DEBUG__.save.get());
  assert.equal(progress.highestUnlockedLevel, 30);
  assert.deepEqual(failures, []);
  console.log('30/30 continuous touch wins', { taps, drops, boxes, failures });
} finally {
  await browser.close();
}
