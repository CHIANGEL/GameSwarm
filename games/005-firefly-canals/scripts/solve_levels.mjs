import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Load the same TypeScript modules as the game, without a dev server or a build directory.
const { outputFiles } = await build({
  stdin: {
    contents: `
      export { CHAPTERS, LEVELS, previousCircuit, previousV3Circuit } from './levels.ts';
      export { CHARMS, MAX_CHARMS, evaluateBridgeStep } from './charms.ts';
      export { forcedChainTo, solveFromCurrentState, solveLevelExact, runMonteCarloWalks } from './solver.ts';
      export { GameSimulation } from './simulation.ts';
    `,
    resolveDir: fileURLToPath(new URL('../src/core/', import.meta.url)),
  },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const {
  CHAPTERS, LEVELS, previousCircuit, previousV3Circuit, CHARMS, MAX_CHARMS, evaluateBridgeStep,
  forcedChainTo, solveFromCurrentState, solveLevelExact, runMonteCarloWalks, GameSimulation,
} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const side = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
const inBox = (point, left, right, top, bottom) =>
  point.x >= left && point.x <= right && point.y >= top && point.y <= bottom;

// Use an even subdivision count so the badge location at t=1/2 is exact.
const subdivisions = 128;
function sampleCurve(a, ctrl, b) {
  const points = [a];
  for (let i = 1; i < subdivisions; i++) {
    const t = i / subdivisions, u = 1 - t;
    points.push({
      x: u * u * a.x + 2 * u * t * ctrl.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * ctrl.y + t * t * b.y,
    });
  }
  points.push(b);
  return points;
}

function curvesCross(first, second) {
  for (let i = 1; i < first.length; i++) {
    const a = first[i - 1], b = first[i];
    for (let j = 1; j < second.length; j++) {
      const c = second[j - 1], d = second[j];
      // Curves may meet at the same dock. Only endpoints share an object.
      if (a === c || a === d || b === c || b === d) continue;
      if (Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.max(c.x, d.x) < Math.min(a.x, b.x) ||
          Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.max(c.y, d.y) < Math.min(a.y, b.y)) continue;
      if (side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0) return true;
    }
  }
  return false;
}

function checkMap({ nodes, edges, startNodeId, cottages, trees }, check) {
  const docks = new Map(nodes.map(n => [n.id, n]));
  const ids = new Set(edges.map(e => e.id));
  check(docks.size === nodes.length && ids.size === edges.length, 'duplicate dock or edge ID');
  check(docks.has(startNodeId), 'unknown starting dock');
  for (const [i, node] of nodes.entries()) {
    check(inBox(node, 0.12, 0.88, 0.14, 0.84), `dock ${node.id} outside bounds`);
    check(nodes.slice(0, i).every(n => distance(n, node) >= 0.16 - 1e-9), `crowded dock ${node.id}`);
    const degree = edges.filter(e => e.from === node.id || e.to === node.id).length;
    check(degree > 0 && degree <= 4, `dock ${node.id} has degree ${degree}`);
  }
  const curves = [];
  for (const edge of edges) {
    const a = docks.get(edge.from), b = docks.get(edge.to);
    check(a && b && a !== b, `invalid endpoints on ${edge.id}`);
    if (!a || !b) continue;
    check(inBox(edge.ctrl, 0.08, 0.92, 0.10, 0.90), `control point outside board on ${edge.id}`);
    check(Math.abs(side(a, b, edge.ctrl)) > 1e-9, `uncurved edge ${edge.id}`);
    const points = sampleCurve(a, edge.ctrl, b);
    for (const other of curves) {
      check(!curvesCross(points, other.points), `canals ${edge.id} and ${other.edge.id} intersect`);
      const { from, to, ctrl } = other.edge;
      if ((from === a.id && to === b.id) || (from === b.id && to === a.id)) {
        check(side(a, b, ctrl) * side(a, b, edge.ctrl) < 0, `parallel canals bow together at ${edge.id}`);
      }
    }
    curves.push({ edge, points });
  }
  const landmarks = [...nodes, ...curves.flatMap(c => c.points)];
  const scenery = [];
  for (const [kind, items] of Object.entries({ cottages, trees })) {
    check(items.length >= 4 && items.length <= 8, `expected 4–8 ${kind}`);
    for (const [i, item] of items.entries()) {
      check(inBox(item, 0, 1, 0, 1) && landmarks.every(p => distance(p, item) >= 0.08 - 1e-9),
        `${kind}[${i}] outside board or too close to a dock or canal`);
      check(scenery.every(p => distance(p, item) >= 0.08 - 1e-9), `overlapping scenery at ${kind}[${i}]`);
      scenery.push(item);
    }
  }
  check(cottages.every(c => c.nearEdgeIds.length && c.nearEdgeIds.every(id => ids.has(id))), 'missing cottage edge');
}

const bridgeKinds = {
  add_coral: ['add', '+', 2, 4], add_honey: ['add', '+', 5, 7],
  mul_windmill: ['mul', '×', 2, 2], mul_lighthouse: ['mul', '×', 3, 3],
  sub_fog: ['sub', '-', 2, 3], div_whirlpool: ['div', '÷', 2, 3],
};

function checkPacing(level, dock) {
  const { level: n, chapter, edges, baseScore, targetScore, star2Score, star3Score } = level;
  const [min, max] = n <= 3 ? [n + 3, n + 3] : n <= 10 ? [7, 9] : n <= 20 ? [9, 11] : n <= 30 ? [9, 12] : [10, 12];
  assert.equal(chapter, Math.ceil(n / 10));
  const tag = ['boss', 'normal', 'normal', 'normal', 'hard', 'relief', 'normal', 'normal', 'normal', 'hard'][n % 10];
  assert.equal(level.tag, tag);
  assert(edges.length >= min && edges.length <= max);
  const directed = edges.filter(e => e.directed).length;
  assert(n <= 8 ? directed === 0 : directed >= 1 && directed <= 2, 'rapid progression');
  for (const { bridge: { kind, op, value, label } } of edges) {
    const [expectedOp, sign, lo, hi] = bridgeKinds[kind];
    assert(Number.isInteger(value) && value >= lo && value <= hi);
    assert.equal(op, expectedOp);
    assert.equal(label, sign + value);
  }
  const operatorsUsed = [...new Set(edges.map(e => e.bridge.op))].sort();
  const expected = n < 3 ? ['add', 'mul'] : n < 6 ? ['add', 'mul', 'sub'] : ['add', 'div', 'mul', 'sub'];
  assert.deepEqual(operatorsUsed, expected);
  const labels = edges.map(e => e.bridge.label);
  assert(labels.includes('×2'));
  assert.equal(labels.includes('×3'), n >= 11);
  if (n === 12) assert(labels.includes('÷3'));
  if (n >= 6 && n <= 11) assert(labels.includes('÷2') && !labels.includes('÷3'));
  if (n === 1) {
    assert.deepEqual(labels, ['+3', '+2', '+2', '×2']);
    assert.deepEqual([baseScore, targetScore, star2Score, star3Score], [2, 14, 16, 18]);
    assert.deepEqual([dock.minScore, dock.maxScore, dock.passingPaths, dock.failingPaths], [11, 18, 1, 1]);
  }
  if (n === 2) {
    assert.equal(baseScore, 2);
    assert.equal(dock.totalValidPaths, 6);
    assert.equal(dock.minScore, 22);
    assert.equal(targetScore, 32);
  }
  const passRatio = dock.passingPaths / dock.totalValidPaths;
  return { directed, operatorsUsed, passRatio };
}

// Independent of the solver's adjacency list and score. Include terminal
// dead ends so shortcuts that silently ban a bad choice fail the audit too.
function* routes(level, node, path = []) {
  let stuck = true;
  for (const edge of level.edges) {
    if (path.includes(edge.id)) continue;
    if (edge.from !== node && (edge.directed || edge.to !== node)) continue;
    stuck = false;
    yield* routes(level, edge.from === node ? edge.to : edge.from, [...path, edge.id]);
  }
  if (stuck) yield path;
}

const divisions = new Set();
function cross(sim, id) {
  const s = sim.getState();
  const preview = sim.getJunctionPreviews().find(p => p.edgeId === id);
  assert(preview && sim.canTraverseEdge(id), 'blocked legal move ' + id);
  const { op, value } = preview.bridge;
  const has = charm => s.equippedCharms.includes(charm);
  const previous = s.steps.at(-1);
  const ordinal = s.moves + 1;
  const legacy = sim.getCurrentLevel().legacyCharms;
  const beforeFirstMul = !s.steps.some(step => step.deltaLabel.startsWith('×'));
  const twin = has('twin_windmill') && op === 'mul' && beforeFirstMul && (legacy || ordinal >= 5);
  const echo = has('echo_bell') && (legacy ? ordinal % 4 === 0 : ordinal === 4);
  const factor = value + Number(twin);
  const copies = echo ? 2 : 1;
  // Compute both copies at once, independently of evaluateBridgeStep's loop.
  let expected = {
    add: s.score + value * copies,
    sub: Math.max(0, s.score - value * copies),
    mul: s.score * factor ** copies,
    div: Math.floor(s.score / value ** copies),
  }[op];
  if (ordinal === 1 && has('golden_oar')) expected += legacy ? 2 : 1;
  if (op === 'add' && has('firefly_jar') && (legacy || beforeFirstMul)) expected++;
  if (op === 'add' && previous?.deltaLabel.startsWith('+') && has('clover_compass')) expected += legacy ? 3 : 1;
  if (ordinal === s.totalEdges && has('rainbow_lantern')) expected += legacy ? 3 : 2;

  const action = sim.tryTraverseEdge(id);
  const after = sim.getState();
  const step = after.steps.at(-1);
  if (after.alternateDockNodeId !== null) {
    assert.notEqual(after.alternateDockNodeId, s.startNodeId);
    assert(after.alternateDockBestScore > after.score && after.alternateDockBestScore >= after.targetScore);
  } else assert.equal(after.alternateDockBestScore, null);
  assert(action.accepted && action.bridgeOp === op && after.lastEvent.bridgeOp === op);
  assert.equal(preview.scoreBefore, s.score);
  assert.equal(preview.toNodeId, after.currentNodeId);
  assert.equal(preview.willExceedTarget, expected >= s.targetScore);
  assert.equal(preview.scoreAfter, expected);
  assert.equal(action.score, expected);
  assert.equal(step.scoreAfter, expected);
  assert.deepEqual(step.breakdown, preview.breakdown);
  assert(step.breakdown.every(b => Number.isSafeInteger(b.scoreAfter) && b.scoreAfter >= 0));
  assert.equal(step.breakdown.at(-1).scoreAfter, expected);
  assert.equal(step.deltaLabel, step.breakdown.map(b => b.label).join(''));
  assert.deepEqual(step.triggeredCharms, step.breakdown.map(b => b.charmId).filter(Boolean));
  if (op === 'div') {
    assert.deepEqual(step.breakdown[0], { label: '÷' + value, scoreAfter: Math.floor(s.score / value) });
    if (echo) assert.deepEqual(step.breakdown[1], {
      label: '÷' + value, scoreAfter: Math.floor(s.score / value ** 2), charmId: 'echo_bell',
    });
    if (s.equippedCharms.length === 1) {
      const charm = s.equippedCharms[0];
      divisions.add(charm + value);
      if (ordinal === 1 && has('golden_oar')) divisions.add('first' + value);
      if (ordinal === s.totalEdges && has('rainbow_lantern')) divisions.add('last' + value);
      if (echo && ordinal === 4) divisions.add('echo' + value);
    }
  }
}

// Verify both the programmatic and UI gates. Neither should mutate a failed run.
function checkLock(sim, reason) {
  const lost = sim.getState();
  assert.deepEqual([lost.status, lost.lossReason, lost.starsEarned, lost.otterMood], ['lost', reason, 0, 'dizzy']);
  assert.equal(sim.advanceLevel(), false);
  assert.equal(sim.applyAction('ui_next').accepted, false);
  assert.equal(sim.getState(), lost);
}

function play(sim, path) {
  for (const id of path) cross(sim, id);
  const s = sim.getState();
  if (s.moves < s.totalEdges) checkLock(sim, 'dead_end');
  else if (s.score < s.targetScore) checkLock(sim, 'score_short');
  else {
    const stars = s.score >= s.star3Score ? 3 : s.score >= s.star2Score ? 2 : 1;
    assert.deepEqual([s.status, s.lossReason, s.starsEarned, s.otterMood], ['won', 'none', stars, 'win']);
  }
  return s;
}

function launch(sim, start) {
  sim.reset();
  if (sim.getState().startNodeId !== start) assert(sim.applyAction('start:' + start).accepted);
  const s = sim.getState();
  assert.equal(s.moves, 0);
  const launchBonus = sim.getCurrentLevel().legacyCharms ? 2 : 1;
  assert.equal(s.score, s.baseScore + (s.equippedCharms.includes('rainbow_lantern') ? launchBonus : 0));
}

function checkRecovery(sim, start, path, winners) {
  launch(sim, start);
  const loss = play(sim, path);
  assert.equal(loss.status, 'lost');
  // Find the longest shared prefix with ANY winning route, including
  // non-optimal wins. A dock with no winning trail must restart elsewhere.
  let keep = 0;
  for (const win of winners) {
    let i = 0;
    while (i < path.length && path[i] === win[i]) i++;
    keep = Math.max(keep, i);
  }
  assert(sim.applyAction('ui_hint').accepted);
  assert.equal(sim.getState().hintMode, 'rewind');
  assert.equal(sim.getState().hintRewindCount, path.length - keep);
  assert.deepEqual(sim.getState().hintEdgeIds, []);
  assert(sim.applyAction('ui_rewind_hint').accepted);
  const fork = sim.getState();
  assert.equal(fork.startNodeId, winners.length ? start : sim.getCurrentLevel().startNodeId);
  assert.deepEqual(fork.steps, loss.steps.slice(0, keep));
  assert.equal(fork.score, loss.steps[keep].scoreBefore);
  for (let i = keep; i < loss.totalEdges; i++) {
    const { hintMode, hintEdgeIds } = sim.getState();
    assert.equal(hintMode, 'continue');
    assert.equal(hintEdgeIds.length, 1);
    cross(sim, hintEdgeIds[0]);
    sim.requestHint();
  }
  assert.equal(sim.getState().status, 'won');
}

function checkExact(level, solution, trails) {
  const { targetScore, star2Score, star3Score } = level;
  const { totalValidPaths, minScore, maxScore, passingPaths, failingPaths } = solution;
  assert.equal(solution.truncated, false);
  assert(totalValidPaths >= (level.level === 1 ? 2 : level.level <= 3 ? 4 : 8));
  assert(minScore < targetScore && targetScore <= maxScore);
  assert(targetScore < star2Score && star2Score < star3Score && star3Score <= maxScore);
  assert(maxScore * 100 >= targetScore * 115, 'less than 15% headroom');
  assert(passingPaths > 0 && failingPaths > 0 && passingPaths + failingPaths === totalValidPaths);
  assert.equal(totalValidPaths, trails.length);
  assert.equal(passingPaths, trails.filter(p => p.score >= targetScore).length);
  const scores = trails.map(p => p.score);
  assert.equal(minScore, Math.min(...scores));
  assert.equal(maxScore, Math.max(...scores));
  assert.deepEqual(solution.bestPath, trails.find(p => p.score === maxScore));
  assert.deepEqual(solution.worstPath, trails.find(p => p.score === minScore));
}

function auditRoutes(level, dock, global) {
  const sim = new GameSimulation(level.level);
  const trails = [], lowScoreDocks = [];
  const bestByStart = new Map();
  let deadEnds = 0, recoveries = 0;
  for (const { id } of level.nodes) {
    const paths = [...routes(level, id)];
    const complete = paths.filter(p => p.length === level.edges.length);
    if (!complete.length) {
      sim.reset();
      assert(!sim.selectStartNode(id));
      continue;
    }
    const winners = [];
    for (const edgeIds of paths) {
      launch(sim, id);
      const s = play(sim, edgeIds);
      if (s.lossReason === 'dead_end') {
        recoverDeadEnd(sim);
        deadEnds++;
        continue;
      }
      if (s.status === 'won') winners.push(edgeIds);
      trails.push({ startNodeId: id, edgeIds, score: s.score });
      bestByStart.set(id, Math.max(bestByStart.get(id) ?? 0, s.score));
    }
    if (!winners.length) lowScoreDocks.push(id);
    if (level.level === 6 && id === level.startNodeId) {
      assert.equal(level.edges.find(e => e.id === dock.bestPath.edgeIds[0]).bridge.label, '÷2');
    }
    const short = complete.find(p => !winners.includes(p));
    const stuck = paths.find(p => p.length < level.edges.length);
    for (const path of [short, stuck]) {
      if (!path) continue;
      checkRecovery(sim, id, path, winners);
      recoveries++;
    }
  }
  assert.deepEqual(sim.getState().validStartNodeIds, [...bestByStart.keys()]);
  assert.deepEqual(global.bestScoreByStart, bestByStart);
  const lowDock = { 3: 'E', 21: 'F' }[level.level];
  if (lowDock) {
    launch(sim, lowDock);
    assert.equal(sim.getState().startDockBestScore, bestByStart.get(lowDock));
    assert(sim.getState().startDockBestScore < level.targetScore, 'lost low dock ' + level.level + lowDock);
  }
  checkExact(level, global, trails);
  const defaults = trails.filter(p => p.startNodeId === level.startNodeId);
  checkExact(level, dock, defaults);
  const nearMissPaths = defaults.filter(({ score }) =>
    score * 10 >= level.targetScore * 8 && score * 10 <= level.targetScore * 9).length;
  if (level.level >= 3) assert(nearMissPaths > 0, 'missing a 10–20% shortfall on Night ' + level.level);
  return { lowScoreDocks, deadEnds, recoveries, nearMissPaths };
}

function reload(sim) {
  const fresh = new GameSimulation();
  const checkpoint = sim.getCheckpoint();
  assert(fresh.restoreCheckpoint(JSON.parse(JSON.stringify(checkpoint))));
  assert.deepEqual(fresh.getCheckpoint(), checkpoint);
  assert.equal(fresh.getState().totalCrowns, checkpoint.crownedLevels.length);
  for (const key of ['level', 'maxUnlockedLevel', 'bestStarsByLevel', 'crownedLevels']) {
    assert.deepEqual(fresh.getState()[key], checkpoint[key]);
  }
  if (sim.getState().status !== 'playing') {
    const restored = fresh.getState();
    for (const key of ['status', 'startNodeId', 'currentNodeId', 'visitedEdgeIds', 'steps',
                       'validStartNodeIds', 'alternateDockBestScore', 'alternateDockNodeId', 'isMasterDock',
                       'moves', 'score', 'starsEarned', 'otterMood', 'charmChoices']) {
      assert.deepEqual(restored[key], sim.getState()[key], 'reload changed ' + key);
    }
    assert.equal(restored.otterMood, 'win');
    const corrupt = structuredClone(checkpoint);
    corrupt.completedState.score++;
    assert(!fresh.restoreCheckpoint(corrupt));
  }
  assert(!fresh.restoreCheckpoint({ ...checkpoint, version: 2 }));
  assert(!fresh.restoreCheckpoint({ ...checkpoint, equippedCharms: ['unknown'] }));
  assert.deepEqual(fresh.getCheckpoint(), checkpoint);
  return fresh;
}

const sail = new GameSimulation();
const chain = (kind, id) => forcedChainTo(sail.getCurrentLevel(), sail.getState(), kind, id);
assert.deepEqual(chain('node', 'B'), ['e1']);
assert.deepEqual(chain('edge', 'e4'), ['e4']);
assert.equal(chain('node', 'C'), null);
assert(sail.tryTraverseEdge('e1').accepted);
assert.deepEqual(chain('node', 'A'), ['e2', 'e3', 'e4']);
assert.deepEqual(chain('edge', 'e3'), ['e2', 'e3']);
assert.equal(chain('edge', 'e1'), null);
assert.deepEqual(sail.getState().visitedEdgeIds, ['e1']);
sail.reset(2);
assert(sail.tryTraverseEdge('e1').accepted);
assert.equal(chain('edge', 'e3'), null); // The choice at C belongs to the player.
sail.reset(9);
assert.equal(chain('edge', 'e3'), null); // D → A is the first one-way current.
assert(!sail.tryTraverseEdge('e3').accepted);
assert(sail.selectStartNode('D'));
assert.deepEqual(chain('node', 'A'), ['e3']);

const reverse = new GameSimulation();
assert.equal(reverse.advanceLevel(), false);
assert.equal(play(reverse, ['e4', 'e3', 'e2', 'e1']).score, 11);
checkLock(reverse, 'score_short');
assert(reverse.undoLastStep());
assert(reverse.applyAction('ui_hint').accepted);
assert.equal(reverse.getState().hintRewindCount, 3);
assert(reverse.applyAction('ui_rewind_hint').accepted);
assert.deepEqual(reverse.getState().hintEdgeIds, ['e1']);
assert.equal(play(reverse, ['e1', 'e2', 'e3', 'e4']).score, 18);

// On Night 3, taking +6 into the fog and then chasing both multipliers
// misses by four. Starting with +5 and adding +3 before doubling wins.
const fog = new GameSimulation(3);
assert.equal(play(fog, ['e1', 'e2', 'e5', 'e4', 'e3', 'e6']).score, 28);
checkLock(fog, 'score_short');
assert(!fog.selectLevel(4));
fog.reset();
assert.equal(play(fog, ['e6', 'e3', 'e4', 'e5', 'e2', 'e1']).starsEarned, 3);
assert(fog.selectLevel(4));
assert(fog.applyAction('level:3').accepted);
assert.equal(play(fog, ['e1', 'e2', 'e3', 'e4', 'e5', 'e6']).starsEarned, 2);
assert.equal(reload(fog).getState().bestStarsByLevel[3], 3);

// Recreate each old win and exercise the same fallback as the browser.
for (const [level, start, route, target, score, markers = [], equippedCharms = []] of [
  [2, 'A', '12345', 19, 28, [{ edgeId: 'e5', deltaLabel: '×2' }]],
  [2, 'A', '12345', 23, 28],
  [3, 'D', '456123', 29, 44],
  [4, 'A', '1234765', 40, 56, [{ edgeId: 'e6', fromNodeId: 'F' }]],
  [4, 'A', '1234567', 40, 58],
  [4, 'A', '1234567', 40, 66, [], ['golden_oar']],
]) {
  const current = LEVELS[level - 1];
  LEVELS[level - 1] = previousCircuit(level, markers);
  const old = new GameSimulation(level);
  if (equippedCharms.length) assert(old.restoreCheckpoint({ ...old.getCheckpoint(), equippedCharms }));
  if (start !== 'A') assert(old.selectStartNode(start));
  for (const id of route) assert(old.tryTraverseEdge('e' + id).accepted);
  const saved = old.getCheckpoint();
  delete saved.crownedLevels;
  delete saved.maxUnlockedLevel;
  LEVELS[level - 1] = current;
  const fresh = new GameSimulation();
  assert(!fresh.restoreCheckpoint(saved));
  LEVELS[level - 1] = previousCircuit(level, saved.completedState.steps);
  assert(fresh.restoreCheckpoint(saved));
  const restored = fresh.getState();
  assert.deepEqual([restored.status, restored.targetScore, restored.score], ['won', target, score]);
  if (level === 4) assert.equal(fresh.getCurrentLevel().edges[5].directed, route === '1234567');
  LEVELS[level - 1] = current;
}

// Last v1 release. A completed board or pending deal survives the upgrade,
// and the next launch must return to the new layout.
const v1Best = [18, 33, 44, 45, 70, 94, 90, 102, 96, 112, 130, 153, 166, 174, 171, 168, 194, 258, 254, 291];
for (const [index, current] of LEVELS.slice(0, v1Best.length).entries()) {
  const { level } = current;
  const markers = [
    { edgeId: 'e1', deltaLabel: level === 4 ? '+6' : '+5' },
    { edgeId: 'e5', toNodeId: 'C' }, { edgeId: 'e6', fromNodeId: 'C' },
  ];
  const previous = previousCircuit(level, markers);
  const { bestPath } = solveLevelExact(previous, [], { fromStartOnly: true });
  assert.equal(bestPath.score, v1Best[index], 'v1 Night ' + level);
  LEVELS[index] = previous;
  const old = new GameSimulation(level);
  play(old, bestPath.edgeIds);
  if (level % 3 === 0) old.advanceLevel();
  const saved = old.getCheckpoint();
  delete saved.maxUnlockedLevel;
  LEVELS[index] = current;
  const fresh = new GameSimulation();
  if (!fresh.restoreCheckpoint(saved)) {
    LEVELS[index] = previousCircuit(level, saved.completedState.steps);
    assert(fresh.restoreCheckpoint(saved));
    LEVELS[index] = current;
  }
  assert.deepEqual(fresh.getCheckpoint(), { ...saved, maxUnlockedLevel: level + 1 });
  fresh.reset();
  assert.equal(fresh.getState().targetScore, current.targetScore);
}

// v2 also stored version 1 checkpoints. Check the original scores, replay
// each saved win on its own circuit and resume v3 on the next retry.
const v2Best = [18, 38, 42, 52, 56, 60, 62, 66, 74, 84, 87, 102, 105, 116, 120, 126, 162, 188, 204, 276];
for (const [index, expected] of v2Best.entries()) {
  const current = LEVELS[index], night = index + 1;
  const marker = { edgeId: night === 3 ? 'e3' : 'e1', deltaLabel: ['+5', '-3', '+6'][night - 3] ?? '÷2' };
  if (night > 2) LEVELS[index] = previousCircuit(night, [marker]);
  const old = new GameSimulation(night);
  const { bestPath } = solveLevelExact(LEVELS[index], [], { fromStartOnly: true });
  assert.equal(bestPath.score, expected);
  play(old, bestPath.edgeIds);
  if (night % 3 === 0) old.advanceLevel();
  const saved = old.getCheckpoint();
  delete saved.maxUnlockedLevel;
  LEVELS[index] = current;
  const fresh = new GameSimulation();
  if (!fresh.restoreCheckpoint(saved)) {
    LEVELS[index] = previousCircuit(night, saved.completedState.steps);
    assert(fresh.restoreCheckpoint(saved), 'v2 Night ' + night);
    LEVELS[index] = current;
  }
  assert.deepEqual(fresh.getCheckpoint(), { ...saved, maxUnlockedLevel: night + 1 });
  fresh.reset();
  assert.equal(fresh.getState().targetScore, current.targetScore);
}

const charmIds = Object.keys(CHARMS);
const sets = [[]];
for (const id of charmIds) {
  sets.push(...sets.filter(group => group.length < MAX_CHARMS).map(group => [...group, id]));
}
assert.equal(sets.length, 57); // All subsets of six, up to four at a time.
const campaignPicks = ['clover_compass', 'twin_windmill', 'echo_bell', 'firefly_jar'];
const firstCardPicks = ['clover_compass', 'golden_oar', 'rainbow_lantern', 'firefly_jar'];

// Scores from the old builds. Saved wins and pending drafts use both the
// original canals and their original charm arithmetic until the next reset.
for (const [night, picks, expected, circuit = previousV3Circuit] of [
  [6, campaignPicks, 78, previousCircuit], [10, firstCardPicks, 119, previousCircuit],
  [7, campaignPicks, 78], [10, campaignPicks, 343], [18, firstCardPicks, 276],
  [39, campaignPicks, 1582], [40, firstCardPicks, 865],
]) {
  const equippedCharms = picks.slice(0, [3, 6, 9, 10].filter(n => n < night).length);
  const current = LEVELS[night - 1];
  const old = circuit(night, [{ edgeId: 'e1', deltaLabel: '÷2' }]);
  LEVELS[night - 1] = old;
  const sim = new GameSimulation(night);
  assert(sim.restoreCheckpoint({ ...sim.getCheckpoint(), equippedCharms }));
  const { bestPath } = solveLevelExact(old, equippedCharms, { fromStartOnly: true });
  assert.equal(play(sim, bestPath.edgeIds).score, expected, 'legacy charms Night ' + night);
  if (night === 6 || night === 10) assert(sim.advanceLevel() && sim.getState().status === 'charm_select');
  const restored = reload(sim);
  LEVELS[night - 1] = current;
  launch(restored, current.startNodeId);
  assert.equal(restored.getState().targetScore, current.targetScore);
}

function pathStats(solution) {
  const { totalValidPaths, passingPaths, failingPaths, minScore, maxScore, bestPath, worstPath, truncated } = solution;
  return {
    totalEulerPaths: totalValidPaths, passingPaths, failingPaths, passRatio: passingPaths / totalValidPaths,
    minScore, maxScore, bestPath, worstPath, truncated,
  };
}

function auditCharms(level, dock, global) {
  const sim = new GameSimulation(level.level);
  const fresh = sim.getCheckpoint();
  const complete = [...routes(level, level.startNodeId)].filter(p => p.length === level.edges.length);
  const representative = [];
  for (const equippedCharms of sets.slice(1)) {
    assert(sim.restoreCheckpoint({ ...fresh, equippedCharms }));
    const local = solveLevelExact(level, equippedCharms, { fromStartOnly: true });
    const all = solveLevelExact(level, equippedCharms, { fromStartOnly: false });
    assert(!local.truncated && !all.truncated);
    assert.equal(local.totalValidPaths, dock.totalValidPaths);
    assert.equal(all.totalValidPaths, global.totalValidPaths);
    assert.deepEqual([...all.bestScoreByStart.keys()], sim.getState().validStartNodeIds);
    assert(local.passingPaths > 0, 'charm set breaks campaign ' + equippedCharms);
    // Re-solve every prefix of the optimal route. This exercises Echo's
    // ordinal, Clover's previous operation and Twin's spent multiplier.
    for (const [i, id] of local.bestPath.edgeIds.entries()) {
      const s = sim.getState();
      const remaining = solveFromCurrentState(level, s.currentNodeId, s.visitedEdgeIds, s.score, i, equippedCharms);
      assert.deepEqual(remaining, { edgeIds: local.bestPath.edgeIds.slice(i), finalScore: local.maxScore });
      cross(sim, id);
    }
    assert.equal(sim.getState().status, 'won');
    assert.equal(sim.getState().score, local.maxScore);
    // Replay losing orders too. A Bell echo can repeat a penalty.
    const scores = complete.map(path => {
      sim.reset();
      return play(sim, path).score;
    });
    assert.equal(Math.min(...scores), local.minScore);
    assert.equal(Math.max(...scores), local.maxScore);
    assert.equal(scores.filter(x => x >= level.targetScore).length, local.passingPaths);
    if (campaignPicks.every(c => equippedCharms.includes(c)) ||
        (equippedCharms.length === 2 && equippedCharms.includes('golden_oar') && equippedCharms.includes('rainbow_lantern'))) {
      representative.push({ equippedCharms, ...pathStats(local), globalMaxScore: all.maxScore });
    }
  }
  return representative;
}

function checkCrown(sim, local, all) {
  const s = sim.getState();
  const offered = all.maxScore > local.maxScore;
  assert.equal(s.isMasterDock, false);
  assert.equal(s.alternateDockBestScore, offered ? all.maxScore : null);
  assert.equal(s.alternateDockNodeId, offered ? all.bestPath.startNodeId : null);
  assert.equal(sim.applyAction('ui_retry_alt_dock').accepted, offered);
  if (!offered) return false;
  const launch = sim.getState();
  assert.equal(launch.startNodeId, all.bestPath.startNodeId);
  assert.equal(launch.currentNodeId, launch.startNodeId);
  assert.equal(launch.masteryTargetScore, all.maxScore);
  assert.equal(launch.targetScore, s.targetScore);
  assert.deepEqual(launch.equippedCharms, s.equippedCharms);
  assert.deepEqual(launch.visitedEdgeIds, []);
  assert(!sim.applyAction('ui_retry_alt_dock').accepted);
  const crown = play(sim, all.bestPath.edgeIds);
  assert.equal(crown.score, all.maxScore);
  assert(crown.isMasterDock);
  assert(!sim.applyAction('ui_retry_alt_dock').accepted);
  assert(reload(sim).getCheckpoint().crownedLevels.includes(s.level));
  return true;
}

function checkCampaign(picks) {
  let sim = new GameSimulation();
  const crowns = [], starts = [];
  for (const level of LEVELS) {
    const s = sim.getState();
    assert.equal(s.level, level.level);
    assert.equal(s.status, 'playing');
    assert.deepEqual([s.chapter, s.levelTag, s.maxLevels], [level.chapter, level.tag, 40]);
    assert.equal(s.maxUnlockedLevel, s.level);
    assert(!sim.selectLevel(s.level + 1));
    assert(!sim.applyAction('level:' + (s.level + 1)).accepted);
    assert.equal(sim.getState(), s);
    assert.equal(s.equippedCharms.length, [3, 6, 9, 10].filter(n => n < s.level).length);
    // Replay each bot batch from this actual deal, before playing for the crown.
    starts.push(sim.getCheckpoint());
    const local = solveLevelExact(level, s.equippedCharms, { fromStartOnly: true });
    const all = solveLevelExact(level, s.equippedCharms);
    const win = play(sim, local.bestPath.edgeIds);
    assert.equal(win.starsEarned, 3);
    assert.equal(win.score, local.maxScore);
    assert.equal(win.maxUnlockedLevel, Math.min(40, s.level + 1));
    assert.equal(win.bestStarsByLevel[s.level], 3);
    sim = reload(sim);
    if (checkCrown(sim, local, all)) crowns.push(s.level);
    sim = reload(sim);
    assert.equal(sim.advanceLevel(), s.level !== s.maxLevels);
    if (sim.getState().status === 'charm_select') {
      sim = reload(sim);
      assert.equal(sim.getCharmChoiceDefs().length, 3);
      const pick = picks ? picks[s.equippedCharms.length] : sim.getState().charmChoices[0];
      assert(sim.pickCharm(pick));
    }
    sim = reload(sim);
  }
  const equippedCharms = sim.getState().equippedCharms;
  assert.deepEqual(equippedCharms, picks ?? firstCardPicks);
  assert(crowns.length > 0);
  sim.reset(1, true);
  const replay = reload(sim);
  const career = replay.getCheckpoint();
  assert.equal(career.level, 1);
  assert.deepEqual(career.equippedCharms, []);
  assert.equal(Object.keys(career.bestStarsByLevel).length, 40);
  assert.equal(career.maxUnlockedLevel, 40);
  assert.deepEqual(career.crownedLevels, crowns);
  for (const crownedLevels of [null, {}, [0], [41], ['2'], [2.5], [2, 2], [3, 2]]) {
    assert(!replay.restoreCheckpoint({ ...career, crownedLevels }));
  }
  for (const maxUnlockedLevel of [null, '40', 0, 1, 39, 39.5, 41]) {
    assert(!replay.restoreCheckpoint({ ...career, maxUnlockedLevel }));
  }
  assert.deepEqual(replay.getCheckpoint(), career);
  for (const n of [0, -1, 1.2, NaN, Infinity, 41]) {
    assert(!replay.selectLevel(n));
    assert(!replay.applyAction('level:' + n).accepted);
  }
  for (const level of LEVELS) {
    assert(replay.applyAction('level:' + level.level).accepted);
    const s = replay.getState();
    assert.equal(s.level, level.level);
    assert.equal(s.moves, 0);
    assert.equal(s.bestStarsByLevel[s.level], 3);
    assert.deepEqual(s.crownedLevels, crowns);
    assert.equal(s.maxUnlockedLevel, 40);
    assert(replay.tryTraverseEdge(replay.getAvailableOutgoingEdges()[0].id).accepted);
  }
  // Older Replay saves infer the highest unlock from cleared Nights.
  const legacy = { ...career, bestStarsByLevel: { 2: 2, 18: 3 }, crownedLevels: [2] };
  delete legacy.maxUnlockedLevel;
  assert(replay.restoreCheckpoint(legacy));
  assert.equal(replay.getState().maxUnlockedLevel, 19);
  assert(replay.selectLevel(19) && !replay.selectLevel(20));
  // A player who skipped a draft can refill the rack on these milestones.
  for (const night of [3, 6, 9, 10, 12, 20, 30, 40]) {
    const jumped = new GameSimulation(night);
    const solution = solveLevelExact(LEVELS[night - 1], [], { fromStartOnly: true });
    play(jumped, solution.bestPath.edgeIds);
    assert.equal(jumped.advanceLevel(), night < 40);
    if (night === 40) continue;
    const draft = reload(jumped);
    assert.equal(draft.getState().status, 'charm_select');
    const charm = draft.getState().charmChoices[0];
    assert(draft.pickCharm(charm));
    assert(draft.selectLevel(1) && draft.selectLevel(night + 1));
    assert.deepEqual(draft.getState().equippedCharms, [charm]);
  }
  return { starts, equippedCharms, crownsAfterReplay: crowns };
}

// Both bots see just the current score, legal branches and visible canals.
// No target score, winning trails, solver, difficulty tag or Night number.
function moves(edges, node) {
  return edges.filter(e => e.from === node || (!e.directed && e.to === node));
}

function nextDock(edge, node) {
  return edge.from === node ? edge.to : edge.from;
}

function highest(options, evaluate) {
  const values = options.map(evaluate);
  const best = Math.max(...values);
  return options.filter((_, i) => values[i] === best);
}

function sample(options, random) {
  return options[Math.floor(random() * options.length)];
}

function weakBot(legal, random) {
  return sample(random() < 0.5 ? highest(legal, e => e.scoreAfter) : legal, random);
}

// A single move must leave a connected trail with compatible endpoints.
// Each dock must allow enough entries and exits even with fixed currents.
function canLeave(start, edges) {
  if (!edges.length) return true;
  const reachable = new Set([start]);
  const odd = [];
  for (const node of reachable) {
    let degree = 0, exits = 0, entries = 0;
    for (const e of edges) {
      if (e.from !== node && e.to !== node) continue;
      degree++;
      if (!e.directed || e.from === node) {
        exits++;
        reachable.add(nextDock(e, node));
      }
      if (!e.directed || e.to === node) entries++;
    }
    if (degree % 2) odd.push(node);
    const need = Math.floor(degree / 2);
    if (exits < need + Number(degree % 2 && node === start) ||
        entries < need + Number(degree % 2 && node !== start)) return false;
  }
  return (!odd.length || (odd.length === 2 && odd.includes(start))) &&
    edges.every(e => reachable.has(e.from) && reachable.has(e.to));
}

// Estimate the worth of saving amplifiers for later additions. Ignore
// geography beyond three bridges, budgeting penalties before the gains.
function estimate(score, edges) {
  let gain = 0, fog = 0, divisor = 1, multiplier = 1;
  for (const { bridge: { op, value } } of edges) {
    if (op === 'div') divisor *= value;
    if (op === 'sub') fog += value;
    if (op === 'add') gain += value;
    if (op === 'mul') multiplier *= value;
  }
  return (Math.max(0, score / divisor - fog) + gain) * multiplier;
}

function outlook(node, score, edges, depth, effects) {
  if (!depth || !edges.length) return estimate(score, edges);
  let best = -Infinity;
  for (const e of moves(edges, node)) {
    const { scoreAfter } = evaluateBridgeStep({
      ...effects, bridge: e.bridge, scoreBefore: score, stepIndex: effects.totalEdges - edges.length,
    });
    best = Math.max(best, outlook(nextDock(e, node), scoreAfter, edges.filter(other => other !== e), depth - 1, {
      ...effects, hasMultiplied: effects.hasMultiplied || e.bridge.op === 'mul', previousWasAdd: e.bridge.op === 'add',
    }));
  }
  return best;
}

const epsilon = 0.15;
function smartBot(legal, random, edges, charms, steps) {
  if (legal.length === 1) return legal[0];
  const remaining = move => edges.filter(e => e.id !== move.edgeId);
  const viable = legal.filter(e => canLeave(e.toNodeId, remaining(e)));
  assert(viable.length > 0, 'planner stranded');
  if (viable.length === 1) return viable[0];
  // A lapse at a crowded fork. On small layouts (up to five remaining
  // bridges) the player can keep the whole set of operators in view.
  if (edges.length > 5 && random() < epsilon) return sample(viable, random);
  const multiplied = steps.some(step => step.deltaLabel.startsWith('×'));
  const best = highest(viable, e => outlook(e.toNodeId, e.scoreAfter, remaining(e), 2, {
    charms, totalEdges: steps.length + edges.length,
    hasMultiplied: multiplied || e.bridge.op === 'mul', previousWasAdd: e.bridge.op === 'add',
  }));
  return sample(best, random);
}

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

const trials = 500;
const frequencies = [30, 60, 120];

function checkCrossHz(level, solution) {
  for (const route of [solution.bestPath, solution.worstPath]) {
    const replays = frequencies.map(hz => {
      const sim = new GameSimulation(level.level);
      for (const id of route.edgeIds) {
        // Five moves a second, sampled using the real simulation clock.
        for (let frame = 0; frame < hz / 5; frame++) sim.tick(1 / hz);
        assert(sim.tryTraverseEdge(id).accepted);
      }
      const { score, status, starsEarned, lossReason, visitedEdgeIds, elapsedSec } = sim.getState();
      assert(Math.abs(elapsedSec - route.edgeIds.length / 5) < 1e-9);
      assert.equal(score, route.score);
      if (route === solution.worstPath) checkLock(sim, 'score_short');
      else assert.deepEqual([status, starsEarned, lossReason], ['won', 3, 'none']);
      assert.deepEqual(visitedEdgeIds, route.edgeIds);
      return { score, status, starsEarned, lossReason, visitedEdgeIds };
    });
    for (const result of replays) assert.deepEqual(result, replays[0]);
  }
}

function randomBot(legal, random) {
  return sample(legal, random);
}

// Exercise all three escape paths from every enumerated and sampled dead end. A hint must
// actually return to a winning prefix, not just undo the final move.
function recoverDeadEnd(sim) {
  checkLock(sim, 'dead_end');
  const last = sim.getState().steps.at(-1);
  assert(sim.undoLastStep());
  assert.equal(sim.getState().score, last.scoreBefore);
  assert(sim.tryTraverseEdge(last.edgeId).accepted);
  checkLock(sim, 'dead_end');
  assert(sim.applyAction('ui_hint').accepted);
  assert(sim.getState().hintRewindCount > 0);
  assert(sim.applyAction('ui_rewind_hint').accepted);
  const s = sim.getState();
  assert.equal(s.hintMode, 'continue');
  assert(sim.canTraverseEdge(s.hintEdgeIds[0]));
  sim.reset();
  assert.equal(sim.getState().status, 'playing');
  assert.equal(sim.getState().moves, 0);
}

function trialBatch(level, bot, seed, checkpoint) {
  const random = seededRandom(seed);
  const sim = new GameSimulation(level.level);
  if (checkpoint) assert(sim.restoreCheckpoint(checkpoint));
  assert.equal(sim.getState().level, level.level);
  assert.deepEqual(sim.getState().equippedCharms, checkpoint?.equippedCharms ?? []);
  let wins = 0, deadEnds = 0, recovered = 0;
  for (let i = 0; i < trials; i++) {
    sim.reset();
    let edges = level.edges;
    while (sim.getState().status === 'playing') {
      const { equippedCharms, steps } = sim.getState();
      const { edgeId } = bot(sim.getJunctionPreviews(), random, edges, equippedCharms, steps);
      assert(sim.tryTraverseEdge(edgeId).accepted);
      edges = edges.filter(e => e.id !== edgeId);
    }
    const s = sim.getState();
    if (s.status === 'won') wins++;
    else if (s.lossReason === 'dead_end') {
      deadEnds++;
      recoverDeadEnd(sim);
      recovered++;
    } else checkLock(sim, 'score_short');
  }
  return {
    seed, runs: trials, wins, deadEnds, recovered, scoreShorts: trials - wins - deadEnds,
    winRate: wins / trials, deadEndRate: deadEnds / trials,
  };
}

function charmedBatch(level, checkpoint) {
  const seed = 10000 + level.level;
  const weak = trialBatch(level, weakBot, seed, checkpoint);
  const smart = trialBatch(level, smartBot, seed, checkpoint);
  assert.equal(smart.deadEnds, 0, 'charmed planner stranded on Night ' + level.level);
  assert.equal(weak.deadEnds, weak.recovered);
  return {
    equippedCharms: checkpoint.equippedCharms, seed, runsPerBot: trials,
    weakBotWinRate: weak.winRate, smartBotWinRate: smart.winRate,
    weakBotWins: weak.wins, smartBotWins: smart.wins, recoveredDeadEnds: weak.recovered,
  };
}

const tiers = [
  { key: 'lv1_2', from: 1, to: 2, weak: [0.70, 1], smart: [1, 1] },
  { key: 'lv3_10', from: 3, to: 10, weak: [0.25, 0.55], smart: [0.85, 1] },
  { key: 'lv11_30', from: 11, to: 30, weak: [0.10, 0.35], smart: [0.75, 0.95] },
  { key: 'lv31_40', from: 31, to: 40, weak: [0, 0.20], smart: [0.65, 0.90] },
];

function checkBand(label, weak, smart, band) {
  const [lo, hi] = band.weak;
  assert(weak >= lo && (band.key === 'lv31_40' ? weak < hi : weak <= hi), label + ' weak ' + weak);
  assert(smart >= band.smart[0] && smart <= band.smart[1], label + ' smart ' + smart);
}

function checkStrategy({ level, tag }, weak, smart) {
  const label = 'Night ' + level;
  assert(smart >= 0.55);
  if (level >= 3) {
    assert(tag === 'relief' || weak <= 0.75);
    assert(smart - weak >= 0.25, label + ' gap');
  }
  if (tag === 'relief') {
    const band = level === 5 ? { weak: [0.50, 0.65], smart: [1, 1] }
      : level === 35 ? { weak: [0.25, 0.45], smart: [0.85, 0.95] }
      : { weak: [0.35, 0.55], smart: [0.90, 1] };
    checkBand(label, weak, smart, band);
    return;
  }
  checkBand(label, weak, smart, tiers.find(t => level <= t.to));
  if (level === 40) assert(smart >= 0.75, label + ' smart ' + smart);
  if (level === 3) checkBand(label, weak, smart, { weak: [0.30, 0.50], smart: [0.90, 1] });
  if (tag === 'hard' || tag === 'boss') {
    const band = level <= 10 ? { weak: [0.25, level === 10 ? 0.35 : 0.38], smart: [0.85, 0.95] }
      : level <= 30 ? { weak: [0.10, 0.25], smart: [0.75, 0.90] }
      : { weak: [0.05, 0.18], smart: [0.68, 0.88] };
    checkBand(label, weak, smart, band);
  }
}

const percent = fraction => (100 * fraction).toFixed(2) + '%';
const bothRates = result => percent(result.weakBotWinRate) + ' / ' + percent(result.smartBotWinRate);
const row = columns => console.log('| ' + columns.join(' | ') + ' |');
const headers = ['Night', 'Tag', 'Edges', 'Rapids', 'Min', 'Goal', 'Best', 'Pass / Trails', 'Docks',
  'Weak', 'Smart', 'Gap', 'Campaign W / S', 'First card W / S'];
row(headers);
row(headers.map(() => '---'));
const nights = [];
assert.equal(CHAPTERS.length, 4);
assert.equal(LEVELS.length, 40);
assert.equal(new Set(LEVELS.map(l => l.title)).size, 40);
const campaign = checkCampaign(campaignPicks);
const firstCard = checkCampaign();
for (const [i, level] of LEVELS.entries()) {
  const { level: night, chapter, title, tag, edges, baseScore, targetScore, star2Score, star3Score } = level;
  assert.equal(night, i + 1);
  checkMap(level, (ok, message) => assert(ok, 'Night ' + night + ' ' + message));
  const dock = solveLevelExact(level, [], { fromStartOnly: true });
  const all = solveLevelExact(level, [], { fromStartOnly: false });
  assert(!solveLevelExact(level, [], { maxPaths: all.totalValidPaths }).truncated);
  assert(solveLevelExact(level, [], { maxPaths: all.totalValidPaths - 1 }).truncated);
  const { directed, operatorsUsed } = checkPacing(level, dock);
  const { lowScoreDocks, deadEnds, recoveries, nearMissPaths } = auditRoutes(level, dock, all);
  checkCrossHz(level, dock);
  const charmExamples = auditCharms(level, dock, all);
  const sim = new GameSimulation(night);
  const best = play(sim, dock.bestPath.edgeIds);
  assert.equal(best.starsEarned, 3);
  const otherDock = checkCrown(sim, dock, all);

  const weak = trialBatch(level, weakBot, 10000 + night);
  const smart = trialBatch(level, smartBot, 50000 + night);
  const walks = trialBatch(level, randomBot, 2026 + night);
  assert.deepEqual(walks, { seed: walks.seed, recovered: walks.deadEnds, ...runMonteCarloWalks(level, trials, walks.seed) });
  assert.equal(smart.deadEnds, 0, 'planner missed a cut on Night ' + night);
  checkStrategy(level, weak.winRate, smart.winRate);
  const strategyGap = (smart.wins - weak.wins) / trials;
  const campaignCharms = charmedBatch(level, campaign.starts[i]);
  const firstCardCharms = charmedBatch(level, firstCard.starts[i]);
  nights.push({
    night, chapter, title, tag, edges: edges.length, directed, operatorsUsed, baseScore, targetScore, star2Score, star3Score,
    ...pathStats(dock), nearMissPaths, allDocksValidCount: all.bestScoreByStart.size, globalMaxScore: all.maxScore,
    allDocks: {
      ...pathStats(all), bestScoreByStart: Object.fromEntries(all.bestScoreByStart), lowScoreDocks, deadEnds,
    },
    weakBotWinRate: weak.winRate, smartBotWinRate: smart.winRate, strategyGap, weakBot: weak, smartBot: smart,
    otherDock, recoveries, monteCarloWinRate: walks.winRate, monteCarloDeadEndRate: walks.deadEndRate, monteCarlo: walks,
    verifiedZeroCharms: true, crossHzPass: true, campaignCharms, firstCardCharms, charmExamples,
  });
  row([night, tag, edges.length, directed, dock.minScore, targetScore, dock.maxScore,
    dock.passingPaths + '/' + dock.totalValidPaths, all.bestScoreByStart.size,
    percent(weak.winRate), percent(smart.winRate), percent(strategyGap), bothRates(campaignCharms), bothRates(firstCardCharms)]);
}

for (const d of [2, 3]) {
  for (const key of [...charmIds, 'first', 'last', 'echo']) assert(divisions.has(key + d), 'missing ' + key + ' ÷' + d);
}
const chapters = CHAPTERS.map((def, index) => {
  const { id, startLevel, endLevel } = def;
  const levels = nights.filter(n => n.chapter === id);
  assert.deepEqual([id, startLevel, endLevel, levels.length], [index + 1, index * 10 + 1, index * 10 + 10, 10]);
  const tagged = tag => levels.filter(n => n.tag === tag).map(n => n.night);
  const operatorMix = { add: 0, sub: 0, mul: 0, div: 0 };
  for (const level of LEVELS.slice(startLevel - 1, endLevel)) {
    for (const { bridge } of level.edges) operatorMix[bridge.op]++;
  }
  assert(Object.values(operatorMix).every(count => count > 0));
  return {
    ...def, levels: levels.map(n => n.night), starCapacity: levels.length * 3, operatorMix,
    hard: tagged('hard'), relief: tagged('relief'), boss: tagged('boss'),
  };
});

row(['Tier', 'Weak', 'Smart', 'Gap', 'Campaign W / S', 'First card W / S']);
row(['---', '---', '---', '---', '---', '---']);
const tierSummary = {};
for (const tier of tiers) {
  const group = nights.slice(tier.from - 1, tier.to);
  const total = trials * group.length;
  const wins = key => group.reduce((sum, n) => sum + n[key].wins, 0);
  const weak = wins('weakBot'), smart = wins('smartBot');
  checkBand(tier.key, weak / total, smart / total, tier);
  const charmedRates = key => ({
    weakBotWinRate: group.reduce((sum, n) => sum + n[key].weakBotWins, 0) / total,
    smartBotWinRate: group.reduce((sum, n) => sum + n[key].smartBotWins, 0) / total,
  });
  tierSummary[tier.key] = {
    levels: group.length, trialsPerBot: total, weakBotWinRate: weak / total,
    smartBotWinRate: smart / total, strategyGap: (smart - weak) / total,
    campaignCharms: charmedRates('campaignCharms'), firstCardCharms: charmedRates('firstCardCharms'),
  };
  row([tier.key, percent(weak / total), percent(smart / total), percent((smart - weak) / total),
    bothRates(tierSummary[tier.key].campaignCharms), bothRates(tierSummary[tier.key].firstCardCharms)]);
}

const sum = f => nights.reduce((total, night) => total + f(night), 0);
function checkCharmBalance(key, run) {
  const eligible = nights.filter(n => n.night >= 3 && n.tag !== 'relief');
  const over75 = eligible.filter(n => n[key].weakBotWinRate > 0.75).map(n => n.night);
  const rate = night => nights[night - 1][key].weakBotWinRate;
  const finalSmart = nights.at(-1)[key].smartBotWinRate;
  assert.deepEqual(over75, [], key + ' exceeds 75% on Nights ' + over75);
  assert(rate(10) <= 0.70, key + ' Night 10 weak ' + rate(10));
  assert(rate(39) < rate(38), key + ' Night 39 must be harder than 38');
  assert(finalSmart >= 0.75, key + ' Night 40 smart ' + finalSmart);
  if (key === 'firstCardCharms') assert(rate(40) >= 0.06, key + ' Night 40 weak ' + rate(40));
  return {
    equippedCharms: run.equippedCharms,
    totalDualStrategyTrials: sum(n => 2 * n[key].runsPerBot), recoveredDeadEnds: sum(n => n[key].recoveredDeadEnds),
    nonTutorialNonReliefNights: eligible.length, over75, maxWeakBotWinRate: Math.max(...eligible.map(n => n[key].weakBotWinRate)),
    night39HarderThan38: true,
  };
}
assert(nights[38].weakBotWinRate < nights[37].weakBotWinRate, 'zero charms Night 39 must be harder than 38');
const batches = nights.flatMap(n => [n.weakBot, n.smartBot, n.monteCarlo]);
const summary = {
  totalLevels: nights.length, chapters: chapters.length,
  allExactDfsPassed: nights.every(n => n.verifiedZeroCharms && n.passingPaths && n.allDocks.passingPaths),
  truncatedLevels: nights.filter(n => n.truncated || n.allDocks.truncated).length,
  crossHzDeterministic: nights.every(n => n.crossHzPass), frequencies,
  allDocksDeadEndsRecovered: sum(n => n.allDocks.deadEnds),
  sampledDeadEnds: batches.reduce((total, b) => total + b.deadEnds, 0),
  unrecoverableDeadEnds: batches.reduce((total, b) => total + b.deadEnds - b.recovered, 0),
  totalMonteCarloWalks: sum(n => n.monteCarlo.runs), totalDualStrategyTrials: sum(n => n.weakBot.runs + n.smartBot.runs),
  tierSummary,
  totalEulerPaths: sum(n => n.totalEulerPaths), passingPaths: sum(n => n.passingPaths),
  failingPaths: sum(n => n.failingPaths), allDocksEulerPaths: sum(n => n.allDocks.totalEulerPaths),
  allDocksPassingPaths: sum(n => n.allDocks.passingPaths), allDocksFailingPaths: sum(n => n.allDocks.failingPaths),
  validDocks: sum(n => n.allDocksValidCount), lowScoreDocks: sum(n => n.allDocks.lowScoreDocks.length),
  otherDockNights: nights.filter(n => n.night > 1 && n.otherDock).map(n => n.night),
  guidedRecoveries: sum(n => n.recoveries), charmSetsPerNight: sets.length,
  monteCarloWins: sum(n => n.monteCarlo.wins), monteCarloDeadEnds: sum(n => n.monteCarlo.deadEnds),
  monteCarloScoreShorts: sum(n => n.monteCarlo.scoreShorts),
  campaign: { equippedCharms: campaign.equippedCharms, crownsAfterReplay: campaign.crownsAfterReplay },
  campaignCharms: checkCharmBalance('campaignCharms', campaign),
  firstCardCharms: checkCharmBalance('firstCardCharms', firstCard),
};
assert(summary.allExactDfsPassed && !summary.truncatedLevels && summary.crossHzDeterministic);
assert.equal(summary.unrecoverableDeadEnds, 0);
assert(summary.totalMonteCarloWalks >= 12000 && summary.totalDualStrategyTrials >= 24000);
assert(summary.lowScoreDocks > 0 && summary.otherDockNights.length >= 10 && summary.guidedRecoveries >= 5);
const report = { version: 3, summary, chapters, levels: nights };
await writeFile(new URL('../qa_report/solver_report.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${nights.length}/40 PASS, zero charms, ${summary.truncatedLevels} truncated, 30/60/120 Hz identical. ` +
  `${summary.totalEulerPaths} default / ${summary.allDocksEulerPaths} all-dock trails.`);
console.log(`PASS: ${summary.totalDualStrategyTrials} bot trials + ${summary.totalMonteCarloWalks} walks, ` +
  `${summary.sampledDeadEnds} sampled dead ends recovered, 0 unrecoverable.`);
for (const key of ['campaignCharms', 'firstCardCharms']) {
  const result = summary[key];
  console.log(`PASS: ${key}, ${result.totalDualStrategyTrials} trials, ` +
    `${result.over75.length}/${result.nonTutorialNonReliefNights} over 75% weak, ` +
    `N38 → N39 weak ${percent(nights[37][key].weakBotWinRate)} → ${percent(nights[38][key].weakBotWinRate)}, ` +
    `N40 weak / smart ${bothRates(nights[39][key])}.`);
}
console.log(`PASS: ${sets.length} charm sets, ${summary.guidedRecoveries} guided recoveries, ` +
  `${summary.otherDockNights.length} OTHER DOCK offers, campaign, selection, checkpoint reloads and Replay crowns.`);
