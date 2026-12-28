import assert from 'node:assert/strict';
import { core } from './load_core.mjs';

const { LEVELS, GameSimulation, proveSolvable, computeHintMove, simulateMonteCarlo } = core;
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
