import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

// Reproduce a nested, storage-restricted portal without relying on a dev server.
// No requests leave the browser. Even root-relative requests cause a test failure.
const root = 'https://offline.invalid/catalog/toys/pinwheel/';
const prefix = new URL(root).pathname;
const issues = [];
const browser = await chromium.launch({ headless: true });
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
    await tap('skip');
    assert(!(await state()).tutorial.skip);
    await tap('help');
    assert.equal(await page.locator('article svg').count(), 4);
    await tap('tutorial');
    assert((await state()).tutorial.skip);
    await tap('shake');
    await page.evaluate(() => dispatchEvent(new Event('blur')));
    await frozen();
    await page.evaluate(() => dispatchEvent(new Event('focus')));
    await page.evaluate(() => window.__GAME_DEBUG__.resetLevel());
    for (const k of [0, 0, 0]) await tap(null, k);
    assert.deepEqual((await state()).hand, [0, 0, 0]);
    await tap('cell-4');
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().stage?.type === 'fly');
    await tap('help');
    await frozen();
    assert((await state()).busy);
    await tap('resume');
    await page.waitForFunction(() => !window.__GAME_DEBUG__.getState().busy);
    assert.equal((await state()).packed, 1);
    for (const k of [1, 2, 1]) await tap(null, k);
    assert.equal((await target('cell-4')).packs, 2);
    await tap('cell-4');
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status === 'won');
    const [won, audio, haptics, pulses] = await snapshot();
    assert.equal(won.packed, 3);
    const [low, mid, high] = audio.filter((e) => e.sound === 'pick').map((e) => e.freqHz);
    assert(low < mid && mid < high);
    assert(audio.every((e) => e.gain <= 0.85));
    for (const kind of ['tap', 'charge', 'hit', 'combo', 'win']) {
      const e = haptics.find((e) => e.kind === kind);
      assert(e && pulses.some((pattern) => JSON.stringify(pattern) === JSON.stringify(e.pattern)));
    }
    await tap('next');
    assert.equal((await state()).level, 2);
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
