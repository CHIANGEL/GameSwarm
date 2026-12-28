// Run after "source ../../scripts/env.sh && npm run build". No report files
// are written. Vite serves dist and the shared QA toolchain supplies Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const a = { r: 0, c: 1 }, b = { r: 1, c: 3 }, c = { r: 2, c: 0 }, d = { r: 3, c: 2 };
const same = (p, q) => p.r === q.r && p.c === q.c;
// Row order from the independent Round 2 three-star runs. Keep the same
// prefixes even when another order also solves the board (notably Lv 5).
const hintRoutes = [
  '0231', '1203', '01324', '02341', '023451', '023514', '123405', '0123564', '1245603', '1234605',
  '0234516', '1235604', '02345716', '02356714', '01246735', '01346725', '12357046', '012356847',
  '012467538', '012456738',
];
const separate = (a, b) => Math.abs(a.x - b.x) >= (a.w + (b.w ?? b.radius * 2)) / 2 ||
  Math.abs(a.y - b.y) >= (a.h + (b.h ?? b.radius * 2)) / 2;

async function regress(browser, url, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 };
  const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', err => errors.push(String(err)));
  page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
  await page.addInitScript(() => {
    const vibrate = navigator.vibrate.bind(navigator);
    window.pulses = [];
    navigator.vibrate = pattern => {
      if (pattern !== 0) window.pulses.push(pattern);
      return vibrate(pattern);
    };
  });
  await page.goto(url);
  await page.waitForFunction(() => !!window.__GAME_DEBUG__);
  const call = (method, ...args) => page.evaluate(([name, ...params]) =>
    window.__GAME_DEBUG__[name](...params), [method, ...args]);
  const state = () => call('getState');
  const tap = ({ x, y }) => mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const button = async id => tap((await call('getControlRects'))[id]);
  const center = p => call('getCellCenter', p.r, p.c);
  const place = async p => tap(await center(p));
  const press = key => page.keyboard.press(key);
  const waitForCard = () => page.waitForFunction(() => window.__GAME_DEBUG__.getState().modal === 'win',
    null, { timeout: 1500 });

  // PH-01. Follow the guide, then deliberately sample both early spins.
  const first = await state();
  assert.deepEqual([first.minScore, first.maxScore, ...first.starThresholds], [12, 24, 0, 18, 22]);
  assert.deepEqual(first.optimalOrder, [a, d, b, c]);
  assert.deepEqual([first.prePinwheelHarvest, first.worstPrePinwheelHarvest], [12, 0]);
  const touch = await page.context().newCDPSession(page);
  async function inspectWheel(score) {
    const { x, y } = await center(b);
    if (mobile) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await page.waitForFunction(() => window.__GAME_DEBUG__.getState().preview?.kind === 'hold');
    } else await page.mouse.move(x, y);
    const { preview } = await state();
    assert.equal(preview.kind, mobile ? 'hold' : 'hover');
    assert.equal(preview.label, '×2 → ' + score);
    if (mobile) await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    else await page.mouse.move(1, 1);
  }
  for (const [i, p] of first.optimalOrder.entries()) {
    const { tutorialFocus, preview } = await state();
    assert.deepEqual(tutorialFocus, p);
    assert.ok(same(preview, p) && preview.kind === 'guide');
    if (i < 3) assert.equal(preview.label, ['+8', '+4', '×2 → 24'][i]);
    if (i === 2) await inspectWheel(24);
    await place(p);
    assert.equal((await state()).harvest, [8, 12, 24, 24][i]);
  }
  assert.equal((await state()).stars, 3);
  await call('resetLevel');
  await inspectWheel(8);
  await place(b);
  await place(a);
  assert.equal((await state()).score, 11);
  assert.equal((await state()).tutorialFocus, null);
  await place(c);
  await place(d);
  await waitForCard();
  const early = await state();
  assert.deepEqual([early.score, early.stars], [12, 1]);
  await call('resetLevel');
  await place(a);
  await inspectWheel(19);
  await place(b);
  const ab = await state();
  assert.deepEqual([ab.score, ab.tutorialFocus, ab.preview], [19, null, null]);

  // PH-04. Compare the actual restored board, not just the displayed score.
  for (const key of ['Control+Shift+z', 'Meta+Shift+z', 'Control+y', 'Meta+y']) {
    await press('Control+z');
    assert.equal((await state()).harvest, 8);
    await press(key);
    const after = await state();
    for (const field of ['harvest', 'combo', 'pigs', 'placementOrder', 'ruledOut', 'autoMarks',
      'userMarks', 'conflicts', 'stars', 'status', 'undoDepth', 'redoDepth']) {
      assert.deepEqual(after[field], ab[field], key + ' ' + field);
    }
  }
  await press('Shift+z');
  assert.equal((await state()).score, 19);
  await place(c);
  await place(d);
  await waitForCard();
  assert.equal((await state()).stars, 2);
  await press('z');
  assert.equal((await state()).status, 'playing');
  assert.ok((await call('redo')).accepted);
  await waitForCard();
  assert.equal((await state()).score, 20);
  await button('replay');

  // PH-03. Use the exported hit area with real pointer events.
  const plaque = (await call('getControlRects')).levels;
  assert.ok(plaque.h >= 50 && plaque.radius >= 25);
  for (const dy of [-24, 24]) {
    await tap({ x: plaque.x, y: plaque.y + dy });
    assert.equal((await state()).modal, 'levels');
    await button('close');
  }

  // PH-02. Both actual taps on each empty board and each nonterminal prefix.
  // Include the Lv 1 and Lv 6 banners. Use every cell, including occupied ones.
  let empty = 0, midgame = 0, cellChecks = 0;
  await call('replayTutorial');
  for (const [index, rows] of hintRoutes.entries()) {
    const lv = index + 1;
    await call('loadLevel', lv);
    const { size, optimalOrder } = await state();
    const controls = await call('getControlRects');
    if (lv === 1) assert.ok(controls.skip_onboarding);
    if (lv === 6) assert.ok(controls.dismiss_lv6);
    const cells = await page.evaluate(n => Array.from({ length: n * n }, (_, i) => {
      const { x, y, size } = window.__GAME_DEBUG__.getCellCenter(Math.floor(i / n), i % n);
      return { x, y, w: size, h: size };
    }), size);
    const last = cells.at(-1);
    const frameBottom = last.y + last.h / 2 + last.h * size * 0.038 / 0.924;
    const dockTop = controls.mode.y - controls.mode.radius * 1.13;
    assert.equal(rows.length, size);
    for (let step = 0; step < size; step++) {
      const context = 'Lv ' + lv + ' after ' + step;
      if (step) {
        const next = optimalOrder.find(p => p.r === Number(rows[step - 1]));
        await place(next);
        assert.equal((await state()).placementOrder.length, step, context);
        midgame++;
      } else empty++;
      assert.equal(await call('getHintBadgeRect'), null);
      let firstHint, firstBox;
      for (const stage of [1, 2]) {
        await tap(controls.hint);
        const { hint } = await state();
        const box = await call('getHintBadgeRect');
        assert.ok(box && hint.stage === stage, context);
        assert.ok(box.x >= box.w / 2 && box.x + box.w / 2 <= viewport.width, context);
        assert.ok(box.y - box.h / 2 > frameBottom && box.y + box.h / 2 < dockTop, context);
        for (const b of Object.values(controls)) assert.ok(separate(box, b), context);
        for (const cell of cells) {
          assert.ok(separate(box, cell), context);
          cellChecks++;
        }
        if (stage === 1) {
          assert.ok(!hint.targetCell);
          firstHint = hint;
          firstBox = box;
        } else {
          assert.deepEqual(hint, { ...firstHint, targetCell: hint.targetCell, stage }, context);
          assert.deepEqual(box, firstBox);
          for (const group of [hint.highlightCells, optimalOrder]) {
            assert.ok(group.some(p => same(p, hint.targetCell)), context);
          }
          if (lv === 5 && step === 3) {
            assert.deepEqual(hint.targetCell, { r: 5, c: 3 });
            await button('help');
            assert.equal(await call('getHintBadgeRect'), null);
            await button('rules_play');
            assert.deepEqual(await call('getHintBadgeRect'), box);
          }
        }
      }
    }
  }
  assert.deepEqual([empty, midgame], [20, 118]);
  await call('loadLevel', 20);

  // PH-05. Record real API calls as well as the haptics telemetry.
  const origin = await center({ r: 0, c: 0 });
  const undo = (await call('getControlRects')).undo;
  const count = () => page.evaluate(() => window.pulses.length);
  await page.waitForTimeout(80);
  const before = await count();
  for (let i = 0; i < 24; i++) await tap(origin);
  const mid = await count();
  await page.waitForTimeout(80);
  for (let i = 0; i < 24; i++) await tap(undo);
  const end = await count();
  assert.equal((await state()).undoDepth, 0);
  assert.ok(mid > before && end > mid && mid - before < 24 && end - mid < 24);
  const log = await call('getHapticsLog');
  assert.deepEqual(log.map(e => e.pattern), await page.evaluate(() => window.pulses.slice(-150)));
  const gaps = [];
  for (let i = 1; i < log.length; i++) {
    if (['tap', 'mark', 'hit', 'charge'].includes(log[i].kind)) {
      gaps.push(log[i].timeMs - log[i - 1].timeMs);
    }
  }
  assert.ok(gaps.length && Math.min(...gaps) >= 65);
  const burst = () => page.evaluate(() => {
    const game = window.__GAME_DEBUG__;
    game.loadLevel(1);
    game.placePig(0, 1);
    game.placePig(1, 3);
    game.placePig(0, 0);
    game.undo();
    game.placePig(2, 0);
    game.placePig(3, 2);
  });
  await burst();
  assert.deepEqual((await call('getHapticsLog')).slice(-3).map(e => e.kind), ['combo', 'fail', 'win']);
  const active = await count();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await burst();
  assert.equal(await count(), active);
  assert.ok((await state()).muted);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));

  // The last double is visible before the win controls can be clicked.
  await call('loadLevel', 20);
  const order = (await state()).optimalOrder;
  for (const p of order.slice(0, -1)) await place(p);
  assert.equal((await state()).score, 320);
  await page.evaluate(() => {
    document.addEventListener('pointerup', () => { window.wonAt = performance.now(); }, { once: true });
  });
  await place(order.at(-1));
  const win = await state();
  assert.deepEqual([win.status, win.modal, win.harvest, win.lastEvent.isPinwheel], ['won', 'none', 640, true]);
  await waitForCard();
  const delay = await page.evaluate(() => performance.now() - window.wonAt);
  assert.ok(delay >= 345 && delay < 700, 'Card delay ' + delay);
  for (const cancel of [() => button('restart'), () => call('resetLevel'), () => call('loadLevel', 2)]) {
    await burst();
    await cancel();
    await page.waitForTimeout(450);
    const s = await state();
    assert.deepEqual([s.modal, s.status, s.score], ['none', 'playing', 0]);
  }

  // PH-06. Hit the four edges using actual pointer events. Reload to bring
  // back the once-per-session gold sign for each independent dismissal.
  const coachSizes = {};
  for (const id of ['skip_onboarding', 'dismiss_lv6']) {
    for (const [dx, dy] of [[-24, 0], [24, 0], [0, -24], [0, 24]]) {
      if (id === 'skip_onboarding') await call('replayTutorial');
      else {
        await page.reload();
        await call('loadLevel', 6);
      }
      const before = await state();
      const controls = await call('getControlRects');
      const box = controls[id];
      assert.ok(box.h >= 48 && box.w >= (id === 'skip_onboarding' ? 72 : 48));
      coachSizes[id] = [box.w, box.h];
      const top = await center({ r: 0, c: 0 });
      assert.ok(box.y + box.h / 2 < top.y - top.size / 2);
      for (const [key, other] of Object.entries(controls)) {
        if (id !== key) assert.ok(separate(box, other), id + ' overlaps ' + key);
      }
      await tap({ x: box.x + dx, y: box.y + dy });
      assert.ok(!(await call('getControlRects'))[id], id + ' missed ' + [dx, dy]);
      const after = await state();
      for (const field of ['modal', 'level', 'moves', 'pigs', 'userMarks', 'lastEvent', 'userMuted', 'hapticsEnabled']) {
        assert.deepEqual(after[field], before[field], id + ' leaked ' + field);
      }
      if (id === 'skip_onboarding') assert.ok(after.onboarding.skipped);
    }
  }

  // PH-07. Enter during the winning burst, keep the overlay up longer
  // than the entire delay, then close it without touching the board.
  async function interruptWin(overlay, waitMs) {
    await call('loadLevel', 1);
    for (const p of [a, d, b]) await place(p);
    const open = (await call('getControlRects'))[overlay];
    await page.evaluate(() => {
      document.addEventListener('pointerup', () => { window.wonAt = performance.now(); }, { once: true });
    });
    await place(c);
    if (waitMs) await page.waitForTimeout(waitMs);
    await tap(open);
    const entered = await page.evaluate(() => performance.now() - window.wonAt);
    assert.ok(entered < 350, 'Missed win beat at ' + entered);
    const modal = overlay === 'levels' ? 'levels' : 'rules';
    assert.equal((await state()).modal, modal);
    await page.waitForTimeout(480);
    assert.equal((await state()).modal, modal);
    return Math.round(entered);
  }
  const resumed = [];
  for (const [overlay, waitMs, close] of [
    ['levels', 0, 'close'], ['levels', 130, 'close'], ['levels', 120, 'Escape'], ['levels', 200, 'close'],
    ['help', 0, 'rules_close'], ['help', 120, 'Escape'], ['help', 140, 'rules_play'],
  ]) {
    const entered = await interruptWin(overlay, waitMs);
    if (close === 'Escape') await press('Escape');
    else await button(close);
    const start = await page.evaluate(() => performance.now());
    await waitForCard();
    const elapsed = await page.evaluate(t => performance.now() - t, start);
    const s = await state();
    assert.deepEqual([s.level, s.status, s.score, s.stars, s.savedStars[1]], [1, 'won', 24, 3, 3]);
    assert.ok(elapsed < 500, 'Card did not resume in time: ' + elapsed);
    resumed.push([overlay, close, entered, Math.round(elapsed)]);
  }
  for (const action of ['level-2', 'daily', 'restart', 'undo']) {
    await interruptWin('levels', 0);
    if (action === 'restart') await press('r');
    else if (action === 'undo') {
      await press('Escape');
      await press('z');
    } else await button(action);
    await page.waitForTimeout(480);
    const s = await state();
    assert.deepEqual([s.modal, s.status, s.level, s.moves],
      ['none', 'playing', action === 'daily' ? 0 : action === 'level-2' ? 2 : 1, action === 'undo' ? 3 : 0]);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log({ viewport, passed: 'PH-01..PH-07', empty, midgame, cellChecks, coachSizes, resumed, plaqueHeight: plaque.h,
    tapPulses: mid - before, undoPulses: end - mid,
    minGapMs: Math.min(...gaps).toFixed(1), winDelayMs: Math.round(delay) });
}

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const mobile of [false, true]) await regress(browser, server.resolvedUrls.local[0], mobile);
} finally {
  await browser.close();
  await server.close();
}
