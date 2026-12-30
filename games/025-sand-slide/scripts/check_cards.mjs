// Compare the bytes saved by each real button with the visible result canvas.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { serve, desktop, mobile, finger, targets } from './browser.mjs';
const server = await serve();
try {
  for (const viewport of [desktop, mobile]) {
    const touch = viewport === mobile;
    const p = await server.browser.newPage({
      viewport,
      hasTouch: touch,
      isMobile: touch,
      acceptDownloads: true,
    });
    await p.goto(server.url);
    await p.waitForFunction(() => window.__GAME_DEBUG__);
    const drag = await finger(p, touch);
    for (let n = 9; n; n--) {
      const list = await targets(p);
      assert.equal(list.length, n);
      await drag(list[0], touch ? 160 : 110);
    }
    await p.waitForSelector('#win[open]');
    const pixels = await p.evaluate(
      () => document.getElementById('card').toDataURL('image/png').split(',')[1],
    );
    const [download] = await Promise.all([
      p.waitForEvent('download'),
      touch ? p.tap('#share') : p.click('#share'),
    ]);
    const png = readFileSync(await download.path());
    assert.equal(png.readUInt32BE(16), 900);
    assert.equal(png.readUInt32BE(20), 900);
    assert(png.equals(Buffer.from(pixels, 'base64')));
    console.log(viewport.width, download.suggestedFilename(), png.length, 'bytes match result canvas');
    await p.close();
  }
} finally {
  await server.close();
}
