import fs from 'node:fs';
import { test, desktop, mobile, press } from './browser.mjs';
import assert from 'node:assert/strict';
await test(async (browser, url) => {
  for (const viewport of [desktop, mobile]) {
    const touch = viewport === mobile;
    const p = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
    const click = (id) => press(p, id, touch);
    const snap = (file) => p.screenshot({ path: file + '.jpg', quality: 94 });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(url);
    await p.waitForFunction(() => window.__GAME_DEBUG__);
    await p.waitForTimeout(300);
    await snap(touch ? 'qa_report/phone' : 'qa_report/terminal');
    await click('help');
    if (touch) await snap('qa_report/rules');
    await click('help');
    if (!touch) await click('skip');
    await click();
    await p.waitForTimeout(760);
    await click();
    await p.waitForFunction(() => window.__GAME_DEBUG__.getState().flights > 0);
    const jpg = await p.evaluate(
      (ticks) =>
        new Promise((resolve) => {
          function frame() {
            const s = window.__GAME_DEBUG__.getState();
            if (s.time - s.lastFlight >= ticks)
              resolve(document.querySelector('canvas').toDataURL('image/jpeg', 0.94));
            else requestAnimationFrame(frame);
          }
          frame();
        }),
      touch ? 46 : 35,
    );
    fs.writeFileSync(
      touch ? 'qa_report/takeoff.jpg' : 'cover.jpg',
      Buffer.from(jpg.split(',')[1], 'base64'),
    );
    await click('speed');
    for (let i = 0; i < 80; i++) {
      const s = await p.evaluate(() => window.__GAME_DEBUG__.getState());
      if (s.status === 'won') break;

      await click();
      await p.waitForTimeout(210);
    }
    assert.equal(await p.evaluate(() => window.__GAME_DEBUG__.getState().status), 'won');
    if (touch) await snap('qa_report/card');
    const [file] = await Promise.all([p.waitForEvent('download'), click('save')]);
    assert.equal(await file.failure(), null);
    await click('next');
    assert.equal(await p.evaluate(() => window.__GAME_DEBUG__.getState().level), 2);
    assert.deepEqual(errors, []);
    await p.close();
  }
});
