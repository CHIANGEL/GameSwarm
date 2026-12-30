// Exercise the same-color forks from the exhaustive analysis in the compiled
// browser. Two runs use the same prefix, with only the selected plane changed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test, desktop, mobile, js, hash, press } from './browser.mjs';
const audit = JSON.parse(fs.readFileSync('qa_report/wave_analysis.json'));
assert.equal(audit.solverSHA256, hash('qa_report/solver_report.json'));
const results = [];
await test(async (browser, url) => {
  await Promise.all(
    [mobile, desktop].map(async (viewport, i) => {
      const touch = i === 0;
      const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (e) => {
        if (e.type() === 'error') errors.push(e.text());
      });
      await page.goto(url);
      await page.waitForFunction(() => window.__GAME_DEBUG__);
      const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState());
      const tap = async (id, lane) => press(page, id, touch, lane);
      const act = async (lane) => {
        await page.waitForFunction(
          (lane) => window.__GAME_DEBUG__.getInteractiveTargets().some((p) => p.lane === lane),
          lane,
        );
        assert(await tap(undefined, lane));
        await page.waitForTimeout(170);
      };
      assert(await tap('speed'));
      for (const level of touch ? [2, 3, 6] : [5, 12, 30]) {
        const {
          prefix,
          blocksEveryContinuation: big,
          canStillWin: small,
          finishAfterSmall,
          free,
          hats,
        } = audit.levels[level - 1].example;
        assert.equal(big.color, small.color);
        assert(small.seats < big.seats);
        await page.evaluate((l) => window.__GAME_DEBUG__.loadLevel(l), level);
        const setup = async () => {
          for (const n of prefix) await act(n);
          await page.waitForFunction(() => {
            const s = window.__GAME_DEBUG__.getState();
            return (
              !s.running.length &&
              s.apron.every(
                (p) =>
                  s.time - p.sent >= 60 &&
                  s.queue.slice(0, 10).every((q) => q.color >= 0 && q.color !== p.color),
              )
            );
          });
          const s = await state();
          assert.equal(s.status, 'playing');
          assert.equal(s.apron.length, 5 - free);
          assert.equal(
            s.queue
              .slice(0, 10)
              .map((t) => 'RBYGP'[t.color] ?? 'V')
              .join(''),
            hats,
          );
        };
        await setup();
        await act(big.lane);
        const start = Date.now();
        while ((await state()).status === 'playing') {
          assert(Date.now() - start < 45000);
          await tap(undefined);
          await page.waitForTimeout(170);
        }
        const loss = await state();
        assert.equal(loss.status, 'lost');
        assert.equal(loss.apron.length, 5);
        assert.equal(loss.review.pick, prefix.length + 1);
        assert.equal(loss.review.before.lane, big.lane);
        const signal = await page.evaluate(() => window.__GAME_DEBUG__.getHapticsLog().at(-1).kind);
        assert.equal(signal, 'fail');
        const now = await page.evaluate(() => performance.now());
        assert(await tap('retry'));
        const ms =
          (await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now()))),
              ),
          )) - now;
        assert(ms < 300, 'Slow retry ' + ms + ' ms');
        const reset = await state();
        assert.equal(reset.level, level);
        assert.equal(reset.status, 'playing');
        assert.equal(reset.history.length, 0);
        await setup();
        await act(small.lane);
        for (const lane of finishAfterSmall) await act(lane);
        await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status !== 'playing');
        const won = await state();
        assert.equal(won.status, 'won');
        results.push({
          level,
          viewport,
          free,
          hats,
          prefix,
          big,
          small,
          retryMs: +ms.toFixed(1),
          failed: loss.history,
          reviewPick: loss.review.pick,
          suggestedLane: loss.review.instead.lane,
          won: won.history,
          flights: won.flights,
        });
        console.log(level, hats, free, big, small, ms);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }),
  );
});
fs.writeFileSync(
  'qa_report/forks.json',
  JSON.stringify(
    {
      jsSHA256: hash(js),
      speed: 2,
      method:
        'Larger then smaller of same color via actual browser controls. Retry includes two animation frames. Zero-based columns.',
      results: results.sort((a, b) => a.level - b.level),
    },
    null,
    2,
  ) + '\n',
);
