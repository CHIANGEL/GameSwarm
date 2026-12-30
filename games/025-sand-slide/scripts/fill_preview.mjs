// Freeze actual rendered frames for visual inspection, separate from real-time recordings.
import { serve, desktop, mobile, targets } from './browser.mjs';
const server = await serve();
try {
  for (const viewport of [mobile, desktop]) {
    const p = await server.browser.newPage({ viewport });
    await p.clock.install();
    await p.goto(server.url);
    await p.waitForFunction(() => window.__GAME_DEBUG__);
    await p.clock.pauseAt(await p.evaluate(() => Date.now() + 500));
    const snap = (name) =>
      p.screenshot({
        path: '/tmp/open_beta_025-sand-slide/' + viewport.width + '-' + name + '.jpg',
        quality: 92,
      });
    for (let i = 1; i <= 9; i++) {
      const a = (await targets(p))[0].path;
      await p.mouse.move(a[0].x, a[0].y);
      await p.mouse.down();
      for (const q of a.slice(1)) await p.mouse.move(q.x, q.y);
      await p.mouse.up();
      let prev = 0;
      for (const ms of i <= 2 ? [288, 464, 640] : i === 9 ? [576, 656] : []) {
        await p.clock.runFor(ms - prev);
        prev = ms;
        await snap(i + '-' + ms);
      }
      await p.clock.runFor(800 - prev);
    }
    await snap('win');
    await p.close();
  }
} finally {
  await server.close();
}
