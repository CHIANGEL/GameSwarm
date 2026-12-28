import assert from 'node:assert/strict';
import { core } from './load_core.mjs';

const { LEVELS, Engine, GameSimulation, proveSolvable, computeHintMove, simulateMonteCarlo, meltTarget } = core;
const colors = ['red', 'green', 'blue', 'amber'];
const horizontal = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
const reachableFaces = [...horizontal, [0, 1, 0]];
const neighbors = [...reachableFaces, [0, -1, 0]];
const position = ({ gx, gy, gz }, [x, y, z] = [0, 0, 0]) => [gx + x, gy + y, gz + z].join();
const ids = voxels => voxels.map(v => v.id).sort();
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected);
let maxHintMs = 0;

// Reconstruct the shells from lattice coordinates alone. The table seals -Y on
// the outside, but all six directions connect neighboring cells inside a solid.
function checkSculpture(def) {
  const { level, golemVoxels: voxels, bounds3d } = def;
  const [min, max] = level <= 3 ? [80, 120] : level <= 8 ? [140, 220]
    : level <= 12 ? [230, 300] : level <= 16 ? [310, 380] : [400, Infinity];
  assert.ok(voxels.length >= min && voxels.length <= max, 'Voxel count on Lv ' + level);
  assert.ok(def.fireInterval >= 0.029 && def.fireInterval <= 0.050);
  if (level > 1) {
    assert.ok(voxels.length > LEVELS[level - 2].golemVoxels.length);
    assert.ok(def.fireInterval <= LEVELS[level - 2].fireInterval);
  }
  for (const axis of ['X', 'Y', 'Z']) {
    const values = voxels.map(v => v['g' + axis.toLowerCase()]);
    assert.ok(values.every(Number.isInteger));
    assert.equal(bounds3d['min' + axis], Math.min(...values));
    assert.equal(bounds3d['max' + axis], Math.max(...values));
    assert.ok(Math.max(...values) - Math.min(...values) >= 3);
  }
  const grid = new Map(voxels.map(v => [position(v), v]));
  assert.equal(grid.size, voxels.length);
  assert.equal(new Set(ids(voxels)).size, voxels.length);
  const connected = new Set([voxels[0]]);
  for (const v of connected) {
    for (const dir of neighbors) {
      const next = grid.get(position(v, dir));
      if (next) connected.add(next);
    }
  }
  assert.equal(connected.size, voxels.length, 'Detached piece on Lv ' + level);

  // Flood a one-cell margin around the bounding box. Every unoccupied
  // lattice site must communicate with the outside of a solid sculpture.
  const { minX, minY, minZ, maxX, maxY, maxZ } = bounds3d;
  const air = new Map();
  const visit = (gx, gy, gz) => {
    const key = [gx, gy, gz].join();
    if (!air.has(key) && !grid.has(key)) air.set(key, [gx, gy, gz]);
  };
  visit(minX - 1, minY - 1, minZ - 1);
  for (const [x, y, z] of air.values()) {
    for (const [dx, dy, dz] of neighbors) {
      const a = x + dx, b = y + dy, c = z + dz;
      if (a >= minX - 1 && a <= maxX + 1 && b >= minY - 1 && b <= maxY + 1
        && c >= minZ - 1 && c <= maxZ + 1) visit(a, b, c);
    }
  }
  assert.equal(air.size + grid.size, (maxX - minX + 3) * (maxY - minY + 3) * (maxZ - minZ + 3),
    'Hollow sculpture on Lv ' + level);

  const skin = voxels.filter(v => reachableFaces.some(d => !grid.has(position(v, d))));
  const depth = new Map(skin.map(v => [v, 0]));
  for (const [v, n] of depth) {
    for (const dir of neighbors) {
      const next = grid.get(position(v, dir));
      if (next && !depth.has(next)) depth.set(next, n + 1);
    }
  }
  const deepest = Math.max(...depth.values());
  assert.ok(deepest >= 1);
  for (const v of voxels) {
    assert.equal(v.depthFromSurface, depth.get(v));
    assert.equal(v.layer, deepest - depth.get(v));
  }
  if (level >= 4) {
    const hidden = colors.filter(color => !skin.some(v => v.color === color));
    assert.ok(hidden.length === 1 || hidden.length === 2, 'Buried colors on Lv ' + level);
  }
}

function checkLevel(def) {
  const game = new GameSimulation(def.level);
  const occupied = new Set();
  const { rows, cols, blocks, gates } = def;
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
    assert.ok(Number.isInteger(block.ammo) && block.ammo >= 8 && block.cells.length);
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
  checkSculpture(def);
  const s = game.getState();
  assert.deepEqual(s.bounds3d, def.bounds3d);
  assert.equal(s.sculptureTheme, def.sculptureTheme);
  for (const degrees of [0, 37, 38, 45, 52, 53, 90, 180, 270, 325]) {
    game.setTurntableAngle(degrees * Math.PI / 180);
    checkExposure(game);
    assert.deepEqual(game.getExposedColors(), s.exposedColorCounts);
  }
}

// Independent line-of-sight oracle. Intersect a ray from the center of each
// facing side with the other unit boxes on its floor, including distant ones.
function visibleTargets(s, alive, exposed) {
  const { minX, maxX, minZ, maxZ } = s.bounds3d;
  const dx = -Math.sin(s.turntableAngle), dz = Math.cos(s.turntableAngle);
  const dot = (x, z) => dx * x + dz * z;
  const cone = Math.cos(52 * Math.PI / 180);
  const sides = horizontal.filter(([x, , z]) => dot(x, z) >= cone - 1e-9);
  const invX = Math.abs(dx) < 1e-9 ? 0 : 1 / dx, invZ = Math.abs(dz) < 1e-9 ? 0 : 1 / dz;
  const hx = Math.abs(invX) / 2 || Infinity, hz = Math.abs(invZ) / 2 || Infinity;
  return exposed.filter(v => {
    const depth = dot(v.gx - (minX + maxX) / 2, v.gz - (minZ + maxZ) / 2);
    if (depth >= -1e-9 && !alive.some(w => w.gx === v.gx && w.gz === v.gz && w.gy > v.gy)) return true;
    return sides.some(([nx, , nz]) => !alive.some(w => {
      if (w === v || w.gy !== v.gy) return false;
      const x = w.gx - v.gx - nx / 2, z = w.gz - v.gz - nz / 2;
      if ((!invX && x) || (!invZ && z)) return false;
      const tx = x * invX, tz = z * invZ;
      // A corner touch alone does not obstruct the face.
      return Math.max(0, tx - hx, tz - hz) + 1e-9 < Math.min(tx + hx, tz + hz);
    }));
  });
}

// A hollow spot with no line out of the sculpture cannot be fixed by rotating.
// Project all blockers onto the angular sector and check for uncovered arcs.
function hasOpening(v, alive, open) {
  if (!alive.some(w => w.gx === v.gx && w.gz === v.gz && w.gy > v.gy)) return true;
  const cone = Math.tan(52 * Math.PI / 180);
  for (const d of horizontal) {
    if (!open(v, d)) continue;
    const [nx, , nz] = d;
    const intervals = [];
    for (const w of alive) {
      if (w.gy !== v.gy) continue;
      const x = w.gx - v.gx, z = w.gz - v.gz;
      const along = nx * x + nz * z;
      if (along <= 0) continue;
      const cross = nx * z - nz * x;
      if (cross === 0) {
        intervals.push([-0.5 / (along - 1), 0.5 / (along - 1)]);
      } else {
        intervals.push([(cross - 0.5) / (cross < 0 ? along - 1 : along),
          (cross + 0.5) / (cross > 0 ? along - 1 : along)]);
      }
    }
    let covered = -cone;
    for (const [lo, hi] of intervals.sort((a, b) => a[0] - b[0])) {
      if (lo > covered && covered < cone) return true;
      covered = Math.max(covered, hi);
    }
    if (covered < cone) return true;
  }
  return false;
}

function checkExposure(game) {
  const s = game.getState();
  const alive = s.golemVoxels.filter(v => v.alive);
  const grid = new Set(alive.map(v => position(v)));
  const open = (v, d) => !grid.has(position(v, d));
  const surface = alive.filter(v => reachableFaces.some(d => open(v, d)));
  const exposed = surface.filter(v => hasOpening(v, alive, open));
  if (s.totalVoxels === s.remainingVoxels) assert.equal(exposed.length, surface.length);
  assert.deepEqual(ids(game.getExposedVoxels()), ids(exposed));
  assert.equal(s.remainingVoxels, alive.length);
  assert.deepEqual(game.get3DVoxelStats(), {
    total: s.totalVoxels, remaining: alive.length, exposedByColor: s.exposedColorCounts,
    frontFacingByColor: s.frontFacingColorCounts, turntableAngle: s.turntableAngle,
    autoRotate: s.autoRotate, needsRotate: s.needsRotate,
  });
  const targets = visibleTargets(s, alive, exposed);
  assert.deepEqual(ids(game.getTargetableVoxels(s.turntableAngle)), ids(targets), 'Firing cone on Lv ' + s.level);
  for (const color of colors) {
    const ammo = [...s.blocks, ...s.cannons].reduce((n, b) => n + (b?.color === color ? b.ammo : 0), 0);
    assert.equal(alive.filter(v => v.color === color).length, ammo);
    assert.equal(game.getExposedColors()[color], exposed.filter(v => v.color === color).length);
    const matching = targets.filter(v => v.color === color);
    assert.equal(s.frontFacingColorCounts[color], matching.length);
    assert.deepEqual(ids(game.getTargetableVoxels(s.turntableAngle, color)), ids(matching));
  }
  assert.equal(s.needsRotate, s.cannons.some(c => c?.state === 'waiting'
    && s.exposedColorCounts[c.color] > 0 && s.frontFacingColorCounts[c.color] === 0));
}

function replay(def, moves) {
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
    const before = performance.now();
    const hint = computeHintMove(game.getState());
    maxHintMs = Math.max(maxHintMs, performance.now() - before);
    assert.ok(hint && game.canSlideTo(hint.blockId, hint.targetR, hint.targetC));
    assert.ok(game.applyAction(action).accepted, action);
    game.flushAnimations();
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
}

// The solver can turn freely between shots. Compare real-time runs with the
// same input times and orientations so they have identical firing opportunities.
function volley(def, moves, fps) {
  const game = new GameSimulation(def.level);
  game.setAutoRotate(false);
  let loaded = 0;
  for (const move of moves) {
    assert.ok(game.applyAction(move).accepted);
    if (move.startsWith('drain:') && ++loaded === def.maxSlots) break;
  }
  for (const degrees of [0, 45, 180, 270, 90]) {
    game.setTurntableAngle(degrees * Math.PI / 180);
    for (let frame = 0; frame < fps / 2; frame++) game.tick(1 / fps);
    checkExposure(game);
  }
  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'cannon_fire'), 'No shots on Lv ' + def.level);
  return events;
}

assert.equal(LEVELS.length, 20);
for (const def of LEVELS) {
  checkLevel(def);
  const proof = proveSolvable(def);
  assert.ok(proof.solvable);
  replay(def, proof.moves);
  const trace = volley(def, proof.moves, 30);
  for (const fps of [60, 120]) assert.deepEqual(volley(def, proof.moves, fps), trace);
}
console.log('20 levels passed 3D shell depth, ammo, exposure, hints and identical volleys at 30/60/120 Hz.');
console.log('Slowest hint along the proofs: ' + maxHintMs.toFixed(2) + ' ms');

const sim = new GameSimulation();
const starting = JSON.stringify(sim.getState());
const first = sim.getState().blocks[0];
const total = LEVELS[0].golemVoxels.length;
const speed = Math.PI / 9;
close(sim.getState().autoRotateSpeed, speed);
assert.equal(sim.getState().autoRotate, true);
sim.tick(0.5);
close(sim.getState().turntableAngle, speed / 2);
sim.rotateTurntableBy(-speed);
close(sim.getState().turntableAngle, 2 * Math.PI - speed / 2);
close(sim.getState().autoRotateResumeIn, 1.8);
sim.setTurntableAngle(-5 * Math.PI, 0.2);
sim.tick(1.7);
close(sim.getState().turntableAngle, Math.PI);
close(sim.getState().autoRotateResumeIn, 0.1);
sim.tick(0.1);
sim.tick(0.25);
close(sim.getState().turntableAngle, Math.PI + speed / 4);
act('ui:autorotate');
sim.rotateTurntableBy(4 * Math.PI);
sim.tick(2);
close(sim.getState().turntableAngle, Math.PI + speed / 4);
assert.equal(sim.getState().autoRotate, false);
act('ui:autorotate');
assert.equal(sim.getState().autoRotate, true);
checkExposure(sim);

sim.reset();
const snapshot = sim.getState();
snapshot.bounds3d.minX--;
snapshot.frontFacingColorCounts.red++;
snapshot.golemVoxels[0].alive = false;
sim.get3DVoxelStats().exposedByColor.red++;
sim.get3DVoxelStats().frontFacingByColor.red++;
sim.getTargetableVoxels(0)[0].hp = 0;
assert.equal(JSON.stringify(sim.getState()), starting);

// This entire tutorial color starts behind the other face at 180°.
sim.setAutoRotate(false);
sim.setTurntableAngle(Math.PI);
const front = sim.getTargetableVoxels(0, first.color);
assert.ok(front.length);
assert.equal(sim.getTargetableVoxels(Math.PI, first.color).length, 0);
assert.equal(sim.getState().turntableAngle, Math.PI);
act('tap_block:' + first.id);
sim.tick(2);
checkExposure(sim);
assert.equal(sim.getState().remainingVoxels, total);
assert.equal(sim.getState().cannons[0].state, 'waiting');
assert.equal(sim.getState().cannons[0].ammo, first.ammo);
assert.equal(sim.getState().needsRotate, true);
assert.equal(sim.getState().status, 'playing');
assert.ok(!sim.drainEvents().some(e => ['cannon_fire', 'voxel_shatter', 'level_lost', 'slot_jam_warn'].includes(e.type)));
sim.setTurntableAngle(0);
assert.equal(sim.getState().needsRotate, false);
sim.tick(0.001);
const shots = sim.drainEvents();
const hits = shots.filter(e => e.type === 'cannon_fire');
assert.equal(hits.length, 1);
assert.equal(hits[0].gz, Math.max(...front.map(v => v.gz)));
assert.deepEqual(shots.filter(e => e.type === 'voxel_shatter').map(e => e.voxelId), [hits[0].voxelId]);
assert.equal(sim.getState().remainingVoxels, total - 1);
checkExposure(sim);
act('tool:undo');
assert.equal(sim.getState().remainingVoxels, total);
checkExposure(sim);
console.log('180° rear held fire, 0° front fired immediately. Manual rotation, pause, resume and snapshots passed.');

sim.reset();
assert.equal(sim.getState().status, 'playing');
assert.equal(sim.getState().tutorialActive, true);
for (const bad of ['slide:0:0:4', 'slide:0:2:2', 'slide:0:1.5:1', 'drain:0:bottom', 'tap_block:z', 'tool:melt']) {
  assert.equal(sim.applyAction(bad).accepted, false, bad);
}
sim.tick(-2);
sim.tick(NaN);
assert.equal(JSON.stringify(sim.getState()), starting);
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
sim.tick(LEVELS[0].fireInterval - 0.001);
assert.equal(sim.getState().combo, 1);
sim.tick(0.001);
assert.equal(sim.getState().combo, 2);
sim.flushAnimations();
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

// Four red cells are exposed across an air gap, directly behind a blue wall.
// Firing through that gap or treating a full, waiting rail as lost are both bugs.
function checkWaitingRail() {
  const def = LEVELS[0];
  const row = (color, gz) => Array.from({ length: 4 }, (_, gx) => ({
    id: color + gx, gx, gy: 0, gz, color, part: 'torso', depthFromSurface: 0, layer: 0,
  }));
  const blocks = Array.from({ length: 4 }, (_, i) => ({
    ...first, id: 'r' + i, cells: [{ dr: 0, dc: 0 }], c: i, ammo: 1,
  }));
  const events = [];
  const engine = Engine.start({
    ...def, bounds3d: { minX: 0, maxX: 3, minY: 0, maxY: 0, minZ: -1, maxZ: 1 },
    golemVoxels: [...row('red', -1), ...row('blue', 1)],
    blocks: [...blocks, { ...def.blocks[1], ammo: 4 }],
  }, 1, events);
  const s = engine.state;
  s.autoRotate = false;
  for (const block of blocks) {
    engine.move({ blockId: block.id, targetR: 0, targetC: 1, gateId: 'top' });
    engine.advance(0.4);
  }
  assert.ok(s.cannons.every(c => c?.state === 'waiting'));
  assert.equal(s.exposedColorCounts.red, 4);
  assert.equal(s.frontFacingColorCounts.red, 0);
  assert.equal(s.needsRotate, true);
  assert.equal(s.status, 'playing');
  assert.ok(!events.some(e => ['cannon_fire', 'slot_jam_warn', 'level_lost'].includes(e.type)));
  s.autoRotate = true;
  engine.advance(9);
  assert.equal(s.remainingVoxels, 4);
  assert.ok(s.cannons.every(c => c === null));
  assert.equal(s.needsRotate, false);
  assert.equal(s.status, 'playing');
}
checkWaitingRail();

// This route leaves two narrow sight lines and then a fully enclosed pocket.
// The first needs a real turn. The latter must never wait for an impossible angle.
function checkRecesses() {
  const game = new GameSimulation(5);
  game.setAutoRotate(false);
  let quarter = 0;
  for (const id of '60251') {
    assert.ok(game.applyAction('tap_block:' + id).accepted);
    let quiet = 0;
    while (quiet < 4) {
      game.setTurntableAngle(quarter * Math.PI / 2);
      const before = game.get3DVoxelStats().remaining;
      game.tick(12);
      const after = game.get3DVoxelStats();
      if (!after.needsRotate) break;
      quiet = before === after.remaining ? quiet + 1 : 0;
      quarter = (quarter + 1) % 4;
    }
  }
  const s = game.getState();
  assert.equal(s.status, 'playing');
  assert.ok(s.needsRotate && s.cannons.every(c => c?.state === 'waiting'));
  for (const c of s.cannons) {
    for (let q = 0; q < 4; q++) assert.equal(game.getTargetableVoxels(q * Math.PI / 2, c.color).length, 0);
  }
  checkExposure(game);
  game.drainEvents();
  game.setAutoRotate(true);
  game.tick(38);
  const events = game.drainEvents();
  assert.equal(events.filter(e => e.type === 'cannon_fire').length, 2);
  assert.equal(events.at(-1).type, 'level_lost');
  const jam = game.getState();
  assert.ok(!jam.needsRotate && jam.cannons.every(c => c && jam.exposedColorCounts[c.color] === 0));
  checkExposure(game);
}
checkRecesses();

function rotatingVolley(hz) {
  const game = new GameSimulation(1);
  game.setTurntableAngle(Math.PI);
  assert.ok(game.applyAction('tap_block:0').accepted);
  for (let frame = 0; frame < 10 * hz; frame++) game.tick(1 / hz);
  assert.equal(game.getState().remainingVoxels, total - first.ammo);
  return game.drainEvents();
}
const turning = rotatingVolley(30);
for (const hz of [60, 120]) assert.deepEqual(rotatingVolley(hz), turning);
console.log('Oblique sight lines, fully blocked recesses and auto-rotating volleys passed.');

// Two buried colors fill the rail before any outer shell is destroyed.
sim.reset(5);
for (const id of ['0', '1', '6']) assert.ok(sim.applyAction('tap_block:' + id).accepted);
sim.flushAnimations();
assert.equal(sim.getState().needsRotate, false);
assert.equal(sim.drainEvents().filter(e => e.type === 'slot_jam_warn').length, 1);
assert.ok(sim.applyAction('tap_block:5').accepted);
sim.tick(0.31);
assert.equal(sim.getState().status, 'playing');
sim.tick(0.01);
assert.equal(sim.getState().status, 'lost');
assert.ok(sim.getState().cannons.every(c => c?.state === 'waiting' && !sim.getExposedColors()[c.color]));
assert.equal(sim.drainEvents().filter(e => e.type === 'level_lost').length, 1);
assert.ok(sim.applyAction('tool:undo').accepted);
assert.equal(sim.getState().status, 'playing');
assert.equal(sim.getState().cannons.filter(Boolean).length, 3);
sim.drainEvents();
sim.tick(0.1);
assert.ok(!sim.drainEvents().some(e => e.type === 'slot_jam_warn'), 'Undo repeated a jam warning');
assert.deepEqual(simulateMonteCarlo(LEVELS[19], 50), simulateMonteCarlo(LEVELS[19], 50));
console.log('Charging, undo, tools, repeatability, four waiting cannons and four buried cannons passed.');

function act(action) {
  assert.ok(sim.applyAction(action).accepted, action);
}

function fillRail() {
  sim.reset(3);
  for (const id of '0124') act('tap_block:' + id);
  sim.drainEvents();
}
fillRail();
for (const phase of ['charging', 'firing']) {
  const before = sim.getState();
  assert.ok(!before.cannons.includes(null) && before.cannons.some(c => c.state === phase));
  assert.ok(sim.findDrainPath('5'));
  assert.equal(sim.applyAction('tap_block:5').accepted, false);
  assert.deepEqual(sim.getState(), before);
  assert.deepEqual(sim.drainEvents(), []);
  sim.tick(0.4);
  sim.drainEvents();
}
sim.flushAnimations();
act('tap_block:5');
assert.equal(sim.getState().moves, 5);
assert.ok(sim.drainEvents().some(e => e.type === 'sand_drain' && e.blockId === '5'));
fillRail();
act('slide:5:4:2');
assert.equal(sim.getState().blocks.find(b => b.id === '5').c, 2);
act('tool:undo');
assert.equal(sim.getState().moves, 4);
sim.reset(18);
for (const id of '4570') act('tap_block:' + id);
assert.ok(!sim.getState().cannons.includes(null));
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
      assert.equal(sim.getState().combo, first.ammo);
      sim.tick(0.001);
      assert.equal(sim.getState().combo, 0);
      assert.equal(sim.getState().maxCombo, first.ammo);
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
function comboScore(length) {
  return Array.from({ length }, (_, i) => 10 + Math.min(20, i + 1)).reduce((sum, x) => sum + x, 0);
}
const full = comboScore(total);
const split = comboScore(first.ammo) + comboScore(total - first.ammo);
assert.deepEqual(mastery(0, 0), [full + 350, 350, 3, total]);
assert.deepEqual(mastery(1, 0), [full + 300, 300, 3, total]);
assert.deepEqual(mastery(1, 1), [full + 150, 150, 2, total]);
assert.deepEqual(mastery(1, 1, true), [split + 150, 150, 2, Math.max(first.ammo, total - first.ammo)]);
assert.deepEqual(mastery(5, 2), [full + 100, 100, 1, total]);

// Charging time does not turn 3.45 seconds of idle time into a broken combo.
sim.reset(1);
act('tap_block:0');
sim.flushAnimations();
sim.tick(3.45);
sim.setTurntableAngle(Math.PI);
act('tap_block:1');
sim.tick(0.30);
assert.equal(sim.getState().combo, first.ammo);
sim.tick(0.03);
assert.equal(sim.getState().combo, first.ammo + 1);
console.log('Hint replay, Melt preview and refunds, mastery stars, bonus and combo decay passed.');
