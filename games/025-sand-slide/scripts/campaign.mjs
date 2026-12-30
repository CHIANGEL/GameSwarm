// Fast regression pass with real pointer events. Recordings use a separate, human-paced script.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { serve, desktop, mobile, targets, state, finger } from './browser.mjs';
const touch = process.argv.includes('--mobile'),
  viewport = touch ? mobile : desktop;
const server = await serve();
const audit = JSON.parse(readFileSync('qa_report/open_beta_audit.json'));
const sha256 = createHash('sha256').update(readFileSync(audit.js)).digest('hex');
assert.equal(sha256, audit.sha256);
const errors = [],
  levels = [];
try {
  const p = await server.browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
  const drag = await finger(p, touch);
  const activate = (selector) => (touch ? p.tap(selector) : p.click(selector));
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.goto(server.url);
  await p.waitForSelector('#skip');
  await activate('#skip');
  await activate('#speed');
  for (let n = 1; n <= 30; n++) {
    const start = await state(p);
    assert.equal(start.level, n);
    assert.equal(start.speed, 2);
    assert.equal(start.tutorial, false);
    let parks = 0;
    for (let count = start.total; count; ) {
      const choices = await targets(p);
      assert.equal(choices.length, count);
      if (choices[0].park) parks++;
      else count--;
      assert(parks <= 2);
      if (touch) await drag(choices[0], 24);
      else {
        const path = choices[0].path;
        await p.mouse.move(path[0].x, path[0].y);
        await p.mouse.down();
        for (const q of path.slice(1)) await p.mouse.move(q.x, q.y);
        await p.mouse.up();
      }
    }
    await p.waitForSelector('#win[open]', { timeout: 4000 });
    const { level, moves, bestCombo, score, status } = await state(p);
    assert.equal(status, 'won');
    assert.equal(moves, start.total + parks);
    assert(n == 1 || parks > 0);
    if (n === 30) {
      const [download] = await Promise.all([p.waitForEvent('download'), activate('#share')]);
      assert.equal(download.suggestedFilename(), 'Sand-Slide-Level-30.png');
      const data = readFileSync(await download.path());
      assert.equal(data.readUInt32BE(0), 0x89504e47);
      assert.equal(data.readUInt32BE(16), 900);
      assert.equal(data.readUInt32BE(20), 900);
    }
    levels.push({ level, waveTier: start.waveTier, parks, moves, bestCombo, score });
    console.log(level, moves, bestCombo);
    await activate('#next');
    if (n === 15) {
      await p.reload();
      await p.waitForFunction(() => !!window.__GAME_DEBUG__);
    }
  }
  assert.equal((await state(p)).level, 1);
  assert.equal(await p.evaluate(() => __GAME_DEBUG__.save.get().highestUnlockedLevel), 30);
  assert.deepEqual(errors, []);
  writeFileSync(
    touch ? 'qa_report/campaign_mobile.json' : 'qa_report/campaign.json',
    JSON.stringify(
      {
        sha256,
        viewport,
        input: (touch ? 'single CDP touch' : 'mouse') + ', 2x, first available BFS route per slide',
        passed: levels.length,
        errors,
        resumedAfter15: true,
        png: [900, 900],
        wrapToFirst: true,
        levels,
      },
      null,
      2,
    ) + '\n',
  );
} finally {
  await server.close();
}
