import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { desktop, mobile, serve, targets, state, sleep, finger } from './browser.mjs';
const root = process.argv[2] || 'dist';
const host = await serve(root);
const js = root + '/assets/' + readdirSync(root + '/assets').find((n) => n.endsWith('.js'));
const sha256 = createHash('sha256').update(readFileSync(js)).digest('hex');
const results = [];
try {
  for (const viewport of [mobile, desktop])
    for (const origin of ['same', 'cross-port', 'sandbox']) {
      const touch = viewport === mobile;
      const page = await host.browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const parent = origin === 'same' ? host.url + 'host' : 'http://127.0.0.1:9123/host';
      const sandbox = origin === 'sandbox' ? 'sandbox="allow-scripts allow-same-origin"' : '';
      await page.route(parent, (r) =>
        r.fulfill({
          contentType: 'text/html',
          body:
            '<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{margin:0;border:none}iframe{display:block;width:100vw;height:100dvh}button{position:absolute;top:0;left:0}</style><iframe ' +
            sandbox +
            ' src="' +
            host.url +
            '"></iframe><button>Parent</button>',
        }),
      );
      await page.goto(parent);
      const frame = page.frames()[1];
      await frame.waitForFunction(() => !!window.__GAME_DEBUG__);
      const focus = () => frame.evaluate(() => document.hasFocus());
      const before = await focus();
      const drag = await finger(page, touch);
      const t = (await targets(frame))[0];
      await drag(t, 275);
      await sleep(200);
      const after = await state(frame);
      const f = await focus();
      const audio = await frame.evaluate(() => __GAME_DEBUG__.getTelemetry().audio);
      if (touch) await page.tap('button');
      else await page.click('button');
      await sleep(150);
      const away = await frame.evaluate(() => __GAME_DEBUG__.getTelemetry());
      await drag((await targets(frame))[0], 260);
      await sleep(180);
      const back = await state(frame);
      const row = {
        width: viewport.width,
        origin,
        before,
        after: f,
        cleared: after.total - after.pieces.length,
        audio: audio.context,
        awayPaused: away.paused,
        awayMuted: away.audio.muted,
        resumed: back.total - back.pieces.length,
        errors,
      };
      console.log(row);
      results.push(row);
      await page.close();
    }
  for (const r of results)
    assert(
      !r.before &&
        r.after &&
        r.cleared === 1 &&
        r.audio === 'running' &&
        r.awayPaused &&
        r.awayMuted &&
        r.resumed === 2 &&
        !r.errors.length,
    );
  if (root === 'dist')
    writeFileSync('qa_report/embedded.json', JSON.stringify({ sha256, results }, null, 2) + '\n');
} finally {
  await host.close();
}
