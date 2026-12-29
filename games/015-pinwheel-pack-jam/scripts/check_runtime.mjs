import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

// Reproduce a nested, storage-restricted portal without relying on a dev server.
// No requests leave the browser. Even root-relative requests cause a test failure.
const root = 'https://offline.invalid/catalog/toys/pinwheel/';
const prefix = new URL(root).pathname;
const issues = [];
const swift = process.argv.includes('--swiftshader');
const browser = await chromium.launch({
  headless: true,
  args: swift ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
});
try {
  for (const touch of [false, true]) {
    const viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 720 };
    const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
    page.on('console', (msg) => {
      if (msg.type() === 'error') issues.push(msg.text());
    });
    page.on('pageerror', (err) => issues.push(err.message));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      const file = url.pathname.slice(prefix.length) || 'index.html';
      if (!url.href.startsWith(root) || !/^(assets\/[\w.-]+|index\.html)$/.test(file)) {
        issues.push(url.href);
        return route.abort();
      }
      const body = await readFile('dist/' + file);
      const contentType = {
        js: 'application/javascript',
        css: 'text/css',
        woff2: 'font/woff2',
        html: 'text/html',
      }[file.split('.').at(-1)];
      return route.fulfill({ body, contentType });
    });
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Blocked', 'SecurityError');
        },
      });
      window.pulses = [];
      Object.defineProperty(navigator, 'vibrate', {
        value: (pattern) => {
          window.pulses.push(pattern);
          return true;
        },
      });
    });
    await page.goto(root);
    await page.waitForFunction(() => window.__GAME_DEBUG__?.getState().elapsedSec > 0);
    assert(
      await page.evaluate(() => {
        const pen = document.createElement('canvas').getContext('2d');
        pen.font = '25px "Lilita One"';
        return (
          [...document.fonts].every((f) => f.status === 'loaded') && pen.measureText('Pinwheel').width > 50
        );
      }),
      'Bundled fonts must load before gameplay',
    );
    const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState());
    const snapshot = () =>
      page.evaluate(() => {
        const d = window.__GAME_DEBUG__;
        return [d.getState(), d.getAudioLog(), d.getHapticsLog(), window.pulses];
      });
    const target = async (id, kind) => {
      const list = await page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets());
      const t = list.find((t) => (kind == null ? t.id === id : t.kind === kind));
      assert(t, 'Missing ' + (id ?? 'toy ' + kind));
      return t;
    };
    async function tap(id, kind) {
      const t = await target(id, kind);
      if (touch) await page.touchscreen.tap(t.x, t.y);
      else await page.mouse.click(t.x, t.y);
    }
    async function frozen() {
      const before = await snapshot();
      assert(before[0].paused && before[0].muted && !before[0].haptics);
      await page.waitForTimeout(250);
      assert.deepEqual(await snapshot(), before);
    }
    const first = (await state()).tutorial.spotlight;
    assert(first.dim && first.trail && first.hand);
    assert.equal(first.targets.length, 3);
    await page.waitForFunction((first) => {
      const spot = window.__GAME_DEBUG__.getState().tutorial.spotlight;
      return spot && Math.abs(spot.scale - first.scale) > 0.035 && Math.abs(spot.hand.x - first.hand.x) > 5;
    }, first);
    await tap('skip');
    assert(!(await state()).tutorial.skip);
    await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().tutorial.spotlight, null, {
      timeout: 500,
    });
    await tap('help');
    assert.equal(await page.locator('article svg').count(), 4);
    await tap('tutorial');
    assert((await state()).tutorial.skip);
    await tap('shake');
    await page.evaluate(() => dispatchEvent(new Event('blur')));
    await frozen();
    await page.evaluate(() => dispatchEvent(new Event('focus')));
    await page.evaluate(() => window.__GAME_DEBUG__.resetLevel());
    // One continuous pointer stirs the pile and produces recurring impacts.
    const finger = touch ? await page.context().newCDPSession(page) : null;
    for (let i = 0; i <= 24; i++) {
      const x = (touch ? 74 : 170) + i * (touch ? 10 : 16),
        y = touch ? 290 : 380;
      if (finger)
        await finger.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ x, y }],
        });
      else {
        await page.mouse.move(x, y);
        if (!i) await page.mouse.down();
      }
      await page.waitForTimeout(22);
    }
    if (finger) {
      await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await finger.detach();
    } else await page.mouse.up();
    assert.deepEqual((await state()).hand, []);
    const stir = (await snapshot())[1].filter((e) => e.sound === 'stir');
    assert(stir.length >= 4 && stir[1].pitch > stir[0].pitch);
    console.log('Swipe', stir.length, 'pops');
    await page.evaluate(() => window.__GAME_DEBUG__.resetLevel());
    for (let n = 3; n; n--) {
      await page.waitForFunction(
        (count) => window.__GAME_DEBUG__.getState().tutorial.spotlight?.targets.length === count,
        n,
        { timeout: 500 },
      );
      const g = (await state()).tutorial;
      assert.equal(g.spotlight.targets.length, n);
      await tap('toy-' + g.target);
    }
    assert.deepEqual((await state()).hand, [0, 0, 0]);
    await page.evaluate(() => {
      window.impacts = [];
      function observe() {
        const d = window.__GAME_DEBUG__;
        window.impacts.push(d.getTelemetry().impact);
        if (!d.getState().packed) requestAnimationFrame(observe);
      }
      requestAnimationFrame(observe);
    });
    await tap('cell-4');
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().stage?.type === 'fly');
    await tap('help');
    await frozen();
    assert((await state()).busy);
    await tap('resume');
    await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().busy);
    assert.equal((await state()).packed, 1);
    const hits = await page.evaluate(() => window.impacts.filter((f) => f.particles >= 84));
    assert(
      hits.some((f) => f.flash > 0 && (f.shakeX || f.shakeY)) && hits.some((f) => Math.abs(f.squash) > 0.04),
    );
    const { audio: meter, requiredActionButtons } = await page.evaluate(() =>
      window.__GAME_DEBUG__.getTelemetry(),
    );
    assert.equal(requiredActionButtons, 0);
    assert.equal(meter.voiceLimit, 16);
    assert(meter.busPeak > 0 && meter.busPeak < 0.92);
    const arrivals = await page.evaluate(() =>
      window.__GAME_DEBUG__.getAudioLog().filter((e) => e.sound === 'land'),
    );
    assert.deepEqual(
      arrivals.map((e) => e.combo),
      [1, 2, 3, 4, 5, 6],
    );
    assert(arrivals.every((e, i) => !i || arrivals[i - 1].pitch < e.pitch));
    for (const k of [1, 2, 1]) await tap(null, k);
    assert.equal((await target('cell-4')).packs, 2);
    await tap('cell-4');
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'won');
    const [won, audio, haptics, pulses] = await snapshot();
    assert.equal(won.packed, 3);
    // This second scoop runs without intervening pauses. Guard wall-clock
    // pacing too, since fixed-step event order alone cannot detect stalls.
    const start = audio.findLastIndex((e) => e.sound === 'drop');
    assert(start >= 0);
    const window2s = audio.slice(start).filter((e) => e.timeMs - audio[start].timeMs <= 2000 && !e.muted);
    const clicks = window2s.filter((e) => e.sound === 'land');
    assert.equal(clicks.length, 6);
    assert(window2s.some((e) => e.sound === 'pack'));
    assert(window2s.some((e) => e.voices > 1));
    console.log(
      '2s burst',
      window2s.length,
      'events, landing Hz',
      clicks.map((e) => e.freqHz),
      'first pack ms',
      window2s.find((e) => e.sound === 'pack').timeMs - audio[start].timeMs,
    );

    const [low, mid, high] = audio.filter((e) => e.sound === 'pick').map((e) => e.freqHz);
    assert(low < mid && mid < high);
    assert(audio.every((e) => e.gain <= 0.85));
    for (const kind of ['tap', 'charge', 'hit', 'combo', 'win']) {
      const e = haptics.find((e) => e.kind === kind);
      assert(e && pulses.some((pattern) => JSON.stringify(pattern) === JSON.stringify(e.pattern)));
    }
    await tap('next');
    assert.equal((await state()).level, 2);
    assert.equal((await state()).tutorial.spotlight.focus, 'swipe');
    for (const [level, focus] of [
      [3, 'forecast'],
      [5, 'toys'],
      [6, 'ribbon'],
      [9, 'toys'],
      [10, 'wave'],
      [11, 'bonus'],
      [21, 'lid'],
      [31, 'toys'],
    ]) {
      await page.evaluate((level) => window.__GAME_DEBUG__.loadLevel(level), level);
      const spot = (await state()).tutorial.spotlight;
      assert(spot.dim && spot.trail && spot.hand);
      assert.equal(spot.focus, focus);
      if (level === 31) assert.equal(spot.targets.length, 3);
      await tap('skip');
      assert(!(await state()).tutorial.skip);
      await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().tutorial.spotlight?.dim, null, {
        timeout: 500,
      });
    }
    // The same tap must not open Help on the canvas and hit Close on the dialog.
    if (touch) {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.waitForTimeout(400);
      await page.evaluate(() => window.__GAME_DEBUG__.loadLevel(20));
      const legal = (await page.evaluate(() => window.__GAME_DEBUG__.getInteractiveTargets())).find(
        (t) => t.kind != null,
      );
      await tap(null, legal.kind);
      const before = await state();
      assert.deepEqual(before.hand, [legal.kind]);
      await tap('help');
      await page.waitForTimeout(140);
      assert.equal((await state()).panel, 'help');
      await tap('tutorial');
      assert.equal((await state()).level, 1);
      await tap('skip');
      const after = await state();
      assert.equal(after.level, before.level);
      assert.deepEqual(after.hand, before.hand);
      assert.deepEqual(after.cells, before.cells);
    }
    // This HARD opener has a single open cell. Filling it with stars
    // instead of shipping the flowers must offer both rollback and retry.
    await page.evaluate(() => {
      window.__GAME_DEBUG__.loadLevel(19);
      document.addEventListener(
        'pointerdown',
        function measure(e) {
          if (!e.target.closest('[data-id="retry"]')) return;
          const start = performance.now();
          document.removeEventListener('pointerdown', measure, true);
          function check() {
            const d = window.__GAME_DEBUG__;
            const s = d.getState();
            if (
              !s.paused &&
              !s.moves &&
              s.elapsedSec &&
              d.getInteractiveTargets().some((t) => t.kind != null)
            )
              window.retryMs = performance.now() - start;
            else requestAnimationFrame(check);
          }
          requestAnimationFrame(check);
        },
        true,
      );
    });
    for (let i = 0; i < 3; i++) await tap(null, 0);
    await tap('cell-0');
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'lost');
    assert.equal(
      await page.locator('dialog p:not(.score)').innerText(),
      'On turn 1, drop three flowers at top left.',
    );
    await tap('retry');
    await page.waitForFunction(() => window.retryMs !== undefined);
    const ms = await page.evaluate(() => window.retryMs);
    assert(ms < 300, 'Slow restart at ' + ms + ' ms');
    assert.equal((await state()).level, 19);
    console.log('L19 retry to active frame', ms, 'ms');
    await page.close();
    console.log(viewport, 'passed with disabled storage, simulated vibration endpoint and bundled assets');
  }
  assert.deepEqual(issues, []);
} finally {
  await browser.close();
}
