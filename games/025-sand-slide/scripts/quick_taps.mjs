// A toolbar tap immediately after a board drag must activate once, even if
// the browser suppresses the synthetic mouse click that follows touchend.
import { serve, mobile, finger, targets, sleep } from './browser.mjs';
import assert from 'node:assert/strict';
const s = await serve(process.argv[2]);
try {
  const p = await s.browser.newPage({ viewport: mobile, isMobile: true, hasTouch: true });
  await p.goto(s.url);
  await p.waitForFunction(() => window.__GAME_DEBUG__);
  const drag = await finger(p, true);
  await p.evaluate(() => {
    window.activations = [];
    window.addEventListener(
      'click',
      (e) => {
        const button = e.target.closest('button');
        if (button) activations.push(button.id);
      },
      true,
    );
  });
  const expected = [];
  for (const gap of [0, 30, 80, 110, 180, 0, 30, 80, 110, 180]) {
    await p.evaluate(() => __GAME_DEBUG__.loadLevel(20));
    for (let i = 0; i < 2; i++) await drag((await targets(p))[0], 70);
    await sleep(gap);
    await p.tap('#help');
    await p.waitForSelector('#rules[open]', { timeout: 1500 });
    await p.tap('#close');
    expected.push('help', 'close');
    await sleep(100);
    assert.deepEqual(await p.evaluate(() => activations), expected);
  }
  console.log('10/10 immediate help taps after drag. Each open and close fired once.');
} finally {
  await s.close();
}
