import assert from 'node:assert/strict';
import { core } from './load_core.mjs';

const { LEVELS, SHOTS_PER_CELL, Engine, GameSimulation, proveSolvable, computeHintMove, simulateMonteCarlo, meltTarget, findSlidePath } = core;
assert.equal(SHOTS_PER_CELL, 4);
const colors = ['red', 'green', 'blue', 'amber', 'purple', 'cocoa'];
const chapters = ['Sunny Bakery', 'Toy Harbor', 'Carnival Sky', 'Starlight Express', 'Wonder Kingdom'];
const themes = [
  'cupcake corgi sundae waffle icecream donut macaron bento teapot castlecake',
  'penguin duck sailboat lighthouse whale crab submarine anchor octopus pirateship',
  'owl boba fox balloon tent clowncar carousel popcorn rollercoaster ferriswheel',
  'mushroom cactus pineapple candyhouse ufo robot satellite train rocket starstation',
  'pagoda knight airship unicorn phoenix castle dino luckycat crown mechadragon',
].flatMap(s => s.split(' '));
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
  const milestones = {
    1: [200, 224], 2: [240, 256], 3: [264, 280], 10: [460, 480], 20: [640, 680],
    30: [840, 880], 40: [1000, 1040], 49: [1120, 1160], 50: [1160, 1220],
  };
  const [lo, hi] = milestones[level] ?? (level <= 5 ? [200, 340] : level <= 20 ? [340, 660]
    : level <= 40 ? [660, 1020] : [1000, 1220]);
  assert.ok(voxels.length >= lo && voxels.length <= hi, 'Lv ' + level + ' has ' + voxels.length + ' voxels');
  const [fast, slow] = level <= 10 ? [0.056, 0.060] : level <= 30 ? [0.050, 0.055] : [0.045, 0.050];
  assert.ok(def.fireInterval >= fast && def.fireInterval <= slow, 'Fire interval on Lv ' + level);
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
    if (v.accent) {
      assert.equal(v.depthFromSurface, 0, 'Buried ' + v.accent + ' on Lv ' + level);
      assert.ok(!voxels.some(w => w.gx === v.gx && w.gy === v.gy && w.gz > v.gz),
        'Obscured ' + v.accent + ' on Lv ' + level);
    }
  }
  if (level >= 3) {
    assert.ok(skin.some(v => v.color === 'cocoa'), 'Missing cocoa trim on Lv ' + level);
    const outer = new Set(skin.map(v => v.color));
    const hidden = new Set(voxels.filter(v => !outer.has(v.color)).map(v => v.color));
    assert.ok(outer.size >= 2);
    if (def.levelTag !== 'relief') {
      assert.ok(outer.size <= 3);
      assert.ok(hidden.size >= (level > 10 ? 3 : 2), 'Buried palette on Lv ' + level);
    }
  }
  if (def.sculptureTheme === 'luckycat') {
    // A raised paw should remain distinct from the cheek in profile.
    const head = voxels.filter(v => v.part === 'head');
    const paw = voxels.filter(v => v.part === 'arm_l');
    const heights = new Set(head.map(v => v.gy));
    const separated = [...heights].filter(y => {
      const gap = Math.max(...head.filter(v => v.gy === y).map(v => v.gz)) + 1;
      return paw.some(v => v.gy === y && v.gz > gap) && !voxels.some(v => v.gy === y && v.gz === gap);
    });
    assert.ok(separated.length >= 3, 'The paw must read separately in profile');
  }
}

function checkBoard(s) {
  const taken = new Set();
  for (const b of s.blocks) {
    for (const { r, c } of cellsAt(b)) {
      assert.ok(r >= 0 && r < s.rows && c >= 0 && c < s.cols);
      assert.ok(!taken.has(r * s.cols + c), 'Block overlap');
      taken.add(r * s.cols + c);
    }
  }
  return taken.size;
}

function checkLevel(def) {
  const game = new GameSimulation(def.level);
  const { level, rows, cols, blocks, gates, spawnQueue, golemVoxels } = def;
  const chapter = Math.ceil(level / 10);
  const tag = !(level % 10) ? 'boss' : level % 5 === 4 ? 'hard' : level % 10 === 5 ? 'relief' : 'normal';
  const s = game.getState();
  for (const data of [def, s]) {
    assert.equal(data.shotsPerCell, SHOTS_PER_CELL);
    assert.equal(data.fireInterval, def.fireInterval);
    assert.equal(data.chapter, chapter);
    assert.equal(data.chapterName, chapters[chapter - 1]);
    assert.equal(data.levelTag, tag);
    assert.equal(data.sculptureTheme, themes[level - 1]);
    assert.equal(data.maxSlots, 4);
  }
  assert.equal(s.maxLevels, 50);
  assert.equal(s.failTip, null);
  assert.equal(rows, level <= 4 ? 6 : 7);
  assert.equal(rows, cols);
  const all = [...blocks, ...spawnQueue];
  assert.equal(s.initialTotalCells * SHOTS_PER_CELL, golemVoxels.length);
  assert.equal(s.totalVoxels, golemVoxels.length);
  const waves = [...new Set(spawnQueue.map(b => b.waveIndex))];
  assert.ok(waves.length >= 3);
  assert.deepEqual(waves, waves.map((_, i) => i + 1));
  assert.ok(spawnQueue.every((b, i) => !i || b.waveIndex >= spawnQueue[i - 1].waveIndex));
  assert.equal(new Set(all.map(b => b.id)).size, all.length);
  const present = new Set(golemVoxels.map(v => v.color));
  assert.equal(present.size, level <= 2 ? level + 2 : level <= 10 ? 5 : 6);
  assert.ok([...present].every(c => colors.includes(c)));
  assert.deepEqual(new Set(gates.map(g => g.color)), present);
  assert.deepEqual(new Set(blocks.map(b => b.color)), present);
  assert.equal(new Set(gates.map(g => g.id)).size, gates.length);
  const edges = new Set();
  for (const g of gates) {
    assert.ok(['top', 'right', 'bottom', 'left'].includes(g.side));
    assert.ok(g.start >= 0 && g.span >= 3 && g.start + g.span <= rows);
    for (let i = g.start; i < g.start + g.span; i++) {
      assert.ok(!edges.has(g.side + i), 'Overlapping gates on Lv ' + level);
      edges.add(g.side + i);
    }
  }
  if (level >= 3) {
    const sides = ['top', 'right', 'bottom', 'left'].map(side => gates.filter(g => g.side === side).length);
    assert.deepEqual(sides.sort(), rows === 6 ? [1, 1, 1, 2] : [1, 1, 2, 2]);
  }
  assert.equal(blocks.some(b => b.iceCount), level >= 6);
  assert.equal(blocks.some(b => b.hasKey), gates.some(g => g.locked));
  assert.equal(gates.some(g => g.locked), level >= 6);
  for (const axis of ['horizontal', 'vertical']) {
    assert.equal(blocks.some(b => b.axisLock === axis), level >= 11);
  }
  for (const color of colors) {
    const cells = all.filter(b => b.color === color).reduce((n, b) => n + b.cells.length, 0);
    assert.equal(cells * SHOTS_PER_CELL, golemVoxels.filter(v => v.color === color).length,
      'Cell / voxel balance on Lv ' + level + ' for ' + color);
  }
  for (const b of all) {
    assert.ok(b.cells.length >= (level > 10 ? 3 : 2) && b.cells.length <= 6);
    assert.equal(b.ammo, b.cells.length * SHOTS_PER_CELL, 'Ammo on Lv ' + level + ' block ' + b.id);
    const connected = new Set([b.cells[0]]);
    for (const cell of connected) for (const p of b.cells) {
      if (Math.abs(p.dr - cell.dr) + Math.abs(p.dc - cell.dc) === 1) connected.add(p);
    }
    assert.equal(connected.size, b.cells.length);
    assert.equal(new Set(b.cells.map(p => [p.dr, p.dc].join())).size, b.cells.length);
    assert.ok(b.iceCount >= 0 && b.iceCount <= 3);
  }
  for (const block of blocks) {
    const options = game.getReachablePositions(block.id);
    if (block.iceCount) assert.equal(options.length, 0);
    if (block.axisLock === 'vertical') assert.ok(options.every(p => p.c === block.c));
    if (block.axisLock === 'horizontal') assert.ok(options.every(p => p.r === block.r));
  }
  const occupancy = checkBoard(s) / (rows * cols);
  assert.ok(occupancy >= 0.68 && occupancy <= 0.82);
  const open = core.drains(def);
  assert.ok(open.length > 0 && open.length < blocks.length);
  assert.ok(core.canDrainBoard(def));
  checkSculpture(def);
  assert.deepEqual(s.bounds3d, def.bounds3d);
  if (level === 1) {
    const { blockId, gateId } = def.tutorialHint;
    assert.ok(s.tutorialActive && game.findDrainPath(blockId, gateId));
    const hint = computeHintMove(s);
    assert.equal(hint.blockId, blockId);
    assert.equal(hint.gateId, gateId);
    assert.ok(s.frontFacingColorCounts[blocks.find(b => b.id === blockId).color] > 0);
  }
  for (const degrees of [0, 37, 38, 45, 52, 53, 90, 180, 270, 325]) {
    game.setTurntableAngle(degrees * Math.PI / 180);
    checkExposure(game);
    assert.deepEqual(game.getExposedColors(), s.exposedColorCounts);
  }
}

// Independent line-of-sight oracle. Intersect a ray from the center of each
// facing side with the other unit boxes on its floor, including distant ones.
function visibleTargets(s, floors, uncoveredTop, exposed) {
  const { minX, maxX, minZ, maxZ } = s.bounds3d;
  const dx = -Math.sin(s.turntableAngle), dz = Math.cos(s.turntableAngle);
  const dot = (x, z) => dx * x + dz * z;
  const cone = Math.cos(52 * Math.PI / 180);
  const sides = horizontal.filter(([x, , z]) => dot(x, z) >= cone - 1e-9);
  const invX = Math.abs(dx) < 1e-9 ? 0 : 1 / dx, invZ = Math.abs(dz) < 1e-9 ? 0 : 1 / dz;
  const hx = Math.abs(invX) / 2 || Infinity, hz = Math.abs(invZ) / 2 || Infinity;
  return exposed.filter(v => {
    const depth = dot(v.gx - (minX + maxX) / 2, v.gz - (minZ + maxZ) / 2);
    if (depth >= -1e-9 && uncoveredTop(v)) return true;
    return sides.some(([nx, , nz]) => !floors.get(v.gy).some(w => {
      if (w === v) return false;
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
function hasOpening(v, floor, uncoveredTop, open) {
  if (uncoveredTop(v)) return true;
  const cone = Math.tan(52 * Math.PI / 180);
  for (const d of horizontal) {
    if (!open(v, d)) continue;
    const [nx, , nz] = d;
    const intervals = [];
    for (const w of floor) {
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
  const floors = new Map(), tops = new Map();
  const column = v => (v.gx - s.bounds3d.minX) * (s.bounds3d.maxZ - s.bounds3d.minZ + 1) + v.gz;
  for (const v of alive) {
    if (!floors.has(v.gy)) floors.set(v.gy, []);
    floors.get(v.gy).push(v);
    tops.set(column(v), Math.max(tops.get(column(v)) ?? -Infinity, v.gy));
  }
  const uncoveredTop = v => tops.get(column(v)) === v.gy;
  const exposed = surface.filter(v => hasOpening(v, floors.get(v.gy), uncoveredTop, open));
  assert.equal(game.getWaveQueueState().exact1to1Verified, true);
  assert.deepEqual(ids(game.getExposedVoxels()), ids(exposed));
  assert.equal(s.remainingVoxels, alive.length);
  assert.deepEqual(game.get3DVoxelStats(), {
    total: s.totalVoxels, remaining: alive.length, exposedByColor: s.exposedColorCounts,
    frontFacingByColor: s.frontFacingColorCounts, turntableAngle: s.turntableAngle,
    autoRotate: s.autoRotate, needsRotate: s.needsRotate,
  });
  const targets = visibleTargets(s, floors, uncoveredTop, exposed);
  assert.deepEqual(ids(game.getTargetableVoxels(s.turntableAngle)), ids(targets), 'Firing cone on Lv ' + s.level);
  for (const color of colors) {
    const cells = [...s.blocks, ...s.spawnQueue].reduce((n, b) => n + (b.color === color ? b.cells.length : 0), 0);
    const loaded = s.cannons.reduce((n, c) => n + (c?.color === color ? c.ammo : 0), 0);
    assert.equal(alive.filter(v => v.color === color).length, cells * SHOTS_PER_CELL + loaded);
    assert.equal(game.getExposedColors()[color], exposed.filter(v => v.color === color).length);
    const matching = targets.filter(v => v.color === color);
    assert.equal(s.frontFacingColorCounts[color], matching.length);
    assert.deepEqual(ids(game.getTargetableVoxels(s.turntableAngle, color)), ids(matching));
  }
  assert.equal(s.needsRotate, s.cannons.some(c => c?.state === 'waiting'
    && s.exposedColorCounts[c.color] > 0 && s.frontFacingColorCounts[c.color] === 0));
}

const manhattan = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
const cellsAt = (block, { r, c } = block) => block.cells.map(({ dr, dc }) => ({ r: r + dr, c: c + dc }));

// Independent distance oracle. Enumerate complete legal footprints first, then
// connect adjacent placements without using the game's reachable() or gate tests.
function placements({ rows, cols, blocks }, block) {
  const others = blocks.filter(b => b !== block && !b.draining).flatMap(b => cellsAt(b));
  const legal = [];
  for (let r = 0; r < rows; r++) {
    if (block.axisLock === 'horizontal' && r !== block.r) continue;
    for (let c = 0; c < cols; c++) {
      if (block.axisLock === 'vertical' && c !== block.c) continue;
      const cells = cellsAt(block, { r, c });
      if (cells.every(p => p.r >= 0 && p.r < rows && p.c >= 0 && p.c < cols
        && !others.some(q => manhattan(p, q) === 0))) legal.push({ r, c, cells, distance: Infinity });
    }
  }
  const start = legal.find(p => manhattan(p, block) === 0);
  start.distance = 0;
  const queue = [start];
  for (const p of queue) {
    for (const q of legal) {
      if (q.distance !== Infinity || manhattan(p, q) !== 1) continue;
      q.distance = p.distance + 1;
      queue.push(q);
    }
  }
  return queue;
}

function checkMotion(s, action, events) {
  const [kind, id, a, b] = action.split(':');
  const block = s.blocks.find(piece => piece.id === id);
  assert.ok(!block.iceCount && !block.draining);
  const moved = events.find(e => e.type === 'block_moved' && e.blockId === id);
  const drain = events.find(e => e.type === 'sand_drain' && e.blockId === id);
  const path = drain?.path ?? moved?.path;
  assert.ok(path?.length, action);
  assert.deepEqual(path[0], { r: block.r, c: block.c });
  const legal = placements(s, block);
  for (const [i, p] of path.entries()) {
    if (i) assert.equal(manhattan(path[i - 1], p), 1, action);
    assert.equal(legal.find(q => manhattan(p, q) === 0)?.distance, i, action + ' waypoint ' + i);
  }
  const end = path.at(-1), steps = path.length - 1;
  const slideSec = !steps && b === 'drag' ? 0 : Math.min(290, Math.max(150, steps * 48)) / 1000;
  if (kind === 'slide') assert.deepEqual(end, { r: Number(a), c: Number(b) });
  if (kind === 'drain') assert.equal(drain?.gateId, a);
  assert.equal(!!moved, steps > 0);
  if (moved) {
    assert.deepEqual(moved.path, path);
    assert.deepEqual([moved.fromR, moved.fromC, moved.toR, moved.toC], [block.r, block.c, end.r, end.c]);
    close(moved.slideSec, slideSec);
  }
  if (!drain) return;
  const gate = s.gates.find(g => g.id === drain.gateId);
  assert.ok(!gate.locked && gate.color === block.color);
  const [dr, dc] = { top: [-1, 0], bottom: [1, 0], left: [0, -1], right: [0, 1] }[gate.side];
  const fits = cells => cells.some(p => p.r + dr < 0 || p.r + dr >= s.rows || p.c + dc < 0 || p.c + dc >= s.cols)
    && cells.every(p => (dr ? p.c : p.r) >= gate.start && (dr ? p.c : p.r) < gate.start + gate.span);
  assert.deepEqual(drain.cells, cellsAt(block, end));
  assert.ok(fits(drain.cells));
  if (kind !== 'slide') assert.equal(legal.find(p => fits(p.cells)).distance, steps, 'Nearest gate placement');
  assert.equal(drain.exitSide, gate.side);
  assert.deepEqual(drain.exitVector, { dr, dc });
  assert.deepEqual(drain.cellsLocal, block.cells);
  for (const key of ['color', 'ammo', 'hasKey', 'axisLock']) assert.equal(drain[key], block[key]);
  close(drain.slideSec, slideSec);
  assert.equal(drain.suctionSec, 0.085);
}

function replay(def, moves) {
  const game = new GameSimulation(def.level);
  const trace = [];
  let checkedRollback = false;
  for (const action of moves) {
    const [kind, id, gate] = action.split(':');
    const preview = kind === 'drain' ? game.findDrainPath(id, gate) : null;
    const state = game.getState();
    // The fast solver BFS must agree with the renderer's waypoint search,
    // even when two gates share a color and have equally short routes.
    const exits = state.blocks.flatMap(b => {
      const path = core.drainPath(state, b);
      return path ? [{ blockId: b.id, ...path }] : [];
    });
    assert.deepEqual(core.drains(state), exits);
    assert.deepEqual(core.drainChoices(state), exits.map(({ path, ...move }) =>
      ({ ...move, distance: path.length - 1 })));
    const before = performance.now();
    const hint = computeHintMove(state);
    maxHintMs = Math.max(maxHintMs, performance.now() - before);
    assert.ok(hint && game.canSlideTo(hint.blockId, hint.targetR, hint.targetC));
    const hinted = state.blocks.find(b => b.id === hint.blockId);
    const exit = game.findMatchingGateAt(hinted, hint.targetR, hint.targetC);
    assert.equal(hint.gateId, exit?.id ?? '');
    if (exit) assert.ok(core.slotForColor(state, hinted.color) >= 0);
    else assert.ok(hint.targetR !== hinted.r || hint.targetC !== hinted.c);
    assert.ok(game.applyAction(action).accepted, action);
    assert.ok(game.getWaveQueueState().exact1to1Verified);
    game.flushAnimations();
    checkExposure(game);
    const events = game.drainEvents();
    checkMotion(state, action, events);
    if (kind === 'drain') assert.deepEqual(events.find(e => e.type === 'sand_drain').path, preview.path);
    const after = game.getState();
    const spawned = events.filter(e => e.type === 'block_spawned');
    assert.ok(spawned.length <= 3);
    assert.equal(after.failTip, null);
    if (!checkedRollback && spawned.length > 0) {
      game.setAutoRotate(false);
      game.setTurntableAngle(1.25, 1.5);
      assert.ok(game.applyAction('tool:undo').accepted);
      const restored = game.getState();
      assert.equal(restored.autoRotate, false);
      assert.equal(restored.turntableAngle, 1.25);
      assert.equal(restored.autoRotateResumeIn, 1.5);
      for (const k of ['spawnQueue', 'blocks', 'gates', 'totalSpawnedCount', 'cannons', 'golemVoxels']) {
        assert.deepEqual(restored[k], state[k]);
      }
      assert.ok(game.applyAction(action).accepted);
      game.flushAnimations();
      assert.deepEqual(game.drainEvents(), events);
      checkedRollback = true;
    }
    const queue = state.spawnQueue.slice();
    const placed = { ...after, blocks: after.blocks.filter(b => !spawned.some(e => e.blockId === b.id)) };
    for (const ev of spawned) {
      const i = queue.findIndex(b => b.id === ev.blockId);
      assert.ok(i >= 0 && i < 3);
      const [piece] = queue.splice(i, 1);
      for (const key of ['color', 'cells', 'ammo', 'hasKey', 'iceCount', 'axisLock']) assert.deepEqual(ev[key], piece[key]);
      assert.equal(ev.queueRemainingBlocks, queue.length);
      assert.equal(ev.queueRemainingCells, queue.reduce((n, b) => n + b.cells.length, 0));
      placed.blocks.push({ ...piece, r: ev.r, c: ev.c });
      checkBoard(placed);
      assert.ok(core.canDrainBoard(placed), 'Blocked after spawn on Lv ' + def.level);
    }
    assert.deepEqual(placed.blocks, after.blocks);
    assert.deepEqual(queue, after.spawnQueue);
    assert.equal(after.totalSpawnedCount, state.totalSpawnedCount + spawned.length);
    const nextPreview = queue.slice(0, 3).map(({ waveIndex, ...b }) => b);
    assert.deepEqual(game.getWaveQueueState(), {
      initialTotalCells: def.golemVoxels.length / SHOTS_PER_CELL, shotsPerCell: SHOTS_PER_CELL,
      onBoardCells: checkBoard(after), onBoardBlocks: after.blocks.length,
      queueRemainingBlocks: queue.length, queueRemainingCells: queue.reduce((n, b) => n + b.cells.length, 0),
      totalSpawnedCount: def.spawnQueue.length - queue.length, nextPreview, exact1to1Verified: true,
    });
    trace.push(...events);
    assert.deepEqual(game.drainEvents(), []);
  }
  const s = game.getState();
  assert.equal(s.status, 'won');
  assert.equal(s.remainingVoxels, 0);
  assert.equal(s.blocks.length + s.spawnQueue.length, 0);
  assert.equal(s.totalSpawnedCount, def.spawnQueue.length);
  assert.ok(checkedRollback);
  assert.equal(trace.filter(e => e.type === 'block_spawned').length, def.spawnQueue.length);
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
    for (let frame = 0; frame < fps / 2; frame++) {
      game.tick(1 / fps);
      assert.equal(game.getWaveQueueState().exact1to1Verified, true);
    }
    checkExposure(game);
  }
  const events = game.drainEvents();
  assert.ok(events.some(e => e.type === 'cannon_fire'), 'No shots on Lv ' + def.level);
  return events;
}

// With rotation disabled, the first shot must come from the nearest plane
// of matching unobstructed targets. A hidden opening must wait for a turn.
function checkHeading(def, theta) {
  const game = new GameSimulation(def.level);
  game.setAutoRotate(false);
  game.setTurntableAngle(theta);
  const open = core.drains(def);
  const counts = game.get3DVoxelStats().frontFacingByColor;
  const move = open.find(d => counts[def.blocks.find(b => b.id === d.blockId).color]) ?? open[0];
  const block = def.blocks.find(b => b.id === move.blockId);
  const targets = game.getTargetableVoxels(theta, block.color);
  assert.ok(game.applyAction('drain:' + move.blockId + ':' + move.gateId).accepted);
  game.tick(game.getState().cannons[0].chargeDuration);
  const hits = game.drainEvents().filter(e => e.type === 'cannon_fire');
  assert.equal(hits.length, targets.length ? 1 : 0);
  if (targets.length) {
    assert.ok(targets.some(v => v.id === hits[0].voxelId));
    assert.equal(hits[0].gz, (theta ? Math.min : Math.max)(...targets.map(v => v.gz)));
  } else {
    const s = game.getState();
    assert.equal(s.cannons[0].state, 'waiting');
    assert.equal(s.needsRotate, s.exposedColorCounts[block.color] > 0);
  }
}

assert.equal(LEVELS.length, 50);
assert.deepEqual(new Set(core.COLORS), new Set(colors));
assert.ok(LEVELS.some(d => d.gates.filter(g => g.locked).length > 1));
assert.equal(core.getLevel(51).level, 50);
assert.equal(new GameSimulation(50).applyAction('ui:next').accepted, false);
for (const [i, def] of LEVELS.entries()) {
  assert.equal(def.level, i + 1);
  checkHeading(def, 0);
  checkHeading(def, Math.PI);
  checkLevel(def);
  const proof = proveSolvable(def);
  assert.ok(proof.solvable, 'Proof on Lv ' + def.level);
  assert.equal(proof.moves.length, proof.minSteps);
  assert.equal(proof.moves.filter(m => m.startsWith('drain:')).length, def.blocks.length + def.spawnQueue.length);
  replay(def, proof.moves);
  const trace = volley(def, proof.moves, 30);
  for (const fps of [60, 120]) assert.deepEqual(volley(def, proof.moves, fps), trace);
}
console.log('50 levels passed chapter tags, 3D shells, 4 shots per cell, color balance, exposure, hints and 30/60/120 Hz volleys.');

// In the shorter v7 queue this position still invites moving 2 back and
// forth between (5,2) and (5,3). A second setup slide must open a gate.
function checkCorgiHints(useTools) {
  const game = new GameSimulation(2);
  const anchors = s => s.blocks.map(b => b.id + '@' + b.r + ',' + b.c).join(' ');
  const seen = new Set();
  for (const id of '7 4 6 8 2 q2 q4 1 0'.split(' ')) {
    if (game.getState().moves === 8 && useTools) seen.add(anchors(game.getState()));
    assert.ok(game.applyAction('tap_block:' + id).accepted);
    game.flushAnimations();
  }
  let s = game.getState();
  assert.deepEqual([s.moves, s.remainingVoxels, s.spawnQueue.map(b => b.id)],
    [9, 168, ['q0', 'q3', 'q5', 'q6', 'q7', 'q8', 'q9']]);
  assert.equal(anchors(s), '2@5,2 3@2,2 5@0,0 q1@3,0 q4@4,3');
  assert.deepEqual(core.drainChoices(s), []);
  let firstDrain;
  while (s.status === 'playing' && s.moves < 50) {
    assert.ok(!seen.has(anchors(s)), 'Hint revisited ' + anchors(s));
    seen.add(anchors(s));
    const before = performance.now();
    let hint;
    if (useTools && s.tools.hint) {
      assert.ok(game.applyAction('tool:hint').accepted);
      hint = game.getState().hintMove;
      assert.equal(game.getState().tools.hint, s.tools.hint - 1);
    } else hint = computeHintMove(s);
    maxHintMs = Math.max(maxHintMs, performance.now() - before);
    assert.ok(hint, 'Missing Lv2 hint at move ' + s.moves);
    const { blockId, gateId, targetR, targetC } = hint;
    if (gateId) {
      firstDrain ??= s.moves;
      assert.ok(game.findDrainPath(blockId, gateId));
    }
    const action = gateId ? 'drain:' + blockId + ':' + gateId : 'slide:' + blockId + ':' + targetR + ':' + targetC;
    assert.ok(game.applyAction(action).accepted, action);
    game.flushAnimations();
    s = game.getState();
  }
  assert.equal(firstDrain, 11, 'Shortest exit takes two setup slides');
  assert.equal(s.tools.hint, useTools ? 0 : 2);
  assert.equal(s.status, 'won');
}
checkCorgiHints(false);
checkCorgiHints(true);
console.log('Lv2 move 9: direct hints and both paid hints open a drain in two slides and clear without revisiting a board.');
assert.ok(maxHintMs < 10, 'Slowest hint took ' + maxHintMs.toFixed(2) + ' ms');
console.log('Slowest hint across proofs and Lv2 recovery: ' + maxHintMs.toFixed(2) + ' ms');

// Ice blocks the second column of each shape, leaving its anchor column clear.
// The narrow gate forces the piece to return to its starting column after the detour.
function checkDetours() {
  const def = LEVELS[0];
  const ice = { ...def.blocks[1], r: 3, c: 2, cells: [{ dr: 0, dc: 0 }], iceCount: 2, ammo: SHOTS_PER_CELL };
  for (const shape of ['##', '##/#.', '##/##', '###/.#.', '#./#./##', '.#/.#/##', '.##/##.', '##./.##',
    '##/##/#.', '#.#/###', '###/###', '##/##/##']) {
    const rows = shape.split('/');
    const cells = rows.flatMap((row, dr) => [...row].flatMap((ch, dc) => ch === '#' ? [{ dr, dc }] : []));
    const piece = { ...def.blocks[0], id: '0', r: 4, c: 1, cells, ammo: cells.length * SHOTS_PER_CELL };
    const gate = { id: 'top', side: 'top', color: piece.color, start: 1, span: rows[0].length, locked: false };
    const board = { ...def, rows: 8, cols: 8, spawnQueue: [], blocks: [piece, ice], gates: [gate] };
    const events = [];
    const engine = Engine.start(board, 1, events);
    const s = engine.state;
    assert.equal(findSlidePath(s, ice, 2, 1), null);
    assert.equal(findSlidePath(s, piece, 3 - cells.find(p => p.dc === 1).dr, 1), null);
    const path = findSlidePath(s, piece, 0, 1);
    assert.ok(path.length - 1 > 4, shape);
    assert.deepEqual(core.drainPath(s, piece).path, path);
    engine.move({ blockId: piece.id, gateId: gate.id, targetR: 0, targetC: 1 });
    checkMotion(board, 'drain:0:top', events);
    assert.deepEqual(events.find(e => e.type === 'sand_drain').path, path);
  }
}
checkDetours();

// Tap, explicit drag, and undo at different points of the same drain.
function checkRapidTaps(def) {
  const game = new GameSimulation(def.level);
  const first = core.drains(def)[0];
  const before = game.getState();
  const tap = 'tap_block:' + first.blockId;
  assert.ok(game.applyAction(tap).accepted);
  const after = game.getState();
  const second = core.drains(after)[0];
  assert.ok(second);
  const drag = 'drain:' + second.blockId + ':' + second.gateId + ':drag';
  assert.ok(game.applyAction(drag).accepted);
  const events = game.drainEvents();
  checkMotion(before, tap, events);
  checkMotion(after, drag, events);
  assert.equal(events.filter(e => e.type === 'sand_drain').length, 2);
  assert.ok(game.getState().cannons.filter(Boolean).every(c => c.state === 'charging'));
  game.tick(0.1);
  for (const e of events) if (e.type === 'block_spawned') e.cells[0].dr = 99;
  for (const snapshot of [after, before]) {
    assert.ok(game.applyAction('tool:undo').accepted);
    const current = game.getState();
    for (const key of ['blocks', 'spawnQueue', 'cannons', 'totalSpawnedCount', 'gates', 'golemVoxels']) {
      assert.deepEqual(current[key], snapshot[key]);
    }
    assert.deepEqual(game.drainEvents(), []);
  }
}
for (const def of LEVELS) checkRapidTaps(def);

function checkSlideAndRails() {
  let dragged = false, nudged = false;
  for (const def of LEVELS) for (const block of def.blocks) {
    const game = new GameSimulation(def.level);
    if (block.axisLock) {
      const { r, c, id } = block;
      const wrongAxis = block.axisLock === 'vertical' ? [r, (c + 1) % def.cols] : [(r + 1) % def.rows, c];
      assert.equal(game.applyAction('slide:' + id + ':' + wrongAxis.join(':')).accepted, false);
      assert.deepEqual(game.drainEvents(), []);
    }
    const pos = core.reachable(def, block).find(p => p.distance && !core.matchingGate(def, block, p.r, p.c));
    if (!pos) continue;
    if (!dragged) {
      const move = 'slide:' + block.id + ':' + pos.r + ':' + pos.c;
      assert.ok(game.applyAction(move).accepted);
      checkMotion(def, move, game.drainEvents());
      dragged = true;
      game.reset();
    }
    if (!nudged && !game.findDrainPath(block.id)) {
      const move = 'tap_block:' + block.id;
      assert.ok(game.applyAction(move).accepted);
      checkMotion(def, move, game.drainEvents());
      nudged = true;
    }
  }
  assert.ok(dragged && nudged);
}
checkSlideAndRails();
console.log('Shortest paths, shape detours, rails, drag timing, rapid taps and mid-slide undo passed.');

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
snapshot.spawnQueue[0].cells[0].dr++;
sim.getWaveQueueState().nextPreview[0].cells[0].dc++;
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
for (const bad of ['slide:0:0:5', 'slide:0:99:2', 'slide:0:1.5:1', 'drain:0:bottom', 'tap_block:z', 'tool:melt']) {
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
act('tap_block:' + core.drains(sim.getState())[0].blockId);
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

// Only the top row opens. A second or third domino can pass an oversized
// head, but a fourth may never jump the preview. An iced row would seal the board.
function checkLookahead() {
  const original = LEVELS[0];
  try {
    for (const [pattern, chosen] of [['ssb', 0], ['bss', 1], ['bbs', 2], ['bbbs', -1], ['iss', 1]]) {
      const blocks = [0, 1, 2].map(r => ({ ...first, id: String(r), r, c: 0 }));
      const spawnQueue = [...pattern].map((size, i) => {
        const cells = size === 'b' ? [...first.cells, ...first.cells.map(p => ({ ...p, dr: 1 }))] : first.cells;
        return { id: 'q' + i, color: 'red', cells, ammo: cells.length * SHOTS_PER_CELL,
          hasKey: false, iceCount: size === 'i' ? 1 : 0, axisLock: null };
      });
      const count = [...blocks, ...spawnQueue].reduce((n, b) => n + b.ammo, 0);
      LEVELS[0] = { ...original, rows: 3, cols: 3, blocks, spawnQueue,
        gates: [{ ...original.gates[0], start: 0, span: 3 }],
        golemVoxels: original.golemVoxels.slice(0, count).map(v => ({ ...v, color: 'red' })) };
      sim.reset(1);
      const before = sim.getState();
      act('tap_block:0');
      const spawns = sim.drainEvents().filter(e => e.type === 'block_spawned');
      assert.deepEqual(spawns.map(e => e.blockId), chosen < 0 ? [] : ['q' + chosen]);
      assert.ok(sim.getWaveQueueState().exact1to1Verified);
      assert.deepEqual(sim.getState().spawnQueue, spawnQueue.filter((_, i) => i !== chosen));
      act('tool:undo');
      assert.deepEqual(sim.getState().spawnQueue, before.spawnQueue);
      assert.deepEqual(sim.getState().blocks, before.blocks);
    }
  } finally {
    LEVELS[0] = original;
    sim.reset(1);
  }
}
checkLookahead();

// Telemetry must catch a mislabelled piece as well as a color swap which
// leaves the overall area and the total ammunition unchanged.
for (const key of ['blocks', 'spawnQueue']) {
  const pieces = LEVELS[0][key];
  try {
    const [piece, ...rest] = pieces;
    for (const change of [{ ammo: piece.cells.length }, { color: piece.color === 'cocoa' ? 'green' : 'cocoa' }]) {
      LEVELS[0][key] = [{ ...piece, ...change }, ...rest];
      assert.equal(new GameSimulation(1).getWaveQueueState().exact1to1Verified, false);
    }
  } finally {
    LEVELS[0][key] = pieces;
  }
}

// A stale delay in the history must not take precedence over a newer, shorter one.
for (const delay of [0, 0.25]) {
  sim.reset();
  sim.setTurntableAngle(0.5, 1.8);
  const before = sim.getState();
  const preview = sim.getWaveQueueState();
  act('tap_block:0');
  assert.ok(sim.getWaveQueueState().totalSpawnedCount);
  sim.tick(2);
  sim.setAutoRotate(false);
  sim.setTurntableAngle(4.5, delay);
  act('tool:undo');
  const restored = sim.getState();
  assert.deepEqual(sim.getWaveQueueState(), preview);
  assert.deepEqual(restored.spawnQueue, before.spawnQueue);
  assert.deepEqual(restored.blocks, before.blocks);
  assert.deepEqual(restored.golemVoxels, before.golemVoxels);
  assert.equal(restored.autoRotate, false);
  assert.equal(restored.turntableAngle, 4.5);
  assert.equal(restored.autoRotateResumeIn, delay);
}

// Four colors behind a purple wall. From the rear all four are
// visible. From the front none can shoot through the wall across the gap.
function railFixture(mergeColor = 'red') {
  const blocks = [], gates = [], golemVoxels = [];
  function piece(id, color, side, r, c, shape) {
    const cells = shape.split('/').flatMap((row, dr) => [...row].flatMap((v, dc) => v === '#' ? [{ dr, dc }] : []));
    blocks.push({ id, color, r, c, cells, iceCount: 0, hasKey: false, axisLock: null, ammo: cells.length * SHOTS_PER_CELL });
    if (side) gates.push({ id, color, side, start: side === 'right' ? r : c, span: side === 'right' ? 3 : 2, locked: false });
  }
  piece('r', mergeColor, 'top', 0, 0, '##');
  piece('g', 'green', 'top', 0, 2, '##');
  piece('b', 'blue', 'top', 0, 4, '##');
  piece('a', 'amber', 'bottom', 6, 0, '##');
  piece('extra', mergeColor, null, 1, 0, '##');
  piece('p', 'purple', 'right', 2, 5, '##/##/.#');
  piece('p2', 'purple', null, 2, 1, '##/##/.#');
  const height = 2 * SHOTS_PER_CELL;
  for (const gz of [-1, 1]) for (let gx = 0; gx < 5; gx++) for (let gy = 0; gy < height; gy++) {
    const color = gz === 1 ? 'purple' : [mergeColor, mergeColor, 'green', 'blue', 'amber'][gx];
    golemVoxels.push({ id: 'v' + golemVoxels.length, color, gx, gy, gz, depthFromSurface: 0, layer: 0, part: 'torso' });
  }
  return { ...LEVELS[0], rows: 7, cols: 7, gates, blocks, golemVoxels, spawnQueue: [],
    bounds3d: { minX: 0, maxX: 4, minY: 0, maxY: height - 1, minZ: -1, maxZ: 1 } };
}

function checkMerges(mergeColor) {
  const original = LEVELS[0];
  try {
    LEVELS[0] = railFixture(mergeColor);
    for (const phase of ['charging', 'waiting', 'firing']) {
      sim.reset(1);
      sim.setAutoRotate(false);
      if (phase === 'firing') sim.setTurntableAngle(Math.PI);
      for (const id of 'rgba') act('tap_block:' + id);
      if (phase !== 'charging') sim.tick(phase === 'firing' ? 0.33 : 1);
      const firstLoads = sim.drainEvents().filter(e => e.type === 'sand_drain');
      assert.deepEqual(firstLoads.map(e => [e.slotIndex, e.merged]), [[0, false], [1, false], [2, false], [3, false]]);
      const before = sim.getState();
      assert.ok(before.cannons.every(c => c?.state === phase));
      assert.equal(before.status, 'playing');
      assert.equal(core.railTemporarilyFull(before), true);
      assert.equal(core.railTemporarilyFull(before, 'purple'), true);
      assert.equal(core.railTemporarilyFull(before, mergeColor), false);
      assert.equal(core.slotForColor(before, mergeColor), 0);
      assert.equal(core.slotForColor(before, 'purple'), -1);
      assert.equal(sim.applyAction('tap_block:p').accepted, false);
      assert.equal(sim.applyAction('drain:p:p:drag').accepted, false);
      assert.deepEqual(sim.getState(), before);
      assert.equal(computeHintMove(before).blockId, 'extra');
      assert.deepEqual(sim.drainEvents(), []);
      const move = phase === 'charging' ? 'tap_block:extra' : phase === 'waiting' ? 'drain:extra:r:drag' : 'slide:extra:0:0';
      act(move);
      const c = before.cannons[0];
      const added = 2 * SHOTS_PER_CELL;
      assert.deepEqual(sim.getState().cannons[0], { ...c, ammo: c.ammo + added, maxAmmo: c.maxAmmo + added });
      const drain = sim.drainEvents().find(e => e.type === 'sand_drain');
      assert.ok(drain.merged && drain.slotIndex === 0);
      checkExposure(sim);
      sim.tick(0.05);
      act('tool:undo');
      assert.deepEqual(sim.getState().cannons, before.cannons);
      if (phase === 'waiting') {
        assert.equal(before.needsRotate, true);
        sim.setAutoRotate(true);
        sim.tick(9);
        assert.ok(sim.getState().cannons.every(c => !c));
        assert.equal(sim.getState().remainingVoxels, 12 * SHOTS_PER_CELL);
      }
    }
  } finally {
    LEVELS[0] = original;
    sim.reset(1);
  }
}
for (const color of ['red', 'cocoa']) checkMerges(color);

// A frame can span three impacts. Check the simulated timestamps and the
// actual frame of delivery, including when slots 1–3 join an ongoing volley.
function checkBarrage(hz, mode) {
  const original = LEVELS[0];
  try {
    LEVELS[0] = railFixture();
    const interval = LEVELS[0].fireInterval;
    sim.reset(1);
    sim.setAutoRotate(false);
    const reveal = mode === 'reveal';
    if (!reveal) sim.setTurntableAngle(Math.PI);
    const events = [];
    let frame = 0;
    function runTo(seconds) {
      while (frame < hz * seconds) {
        sim.tick(1 / hz);
        frame++;
        for (const event of sim.drainEvents()) {
          if (event.type === 'cannon_fire') {
            assert.ok(event.elapsedSec > (frame - 1) / hz - 1e-9 && event.elapsedSec <= frame / hz + 1e-9);
          }
          events.push(event);
        }
        assert.equal(sim.getWaveQueueState().exact1to1Verified, true);
      }
    }
    act('tap_block:r');
    if (mode === 'late') runTo(1 / 30);
    for (const id of 'gba') act('tap_block:' + id);
    if (reveal) {
      runTo(0.4);
      assert.ok(sim.getState().cannons.every(c => c?.state === 'waiting'));
      sim.setTurntableAngle(Math.PI);
    }
    runTo(1);
    const shots = events.filter(e => e.type === 'cannon_fire');
    assert.equal(shots.length, 32);
    const fired = [0, 0, 0, 0];
    for (const [i, e] of shots.entries()) {
      const { slotIndex: slot, elapsedSec } = e;
      if (i) assert.ok(elapsedSec > shots[i - 1].elapsedSec, 'Coincident cannon shots');
      const first = (reveal ? 0.4 : 0.32) + slot * interval / 4;
      const delay = mode === 'late' && slot && first < 0.32 + 1 / 30 ? interval : 0;
      close(elapsedSec, first + delay + fired[slot]++ * interval);
    }
    assert.deepEqual(fired, [8, 8, 8, 8]);
    assert.ok(sim.getState().cannons.every(c => !c));
    sim.setTurntableAngle(0);
    act('tap_block:p');
    act('tap_block:p2');
    assert.equal(sim.getState().cannons[0].ammo, 40);
    runTo(4);
    const merged = events.filter(e => e.type === 'cannon_fire' && e.color === 'purple');
    assert.equal(merged.length, 40);
    for (const [i, e] of merged.entries()) close(e.elapsedSec, 1.32 + i * interval);
    const shattered = events.filter(e => e.type === 'voxel_shatter').map(e => e.voxelId);
    assert.deepEqual(shattered, [...shots, ...merged].map(e => e.voxelId));
    assert.equal(new Set(shattered).size, 72);
    return events;
  } finally {
    LEVELS[0] = original;
    sim.reset(1);
  }
}
for (const mode of ['simultaneous', 'late', 'reveal']) {
  const events = checkBarrage(30, mode);
  for (const hz of [60, 120]) assert.deepEqual(checkBarrage(hz, mode), events);
}
console.log('Four staggered cannons and a merged 40-shot burst matched at 30/60/120 Hz.');

// Exercise sustained fire with the actual dragon, auto-rotation and
// overlapping charges. Three six-cell refills join a twelve-shot load.
function dragonVolley(hz) {
  const game = new GameSimulation(50);
  const advance = frames => {
    for (let frame = 0; frame < frames; frame++) {
      game.tick(1 / hz);
      assert.equal(game.getWaveQueueState().exact1to1Verified, true);
    }
  };
  for (const id of '7 1 6 3 q1 q0 q6'.split(' ')) {
    assert.ok(game.applyAction('tap_block:' + id).accepted);
    advance(hz / 10);
  }
  const state = game.getState();
  const slot = state.cannons.find(c => c?.color === 'cocoa');
  assert.equal(slot.maxAmmo, 12 + 3 * 24);
  advance(4 * hz);
  const events = game.drainEvents();
  const cocoa = events.filter(e => e.color === 'cocoa');
  assert.deepEqual(cocoa.filter(e => e.type === 'sand_drain').map(e => [e.ammo, e.merged]),
    [[12, false], [24, true], [24, true], [24, true]]);
  const shots = cocoa.filter(e => e.type === 'cannon_fire');
  assert.ok(shots.length >= 72);
  for (const [i, shot] of shots.entries()) {
    assert.equal(shot.slotIndex, slot.slotIndex);
    close(shot.elapsedSec, shots[0].elapsedSec + i * state.fireInterval);
  }
  return events;
}
const dragonTrace = dragonVolley(30);
for (const hz of [60, 120]) assert.deepEqual(dragonVolley(hz), dragonTrace);
console.log('Lv50 auto-rotate matched at 30/60/120 Hz with 84 loaded and at least 72 uninterrupted shots.');

// After all gates unlock, Melt should select the strongest ice. Break ties
// in board order, and undo both the thaw and the tool charge.
function checkMeltIce() {
  const original = LEVELS[0];
  try {
    const def = railFixture();
    def.blocks[0].iceCount = 1;
    def.blocks[1].iceCount = def.blocks[2].iceCount = 3;
    LEVELS[0] = def;
    sim.reset(1);
    assert.deepEqual(meltTarget(sim.getState()), { blockId: 'g' });
    act('tool:melt');
    assert.deepEqual(sim.drainEvents(), [{ type: 'ice_melt', blockId: 'g', remainingIce: 0 }]);
    assert.deepEqual(sim.getState().blocks.slice(0, 3).map(b => b.iceCount), [1, 0, 3]);
    act('tool:undo');
    assert.deepEqual(sim.getState().blocks, def.blocks);
    assert.equal(sim.getState().tools.melt, 1);
  } finally {
    LEVELS[0] = original;
    sim.reset(1);
  }
}
checkMeltIce();

// The cap hides the center from above, and four pillars obscure the
// cardinal rays. A diagonal ray still reaches it between the pillars.
function checkRecess() {
  const def = LEVELS[0];
  const coords = [[0, 0, 0], [0, 1, 0], [2, 0, 0], [-2, 0, 0], [0, 0, 2], [0, 0, -2]];
  const golemVoxels = Array.from({ length: SHOTS_PER_CELL }, (_, row) => coords.map(([gx, gy, gz], i) => ({
    gx, gy: gy + 2 * row, gz, id: 'v' + row + '-' + i, color: i ? 'purple' : 'red', layer: 0, part: 'torso', depthFromSurface: 0,
  }))).flat();
  const piece = { ...def.blocks[0], cells: [{ dr: 0, dc: 0 }], ammo: SHOTS_PER_CELL };
  const engine = Engine.start({
    ...def, golemVoxels, blocks: [piece, railFixture().blocks.at(-1)], spawnQueue: [],
    bounds3d: { minX: -2, maxX: 2, minY: 0, maxY: 2 * SHOTS_PER_CELL - 1, minZ: -2, maxZ: 2 },
  }, 1);
  engine.state.autoRotate = false;
  engine.move({ blockId: '0', gateId: 'top', targetR: 0, targetC: 1 });
  for (let q = 0; q < 4; q++) {
    engine.setTurntableAngle(q * Math.PI / 2);
    engine.advance(1);
    assert.ok(engine.state.needsRotate);
    assert.equal(engine.state.remainingVoxels, golemVoxels.length);
  }
  engine.setTurntableAngle(Math.PI / 4);
  engine.advance(0.05);
  assert.equal(engine.state.remainingVoxels, golemVoxels.length - 1);
}
checkRecess();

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

// Four distinct colors buried in a solid purple shell: loss must wait for
// the last charge and must remain reversible even after the terminal event.
function checkJam() {
  const original = LEVELS[0], def = railFixture();
  const voxels = [];
  const height = 3 * SHOTS_PER_CELL;
  for (let gx = 0; gx < 7; gx++) for (let gy = 0; gy < height; gy++) for (let gz = 0; gz < 3; gz++) {
    const color = gy < 2 * SHOTS_PER_CELL && gz === 1 && gx > 0 && gx < 6 ? ['red', 'red', 'green', 'blue', 'amber'][gx - 1] : 'purple';
    voxels.push({ id: 'v' + voxels.length, color, gx, gy, gz, depthFromSurface: 0, layer: 0, part: 'torso' });
  }
  def.golemVoxels = voxels;
  def.bounds3d = { minX: 0, maxX: 6, minY: 0, maxY: height - 1, minZ: 0, maxZ: 2 };
  const { r, c, ...queued } = def.blocks.at(-1);
  def.spawnQueue = Array.from({ length: 9 }, (_, i) => {
    const cells = i === 8 ? queued.cells.slice(0, 3) : queued.cells;
    return { ...queued, id: 'q' + i, cells, ammo: cells.length * SHOTS_PER_CELL };
  });
  try {
    LEVELS[0] = def;
    sim.reset(1);
    for (const id of 'rgb') act('tap_block:' + id);
    sim.flushAnimations();
    assert.equal(sim.drainEvents().filter(e => e.type === 'slot_jam_warn').length, 1);
    act('tap_block:a');
    sim.tick(0.31);
    assert.equal(sim.getState().status, 'playing');
    assert.equal(sim.getState().failTip, null);
    // Keep the loaded slots and voxel lattice fixed, varying only how the
    // exposed blocks can be reached right before the last charge completes.
    for (const obstacle of ['lock', 'ice']) {
      const pending = sim.getState();
      if (obstacle === 'lock') {
        pending.gates.find(g => g.color === 'purple').locked = true;
        pending.blocks.find(b => b.id === 'extra').hasKey = true;
      } else {
        for (const b of pending.blocks) if (b.color === 'purple') b.iceCount = 1;
      }
      const branch = new Engine(pending);
      branch.advance(0.01);
      checkFailTip(branch.state);
      assert.match(branch.state.failTip, obstacle === 'lock' ? /KEY.*PURPLE/ : /ICE.*PURPLE/);
    }
    sim.tick(0.01);
    checkFailTip(sim.getState());
    assert.match(sim.getState().failTip, /CLEAR PURPLE FIRST/);
    assert.ok(sim.getState().cannons.every(c => c?.state === 'waiting' && !sim.getExposedColors()[c.color]));
    assert.equal(sim.drainEvents().filter(e => e.type === 'level_lost').length, 1);
    checkExposure(sim);
    act('tool:undo');
    assert.equal(sim.getState().status, 'playing');
    assert.equal(sim.getState().failTip, null);
    assert.equal(sim.getState().cannons.filter(Boolean).length, 3);
    sim.tick(0.1);
    assert.ok(!sim.drainEvents().some(e => e.type === 'slot_jam_warn'));
  } finally {
    LEVELS[0] = original;
  }
}

function checkFailTip(s) {
  assert.equal(s.status, 'lost');
  assert.ok(s.cannons.every(c => c && !s.exposedColorCounts[c.color]));
  assert.ok(s.failTip.length <= 38 && !/[\n\r]/.test(s.failTip));
  const tip = s.failTip;
  const needed = colors.find(c => s.exposedColorCounts[c] && tip.includes(c.toUpperCase()));
  assert.ok(needed, 'Missing exposed color in ' + tip);
  const blocks = s.blocks.filter(b => b.color === needed);
  if (tip.includes('KEY')) {
    assert.ok(s.gates.some(g => g.color === needed && g.locked));
    assert.ok(!s.gates.some(g => g.color === needed && !g.locked));
    assert.ok(s.blocks.some(b => b.hasKey));
  } else if (tip.includes('ICE')) {
    assert.ok(blocks.length && blocks.every(b => b.iceCount));
  } else {
    const buried = s.cannons.find(c => tip.includes(c.color.toUpperCase()));
    assert.ok(buried && tip.includes('BURIED'));
  }
}

// Exercise losses through public actions on actual boards. Stop after the
// first jam per board. Relief boards are allowed to be impossible to jam.
function checkRealLoss(def) {
  let seed = 42;
  for (let attempt = 0; attempt < 32; attempt++) {
    sim.reset(def.level);
    for (;;) {
      const before = sim.getState();
      const moves = core.drainChoices(before);
      assert.ok(moves.length, 'No legal drain on Lv ' + def.level);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const { blockId, gateId } = moves[Math.floor(seed * moves.length / 4294967296)];
      const action = 'drain:' + blockId + ':' + gateId;
      act(action);
      sim.flushAnimations();
      const s = sim.getState();
      if (s.status === 'won') break;
      if (s.status === 'playing') continue;
      checkFailTip(s);
      if (before.cannons.filter(Boolean).length === 3) {
        const hint = computeHintMove(before);
        if (hint?.gateId) {
          const { color } = before.blocks.find(b => b.id === hint.blockId);
          assert.ok(before.exposedColorCounts[color] || before.cannons.some(c => c?.color === color),
            'Hint would cause a four-color jam on Lv ' + def.level);
        }
      }
      checkExposure(sim);
      const undo = performance.now();
      act('tool:undo');
      assert.ok(performance.now() - undo < 300);
      const restored = sim.getState();
      for (const k of ['status', 'failTip', 'spawnQueue', 'blocks', 'gates', 'cannons', 'golemVoxels']) {
        assert.deepEqual(restored[k], before[k]);
      }
      act(action);
      sim.flushAnimations();
      assert.equal(sim.getState().failTip, s.failTip);
      const retry = performance.now();
      act('ui:retry');
      assert.ok(performance.now() - retry < 300);
      assert.deepEqual(sim.getState(), new GameSimulation(def.level).getState());
      return;
    }
  }
  assert.equal(def.levelTag, 'relief', 'No real jam on Lv ' + def.level);
}

// Turning to the front empties Cocoa at move 5. After the merge at
// move 6 the same turn jams the whole rail.
function checkWaffleUndo(spent, midGame = false, extraSlides = 0) {
  const game = new GameSimulation(4);
  const tap = id => assert.ok(game.applyAction('tap_block:' + id).accepted, id);
  for (let i = 0; i < spent; i++) {
    tap('5');
    assert.ok(game.applyAction('tool:undo').accepted);
  }
  game.rotateTurntableBy(Math.PI);
  for (const id of '03457') {
    tap(id);
    game.tick(0.1);
  }
  const viable = game.getState();
  tap('q1');
  game.tick(0.6);
  const merged = game.getState();
  assert.equal(merged.status, 'playing');
  assert.ok(viable.cannons.every(Boolean) && merged.cannons.every(c => c?.state === 'waiting'));
  // Sliding while all four slots wait must not evict the latest viable volley.
  for (let i = 0; i <= extraSlides; i++) {
    assert.ok(game.applyAction(i % 2 ? 'slide:2:3:3' : 'slide:2:3:4').accepted);
    game.tick(0.1);
  }
  if (!midGame) {
    game.rotateTurntableBy(Math.PI);
    game.tick(1.5);
    checkFailTip(game.getState());
    assert.equal(game.getState().remainingVoxels, 273);
    assert.ok(game.getState().autoRotateResumeIn > 0);
  }
  const before = game.getState();
  assert.equal(before.moves, 7 + extraSlides);
  assert.ok(game.applyAction('tool:undo').accepted);
  const restored = game.getState(), target = midGame ? merged : viable;
  assert.equal(restored.status, 'playing');
  assert.equal(restored.moves, target.moves);
  assert.equal(game.getWaveQueueState().exact1to1Verified, true);
  assert.equal(restored.tools.undo, before.tools.undo - 1);
  assert.equal(restored.undosUsed, spent + 1);
  for (const key of ['autoRotate', 'turntableAngle', 'autoRotateResumeIn']) assert.equal(restored[key], before[key]);
  // Facing can switch a waiting cannon to firing, without consuming any ammo.
  const expected = new Engine(target);
  expected.setTurntableAngle(before.turntableAngle);
  for (const key of ['blocks', 'spawnQueue', 'cannons', 'golemVoxels', 'elapsedSec']) {
    assert.deepEqual(restored[key], expected.state[key]);
  }
  assert.deepEqual(game.drainEvents(), []);
  if (midGame) return;
  const doomed = new Engine(merged);
  doomed.setTurntableAngle(before.turntableAngle, before.autoRotateResumeIn);
  doomed.advance(1.5);
  assert.equal(doomed.state.status, 'lost');
  for (let i = 0; i < 120; i++) game.tick(1 / 60);
  assert.equal(game.getState().status, 'playing');
  assert.ok(game.getState().cannons.includes(null));
  tap('q0');
  assert.equal(game.getState().moves, 6);
}
checkWaffleUndo(0, true);
checkWaffleUndo(0);
checkWaffleUndo(2);
checkWaffleUndo(2, false, 6);
console.log('Lv4 move 7: mid-game Undo restores 6, lost Undo restores 5 and stays playable for 2s even on the last charge.');
checkJam();
for (const def of LEVELS.slice(2)) checkRealLoss(def);
for (const strategy of ['naive', 'smart']) {
  const run = () => simulateMonteCarlo(LEVELS[49], 32, 42, strategy);
  const trial = run();
  assert.deepEqual(trial, run());
  assert.equal(trial.wins + trial.jams, trial.runs);
  assert.equal(trial.stuck, 0);
  assert.equal(trial.winRate, trial.wins / trial.runs);
}
console.log('Merge phases, seeded bots, genuine tray losses, fail tips, Undo and retry passed.');

function act(action) {
  assert.ok(sim.applyAction(action).accepted, action);
}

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
act('tap_block:' + core.drains(sim.getState())[0].blockId);
act('tool:undo');
assert.equal(sim.getState().tools.melt, 0);
act('tool:undo');
assert.equal(sim.getState().tools.melt, 1);
assert.equal(sim.getState().undosUsed, 2);

function mastery(extraSlides, hints, pause = false) {
  sim.reset(1);
  if (hints) act('tool:hint');
  for (let i = 0; i < extraSlides; i++) {
    act(i % 2 ? 'slide:0:1:1' : 'slide:0:0:0');
    if (!i && hints === 2) act('tool:hint');
  }
  while (sim.getState().status === 'playing') {
    const id = sim.getState().blocks.some(b => b.id === '0') ? '0' : core.drains(sim.getState())[0].blockId;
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
  assert.equal(won.moves, LEVELS[0].blocks.length + LEVELS[0].spawnQueue.length + extraSlides);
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
const next = core.drains(sim.getState()).find(d => {
  const b = sim.getState().blocks.find(b => b.id === d.blockId);
  return sim.getTargetableVoxels(0, b.color).length && d.path.length < 6;
});
sim.setTurntableAngle(0);
act('tap_block:' + next.blockId);
sim.tick(0.30);
assert.equal(sim.getState().combo, first.ammo);
sim.tick(0.03);
assert.equal(sim.getState().combo, first.ammo + 1);
console.log('Hint replay, Melt preview and refunds, mastery stars, bonus and combo decay passed.');
