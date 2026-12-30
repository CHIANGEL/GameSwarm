import { serve, desktop, mobile, targets, state, finger, sleep } from './browser.mjs';
import assert from 'node:assert/strict';
const server = await serve(),
  errors = [];
try {
  for (const viewport of [
    desktop,
    mobile,
    { width: 844, height: 390 },
    { width: 768, height: 1024 },
    { width: 320, height: 568 },
  ]) {
    const touch = viewport.width < 440;
    const page = await server.browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
    const snap = (name) =>
      page.screenshot({ path: '/tmp/slide-' + viewport.width + '-' + name + '.jpg', quality: 93 });
    page.on('pageerror', (e) => {
      console.error(e);
      errors.push('pageerror');
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error(msg.text());
        errors.push('error');
      }
    });
    await page.goto(server.url);
    await page.waitForTimeout(455);
    await snap('initial');
    if (viewport === desktop || viewport === mobile) {
      const drag = await finger(page, touch);
      for (let i = 0; i < 9; i++) {
        const list = await targets(page);
        await drag(list[0], i === 0 ? 345 : 125);
        if (i === 0) await snap('first');
        if (i === 2) await snap('third');
        assert.equal((await state(page)).pieces.length, list.length - 1);
        await sleep(175);
      }
      await page.waitForSelector('#win[open]', { timeout: 2200 });
      await snap('win');
      console.log(await page.evaluate(() => __GAME_DEBUG__.getTelemetry()));
      await page.click('#next');
      await page.click('#help');
      await snap('help');
      await page.click('#close');
      await page.evaluate(() => __GAME_DEBUG__.loadLevel(30));
      await sleep(120);
      await snap('30');
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await server.close();
}
