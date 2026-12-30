import { serve, desktop, targets } from './browser.mjs';
import assert from 'node:assert/strict';
const s = await serve();
try {
  const p = await s.browser.newPage({ viewport: desktop });
  await p.clock.install();
  await p.goto(s.url);
  await p.waitForFunction(() => window.__GAME_DEBUG__);
  await p.clock.pauseAt(await p.evaluate(() => Date.now() + 350));
  const t = (await targets(p))[0];
  await p.mouse.move(t.x, t.y);
  await p.mouse.down();
  await p.mouse.move(t.path[1].x, t.path[1].y, { steps: 5 });
  await p.mouse.up();
  await p.clock.runFor(144);
  const e = await p.evaluate(() => __GAME_DEBUG__.getState().pours[0]);
  assert(e?.age > 0 && e.age < 0.3);
  await p.screenshot({ path: 'cover.jpg', quality: 96 });
  console.log('Cover frame', e.age);
} finally {
  await s.close();
}
