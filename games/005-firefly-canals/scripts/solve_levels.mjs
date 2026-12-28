import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

// Load the same TypeScript modules as the game, without a dev server or a build directory.
const { outputFiles } = await build({
  stdin: {
    contents: `
      export { LEVELS, previousCircuit } from './levels.ts';
      export { forcedChainTo, solveLevelExact, runMonteCarloWalks } from './solver.ts';
      export { GameSimulation } from './simulation.ts';
    `,
    resolveDir: fileURLToPath(new URL('../src/core/', import.meta.url)),
  },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const { LEVELS, previousCircuit, forcedChainTo, solveLevelExact, runMonteCarloWalks, GameSimulation } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const side = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
const inBox = (point, left, right, top, bottom) =>
  point.x >= left && point.x <= right && point.y >= top && point.y <= bottom;

// Use an even subdivision count so the badge location at t=1/2 is exact.
const subdivisions = 32;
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

function checkPacing({ level: n, chapter, edges }, passRate, check) {
  const [min, max] = n <= 3 ? [n + 3, n + 3] : n <= 10 ? [7, 9] : n <= 16 ? [9, 11] : [10, 12];
  check(chapter === Math.ceil(n / 3), 'wrong chapter');
  check(edges.length >= min && edges.length <= max, 'unexpected edge count');
  const count = kind => edges.filter(e => e.bridge.kind === kind).length;
  const winds = count('mul_windmill');
  if (n <= 10) check(winds === (n <= 2 ? 1 : 2), 'wrong windmill count');
  if (n >= 4 && n <= 10) {
    check(count('add_honey') > 0, 'missing honey bridge');
    check(passRate >= 0.25 && passRate <= 0.55, 'default pass rate outside 25–55%');
  }
  if (n >= 17) check(winds > 0, 'missing finale windmill');
  check(edges.some(e => e.directed) === (n >= 4), 'unexpected rapid progression');
  check((count('mul_lighthouse') > 0) === (n >= 11), 'unexpected lighthouse progression');
  check((count('sub_fog') > 0) === (n === 4 || n >= 12), 'unexpected fog progression');
}

function checkReplay(night, path, expected, check) {
  if (!path) return check(false, 'missing replay path');
  const sim = new GameSimulation(night);
  for (const edgeId of path.edgeIds) {
    const preview = sim.getJunctionPreviews().find(p => p.edgeId === edgeId);
    const action = sim.tryTraverseEdge(edgeId);
    check(action.accepted && preview?.scoreAfter === action.score, `preview mismatch at ${edgeId}`);
  }
  const state = sim.getState();
  check(state.status === expected && state.score === path.score, `unexpected ${expected} replay`);
  if (expected === 'won') {
    check(state.starsEarned === 3, 'optimal path did not earn three stars');
  } else {
    check(state.lossReason === 'score_short', 'worst route did not finish');
    check(sim.undoLastStep() && sim.getState().status === 'playing', 'cannot undo loss');
  }
}

const percent = fraction => (100 * fraction).toFixed(1) + '%';
const row = columns => console.log('| ' + columns.join(' | ') + ' |');
const headers = ['Night', 'Edges', 'Directed', 'Special bridges', 'Base', 'Target', 'Best (start)',
  'Min (start)', 'Valid', 'Pass', 'Pass %', 'Margin', 'Win (500)', 'Dead end (500)', 'Status'];
row(headers);
row(headers.map(() => '---'));
let passed = 0, totalMs = 0, slowestMs = 0;
for (const [i, level] of LEVELS.entries()) {
  const { level: night, edges, baseScore, targetScore } = level;
  const errors = [];
  const check = (ok, reason) => { if (!ok) errors.push(reason); };
  check(night === i + 1, 'out-of-order night');
  checkMap(level, check);

  const start = performance.now();
  const dock = solveLevelExact(level, [], { fromStartOnly: true });
  const global = solveLevelExact(level, [], { fromStartOnly: false });
  const ms = performance.now() - start;
  totalMs += ms;
  slowestMs = Math.max(ms, slowestMs);
  for (const [name, stats] of Object.entries({ dock, global })) {
    check(!stats.truncated, `${name} DFS truncated`);
    check(stats.totalValidPaths >= 2, `${name} has fewer than 2 complete paths`);
    check(stats.maxScore >= Math.ceil(targetScore * 1.15), `${name} margin below 15%`);
    check(stats.minScore < targetScore, `${name} has no losing route`);
    check(stats.passingPaths > 0 && stats.failingPaths > 0 &&
      stats.passingPaths + stats.failingPaths === stats.totalValidPaths, `${name} path counts inconsistent`);
  }
  const passRate = dock.passingPaths / dock.totalValidPaths;
  checkPacing(level, passRate, check);
  check(targetScore < level.star2Score && level.star2Score < level.star3Score, 'invalid star thresholds');
  checkReplay(night, dock.bestPath, 'won', check);
  checkReplay(night, dock.worstPath, 'lost', check);
  const walks = runMonteCarloWalks(level, 500, 2026 + night);
  check(walks.wins + walks.deadEnds + walks.scoreShorts === 500, 'random walk count mismatch');
  const specials = edges.filter(e => e.bridge.kind !== 'add_coral').map(e => e.bridge.label);
  row([night, edges.length, edges.filter(e => e.directed).length, specials.join(' '), baseScore,
    targetScore, dock.maxScore, dock.minScore, dock.totalValidPaths, dock.passingPaths, percent(passRate),
    (dock.maxScore / targetScore).toFixed(2) + '×', percent(walks.winRate), percent(walks.deadEndRate),
    errors.length ? 'FAIL' : 'PASS']);
  if (errors.length) console.error(`Night ${night}: ${errors.join(', ')}`);
  else passed++;
}
console.log(`\n${passed}/20 passed with zero charms. Exact DFS (default + all docks) ` +
  `${totalMs.toFixed(2)} ms total, ${slowestMs.toFixed(2)} ms slowest night.`);
if (LEVELS.length !== 20 || passed !== 20) process.exitCode = 1;

// Reproduce the shortfalls and dead ends from the first playtest. Rewinding
// must preserve the longest winnable prefix, including its exact score.
function checkRecovery(night, path, count, next) {
  const sim = new GameSimulation(night);
  for (const edge of path) assert(sim.tryTraverseEdge('e' + edge).accepted);
  assert.equal(sim.getState().status, 'lost');
  assert(sim.undoLastStep());
  const { steps } = sim.getState();
  assert(sim.applyAction('ui_hint').accepted);
  assert.equal(sim.getState().hintMode, 'rewind');
  assert.equal(sim.getState().hintRewindCount, count);
  assert.deepEqual(sim.getState().hintEdgeIds, []);
  assert(sim.applyAction('ui_rewind_hint').accepted);
  const fork = sim.getState();
  assert.deepEqual(fork.steps, steps.slice(0, -count));
  assert.equal(fork.score, steps.at(-count).scoreBefore);
  assert.equal(fork.currentNodeId, steps.at(-count).fromNodeId);
  assert.deepEqual(fork.hintEdgeIds, [next]);
  for (let i = fork.moves; i < fork.totalEdges; i++) {
    const { hintMode, hintEdgeIds } = sim.getState();
    assert.equal(hintMode, 'continue');
    assert(hintEdgeIds.length && hintEdgeIds.every(id => sim.canTraverseEdge(id)));
    assert(sim.tryTraverseEdge(hintEdgeIds[0]).accepted);
    sim.requestHint();
  }
  assert.equal(sim.getState().status, 'won');
}

checkRecovery(1, [4, 3, 2, 1], 3, 'e1');
checkRecovery(6, [5, 6, 4, 3, 1, 2, 8, 7], 5, 'e8');
checkRecovery(6, [3, 4, 6, 5, 7, 8], 5, 'e1');
checkRecovery(8, [9, 4, 3, 7, 1, 2, 8, 5, 6], 7, 'e8');
checkRecovery(8, [7, 3, 4, 8], 2, 'e8');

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
sail.reset(4);
assert.deepEqual(chain('node', 'B'), ['e1']);
assert(sail.selectStartNode('B'));
assert.equal(chain('edge', 'e1'), null);
assert(!sail.tryTraverseEdge('e1').accepted);
assert.equal(sail.getState().moves, 0);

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

// Honeycomb Quay: the two choices after AB, BC decide which bonus gets doubled.
for (const [route, score, stars] of [
  ['12345', 33, 3], ['12543', 30, 2], ['52143', 30, 2],
  ['53412', 29, 1], ['43215', 20, 0], ['43512', 20, 0],
]) {
  const sim = new GameSimulation(2);
  for (const id of route) assert(sim.tryTraverseEdge('e' + id).accepted);
  const end = sim.getState();
  assert.deepEqual([end.status, end.score, end.starsEarned], [stars ? 'won' : 'lost', score, stars]);
  if (stars === 3) {
    assert.deepEqual([end.alternateDockNodeId, end.alternateDockBestScore], ['C', 36]);
    assert(sim.applyAction('ui_retry_alt_dock').accepted);
    assert.deepEqual([sim.getState().targetScore, sim.getState().masteryTargetScore], [27, 36]);
    for (const id of '21435') assert(sim.tryTraverseEdge('e' + id).accepted);
    const clear = sim.getState();
    assert.deepEqual([clear.status, clear.score, clear.totalCrowns], ['won', 27, 0]);
    while (sim.getState().moves) assert(sim.undoLastStep());
    for (const id of '21534') assert(sim.tryTraverseEdge('e' + id).accepted);
    const crown = reload(sim).getState();
    assert.deepEqual([crown.startNodeId, crown.score, crown.isMasterDock, crown.totalCrowns], ['C', 36, true, 1]);
    const legacy = sim.getCheckpoint();
    delete legacy.crownedLevels;
    const migrated = new GameSimulation();
    assert(migrated.restoreCheckpoint(legacy));
    assert.deepEqual(migrated.getCheckpoint().crownedLevels, [2]);
  }
}

// Both B (a neighbor) and E can reach the same record. Selecting either
// launch must leave all six bridges intact, even across retries.
const docks = new GameSimulation(3);
for (const [start, route, score] of [
  ['A', [1, 2, 3, 4, 5, 6], 44],
  ['E', [4, 3, 6, 1, 2, 5], 60],
  ['B', [1, 6, 3, 4, 5, 2], 60],
]) {
  docks.reset();
  if (start !== 'A') assert(docks.applyAction('start:' + start).accepted);
  assert.equal(docks.getState().moves, 0);
  for (const id of route) assert(docks.tryTraverseEdge('e' + id).accepted);
  const win = reload(docks).getState();
  assert.equal(win.score, score);
  assert.equal(win.starsEarned, 3);
  assert.equal(win.alternateDockBestScore, score === 44 ? 60 : null);
  assert.equal(win.isMasterDock, score === 60);
  assert.equal(win.totalCrowns, score === 60 ? 1 : 0);
}

// At both launches, crossing e5 before the fog beats saving it for later.
docks.advanceLevel();
function checkWharf(charm, expectedA, expectedC) {
  const sim = charm ? reload(docks) : new GameSimulation(4);
  if (charm) assert(sim.pickCharm(charm));
  const { targetScore, star2Score, star3Score } = sim.getState();
  assert.deepEqual([targetScore, star2Score, star3Score], [37, 40, 45]);
  function sailFrom(start, route) {
    sim.reset();
    if (start !== 'A') assert(sim.selectStartNode(start));
    const preview = sim.getJunctionPreviews().find(p => p.edgeId === 'e' + route[0]);
    for (const id of route) assert(sim.tryTraverseEdge('e' + id).accepted);
    const state = sim.getState();
    assert.deepEqual(state.steps[0].breakdown, preview.breakdown);
    assert.equal(state.status, state.score >= targetScore ? 'won' : 'lost');
    return state;
  }
  const a = ['1234567', '1234765', '5671234', '7651234'].map(route => sailFrom('A', route));
  assert.deepEqual(a.map(s => s.score), expectedA);
  assert.deepEqual([a[0].alternateDockNodeId, a[0].alternateDockBestScore], ['C', expectedC[0]]);
  const late = sailFrom('C', '3476512');
  const early = sailFrom('C', '3456712');
  assert.deepEqual([early.score, late.score], expectedC);
  assert(reload(sim).getState().isMasterDock);
  return sim;
}
checkWharf(null, [45, 40, 21, 21], [46, 36]);
const twin = checkWharf('twin_windmill', [61, 56, 23, 21], [68, 48]);
assert.deepEqual(twin.getCheckpoint().crownedLevels, [3, 4]);
const clover = checkWharf('clover_compass', [51, 46, 24, 24], [58, 48]);
assert.deepEqual(clover.getState().steps[1].breakdown.map(b => b.scoreAfter), [11, 14]);
// Golden Oar uses the same universal +2 after the first bridge on every night.
const oar = checkWharf('golden_oar', [53, 48, 23, 21], [54, 44]);
const deal = docks.getCharmChoiceDefs().find(c => c.id === 'golden_oar');
assert.equal(deal.badge, '1st +2');
assert.deepEqual(oar.getEquippedCharmDefs(), [deal]);
const first = oar.getState().steps[0];
assert.equal(first.scoreBefore, 2);
assert.deepEqual(first.triggeredCharms, ['golden_oar']);
assert.deepEqual(first.breakdown, [
  { label: '+5', scoreAfter: 7 }, { label: '+2', scoreAfter: 9, charmId: 'golden_oar' },
]);
oar.advanceLevel();
assert.equal(oar.getEquippedCharmDefs()[0].badge, '1st +2');
assert(oar.tryTraverseEdge('e6').accepted);
assert.deepEqual(oar.getState().steps[0].breakdown, [
  { label: '+2', scoreAfter: 4 }, { label: '+2', scoreAfter: 6, charmId: 'golden_oar' },
]);

// Replay clears the charms but keeps career trophies, even if won out of order.
twin.reset(2, true);
assert(twin.selectStartNode('C'));
for (const id of '21534') assert(twin.tryTraverseEdge('e' + id).accepted);
twin.reset(1, true);
const career = reload(twin).getCheckpoint();
assert.deepEqual(career.crownedLevels, [2, 3, 4]);
for (const crownedLevels of [null, {}, [0], [21], ['2'], [2.5], [2, 2], [3, 2]]) {
  assert(!twin.restoreCheckpoint({ ...career, crownedLevels }));
}
assert.deepEqual(twin.getCheckpoint(), career);
console.log('PASS: forced chains, Night 4 early × before fog, A>B rapid, legacy Nights 2–4, permanent crowns and Replay.');

const currents = new GameSimulation(5);
assert(!currents.getState().validStartNodeIds.includes('E')); // Full trail, below target.
assert.equal(currents.getState().alternateDockBestScore, 88);
assert(currents.applyAction('start:B').accepted);
assert.equal(currents.getState().alternateDockBestScore, 73); // Excludes B's own 88.
assert.deepEqual(new GameSimulation(15).getState().validStartNodeIds, ['A', 'D']);

function checkCampaign(picks) {
  let sim = new GameSimulation();
  for (const level of LEVELS) {
    const s = sim.getState();
    assert.equal(s.level, level.level);
    assert.equal(s.status, 'playing');
    const { bestPath } = solveLevelExact(level, s.equippedCharms, { fromStartOnly: true });
    for (const id of bestPath.edgeIds) {
      const preview = sim.getJunctionPreviews().find(p => p.edgeId === id);
      assert(sim.tryTraverseEdge(id).accepted);
      const step = sim.getState().steps.at(-1);
      assert.deepEqual(preview.breakdown, step.breakdown);
      assert.equal(step.breakdown.at(-1).scoreAfter, step.scoreAfter);
      assert.equal(step.deltaLabel, step.breakdown.map(b => b.label).join(''));
      assert.deepEqual(step.triggeredCharms, step.breakdown.map(b => b.charmId).filter(Boolean));
    }
    assert.equal(sim.getState().status, 'won');
    if (s.level === 4) assert.equal(sim.getState().score, 51);
    if (s.level === 5) assert.equal(sim.getState().score, 100);
    const { bestPath: record } = solveLevelExact(level, s.equippedCharms);
    if (s.level === s.maxLevels) assert.equal(record.score, 9760);
    const offered = record.score > bestPath.score;
    assert.equal(sim.getState().alternateDockBestScore, offered ? record.score : null);
    assert.equal(sim.getState().alternateDockNodeId, offered ? record.startNodeId : null);
    assert.equal(sim.getState().isMasterDock, false);
    assert.equal(sim.getCheckpoint().bestStarsByLevel[level.level], 3);
    // Take the offer on a copy of the restored win, then play the advertised route.
    const retry = reload(sim);
    assert.equal(retry.applyAction('ui_retry_alt_dock').accepted, offered);
    if (offered) {
      const launch = retry.getState();
      assert.equal(launch.level, s.level);
      assert.equal(launch.startNodeId, record.startNodeId);
      assert.equal(launch.currentNodeId, record.startNodeId);
      assert.equal(launch.score, s.score);
      assert.deepEqual(launch.equippedCharms, s.equippedCharms);
      assert.deepEqual(launch.visitedEdgeIds, []);
      assert(!retry.applyAction('ui_retry_alt_dock').accepted);
      for (const edge of record.edgeIds) assert(retry.tryTraverseEdge(edge).accepted);
      assert.equal(retry.getState().score, record.score);
      assert(retry.getState().isMasterDock);
      assert(!retry.applyAction('ui_retry_alt_dock').accepted);
      if (s.level === s.maxLevels) {
        retry.reset(1, true);
        const career = reload(retry).getCheckpoint();
        assert.equal(Object.keys(career.bestStarsByLevel).length, s.maxLevels);
        assert.deepEqual(career.crownedLevels, [20]);
      }
    }
    sim = reload(sim);
    sim.advanceLevel();
    if (sim.getState().status === 'charm_select') {
      sim = reload(sim);
      assert(sim.pickCharm(picks[s.equippedCharms.length]));
    }
    if (level.level !== LEVELS.length) sim = reload(sim);
  }
  return sim.getState();
}

const finale = checkCampaign(['clover_compass', 'twin_windmill', 'echo_bell', 'firefly_jar']);
assert.equal(finale.steps.at(-1).scoreBefore, 677);
assert.deepEqual(finale.steps.at(-1).breakdown, [
  { label: '×3', scoreAfter: 2031 },
  { label: '×3', scoreAfter: 6093, charmId: 'echo_bell' },
]);
const jar = new GameSimulation(6);
for (const id of solveLevelExact(jar.getCurrentLevel(), [], { fromStartOnly: true }).bestPath.edgeIds) {
  jar.tryTraverseEdge(id);
}
jar.advanceLevel();
assert(jar.pickCharm('firefly_jar'));
assert(jar.tryTraverseEdge('e1').accepted);
assert.deepEqual(jar.getState().steps[0].breakdown, [
  { label: '+4', scoreAfter: 7 },
  { label: '+1', scoreAfter: 8, charmId: 'firefly_jar' },
]);
console.log('PASS: alternate docks, five rewind routes, campaign checkpoints, previews and charm arithmetic.');
