import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';

// Start a new GPU process per viewport. Opening Help or replaying before
// this measurement can hide first-use stalls in the browser's compositor.
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } });
try {
  for (const mobile of [false, true]) {
    const browser = await chromium.launch({
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    try {
      const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 };
      const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(server.resolvedUrls.local[0]);
      await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().elapsedSec > 0);
      await page.waitForTimeout(8700);
      const tap = async (id) => {
        const point = await page.evaluate(
          (id) =>
            window.__GAME_DEBUG__
              .getInteractiveTargets()
              .find((t) => (typeof id === 'number' ? t.kind === id : t.id === id)),
          id,
        );
        assert(point, 'Missing interactive target ' + id);
        if (mobile) await page.touchscreen.tap(point.x, point.y);
        else await page.mouse.click(point.x, point.y);
      };
      for (const attempt of ['first', 'replay']) {
        if (attempt === 'replay') await tap('retry');
        await page.evaluate(() => {
          window.winFrames = [];
          const tick = (t) => {
            window.winFrames.push(t);
            window.winRaf = requestAnimationFrame(tick);
          };
          window.winRaf = requestAnimationFrame(tick);
        });
        for (const order of [
          [0, 0, 0],
          [1, 1, 2],
        ]) {
          for (const kind of order) {
            await tap(kind);
            await page.waitForTimeout(110);
          }
          await tap('cell-4');
          await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().busy);
        }
        await page.waitForTimeout(1200);
        const maxGap = await page.evaluate(() => {
          cancelAnimationFrame(window.winRaf);
          const d = window.__GAME_DEBUG__;
          if (d.getState().status !== 'won') throw Error('Missing victory');
          const win = d.getAudioLog().findLast((e) => e.sound === 'win').timeMs;
          const frames = window.winFrames;
          return Math.max(
            ...frames.slice(1).map((v, i) => (v >= win && frames[i] <= win + 1000 ? v - frames[i] : 0)),
          );
        });
        console.log(viewport, attempt, 'largest frame interval around win', maxGap.toFixed(1), 'ms');
        assert(maxGap > 0 && maxGap < 200);
      }
      await tap('next');
      await page.waitForFunction(() => window.__GAME_DEBUG__.getState().level === 2);
      await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(16));
      // Hit the exact same point, including the gap left after the first
      // pickup. This is a different path from a rejected full scoop.
      await page.waitForTimeout(750);
      const { x: px, y: py } = await page.evaluate(() =>
        window.__GAME_DEBUG__.getInteractiveTargets().find((t) => t.kind === 3),
      );
      const before = await page.evaluate(() => {
        window.clickFrames = [];
        const tick = (time) => {
          window.clickFrames.push(time);
          window.clickRaf = requestAnimationFrame(tick);
        };
        window.clickRaf = requestAnimationFrame(tick);
        return window.__GAME_DEBUG__.getTelemetry();
      });
      const start = Date.now();
      for (let i = 0; i < 72; i++) {
        await page.waitForTimeout(Math.max(0, start + i * 50 - Date.now()));
        if (mobile) await page.touchscreen.tap(px, py);
        else await page.mouse.click(px, py);
      }
      const { frames, after } = await page.evaluate(() => {
        cancelAnimationFrame(window.clickRaf);
        return { frames: window.clickFrames, after: window.__GAME_DEBUG__.getTelemetry() };
      });
      const gaps = frames.slice(1).map((t, i) => t - frames[i]).sort((a, b) => a - b);
      const fps = (1000 * gaps.length) / (frames.at(-1) - frames[0]);
      const p95 = gaps[Math.floor(0.95 * gaps.length)];
      console.log(viewport, '72 same-position taps', fps.toFixed(1), 'fps, p95', p95.toFixed(1), 'ms');
      assert(fps > 40 && p95 < 60);
      assert.equal(after.shakes, before.shakes);
      assert.equal(after.audio.stolen, before.audio.stolen);
      assert.equal(after.picks - before.picks + after.misses - before.misses, 72);
      await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(16));
      for (let i = 0; i < 3; i++) await tap(3);
      // A full scoop cannot be put back onto the pile. A sustained stream
      // of bad drops must not monopolize the audio pool.
      const { x, y } = await page.evaluate(() => window.__GAME_DEBUG__.getState().pile[0]);
      const full = await page.evaluate(() => performance.now());
      for (let i = 0; i < 72; i++) {
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await page.waitForTimeout(25);
      }
      const blocked = await page.evaluate(
        (start) => window.__GAME_DEBUG__.getAudioLog().filter((e) => e.sound === 'blocked' && e.timeMs >= start),
        full,
      );
      const gap = Math.min(...blocked.slice(1).map((e, i) => e.timeMs - blocked[i].timeMs));
      console.log(viewport, 'warnings', blocked.length, 'min gap', gap, 'ms');
      assert(blocked.length > 1 && gap >= 180);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  server.httpServer.close();
}
