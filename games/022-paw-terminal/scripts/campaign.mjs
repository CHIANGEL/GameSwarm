// Extra end-to-end coverage. Play each chapter via real pointer input at the game's 2× setting.
import { test, routeFor, hash, js, press, mobile, desktop } from './browser.mjs';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const result = { jsSHA256: hash(js), speed: 2, chapters: [] };
await test(async (browser, url) => {
  await Promise.all(
    [mobile, desktop, { width: 768, height: 1024 }].map(async (viewport, i) => {
      const touch = i !== 1;
      const p = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (e) => {
        if (e.type() === 'error') errors.push(e.text());
      });
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push(String(r.status()));
      });
      await p.goto(url);
      await p.waitForFunction(() => window.__GAME_DEBUG__);
      const start = i * 10 + 1;
      if (start > 1) await p.evaluate((level) => window.__GAME_DEBUG__.loadLevel(level), start);
      assert(await press(p, 'speed', touch));
      const rounds = [];
      for (let level = start; level < start + 10; level++) {
        const state = () =>
          p.evaluate(() => {
            const { level, status, fleet, total, boarded, flights, vip, seconds, fast } =
              window.__GAME_DEBUG__.getState();
            return { level, status, fleet, total, boarded, flights, vip, seconds, fast };
          });
        const initial = await state();
        assert(initial.level === level && initial.fast && initial.status === 'playing');
        let taps = 0;
        const path = routeFor(level);
        const deadline = Date.now() + 60000;
        while (Date.now() < deadline) {
          const sent = await press(p, undefined, touch, path[taps]);
          if (!sent) assert.notEqual((await state()).status, 'lost');
          if (sent && ++taps === initial.fleet) break;
          await p.waitForTimeout(sent ? 296 : 125);
        }
        await p.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'won');
        const s = await state();
        assert.equal(s.flights, s.fleet);
        assert.equal(s.boarded, s.total);
        assert(s.vip > 0);
        assert.equal(s.fleet, taps);
        rounds.push({ level, taps, pets: s.total, vip: s.vip, seconds: +s.seconds.toFixed(2) });
        console.log('completed', level, s.total, taps);
        assert(await press(p, 'next', touch));
        assert.equal((await state()).level, (level % 30) + 1);
      }
      await p.reload();
      await p.waitForFunction(() => window.__GAME_DEBUG__);
      const resumed = await p.evaluate(() => window.__GAME_DEBUG__.getState().level);
      assert.equal(resumed, ((start + 9) % 30) + 1);
      assert.deepEqual(errors, []);
      result.chapters[i] = { viewport, touch, rounds, resumed, errors };
      await p.close();
    }),
  );
});
assert.equal(hash(js), result.jsSHA256);
writeFileSync('qa_report/campaign.json', JSON.stringify(result, null, 2) + '\n');
