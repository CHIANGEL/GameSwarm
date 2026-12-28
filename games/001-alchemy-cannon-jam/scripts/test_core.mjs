import assert from 'node:assert/strict';
import { core } from './load_core.mjs';

const { LEVELS, GameSimulation, proveSolvable, computeHintMove, simulateMonteCarlo, meltTarget } = core;
const colors = ['red', 'green', 'blue', 'amber'];
const silhouettes = new Set();
let maxHintMs = 0;

function checkLevel(def) {
  const game = new GameSimulation(def.level);
  const occupied = new Set();
  const { rows, cols, blocks, gates, golemVoxels: voxels } = def;
  assert.equal(rows, def.level <= 3 ? 5 : 6);
  assert.equal(rows, cols);
  assert.equal(def.maxSlots, 4);
  assert.equal(new Set(blocks.map(b => b.id)).size, blocks.length);
  assert.equal(new Set(gates.map(g => g.color)).size, def.level < 3 ? 2 : def.level === 3 ? 3 : 4);
  assert.equal(blocks.some(b => b.iceCount), def.level >= 5);
  assert.equal(blocks.some(b => b.hasKey), def.level >= 11);
  assert.equal(blocks.some(b => b.axisLock), def.level >= 11);
  assert.equal(gates.some(g => g.locked), def.level >= 11);
  for (const block of blocks) {
    assert.ok(block.ammo >= 2 && block.ammo <= 8 && block.cells.length);
    for (const cell of block.cells) {
      const r = block.r + cell.dr, c = block.c + cell.dc;
      assert.ok(r >= 0 && r < rows && c >= 0 && c < cols);
      assert.ok(!occupied.has(r * cols + c));
      occupied.add(r * cols + c);
    }
    const options = game.getReachablePositions(block.id);
    if (block.iceCount) assert.equal(options.length, 0);
    if (block.axisLock === 'vertical') assert.ok(options.every(p => p.c === block.c));
    if (block.axisLock === 'horizontal') assert.ok(options.every(p => p.r === block.r));
  }
  const width = 1 + Math.max(...voxels.map(v => v.gx));
  const shape = voxels.filter(v => v.gz === 0).map(v => [v.gx, v.gy].join(',')).join('|');
  assert.ok(!silhouettes.has(shape), 'Repeated statue on Lv ' + def.level);
  silhouettes.add(shape);
  assert.equal(Math.max(...voxels.map(v => v.gz)), def.level >= 11 ? 2 : 1);
  assert.equal(new Set(voxels.map(v => [v.gx, v.gy, v.gz].join())).size, voxels.length);
  for (const part of ['head', 'torso', 'arm_l', 'arm_r', 'leg_l', 'leg_r']) {
    assert.ok(voxels.some(v => v.part === part));
  }
  for (const v of voxels) {
    assert.ok(voxels.some(w => w.gx === width - 1 - v.gx && w.gy === v.gy && w.gz === v.gz && w.color === v.color));
    if (v.gz) assert.ok(voxels.some(w => w.gx === v.gx && w.gy === v.gy && w.gz === v.gz - 1));
  }
}

function checkExposure(game) {
  const s = game.getState();
  const alive = s.golemVoxels.filter(v => v.alive);
  const exposed = alive.filter(v => !alive.some(w => w.gx === v.gx && w.gy === v.gy && w.gz === v.gz + 1));
  assert.deepEqual(game.getExposedVoxels(), exposed);
  assert.equal(s.remainingVoxels, alive.length);
  for (const color of colors) {
    const ammo = [...s.blocks, ...s.cannons].reduce((n, b) => n + (b?.color === color ? b.ammo : 0), 0);
    assert.equal(alive.filter(v => v.color === color).length, ammo);
    assert.equal(game.getExposedColors()[color], exposed.filter(v => v.color === color).length);
  }
}

function replay(def, moves, fps) {
  const game = new GameSimulation(def.level);
  const trace = [];
  for (const action of moves) {
    const [kind, id, gate] = action.split(':');
    if (kind === 'drain') {
      const { path } = game.findDrainPath(id, gate);
      const block = game.getState().blocks.find(b => b.id === id);
      assert.deepEqual(path[0], { r: block.r, c: block.c });
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        assert.equal(Math.abs(a.r - b.r) + Math.abs(a.c - b.c), 1);
      }
    }
    if (!fps) {
      const before = performance.now();
      const hint = computeHintMove(game.getState());
      maxHintMs = Math.max(maxHintMs, performance.now() - before);
      assert.ok(hint && game.canSlideTo(hint.blockId, hint.targetR, hint.targetC));
    }
    assert.ok(game.applyAction(action).accepted, action);
    if (!fps) game.flushAnimations();
    else for (let frame = 0; frame < 4 * fps; frame++) {
      game.tick(1 / fps);
      if (game.getState().cannons.every(c => !c || c.state === 'waiting')) break;
    }
    checkExposure(game);
    trace.push(...game.drainEvents());
    assert.deepEqual(game.drainEvents(), []);
  }
  const s = game.getState();
  assert.equal(s.status, 'won');
  assert.equal(s.remainingVoxels, 0);
  assert.equal(trace.filter(e => e.type === 'level_won').length, 1);
  assert.equal(trace.filter(e => e.type === 'cannon_fire').length, s.totalVoxels);
  assert.equal(trace.filter(e => e.type === 'voxel_shatter').length, s.totalVoxels);
  assert.equal(trace.filter(e => e.type === 'gate_unlock').length, def.gates.filter(g => g.locked).length);
  return trace;
}

for (const def of LEVELS) {
  checkLevel(def);
  const proof = proveSolvable(def);
  assert.ok(proof.solvable);
  const trace = replay(def, proof.moves, 0);
  for (const fps of [30, 60, 120]) assert.deepEqual(replay(def, proof.moves, fps), trace);
}
console.log('20 levels: geometry, symmetry, ammo, exposure, hints and identical events at 30/60/120 Hz passed.');
console.log('Slowest hint along the proofs: ' + maxHintMs.toFixed(2) + ' ms');

const sim = new GameSimulation();
const starting = JSON.stringify(sim.getState());
assert.equal(sim.getState().status, 'playing');
assert.equal(sim.getState().tutorialActive, true);
for (const bad of ['slide:0:0:4', 'slide:0:2:2', 'slide:0:1.5:1', 'drain:0:bottom', 'tap_block:z', 'tool:melt']) {
  assert.equal(sim.applyAction(bad).accepted, false, bad);
}
sim.tick(-2);
sim.tick(NaN);
assert.equal(JSON.stringify(sim.getState()), starting);
const first = sim.getState().blocks[0];
assert.equal(sim.findMatchingGateAt(first, 0, 0), null);
assert.equal(sim.findMatchingGateAt(first, 0, 1).id, 'top');
assert.ok(sim.applyAction('tool:hint').accepted);
assert.equal(sim.getState().hintMove.blockId, LEVELS[0].tutorialHint.blockId);
assert.ok(sim.applyAction('slide:0:0:1').accepted);
sim.tick(0.16);
assert.equal(sim.getState().cannons[0].chargeProgress, 0.5);
assert.equal(sim.getState().combo, 0);
sim.tick(0.16);
assert.equal(sim.getState().combo, 1);
sim.tick(0.084);
assert.equal(sim.getState().combo, 1);
sim.tick(0.001);
assert.equal(sim.getState().combo, 2);
sim.tick(3);
assert.equal(sim.getState().cannons[0], null);
assert.ok(sim.applyAction('tap_block:1').accepted);
sim.flushAnimations();
assert.ok(sim.applyAction('tool:undo').accepted);
assert.equal(sim.getState().moves, 1);
assert.ok(sim.applyAction('tool:undo').accepted);
assert.deepEqual(sim.getState().tools, { undo: 1, melt: 1, hint: 1 });
assert.equal(sim.getState().score, 0);
assert.equal(sim.getState().remainingVoxels, LEVELS[0].golemVoxels.length);
assert.ok(!sim.getState().canUndo);
assert.deepEqual(sim.drainEvents(), []);
sim.applyAction('ui:retry');
assert.equal(JSON.stringify(sim.getState()), starting);
sim.applyAction('ui:next');
assert.equal(sim.getState().level, 2);

sim.reset(3);
for (const id of ['0', '1', '2', '4']) assert.ok(sim.applyAction('tap_block:' + id).accepted);
assert.equal(sim.getState().cannons.filter(Boolean).length, 4);
assert.equal(sim.applyAction('drain:5:right').accepted, false);
assert.equal(sim.applyAction('tool:hint').accepted, false);
assert.equal(sim.getState().tools.hint, 2);
sim.flushAnimations();
assert.ok(sim.applyAction('tool:hint').accepted);

sim.reset(9);
assert.ok(!sim.applyAction('tap_block:2').accepted);
assert.ok(sim.applyAction('tool:melt').accepted);
assert.equal(sim.getState().blocks.find(b => b.id === '2').iceCount, 0);
sim.reset(11);
assert.ok(sim.applyAction('tool:melt').accepted);
assert.ok(sim.getState().gates.every(g => !g.locked));
assert.ok(sim.drainEvents().some(e => e.type === 'gate_unlock'));

// Two buried colors fill the rail before any outer shell is destroyed.
sim.reset(5);
for (const id of ['0', '1', '6']) assert.ok(sim.applyAction('tap_block:' + id).accepted);
sim.flushAnimations();
assert.equal(sim.drainEvents().filter(e => e.type === 'slot_jam_warn').length, 1);
assert.ok(sim.applyAction('tap_block:5').accepted);
sim.tick(0.31);
assert.equal(sim.getState().status, 'playing');
sim.tick(0.01);
assert.equal(sim.getState().status, 'lost');
assert.equal(sim.drainEvents().filter(e => e.type === 'level_lost').length, 1);
assert.ok(sim.applyAction('tool:undo').accepted);
assert.equal(sim.getState().status, 'playing');
assert.equal(sim.getState().cannons.filter(Boolean).length, 3);
assert.deepEqual(simulateMonteCarlo(LEVELS[19], 50), simulateMonteCarlo(LEVELS[19], 50));
console.log('Actions, charge and fire timing, undo, tools, jam detection and repeatability passed.');

function act(action) {
  assert.ok(sim.applyAction(action).accepted, action);
}

// Lv18 leaves three waiting critters. The sixth load starts the volley.
function fillRail() {
  sim.reset(18);
  for (const id of '4570b') {
    act('tap_block:' + id);
    sim.flushAnimations();
  }
  act('tap_block:a');
  sim.drainEvents();
}
fillRail();
for (const phase of ['charging', 'firing']) {
  const before = sim.getState();
  assert.ok(!before.cannons.includes(null) && before.cannons.some(c => c.state === phase));
  assert.ok(sim.findDrainPath('9'));
  assert.equal(sim.applyAction('tap_block:9').accepted, false);
  assert.deepEqual(sim.getState(), before);
  assert.deepEqual(sim.drainEvents(), []);
  sim.tick(0.4);
  sim.drainEvents();
}
act('tap_block:9');
assert.equal(sim.getState().moves, 7);
assert.ok(sim.drainEvents().some(e => e.type === 'sand_drain' && e.blockId === '9'));
fillRail();
act('slide:9:5:3');
assert.equal(sim.getState().blocks.find(b => b.id === '9').c, 3);
act('tool:undo');
assert.equal(sim.getState().moves, 6);
assert.equal(sim.findDrainPath('2'), null);
act('tap_block:2');
assert.ok(sim.drainEvents().some(e => e.type === 'block_moved' && e.blockId === '2'));
console.log('Full rail: blocked load taps preserve state, deliberate slides and blocked-route nudges still work.');

for (const def of LEVELS) {
  sim.reset(def.level);
  const before = sim.getState();
  assert.deepEqual(JSON.parse(JSON.stringify(before)), before);
  assert.equal(before.initialBlockCount, def.blocks.length);
  const gate = before.gates.find(g => g.locked);
  const ice = Math.max(...before.blocks.map(b => b.iceCount));
  if (!gate && !ice) {
    assert.equal(meltTarget(before), null);
    assert.equal(sim.applyAction('tool:melt').accepted, false);
    continue;
  }
  const frozen = before.blocks.find(b => b.iceCount === ice);
  assert.deepEqual(meltTarget(before), gate ? { gateId: gate.id } : { blockId: frozen.id });
  act('tool:melt');
  const after = sim.getState();
  assert.equal(after.meltsUsed, 1);
  assert.equal(after.tools.melt, 0);
  assert.equal(meltTarget(after), null);
  assert.equal(sim.applyAction('tool:melt').accepted, false);
  if (gate) {
    assert.equal(after.gates.find(g => g.id === gate.id).locked, false);
    assert.deepEqual(after.blocks, before.blocks);
  } else assert.equal(after.blocks.find(b => b.id === frozen.id).iceCount, 0);

  act('tool:hint');
  const hinted = sim.getState();
  assert.ok(hinted.hintMove);
  for (let i = 0; i < 3; i++) act('tool:hint');
  assert.deepEqual(sim.getState(), hinted);
  act('tool:undo');
  const restored = sim.getState();
  assert.deepEqual(restored.gates, before.gates);
  assert.deepEqual(restored.blocks, before.blocks);
  assert.deepEqual(restored.tools, { undo: 2, melt: 1, hint: 1 });
  assert.deepEqual([restored.undosUsed, restored.meltsUsed, restored.hintsUsed], [1, 0, 1]);
  assert.equal(restored.hintMove, null);
}

// A hint paid for on the restored board can still pulse for free.
sim.reset(18);
act('tool:hint');
const paidHint = sim.getState().hintMove;
act('tool:melt');
act('tool:undo');
assert.deepEqual(sim.getState().hintMove, paidHint);
act('tool:hint');
assert.equal(sim.getState().tools.hint, 1);

// Undoing an intervening move must not refund the earlier Melt.
sim.reset(18);
act('tool:melt');
act('tap_block:4');
act('tool:undo');
assert.equal(sim.getState().tools.melt, 0);
act('tool:undo');
assert.equal(sim.getState().tools.melt, 1);
assert.equal(sim.getState().undosUsed, 2);

function mastery(extraSlides, hints, pause = false) {
  sim.reset(1);
  if (hints) act('tool:hint');
  for (let i = 0; i < extraSlides; i++) {
    act('slide:0:1:' + i % 2);
    if (!i && hints === 2) act('tool:hint');
  }
  for (const id of '012') {
    assert.equal(sim.getState().starsEarned, 0);
    act('tap_block:' + id);
    sim.flushAnimations();
    if (id === '0' && pause) {
      assert.equal(sim.getState().idleSinceHitSec, 0);
      for (let frame = 0; frame < 210; frame++) sim.tick(1 / 60);
      assert.equal(sim.getState().combo, 6);
      sim.tick(0.001);
      assert.equal(sim.getState().combo, 0);
      assert.equal(sim.getState().maxCombo, 6);
    }
  }
  const won = sim.getState();
  assert.equal(won.status, 'won');
  assert.equal(won.hintsUsed, hints);
  assert.equal(won.moves, 3 + extraSlides);
  sim.tick(20);
  assert.deepEqual(sim.getState(), won);
  assert.deepEqual(sim.drainEvents().filter(e => e.type === 'level_won'),
    [{ type: 'level_won', level: 1, score: won.score }]);
  return [won.score, won.efficiencyBonus, won.starsEarned, won.maxCombo];
}
assert.deepEqual(mastery(0, 0), [673, 350, 3, 17]);
assert.deepEqual(mastery(1, 0), [623, 300, 3, 17]);
assert.deepEqual(mastery(1, 1), [473, 150, 2, 17]);
assert.deepEqual(mastery(1, 1, true), [407, 150, 2, 11]);
assert.deepEqual(mastery(5, 2), [423, 100, 1, 17]);

// Charging time does not turn 3.45 seconds of idle time into a broken combo.
sim.reset(1);
act('tap_block:0');
sim.flushAnimations();
sim.tick(3.45);
act('tap_block:1');
sim.tick(0.30);
assert.equal(sim.getState().combo, 6);
sim.tick(0.03);
assert.equal(sim.getState().combo, 7);
console.log('Hint replay, Melt preview and refunds, mastery stars, bonus and combo decay passed.');
