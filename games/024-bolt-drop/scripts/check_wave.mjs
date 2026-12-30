import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import report from '../qa_report/solver_report.json' with { type: 'json' };
import { GameSimulation, targets } from '../src/core/simulation.ts';
import { plan } from '../src/core/plan.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
try {
  for (const mobile of [true, false]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const build = mobile ? 'dist' : 'dist-crazygames';
    await page.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.host !== 'localhost') return r.fulfill({ contentType: 'text/javascript', body: '' });
      const path = resolve(build, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
      assert(path.startsWith(resolve(build) + '/'));
      return r.fulfill({ path });
    });
    await page.goto('http://localhost/');
    await page.waitForFunction(() => window.__GAME_DEBUG__);
    await page.evaluate(() => {
      window.retries = [];
      document.querySelector('#retry').addEventListener('click', (e) => {
        const info = {
          stamp: e.timeStamp,
          ready: performance.now() - e.timeStamp,
          remaining: __GAME_DEBUG__.getState().removed,
        };
        window.retries.push(info);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => (info.frames = performance.now() - info.stamp)),
        );
      });
      new PerformanceObserver((list) => {
        for (const timing of list.getEntries()) {
          if (timing.name !== 'click') continue;
          const info = window.retries.find((x) => Math.abs(x.stamp - timing.startTime) < 1);
          if (info) info.duration = timing.duration;
        }
      }).observe({ type: 'event', durationThreshold: 16, buffered: true });
    });
    const tap = async (id) => {
      const t = await page.evaluate(
        (id) => __GAME_DEBUG__.getInteractiveTargets().find((t) => t.id === id),
        id,
      );
      assert(t, 'missing bolt ' + id);
      if (mobile) await page.touchscreen.tap(t.x, t.y);
      else await page.mouse.click(t.x, t.y);
    };
    const snap = (name) =>
      page.screenshot({ path: 'test-results/wave-' + name + (mobile ? '-m' : '-d') + '.jpg', quality: 94 });
    for (const r of report.levels.slice(1)) {
      await page.evaluate((n) => __GAME_DEBUG__.loadLevel(n), r.level);
      const { taps, step, takeInstead } = r.fullShelfExample;
      if (r.level === 2) await snap('open');
      if (r.level === 15) await page.click('#speed');
      for (let i = 0; i < taps.length; i++) {
        await tap(taps[i]);
        if (r.level === 2 && i === 0) await snap('spares');
        if (r.level === 3 && i === taps.length - 2) {
          await page.waitForTimeout(450);
          await snap('warn');
        }
      }
      const q = await page.evaluate(() => {
        const s = __GAME_DEBUG__.getState();
        return [
          s.status,
          s.readyToRetry,
          s.spare.length,
          s.retryTip?.pick?.id,
          s.retryTip?.index + 1,
          s.retryButton,
        ];
      });
      assert.deepEqual(q.slice(0, 5), ['full', true, 5, takeInstead, step]);
      if (r.level === 3) await snap('full');
      const b = q[5];
      if (mobile) await page.touchscreen.tap(b.x, b.y);
      else await page.mouse.click(b.x, b.y);
      const reset = await page.evaluate(() => {
        const s = __GAME_DEBUG__.getState();
        return [s.status, s.removed, s.spare.length, s.level, s.readyToRetry, s.retryTip?.pick.id];
      });
      assert.deepEqual(reset, ['playing', 0, 0, r.level, false, takeInstead]);
      if ([2, 3, 5, 6, 28, 30].includes(r.level)) {
        const game = new GameSimulation(r.level);
        for (const id of taps.slice(0, step - 1)) {
          game.tap(id);
          await tap(id);
        }
        if (r.level === 3) await snap('fork');
        const s = game.state;
        assert.equal(plan(s, targets(s)).id, takeInstead);
        while (s.status === 'playing') {
          const id = plan(s, targets(s)).id;
          game.tap(id);
          await tap(id);
        }
        assert.equal(s.status, 'won');
        assert.equal(await page.evaluate(() => __GAME_DEBUG__.getState().status), 'won');
      }
      await page.waitForTimeout(150);
      console.log(build, r.level, 'full, tip and retry checked');
    }
    await page.waitForTimeout(500);
    const results = await page.evaluate(() => window.retries);
    assert.equal(results.length, 29);
    const times = results.map((r) => r.duration ?? Math.round(r.frames));
    console.log(build, 'click to paint', times, 'max', Math.max(...times));
    assert.equal(errors.length, 0);
    assert(results.every((r) => r.remaining === 0 && r.ready < 300 && (r.duration ?? r.frames) < 300));
    await page.close();
  }
} finally {
  await browser.close();
}
