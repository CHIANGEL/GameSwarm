// Browser cases for the three Round 2 findings. The cumulative harness owns
// the HTTP server, fresh browser profiles, trusted input and error collection.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

async function drag({ page, cdp, touch, mobile }, from, to, mode, onHold) {
  if (mobile) {
    await touch('touchStart', from);
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', { x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 });
    }
  } else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
  }
  if (onHold) await onHold();
  if (mode === 'back') {
    if (mobile) await touch('touchMove', from);
    else await page.mouse.move(from.x, from.y);
  }
  if (mobile) await touch(mode === 'cancel' ? 'touchCancel' : 'touchEnd');
  else if (mode === 'releaseOnly') {
    // No matching pointermove. An in-bounds gate was ready immediately before release.
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: -50, button: 'left' });
  } else await page.mouse.up();
}

export async function checkEdges(driver) {
  const { page, viewport, mobile, load, state, target, metrics, shot, now, since } = driver;
  const edges = [];
  for (const mode of ['up', 'down', 'left', 'onePixel', 'upperLeft', 'lowerRight', 'back',
    mobile ? 'cancel' : 'releaseOnly', 'gate']) {
    const level = mode === 'left' ? 5 : 1;
    const id = mode === 'down' || mode === 'left' ? '1' : '0';
    await load(level);
    const before = await state(), stats = await metrics();
    const from = await target(id);
    const { x, y } = from;
    const to = ({
      up: { x, y: -50 }, down: { x, y: mobile ? 955 : 812 }, left: { x: -70, y },
      onePixel: { x, y: -1 }, upperLeft: { x: -50, y: -50 },
      lowerRight: { x: viewport.width + 135, y: viewport.height + 126 },
    })[mode] ?? { x, y: mobile ? 420 : 121 };
    const start = await now();
    await drag(driver, from, to, mode, async () => {
      await page.waitForTimeout(180);
      assert.equal((await state()).moves, 0);
      if (mode === 'up') await shot('outside_held');
    });
    const after = await state(), end = await metrics();
    const { inputs, audio } = await since(start);
    assert.deepEqual(inputs.map(i => i.event), ['pointerdown', mode === 'cancel' ? 'pointercancel' : 'pointerup']);
    const missteps = end.dragMissteps - stats.dragMissteps;
    assert.equal(end.dragAttempts - stats.dragAttempts, 1);
    assert.equal(missteps, mode === 'gate' ? 0 : 1);
    if (mode === 'gate') {
      assert.equal(after.moves, 1);
      assert.equal(after.cannons[0]?.id, 'cannon-0');
      assert(!after.blocks.some(b => b.id === id));
    } else {
      assert.equal(after.moves, 0);
      assert.equal(after.remainingVoxels, level === 1 ? 17 : 34);
      assert.deepEqual(after.blocks, before.blocks);
      assert.deepEqual(after.cannons, before.cannons);
      assert.deepEqual(after.tools, before.tools);
      assert(!after.canUndo);
      assert(!audio.some(a => ['slide', 'sand_pour', 'ice_melt'].includes(a.sound)));
    }
    edges.push({ mode, level, id, inputs, missteps, moves: after.moves, remaining: after.remainingVoxels,
      slots: after.cannons.filter(Boolean).length, ice: after.blocks.map(b => b.iceCount), ammo: after.blocks.map(b => b.ammo) });
  }
  return edges;
}

export async function checkSlotWait({ page, load, route, state, target, tap, click, since, now, shot }) {
  await load(18);
  await route('4570b');
  const nine = await target('9');
  await tap('a');
  await page.waitForTimeout(90);
  const start = await now();
  const attempts = [];
  for (const phase of ['charging', 'firing']) {
    // Snapshot the visible cue at the first firing frame after the charging tap.
    // Retrieve the PNG only after the second real pointer release.
    const sample = await page.waitForFunction(phase => {
      const s = window.__GAME_DEBUG__.getState();
      if (!s.cannons.some(c => c?.state === phase)) return false;
      const canvas = document.querySelector('canvas');
      const cue = canvas.ariaLabel === 'WAIT SLOT!';
      return { slots: s.cannons.map(c => c?.state), moves: s.moves, blocks: s.blocks,
        frame: phase === 'firing' && cue ? canvas.toDataURL() : null };
    }, phase);
    await click(nine);
    const s = await state();
    const before = await sample.jsonValue();
    await sample.dispose();
    assert(before.slots.every(Boolean));
    assert.equal(before.moves, 6);
    const { r, c } = s.blocks.find(b => b.id === '9');
    assert.deepEqual(s.blocks, before.blocks);
    assert.deepEqual([s.moves, r, c], [6, 5, 2]);
    if (phase === 'firing') {
      assert(before.frame, 'WAIT SLOT! not visible during volley');
      await shot('wait_slot', before.frame);
    }
    attempts.push({ phase, slots: before.slots, moves: s.moves, r, c });
  }
  const { haptic, audio } = await since(start);
  const warnings = haptic.filter(h => h.event === 'warn');
  assert.equal(warnings.length, 2);
  assert(warnings.some(h => !h.throttled));
  assert(!audio.some(a => a.sound === 'slide' || a.sound === 'sand_pour'));
  await page.waitForFunction(() => window.__GAME_DEBUG__.getState().cannons.includes(null));
  assert.notEqual(await page.locator('canvas').getAttribute('aria-label'), 'WAIT SLOT!');
  await page.waitForTimeout(Math.max(0, 850 - (await now() - start)));
  assert.equal((await state()).moves, 6);
  const retryMs = Math.round(await now() - start);
  await click(nine);
  const after = await state();
  assert.equal(after.moves, 7);
  assert(!after.blocks.some(b => b.id === '9'));
  assert(after.cannons.some(c => c?.id === 'cannon-9'));
  return { attempts, warnings, retryMs, moves: after.moves };
}

export async function checkSlideSpacing({ page, cdp, load, target, now, since, state }) {
  await load(15);
  const points = await Promise.all([...'2306'].map(target));
  await page.waitForTimeout(100);
  const start = await now();
  await Promise.all(Array.from({ length: 20 }, async (_, i) => {
    await delay(12.5 * i);
    const { x, y } = points[i % points.length];
    await Promise.all(['mousePressed', 'mouseReleased'].map(type =>
      cdp.send('Input.dispatchMouseEvent', { type, button: 'left', clickCount: 1, x, y })));
  }));
  const { inputs, audio } = await since(start);
  const times = audio.filter(a => a.sound === 'slide').map(a => a.timeMs);
  const gaps = times.slice(1).map((t, i) => +(t - times[i]).toFixed(2));
  const moves = (await state()).moves;
  assert.equal(inputs.length, 40);
  assert.equal(moves, 20);
  assert(times.length > 1 && times.length < moves && gaps.every(ms => ms >= 55));
  return { durationMs: +(inputs.at(-1).timeMs - inputs[0].timeMs).toFixed(2), moves, sounds: times.length, gaps };
}

export async function checkProgress(driver, campaign, saveKey) {
  const { page, state, target, tap, shot, waitButton } = driver;
  const proofs = JSON.parse(readFileSync('qa_report/solver_report.json', 'utf8')).levels;
  const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}'), saveKey);
  const label = () => page.locator('canvas').getAttribute('aria-label');
  const wins = [];
  assert.deepEqual(await saved(), {});
  const play = async level => {
    assert.equal((await state()).level, level);
    console.log(campaign, 'Lv', level);
    const { moves } = proofs[level - 1];
    for (const [i, action] of moves.entries()) {
      const [kind, id, row, col] = action.split(':');
      if (kind === 'slide') {
        if (campaign === 'partial') await tap('tool:hint');
        const block = (await state()).blocks.find(b => b.id === id);
        const p = await target(id), cell = p.radius / .42;
        await drag(driver, p, { x: p.x + (col - block.c) * cell, y: p.y + (row - block.r) * cell });
        await page.waitForTimeout(240);
      } else {
        await page.waitForFunction(() => {
          const s = window.__GAME_DEBUG__.getState();
          return s.status !== 'playing' || s.cannons.includes(null);
        });
        assert.equal((await state()).status, 'playing', 'Blocked at Lv' + level + ' ' + action);
        await tap(id);
      }
      const s = await state();
      assert.equal(s.moves, i + 1, 'Lv ' + level + ' ' + action);
      if (kind === 'drain') assert(!s.blocks.some(b => b.id === id));
      else assert(s.blocks.some(b => b.id === id && b.r === +row && b.c === +col));
    }
    await page.waitForFunction(() => window.__GAME_DEBUG__.getState().status !== 'playing');
    const s = await state();
    assert.equal(s.status, 'won');
    assert.equal(s.remainingVoxels, 0);
    assert.equal((await saved())[level].stars, s.starsEarned);
    wins.push({ level, moves: s.moves, stars: s.starsEarned, score: s.score });
    await waitButton('ui:next');
  };
  if (campaign === 'campaign') {
    for (let level = 1; level <= 20; level++) {
      await play(level);
      if (level < 20) await tap('ui:next');
    }
  } else {
    if (campaign === 'partial') {
      await play(1);
      await tap('ui:next');
    }
    await tap('ui:levels');
    await waitButton('level:20');
    await tap('level:20');
    await play(20);
  }
  const records = await saved();
  const count = { jump: 1, partial: 2, campaign: 20 }[campaign];
  assert.equal(wins.length, count);
  assert.equal(Object.keys(records).length, count);
  const stars = wins.reduce((sum, row) => sum + row.stars, 0);
  assert.equal(stars, campaign === 'partial' ? 5 : 3 * count);
  const title = count === 20 ? 'ALL 20 CLEAR!' : 'LEVEL 20 CLEAR!';
  const progress = count + '/20 LEVELS · ' + stars + '/60 ★';
  await waitButton('ui:levels');
  assert.equal(await label(), title + ' ' + progress);
  assert.equal((await target('ui:levels')).label, 'Level Select');
  assert.equal((await target('ui:next')).label, 'Play Again');
  await shot('finale');
  await tap('ui:levels');
  await waitButton('level:20');
  const select = 'SELECT LEVEL ' + count + '/20 · ' + stars + '/60 ★';
  await page.waitForFunction(text => document.querySelector('canvas').ariaLabel === text, select);
  await shot('levels');
  if (campaign === 'partial') await tap('ui:close');
  else {
    await tap('level:20');
    await play(20);
    assert.equal(await label(), title + ' ' + progress);
    assert.deepEqual(await saved(), records);
  }
  await tap('ui:next');
  assert.equal((await state()).level, 1);
  console.log(campaign, title, progress, 'Play Again → Lv1');
  return { wins: wins.slice(0, count), replay: wins[count], title, progress, select, afterPlayAgain: 1 };
}
