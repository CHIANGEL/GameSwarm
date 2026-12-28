import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

// Load the same TypeScript modules as the game, without a dev server or a build directory.
const { outputFiles } = await build({
  stdin: {
    contents: `
      export { LEVELS } from './levels.ts';
      export { solveLevelExact, runMonteCarloWalks } from './solver.ts';
      export { GameSimulation } from './simulation.ts';
    `,
    resolveDir: fileURLToPath(new URL('../src/core/', import.meta.url)),
  },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const { LEVELS, solveLevelExact, runMonteCarloWalks, GameSimulation } = await import(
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
  check(edges.some(e => e.directed) === (n >= 5), 'unexpected rapid progression');
  check((count('mul_lighthouse') > 0) === (n >= 11), 'unexpected lighthouse progression');
  check((count('sub_fog') > 0) === (n >= 12), 'unexpected fog progression');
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
