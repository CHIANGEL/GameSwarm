import assert from 'node:assert/strict';
import { serve, desktop, mobile, targets, state, finger } from './browser.mjs';
const server = await serve(process.argv[2]);
try {
  for (const viewport of [desktop, mobile]) {
    const touch = viewport === mobile;
    const page = await server.browser.newPage({ viewport, isMobile: touch, hasTouch: touch });
    const drag = await finger(page, touch);
    const click = async (id) => {
      if (!touch) return page.click('#' + id);
      await page.tap('#' + id, { timeout: 3000 });
    };
    const saved = () => page.evaluate(() => __GAME_DEBUG__.save.get());
    const replay = async () => {
      await click('help');
      await click('replay');
      await page.waitForSelector('#skip');
      assert.equal((await state(page)).level, 1);
    };
    const clear = async () => drag((await targets(page))[0], 70);
    await page.goto(server.url);
    await page.waitForFunction(() => window.__GAME_DEBUG__);
    await page.evaluate(() => __GAME_DEBUG__.loadLevel(20));
    await clear();
    await clear();
    const original = await state(page),
      progress = await saved();
    for (const skip of [true, false]) {
      await replay();
      await clear();
      await click('reset');
      assert.deepEqual(await saved(), progress);
      if (skip) await click('skip');
      else {
        for (let i = 0; i < 9; i++) await clear();
        await page.waitForSelector('#win[open]');
        assert.equal(await page.textContent('#next'), 'Back to level 20');
        assert.deepEqual(await saved(), progress);
        await click('next');
      }
      const now = await state(page);
      assert.equal(now.level, 20);
      assert.deepEqual(now.pieces, original.pieces);
      assert.equal(now.moves, original.moves);
      assert.equal(now.score, original.score);
      assert.equal(now.combo, original.combo);
      assert.deepEqual(await saved(), progress);
    }
    await replay();
    await clear();
    await page.reload();
    await page.waitForFunction(() => window.__GAME_DEBUG__);
    assert.equal((await state(page)).level, 20);
    assert.deepEqual(await saved(), progress);
    console.log(viewport.width, 'Lv20 partial board: skip, restart, tutorial clear, return, reload PASS');
    await page.close();
  }
} finally {
  await server.close();
}
