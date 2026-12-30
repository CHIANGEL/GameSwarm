// Supplement the first-19-second footage with a continuous Lv1 -> Lv2 touch run.
import { test, mobile, press, js, hash } from './browser.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir = '/tmp/open_beta_022-paw-terminal/round2/transition';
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
  await page.goto(url);
  await page.waitForFunction(() => window.__GAME_DEBUG__);
  await page.waitForTimeout(1040);
  const state = () =>
    page.evaluate(() => {
      const { level, status, flights, boarded, best, seconds, buttons } =
        window.__GAME_DEBUG__.getState();
      return {
        level,
        status,
        flights,
        boarded,
        best,
        seconds,
        buttons,
        nowMs: Math.round(performance.now()),
      };
    });
  let taps = 0;
  while (taps < 15) {
    const sent = await press(page, undefined, true);
    if (sent) taps++;
    await page.waitForTimeout(sent ? 710 : 145);
    assert((await state()).nowMs < 30000);
  }
  await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'won');
  await page.waitForTimeout(1650);
  const result = await state();
  assert(await press(page, 'next', true));
  await page.waitForTimeout(760);
  assert(await press(page, undefined, true));
  await page.waitForFunction(() => window.__GAME_DEBUG__.getState().flights > 0);
  await page.waitForTimeout(400);
  const next = await state();
  assert.equal(next.level, 2);
  assert.deepEqual(errors, []);
  await context.close();
  const file = dir + '/next_flight.webm';
  fs.renameSync(await video.path(), file);
  fs.writeFileSync(
    'qa_report/transition.json',
    JSON.stringify({ jsSHA256: hash(js), videoSHA256: hash(file), result, next, errors }, null, 2) +
      '\n',
  );
});
