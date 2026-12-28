import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Load the same TypeScript modules as the game, without a dev server or a build directory.
const { outputFiles } = await build({
  stdin: {
    contents: `
      export { LEVELS, previousCircuit } from './levels.ts';
      export { CHARMS, MAX_CHARMS } from './charms.ts';
      export { forcedChainTo, solveFromCurrentState, solveLevelExact, runMonteCarloWalks } from './solver.ts';
      export { GameSimulation } from './simulation.ts';
    `,
    resolveDir: fileURLToPath(new URL('../src/core/', import.meta.url)),
  },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const {
  LEVELS, previousCircuit, CHARMS, MAX_CHARMS, forcedChainTo, solveFromCurrentState,
  solveLevelExact, runMonteCarloWalks, GameSimulation,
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
  const [min, max] = n <= 3 ? [n + 3, n + 3] : n <= 10 ? [7, 9] : n <= 16 ? [9, 11] : [10, 12];
  assert.equal(chapter, Math.ceil(n / 3));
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
  if (n >= 6 && n <= 10) assert(labels.includes('÷2') && !labels.includes('÷3'));
  if (n === 1) {
    assert.deepEqual(labels, ['+3', '+2', '+2', '×2']);
    assert.deepEqual([baseScore, targetScore, star2Score, star3Score], [2, 14, 16, 18]);
    assert.deepEqual([dock.minScore, dock.maxScore, dock.passingPaths, dock.failingPaths], [11, 18, 1, 1]);
  }
  if (n === 2) {
    assert.equal(baseScore, 2);
    assert.equal(dock.totalValidPaths, 6);
  }
  const [lo, hi, count] = n <= 4 ? [0.25, 0.50, 2] : n <= 12 ? [0.15, 0.35, 4] : [0.08, 0.25, 8];
  const passRatio = dock.passingPaths / dock.totalValidPaths;
  assert(dock.totalValidPaths >= count && passRatio >= lo && passRatio <= hi, 'default path difficulty');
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
  const twin = has('twin_windmill') && op === 'mul' && !s.steps.some(step => step.deltaLabel.startsWith('×'));
  const echo = has('echo_bell') && ordinal % 4 === 0;
  const factor = value + Number(twin);
  const copies = echo ? 2 : 1;
  // Compute both copies at once, independently of evaluateBridgeStep's loop.
  let expected = {
    add: s.score + value * copies,
    sub: Math.max(0, s.score - value * copies),
    mul: s.score * factor ** copies,
    div: Math.floor(s.score / value ** copies),
  }[op];
  if (ordinal === 1 && has('golden_oar')) expected += 2;
  if (op === 'add' && has('firefly_jar')) expected++;
  if (op === 'add' && previous?.deltaLabel.startsWith('+') && has('clover_compass')) expected += 3;
  if (ordinal === s.totalEdges && has('rainbow_lantern')) expected += 3;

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
  assert.equal(s.score, s.baseScore + (s.equippedCharms.includes('rainbow_lantern') ? 2 : 0));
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
  assert(totalValidPaths >= 2 && minScore < targetScore && targetScore <= maxScore);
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
        deadEnds++;
        continue;
      }
      if (s.status === 'won') winners.push(edgeIds);
      trails.push({ startNodeId: id, edgeIds, score: s.score });
      bestByStart.set(id, Math.max(bestByStart.get(id) ?? 0, s.score));
    }
    if (!winners.length) lowScoreDocks.push(id);
    if (level.level === 6 && id === level.startNodeId) {
      assert(winners.every(p => level.edges.find(e => e.id === p[0]).bridge.label === '÷2'));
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
  checkExact(level, global, trails);
  checkExact(level, dock, trails.filter(p => p.startNodeId === level.startNodeId));
  return { lowScoreDocks, deadEnds, recoveries };
}

function reload(sim) {
  const fresh = new GameSimulation();
  const checkpoint = sim.getCheckpoint();
  assert(fresh.restoreCheckpoint(JSON.parse(JSON.stringify(checkpoint))));
  assert.deepEqual(fresh.getCheckpoint(), checkpoint);
  assert.equal(fresh.getState().totalCrowns, checkpoint.crownedLevels.length);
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
for (const [index, current] of LEVELS.entries()) {
  const { level } = current;
  const markers = [{ edgeId: 'e1', deltaLabel: '+6' }, { edgeId: 'e5', toNodeId: 'C' }, { edgeId: 'e6', fromNodeId: 'C' }];
  const previous = previousCircuit(level, markers);
  const { bestPath } = solveLevelExact(previous, [], { fromStartOnly: true });
  assert.equal(bestPath.score, v1Best[index], 'v1 Night ' + level);
  LEVELS[index] = previous;
  const old = new GameSimulation(level);
  play(old, bestPath.edgeIds);
  if (level % 3 === 0) old.advanceLevel();
  const saved = old.getCheckpoint();
  LEVELS[index] = current;
  const fresh = new GameSimulation();
  if (!fresh.restoreCheckpoint(saved)) {
    LEVELS[index] = previousCircuit(level, saved.completedState.steps);
    assert(fresh.restoreCheckpoint(saved));
    LEVELS[index] = current;
  }
  assert.deepEqual(fresh.getCheckpoint(), saved);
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

function checkCampaign() {
  let sim = new GameSimulation();
  const crowns = [];
  for (const level of LEVELS) {
    const s = sim.getState();
    assert.equal(s.level, level.level);
    assert.equal(s.status, 'playing');
    const local = solveLevelExact(level, s.equippedCharms, { fromStartOnly: true });
    const all = solveLevelExact(level, s.equippedCharms);
    const win = play(sim, local.bestPath.edgeIds);
    assert.equal(win.starsEarned, 3);
    assert.equal(win.score, local.maxScore);
    sim = reload(sim);
    if (checkCrown(sim, local, all)) crowns.push(s.level);
    sim = reload(sim);
    assert.equal(sim.advanceLevel(), s.level !== s.maxLevels);
    if (sim.getState().status === 'charm_select') {
      sim = reload(sim);
      assert.equal(sim.getCharmChoiceDefs().length, 3);
      assert(sim.pickCharm(campaignPicks[s.equippedCharms.length]));
    }
    sim = reload(sim);
  }
  assert.deepEqual(sim.getState().equippedCharms, campaignPicks);
  assert(crowns.length > 0);
  sim.reset(1, true);
  const replay = reload(sim);
  const career = replay.getCheckpoint();
  assert.equal(career.level, 1);
  assert.deepEqual(career.equippedCharms, []);
  assert.equal(Object.keys(career.bestStarsByLevel).length, 20);
  assert.deepEqual(career.crownedLevels, crowns);
  for (const crownedLevels of [null, {}, [0], [21], ['2'], [2.5], [2, 2], [3, 2]]) {
    assert(!replay.restoreCheckpoint({ ...career, crownedLevels }));
  }
  assert.deepEqual(replay.getCheckpoint(), career);
  return crowns;
}

const percent = fraction => (100 * fraction).toFixed(2) + '%';
const row = columns => console.log('| ' + columns.join(' | ') + ' |');
const headers = ['Night', 'Edges', 'Rapids', 'Min', 'Goal', 'Best', 'Pass / Trails', 'Pass %', 'Docks', 'Global', 'MC wins', 'Status'];
row(headers);
row(headers.map(() => '---'));
const nights = [];
assert.equal(LEVELS.length, 20);
for (const [i, level] of LEVELS.entries()) {
  const { level: night, title, edges, baseScore, targetScore, star2Score, star3Score } = level;
  assert.equal(night, i + 1);
  checkMap(level, (ok, message) => assert(ok, 'Night ' + night + ' ' + message));
  const dock = solveLevelExact(level, [], { fromStartOnly: true });
  const all = solveLevelExact(level, [], { fromStartOnly: false });
  const { directed, operatorsUsed, passRatio } = checkPacing(level, dock);
  const { lowScoreDocks, deadEnds, recoveries } = auditRoutes(level, dock, all);
  const charmExamples = auditCharms(level, dock, all);
  const sim = new GameSimulation(night);
  const best = play(sim, dock.bestPath.edgeIds);
  assert.equal(best.starsEarned, 3);
  const otherDock = checkCrown(sim, dock, all);
  const seed = 2026 + night;
  const walks = runMonteCarloWalks(level, 500, seed);
  assert.equal(walks.wins + walks.deadEnds + walks.scoreShorts, 500);
  assert.equal(walks.winRate, walks.wins / 500);
  const { totalValidPaths, passingPaths, minScore, maxScore } = dock;
  nights.push({
    night, title, edges: edges.length, directed, operatorsUsed, baseScore, targetScore, star2Score, star3Score,
    ...pathStats(dock), allDocksValidCount: all.bestScoreByStart.size, globalMaxScore: all.maxScore,
    allDocks: {
      ...pathStats(all), bestScoreByStart: Object.fromEntries(all.bestScoreByStart), lowScoreDocks, deadEnds,
    },
    otherDock, recoveries, monteCarloWinRate: walks.winRate, monteCarlo: { seed, ...walks },
    verifiedZeroCharms: true, charmExamples,
  });
  row([night, edges.length, directed, minScore, targetScore, maxScore, passingPaths + '/' + totalValidPaths,
    percent(passRatio), all.bestScoreByStart.size, all.maxScore, percent(walks.winRate), 'PASS']);
}
assert(LEVELS.slice(10).some(l => l.edges.some(e => e.bridge.label === '÷3')));
for (const d of [2, 3]) {
  for (const key of [...charmIds, 'first', 'last', 'echo']) assert(divisions.has(key + d), 'missing ' + key + ' ÷' + d);
}
const sum = f => nights.reduce((total, night) => total + f(night), 0);
const totals = {
  verifiedNights: nights.length, truncated: nights.filter(n => n.truncated || n.allDocks.truncated).length,
  totalEulerPaths: sum(n => n.totalEulerPaths), passingPaths: sum(n => n.passingPaths),
  failingPaths: sum(n => n.failingPaths), allDocksEulerPaths: sum(n => n.allDocks.totalEulerPaths),
  allDocksPassingPaths: sum(n => n.allDocks.passingPaths), allDocksFailingPaths: sum(n => n.allDocks.failingPaths),
  validDocks: sum(n => n.allDocksValidCount), lowScoreDocks: sum(n => n.allDocks.lowScoreDocks.length),
  otherDockNights: nights.filter(n => n.night > 1 && n.otherDock).map(n => n.night),
  guidedRecoveries: sum(n => n.recoveries), charmSetsPerNight: sets.length,
  monteCarloWalks: sum(n => n.monteCarlo.runs), monteCarloWins: sum(n => n.monteCarlo.wins),
  monteCarloDeadEnds: sum(n => n.monteCarlo.deadEnds), monteCarloScoreShorts: sum(n => n.monteCarlo.scoreShorts),
  campaign: { equippedCharms: campaignPicks, crownsAfterReplay: checkCampaign() },
};
assert(totals.lowScoreDocks > 0);
assert(totals.otherDockNights.length >= 10);
assert(totals.guidedRecoveries >= 5);
const report = { version: 2, totals, nights };
await writeFile(new URL('../qa_report/solver_report.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${nights.length}/20 PASS with zero charms, ${totals.truncated} truncated. ` +
  `${totals.totalEulerPaths} default / ${totals.allDocksEulerPaths} all-dock trails, ${totals.monteCarloWalks} walks.`);
console.log(`PASS: ${sets.length} charm sets, ${totals.guidedRecoveries} guided recoveries, ` +
  `${totals.otherDockNights.length} OTHER DOCK offers, campaign, checkpoint reloads and Replay crowns.`);
