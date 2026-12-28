// From the game directory, after sourcing ../../scripts/env.sh and building dist:
// node scripts/regress_round1.mjs (cumulative Round 1 + Round 2 checks)
// Inputs go through Chromium. The bridge only selects starting levels and reads results.
// See the PNGs for the custom vector lettering, toy silhouettes and legibility checks.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { checkEdges, checkProgress, checkSlotWait, checkSlideSpacing } from './round2_cases.mjs';

const { chromium } = createRequire('/NAS2020/Workspaces/DMGroup/chiangel/GameSwarm/qa/package.json')('playwright');
const args = ['--no-sandbox', '--disable-setuid-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const dir = 'qa_report/fix_r2';
const saveKey = 'juicy-critter-jam:completed';
const report = { args, sha256: {}, errors: [], images: [] };
const server = createServer((req, res) => {
  const path = req.url === '/' ? '/index.html' : req.url;
  if (!/^\/(index\.html|assets\/[\w.-]+\.js)$/.test(path)) return res.writeHead(404).end();
  const bytes = readFileSync('dist' + path);
  report.sha256[path] = createHash('sha256').update(bytes).digest('hex');
  res.setHeader('content-type', path.endsWith('js') ? 'application/javascript' : 'text/html');
  res.end(bytes);
});

async function run(browser, mobile, campaign) {
  const mode = campaign ?? (mobile ? 'mobile' : 'desktop');
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 };
  const results = report[mode] = { viewport };
  const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile });
  page.setDefaultTimeout(8000);
  const cdp = await page.context().newCDPSession(page);
  page.on('pageerror', err => report.errors.push(String(err)));
  page.on('console', msg => { if (msg.type() === 'error') report.errors.push(msg.text()); });
  page.on('requestfailed', req => report.errors.push(req.url()));
  page.on('response', res => { if (res.status() >= 400) report.errors.push(res.url()); });
  await page.addInitScript(() => {
    window.buzz = [];
    window.inputs = [];
    const native = navigator.vibrate.bind(navigator);
    navigator.vibrate = pattern => {
      window.buzz.push({ timeMs: performance.now(), pattern });
      return native(pattern);
    };
    for (const event of ['pointerdown', 'pointerup', 'pointercancel']) {
      addEventListener(event, e => {
        if (e.isTrusted) window.inputs.push({ event, pointer: e.pointerId, x: e.clientX, y: e.clientY, timeMs: performance.now() });
      }, true);
    }
  });
  await page.goto('http://127.0.0.1:' + server.address().port);
  await page.waitForFunction(() => !!window.__GAME_DEBUG__);
  const load = level => page.evaluate(n => window.__GAME_DEBUG__.loadLevel(n), level);
  const state = () => page.evaluate(() => window.__GAME_DEBUG__.getState());
  const controls = () => page.evaluate(() => window.__GAME_DEBUG__.getControls());
  const metrics = () => page.evaluate(() => window.__GAME_DEBUG__.getTelemetry());
  const now = () => page.evaluate(() => performance.now());
  const since = start => page.evaluate(t => {
    const recent = e => e.timeMs >= t;
    const d = window.__GAME_DEBUG__;
    return { audio: d.getAudioLog().filter(recent), haptic: d.getHapticsLog().filter(recent),
      buzz: window.buzz.filter(recent), inputs: window.inputs.filter(recent) };
  }, start);
  const shot = async (name, frame) => {
    const file = mode + '_' + name + '.png';
    if (frame) writeFileSync(dir + '/' + file, Buffer.from(frame.split(',')[1], 'base64'));
    else await page.screenshot({ path: dir + '/' + file });
    report.images.push(file);
  };
  const target = async id => {
    const result = await page.evaluate(key => {
      const d = window.__GAME_DEBUG__;
      return [...d.getControls(), ...d.getInteractiveTargets()].find(t => t.id === key);
    }, id.length === 1 ? 'tap_block:' + id : id);
    assert(result, 'Missing target ' + id);
    return result;
  };
  const click = ({ x, y }) => mobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  const tap = async id => click(await target(id));
  const touch = (type, point) => cdp.send('Input.dispatchTouchEvent', { type,
    touchPoints: point ? [{ x: point.x, y: point.y, id: 1 }] : [] });
  const settle = () => page.waitForFunction(() => window.__GAME_DEBUG__.getState().cannons.every(c => !c || c.state === 'waiting'));
  const drain = async id => {
    const before = await state();
    await tap(id);
    const after = await state();
    assert.equal(after.moves, before.moves + 1, 'Lv ' + after.level + ' tap ' + id);
    assert(!after.blocks.some(b => b.id === id), 'Did not drain ' + id);
    await settle();
  };
  const route = async ids => { for (const id of ids) await drain(id); };
  const waitButton = id => page.waitForFunction(key => window.__GAME_DEBUG__.getControls().some(b => b.id === key), id);
  const won = async () => {
    const { status, moves, score, starsEarned, efficiencyBonus, hintsUsed, maxCombo, remainingVoxels } = await state();
    assert.equal(status, 'won');
    assert.equal(remainingVoxels, 0);
    return { moves, score, starsEarned, efficiencyBonus, hintsUsed, maxCombo };
  };
  const silentTool = async id => {
    const start = await now();
    await tap(id);
    const { audio, haptic, buzz } = await since(start);
    assert(!audio.some(a => a.sound === 'tool_use') && !haptic.some(h => h.event === 'tap') && !buzz.length, id);
  };

  // Each campaign starts in a separate empty Chromium context. No save injection.
  const driver = { page, cdp, mobile, viewport, state, target, tap, click, touch, shot, waitButton, load, metrics, route, since, now };
  if (campaign) {
    results['P1-09'] = await checkProgress(driver, campaign, saveKey);
    await page.close();
    return;
  }
  results.edges = await checkEdges(driver);
  results['P2-03'] = await checkSlotWait(driver);
  if (!mobile) results.slideSpacing = await checkSlideSpacing(driver);
  console.log(mode, 'edges, slot wait, slide spacing', results.edges.map(e => e.moves), results['P2-03'], results.slideSpacing);

  // Sample real central pixel detail before and after thaw. Use an exposed rectangular
  // neighbor to locate ice because frozen blocks intentionally have no action target.
  const patches = positions => page.evaluate(points => {
    const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
    const scale = canvas.width / canvas.getBoundingClientRect().width;
    return points.map(({ x, y, cell }) => {
      const d = Math.round(cell * 0.45 * scale);
      const { data } = ctx.getImageData(Math.round(x * scale - d / 2), Math.round(y * scale - d / 2), d, d);
      const luma = [];
      for (let i = 0; i < data.length; i += 4) luma.push(data[i] * .299 + data[i + 1] * .587 + data[i + 2] * .114);
      const mean = luma.reduce((sum, v) => sum + v) / luma.length;
      return luma.map(v => v - mean);
    });
  }, positions);
  const ice = async level => {
    await load(level);
    const { blocks } = await state();
    const ref = await target(level === 5 ? '1' : '4');
    const base = blocks.find(b => 'tap_block:' + b.id === ref.id);
    const cell = ref.radius / .42;
    const frozen = blocks.filter(b => b.iceCount).map(b => ({
      id: b.id, color: b.color, cell, x: ref.x + (b.c - base.c) * cell,
      y: ref.y + (b.r - base.r - .5) * cell,
    }));
    await shot('ice' + level);
    const before = await patches(frozen);
    const start = await now();
    await click(frozen[0]);
    assert.equal((await state()).moves, 0);
    const { audio, haptic } = await since(start);
    assert(audio.some(a => a.sound === 'ice_blocked' && a.gain > 0));
    assert(haptic.some(h => h.event === 'warn'));
    if (mobile && level === 5) await shot('frost_feedback');
    await page.waitForTimeout(900);
    const compare = async ids => {
      await page.waitForTimeout(650);
      const thawed = await state();
      const after = await patches(frozen);
      const dot = (a, b) => a.reduce((sum, v, j) => sum + v * b[j], 0);
      for (const [i, b] of frozen.entries()) {
        if (!ids.includes(b.id)) continue;
        assert.equal(thawed.blocks.find(p => p.id === b.id)?.iceCount, 0);
        const a = before[i], t = after[i];
        const corr = dot(a, t) / Math.sqrt(dot(a, a) * dot(t, t));
        const contrast = Math.sqrt(dot(a, a) / dot(t, t));
        const detail = { level, color: b.color, correlation: +corr.toFixed(3), contrastRatio: +contrast.toFixed(3) };
        results['P1-01'].push(detail);
        assert(corr > .55 && contrast > .3, 'Low visible fruit detail ' + JSON.stringify(detail));
      }
    };
    if (level === 5) {
      await tap('tool:melt');
      await compare('2');
      return;
    }
    const salvo = await now();
    await drain('4');
    const first = await since(salvo);
    const melts = first.audio.filter(a => a.sound === 'ice_melt');
    const unlock = first.audio.filter(a => a.sound === 'gate_unlock');
    assert.deepEqual(melts.map(a => a.count), [4]);
    assert.deepEqual(unlock.map(a => a.delaySec), [.08]);
    assert(!first.audio.some(a => a.sound === 'key_unlock'));
    assert.equal(first.haptic.filter(h => h.event === 'ice_melt').length, 1);
    assert.equal(first.haptic.filter(h => !h.throttled && h.event === 'unlock').length, 1);
    const keyBeat = first.buzz.filter(b => b.timeMs < unlock[0].timeMs + 65);
    assert.deepEqual(keyBeat.map(b => b.pattern), [[16, 20, 24]]);
    results['P2-01'] = { melt: melts[0], unlock: unlock[0], keyBeat };
    await drain('5');
    await compare('378');
    await drain('7');
    await compare('1');
    if (!mobile) {
      await route('0b');
      await tap('a');
      await page.waitForFunction(() => window.__GAME_DEBUG__.getState().combo >= 15);
      await shot('volley18');
      await settle();
      await route('936182c');
      const victory = await won();
      const { audio, haptic } = await since(salvo);
      const shots = audio.filter(a => a.sound === 'cannon_shot');
      assert.equal(shots.length, 58);
      assert.equal(victory.maxCombo, 58);
      assert(audio.every(a => a.gain <= .72));
      assert(shots.every((a, i) => a.combo === i + 1 && a.freqHz <= 2350 &&
        a.timbre === (i < 10 ? 'marimba' : i < 20 ? 'bell' : 'chime')));
      assert(shots.slice(1, 10).every((a, i) => a.freqHz > shots[i].freqHz));
      assert(shots.filter(a => a.combo > 20 || (a.combo >= 11 && a.combo % 4 === 0))
        .every(a => a.accentHz > 0 && a.accentHz <= 2350));
      assert(haptic.some(h => h.event === 'win' && !h.throttled));
      assert(haptic.findLast(h => h.event === 'combo')?.throttled);
      results['P1-07'] = { victory, maxGain: Math.max(...audio.map(a => a.gain)),
        shots: [1, 10, 11, 12, 20, 21, 22, 58].map(n => shots[n - 1]) };
    }
  };

  results['P2-02'] = await page.title();
  assert.equal(results['P2-02'], 'Juicy Critter Jam');
  results['P1-01'] = [];
  await ice(5);
  await ice(18);
  console.log(mode, 'fruit & sound', results['P1-01']);

  // Reproduce the exact 36 px hold. Test real touchCancel and a return followed by release.
  if (mobile) {
    await load(1);
    const initialDrags = await metrics();
    const drag = results['P1-12'] = {};
    for (const kind of ['short', 'cancel', 'back', 'drain']) {
      const p = await target('0');
      const dx = kind === 'short' ? 16 : 0;
      const dy = dx ? 0 : kind === 'drain' ? -98 : -36;
      await touch('touchStart', p);
      await touch('touchMove', { x: p.x + dx, y: p.y + dy });
      await page.waitForTimeout(190);
      assert.equal((await state()).moves, 0);
      if (kind === 'cancel') await shot('drag36_held');
      if (kind === 'back') await touch('touchMove', p);
      await touch(kind === 'cancel' ? 'touchCancel' : 'touchEnd');
      await page.waitForTimeout(250);
      drag[kind] = (await state()).moves;
      assert.equal(drag[kind], kind === 'drain' ? 1 : 0);
    }
    assert(!(await state()).blocks.some(b => b.id === '0'));
    const { dragMissteps, dragSuccesses } = await metrics();
    assert(dragMissteps - initialDrags.dragMissteps >= 2 && dragSuccesses - initialDrags.dragSuccesses === 1);
    Object.assign(drag, { dragMissteps, dragSuccesses });
    await load(1);
    await silentTool('tool:undo');
    await silentTool('tool:melt');
    await load(15);
    await route('578');
    await shot('warning15');
    await drain('9');
    await shot('lost15');
    assert.equal((await state()).status, 'lost');
    await tap('tool:undo');
    assert.equal((await state()).moves, 3);
    await load(18);
    await tap('tool:hint');
    const { hintMove } = await state();
    assert.equal(hintMove?.blockId, '4');
    for (let i = 0; i < 2; i++) {
      await tap('tool:hint');
      const s = await state();
      assert.deepEqual(s.hintMove, hintMove);
      assert.equal(s.tools.hint, 1);
      assert.equal(s.hintsUsed, 1);
    }
    await shot('hint18');
    const melt = await target('tool:melt');
    await touch('touchStart', melt);
    await page.waitForTimeout(150);
    await shot('melt_target');
    await touch('touchMove', { x: melt.x, y: melt.y - melt.radius * 2 });
    await touch('touchEnd');
    const original = await state();
    assert.equal(original.tools.melt, 1);
    assert(original.gates.some(g => g.locked));
    await tap('tool:melt');
    const changed = await state();
    assert(!changed.gates.some(g => g.locked));
    assert.equal(changed.tools.melt, 0);
    assert.equal(changed.meltsUsed, 1);
    await silentTool('tool:melt');
    await tap('tool:undo');
    const restored = await state();
    assert.deepEqual(restored.gates, original.gates);
    assert.deepEqual(restored.blocks, original.blocks);
    assert.deepEqual(restored.tools, { undo: 2, melt: 1, hint: 1 });
    assert.equal(restored.undosUsed, 1);
    assert.deepEqual(restored.hintMove, hintMove);
    await tap('tool:hint');
    assert.equal((await state()).tools.hint, 1);
    results['P1-04'] = { canceled: original.tools, melted: changed.tools, afterUndo: restored.tools };
    await drain('4');
    await tap('tool:hint');
    assert.equal((await state()).tools.hint, 0);
    await silentTool('tool:hint');
    results['P1-03'] = { hintMove, chargesAfterThreeTaps: original.tools.hint, afterBoardChangeAndHint: 0 };
    console.log(mode, 'tools & gestures', results['P1-04'], drag);

    // Exercise legacy save migration, then verify that a weaker replay never replaces a record.
    await page.evaluate(key => localStorage.setItem(key, '[2]'), saveKey);
    await page.reload();
    await page.waitForFunction(() => !!window.__GAME_DEBUG__);
    await route('012');
    const clean = await won();
    assert.equal(clean.starsEarned, 3);
    const ended = (await since(0)).audio.findLast(a => a.sound === 'win').timeMs;
    await waitButton('ui:skip');
    await shot('toy_reveal');
    await waitButton('ui:next');
    const revealMs = Math.round((await now()) - ended);
    assert(revealMs >= 600 && revealMs < 1500, 'Reveal duration ' + revealMs);
    await shot('clean_win');
    await tap('ui:retry');
    const nudge = async direction => {
      const piece = await target('2');
      await touch('touchStart', piece);
      await touch('touchMove', { x: piece.x + direction * piece.radius / .42, y: piece.y });
      await touch('touchEnd');
      await page.waitForTimeout(230);
    };
    await nudge(1);
    assert.equal((await state()).moves, 1);
    await tap('tool:hint');
    await drain('0');
    const peak = (await state()).combo;
    assert(peak > 0);
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().combo === 0);
    assert.equal((await state()).maxCombo, peak);
    await route('12');
    const messy = await won();
    assert.equal(messy.starsEarned, 2);
    assert(messy.score < clean.score && messy.efficiencyBonus < clean.efficiencyBonus && messy.maxCombo < clean.maxCombo);
    await waitButton('ui:skip');
    const skip = await now();
    await click({ x: 23, y: 250 });
    await waitButton('ui:next');
    const skipMs = Math.round((await now()) - skip);
    assert(skipMs < 500);
    await shot('extra_win');
    await tap('ui:retry');
    for (let i = 0; i < 5; i++) {
      if (i < 2) await tap('tool:hint');
      await nudge(i % 2 ? -1 : 1);
    }
    await route('012');
    const casual = await won();
    assert.equal(casual.starsEarned, 1);
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), saveKey);
    assert.deepEqual(saved[1], { stars: 3, bestScore: clean.score, bestMoves: clean.moves });
    assert.deepEqual(saved[2], { stars: 1, bestScore: 0 });
    results['P1-08'] = { clean, messy, casual, saved };
    results['P1-11'] = { revealMs, skipMs };

    await load(20);
    await drain('5');
    await tap('tool:hint');
    const setup = (await state()).hintMove;
    assert.deepEqual(setup, { gateId: '', blockId: '4', targetR: 2, targetC: 3 });
    results['P1-03'].setup = setup;
    await shot('setup20');
    const from = await target('4');
    await touch('touchStart', from);
    await touch('touchMove', { x: from.x - from.radius / .42, y: from.y });
    await touch('touchEnd');
    assert.equal((await state()).blocks.find(b => b.id === '4')?.c, 3);
    await route('7d3648ba10c92');
    const finale = await won();
    await waitButton('ui:levels');
    const buttons = await controls();
    assert.match((await target('ui:levels')).label, /level select/i);
    assert.match((await target('ui:next')).label, /play again/i);
    assert(!buttons.some(b => /next level/i.test(b.label)));
    await shot('finale20');
    await tap('ui:levels');
    assert.equal((await controls()).filter(b => b.id.startsWith('level:')).length, 20);
    await shot('levels');
    await tap('ui:close');
    await tap('ui:next');
    assert.equal((await state()).level, 1);
    results['P1-09'] = { finale, buttons, afterPlayAgain: 1 };
    await page.addInitScript(() => {
      for (const method of ['getItem', 'setItem']) {
        Storage.prototype[method] = () => { throw new DOMException('Storage disabled', 'SecurityError'); };
      }
    });
    await page.reload();
    await page.waitForFunction(() => !!window.__GAME_DEBUG__);
    await route('012');
    assert.deepEqual(await won(), clean);
    results['P1-08'].storageDisabled = 'won';
    console.log(mode, 'mastery & finale', results['P1-08'], results['P1-11']);
  } else {
    for (const n of [1, 12, 13]) {
      await load(n);
      await shot('toy' + n);
    }
    const outside = [];
    for (const [x, y] of [[-50, -50], [1500, 900]]) {
      await load(15);
      const p = await target('2');
      await page.mouse.move(p.x, p.y);
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 4 });
      await page.mouse.up();
      assert.equal((await state()).moves, 0);
      await drain('5');
      outside.push({ x, y, moves: 0, recoveryMoves: (await state()).moves });
    }
    await load(1);
    const p = await target('0');
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x, p.y - 80);
    await page.evaluate(() => document.querySelector('canvas').releasePointerCapture(inputs.at(-1).pointer));
    await page.mouse.move(p.x, p.y - 81);
    await page.mouse.up();
    const lostCaptureMoves = (await state()).moves;
    assert.equal(lostCaptureMoves, 0);
    results['P1-12'] = { outside, lostCaptureMoves };
    await load(15);
    const jamStart = await now();
    await route('578');
    const warning = await state();
    assert.equal(warning.status, 'playing');
    assert.equal(warning.cannons.filter(c => c?.state === 'waiting').length, 3);
    await shot('warning15');
    await drain('9');
    const loss = await state();
    assert.equal(loss.status, 'lost');
    assert(loss.canUndo && loss.moves === 4 && loss.score === 0);
    const { haptic } = await since(jamStart);
    const alerts = haptic.filter(h => h.event === 'warn' || h.event === 'fail');
    assert.deepEqual(alerts.map(h => [h.event, h.pattern, h.throttled]), [
      ['warn', [14, 35, 14], false], ['fail', [40, 30, 40], false],
    ]);
    await shot('lost15');
    await tap('tool:undo');
    assert.equal((await state()).moves, 3);
    await drain('9');
    const retry = await now();
    await tap('ui:retry');
    assert.equal((await state()).moves, 0);
    const retryMs = Math.round((await now()) - retry);
    assert(retryMs < 500);
    results['P1-02'] = { jammed: loss.cannons.map(c => c.color), exposed: loss.exposedColorCounts, alerts, retryMs };

    // Queue trusted CDP clicks without a round trip per event, as in the original pressure test.
    const blocks = await Promise.all([...'2306'].map(target));
    await page.waitForTimeout(180);
    const t = await now();
    await Promise.all(Array.from({ length: 40 }, (_, i) => {
      const { x, y } = blocks[Math.floor(i / 2) % 4];
      return cdp.send('Input.dispatchMouseEvent', {
        type: i % 2 ? 'mouseReleased' : 'mousePressed', button: 'left', clickCount: 1, x, y,
      });
    }));
    const burst = await since(t);
    const durationMs = +(burst.inputs.at(-1).timeMs - burst.inputs[0].timeMs).toFixed(2);
    const throttled = burst.haptic.filter(h => h.throttled).length;
    assert.equal(burst.inputs.length, 40);
    assert(durationMs <= 300, 'Burst exceeded 300ms: ' + durationMs);
    assert(burst.buzz.length >= 1 && burst.buzz.length <= 6 && throttled > 0);
    assert(burst.buzz.slice(1).every((b, i) => b.timeMs - burst.buzz[i].timeMs >= 69));
    results['P1-05'] = { clicks: 20, durationMs, moves: (await state()).moves, throttled, actual: burst.buzz };
    results['P1-06'] = {};
    for (const mode of ['blur', 'hidden']) {
      await load(1);
      await tap('0');
      const before = await now();
      const start = await page.evaluate(mode => {
        if (mode === 'blur') window.dispatchEvent(new Event('blur'));
        else {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          document.dispatchEvent(new Event('visibilitychange'));
          window.dispatchEvent(new Event('focus'));
        }
        return performance.now();
      }, mode);
      await tap('1');
      await page.waitForTimeout(540);
      const suspended = await since(before);
      assert.deepEqual(suspended.buzz.map(b => b.pattern), [0], 'Only a single stop allowed');
      const background = await since(start);
      assert(background.audio.length && background.audio.every(a => a.muted && !a.gain));
      assert(background.haptic.length && background.haptic.every(h => h.throttled && h.suspended));
      await page.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('focus'));
      });
      const resume = await now();
      await tap('2');
      assert(!(await metrics()).muted && (await metrics()).hapticsEnabled);
      assert((await since(resume)).buzz.some(b => b.pattern !== 0));
      results['P1-06'][mode] = { stop: 1, nonzeroCalls: 0, suppressed: background.haptic.length, resumed: true };
    }
    await load(1);
    await tap('ui:haptics');
    await page.evaluate(() => { for (const type of ['blur', 'focus']) window.dispatchEvent(new Event(type)); });
    assert.equal((await metrics()).hapticsEnabled, false);
    const off = await now();
    await drain('0');
    assert.equal((await since(off)).buzz.length, 0);
    await tap('ui:haptics');
    assert.equal((await metrics()).hapticsEnabled, true);
    console.log(mode, 'jam, burst & suspension', results['P1-05'], results['P1-06']);
  }
  await page.close();
}

mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args, headless: true });
try {
  report.browser = browser.version();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  await run(browser, false);
  await run(browser, true);
  await run(browser, true, 'jump');
  await run(browser, false, 'partial');
  await run(browser, false, 'campaign');
  assert.deepEqual(report.errors, []);
  report.passed = true;
  writeFileSync(dir + '/regression.json', JSON.stringify(report, null, 2) + '\n');
  console.log('PASS. Inspect the PNGs for visual checks. Run perf_round1.mjs separately for P1-10.');
} finally {
  await browser.close();
  server.close();
}
