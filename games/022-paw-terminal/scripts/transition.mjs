// Continuous, unedited touch run. Apart from the intentional Lv3 jam and
// recovery, replay the solver's exact lane traces through normal UI input.
import { test, mobile, press, js, hash } from './browser.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir = '/tmp/open_beta_022-paw-terminal/transition';
const rows = JSON.parse(fs.readFileSync('qa_report/solver_report.json')).levels;
fs.mkdirSync(dir, { recursive: true });
await test(async (browser, url) => {
  const context = await browser.newContext({
    viewport: mobile,
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir, size: mobile },
  });
  const page = await context.newPage();
  const video = page.video();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__GAME_DEBUG__);
  const state = () =>
    page.evaluate(() => {
      const { level, status, seconds, waveTier, history, flights, boarded, best, review, fast } =
        window.__GAME_DEBUG__.getState();
      return {
        level,
        status,
        seconds,
        waveTier,
        history,
        flights,
        boarded,
        best,
        review,
        fast,
        now: performance.now(),
      };
    });
  const clips = [];
  async function round(level, path, status = 'won') {
    const start = await state();
    assert(start.level === level && !start.fast && start.status === 'playing');
    await page.waitForTimeout(level === 1 ? 1030 : level === 3 ? 1330 : 895);
    const taps = [];
    for (const [i, lane] of path.entries()) {
      if (level === 3 && i === 4) await page.waitForTimeout(1680);
      if (level === 5 && i === 7) await page.waitForTimeout(1290);
      while (!(await press(page, undefined, true, lane))) {
        const s = await state();
        assert(s.status === 'playing' && s.now - start.now < 65000);
        await page.waitForTimeout(108);
      }
      taps.push({ lane, ms: Math.round((await state()).now) });
      await page.waitForTimeout([735, 845, 690, 815, 650, 730][i % 6]);
    }
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status !== 'playing');
    const end = await state();
    assert.equal(end.status, status);
    assert.deepEqual(end.history, path);
    clips.push({ startMs: Math.round(start.now), taps, end });
    console.log('touch', level, status, end.flights, Math.round(end.now));
    if (status === 'lost') {
      await page.waitForTimeout(1650);
      await page.screenshot({ path: 'qa_report/review.jpg', quality: 94 });
      const t = await page.evaluate(() => performance.now());
      assert(await press(page, 'retry', true));
      await page.evaluate(
        () =>
          new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
      const reset = await state();
      const retryMs = Math.round(reset.now - t);
      assert.equal(reset.level, level);
      assert.equal(reset.history.length, 0);
      assert.equal(reset.status, 'playing');
      assert(retryMs < 300, 'retry measured ' + retryMs);
      clips.at(-1).retryMs = retryMs;
    } else {
      await page.waitForTimeout(1900);
      assert(await press(page, 'next', true));
      assert.equal((await state()).level, level + 1);
    }
    fs.writeFileSync(dir + '/progress.json', JSON.stringify(clips, null, 2));
  }
  for (let level = 1; level <= 5; level++) {
    const r = rows[level - 1];
    if (level === 3) {
      await round(level, r.example.failed, 'lost');
      await round(level, r.example.recovered);
    } else await round(level, r.solution);
  }
  await page.waitForTimeout(1050);
  assert.deepEqual(errors, []);
  await context.close();
  const file = dir + '/waves_1_5.webm';
  fs.renameSync(await video.path(), file);
  fs.writeFileSync(
    'qa_report/transition.json',
    JSON.stringify(
      {
        jsSHA256: hash(js),
        videoSHA256: hash(file),
        filename: 'transition/waves_1_5.webm',
        speed: 1,
        input:
          'Playwright single touch, scripted replay through levels 1 to 5, deliberate Lv3 jam followed by the recommended alternative',
        clips,
        errors,
      },
      null,
      2,
    ) + '\n',
  );
});
