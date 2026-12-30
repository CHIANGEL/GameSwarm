// Measure actual restart clicks through the next paint, including event queueing.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
try {
  for (const build of ['dist', 'dist-crazygames']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.host !== 'localhost') return route.fulfill({ contentType: 'text/javascript', body: '' });
      const path = resolve(build, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      assert(path.startsWith(resolve(build) + '/'));
      return route.fulfill({ path });
    });
    await page.goto('http://localhost/');
    await page.waitForFunction(() => window.__GAME_DEBUG__);
    await page.evaluate(() => {
      window.__GAME_DEBUG__.loadLevel(30);
      window.restarts = [];
      document.querySelector('#reset').addEventListener('click', (e) => {
        const d = window.__GAME_DEBUG__;
        const entry = {
          stamp: e.timeStamp,
          ready: performance.now() - e.timeStamp,
          remaining: d.getState().total - d.getState().removed,
        };
        window.restarts.push(entry);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => (entry.frames = performance.now() - entry.stamp)),
        );
      });
      new PerformanceObserver((list) => {
        for (const timing of list.getEntries()) {
          if (timing.name !== 'click') continue;
          const restart = window.restarts.find((r) => Math.abs(r.stamp - timing.startTime) < 1);
          if (restart) restart.duration = timing.duration;
        }
      }).observe({ type: 'event', durationThreshold: 16, buffered: true });
    });
    for (let i = 0; i < 12; i++) {
      if (i === 6) await page.click('#speed');
      const { t, b } = await page.evaluate(() => ({
        t: window.__GAME_DEBUG__.getInteractiveTargets()[0],
        b: window.__GAME_DEBUG__.getState().buttons.reset,
      }));
      await page.mouse.click(t.x, t.y);
      await page.waitForTimeout(260 + (i % 3) * 125);
      await page.mouse.click(b.x, b.y);
      await page.waitForTimeout(650);
    }
    const samples = await page.evaluate(() => window.restarts);
    console.log(
      build,
      samples.map((r) => r.duration ?? Math.round(r.frames)),
    );
    assert.equal(samples.length, 12);
    for (const r of samples)
      assert(r.remaining === 42 && r.ready < 300 && (r.duration ?? r.frames) < 300, JSON.stringify(r));
    await page.close();
  }
} finally {
  await browser.close();
}
