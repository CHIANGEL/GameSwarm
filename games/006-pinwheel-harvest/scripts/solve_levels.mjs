import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Compile all entry points together in memory so the tests exercise the same
// modules the game imports and leave no generated JS or temporary files.
const { outputFiles } = await build({
  stdin: {
    resolveDir: fileURLToPath(new URL('../src/core/', import.meta.url)),
    contents: "export * from './levels'; export * from './solver'; export * from './simulation';",
  },
  bundle: true, write: false, platform: 'node', format: 'esm',
});
const { GameSimulation, LEVELS, getDailyLevel, solveExact, solveHuman, scoreOrders } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const trials = 500;
const key = ({ r, c }) => r * 10 + c;
const keys = cells => cells.map(key).sort((a, b) => a - b);
const sizes =   [4, 4, 5, 5, 6, 6, 6, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 9, 9, 9];
const wheels =  [1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 3, 3];
const gold =    [0, 0, 0, 0, 0, 2, 3, 3, 4, 4, 4, 5, 5, 6, 6, 6, 6, 7, 8, 9];

function validateShape(level) {
  const { size: n, regions, solution, pinwheels, goldenCells } = level;
  assert.equal(regions.length, n);
  assert.ok(n >= 4 && n <= 9);
  for (const row of regions) {
    assert.equal(row.length, n);
    assert.ok(row.every(id => Number.isInteger(id) && id >= 0 && id < n));
  }
  for (let id = 0; id < n; id++) {
    const cells = regions.flat().map((_, i) => i).filter(i => regions[Math.floor(i / n)][i % n] === id);
    assert.ok(cells.length, `Missing region ${id}`);
    const reached = new Set([cells[0]]);
    for (const i of reached) {
      const r = Math.floor(i / n);
      const c = i % n;
      for (const [y, x] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {
        if (regions[y]?.[x] === id) reached.add(y * n + x);
      }
    }
    assert.equal(reached.size, cells.length, `Disconnected region ${id}`);
  }
  for (const group of [solution, pinwheels, goldenCells]) {
    assert.equal(new Set(keys(group)).size, group.length);
    for (const { r, c } of group) assert.ok(Number.isInteger(regions[r]?.[c]));
  }
  assert.ok(pinwheels.every(p => keys(solution).includes(key(p))));
  assert.ok(goldenCells.every(p => !keys(solution).includes(key(p))));
}

function validatePuzzle(level) {
  const { regions, solution, size, minScore, maxScore, starThresholds } = level;
  validateShape(level);
  const exact = solveExact(regions);
  assert.equal(exact.solutionCount, 1, 'Expected a unique solution');
  assert.deepEqual(exact.solution, solution);
  const human = solveHuman(level);
  assert.ok(human.solved, 'Human deduction stalled');
  assert.deepEqual(keys(human.solution), keys(solution));
  assert.equal(human.steps.filter(s => s.targetCell).length, size);
  for (const step of human.steps) {
    assert.ok(step.targetCell || step.eliminated.length);
    assert.ok(!step.eliminated?.some(p => keys(solution).includes(key(p))));
  }
  // Include every incomplete subset of the solution. Different orders of
  // the same subset have identical legal candidates, even if their scores differ.
  const solutionKeys = keys(solution);
  for (let mask = 1; mask < (1 << size) - 1; mask++) {
    const prefix = solution.filter((_, i) => mask & (1 << i));
    const proof = solveHuman(level, prefix);
    assert.ok(proof.solved, `No deduction from prefix ${mask}`);
    assert.deepEqual(keys(proof.solution), solutionKeys);
  }
  const dp = scoreOrders(level);
  for (const [field, value] of Object.entries(dp)) assert.deepEqual(value, level[field], field);
  assert.ok(maxScore >= minScore * 1.35 && minScore > 0);
  assert.deepEqual(starThresholds, [0, Math.round(minScore + (maxScore - minScore) / 2), Math.ceil(maxScore * .9)]);
  return { tier: human.maxRuleTier, steps: human.steps.length };
}

// Independent oracle: walk every permutation, counting how many pigs touch
// each tile. This shares neither the DP's subset sums nor the game scoring code.
function enumerateOrders({ regions, solution, pinwheels, goldenCells, size: n, minScore, maxScore }) {
  const weights = new Uint8Array(n * n).fill(1);
  for (const p of goldenCells) weights[p.r * n + p.c] = 2;
  const tiles = solution.map(p => {
    const covered = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (r === p.r && c === p.c) continue;
        if (r === p.r || c === p.c || regions[r][c] === regions[p.r][p.c]
            || (Math.abs(r - p.r) === 1 && Math.abs(c - p.c) === 1)) covered.push(r * n + c);
      }
    }
    return covered;
  });
  const factors = solution.map(p => keys(pinwheels).includes(key(p)) ? 2 : 1);
  const count = new Uint8Array(n * n);
  let low = Infinity, high = -Infinity, orders = 0;
  function visit(left, score) {
    if (!left) {
      low = Math.min(low, score);
      high = Math.max(high, score);
      orders++;
      return;
    }
    for (let i = 0; i < n; i++) {
      if (!(left & (1 << i))) continue;
      let gain = 0;
      for (const j of tiles[i]) if (count[j]++ === 0) gain += weights[j];
      visit(left ^ (1 << i), score * factors[i] + gain);
      for (const j of tiles[i]) count[j]--;
    }
  }
  visit((1 << n) - 1, 0);
  assert.equal(orders, solution.reduce((v, _, i) => v * (i + 1), 1));
  assert.deepEqual([low, high], [minScore, maxScore]);
  return orders;
}

function simulation(level) {
  const sim = new GameSimulation(level.id);
  if (level.isDaily) sim.loadDaily(level.dailyDate);
  return sim;
}

function replay(level, order, expected) {
  const sim = simulation(level);
  assert.deepEqual(keys(order), keys(level.solution));
  let firstSpin;
  for (const { r, c } of order) {
    const before = sim.getState();
    const preview = sim.previewPlacement(r, c);
    assert.deepEqual(sim.getState(), before);
    assert.ok(preview.canPlace && !preview.isConflict);
    const { accepted, event } = sim.placePig(r, c);
    assert.ok(accepted);
    if (event.isPinwheel) firstSpin ??= before.harvest;
    const state = sim.getState();
    assert.deepEqual(event.newlyExcluded, preview.newlyExcluded);
    assert.equal(event.goldenExcluded.length, preview.goldenCount);
    for (const field of ['baseGain', 'preHarvest', 'postHarvest', 'deltaHarvest', 'isPinwheel']) {
      assert.equal(event[field], preview[field]);
    }
    assert.equal(state.harvest, preview.postHarvest);
    assert.equal(state.harvest, state.score);
    assert.equal(state.combo, before.combo + 1);
    assert.equal(state.ruledOut.length, before.ruledOut.length + preview.newlyExcluded.length);
    assert.deepEqual(state.autoMarks, state.ruledOut);
    if (state.status === 'won') assert.equal(state.stars, preview.projectedStars);
  }
  const state = sim.getState();
  assert.equal(state.status, 'won');
  assert.equal(state.lastEvent.kind, 'win');
  assert.equal(state.harvest, expected);
  assert.equal(firstSpin, expected === level.maxScore ? state.prePinwheelHarvest : state.worstPrePinwheelHarvest);
  assert.equal(state.stars, expected === level.maxScore ? 3 : 1);
  assert.equal(state.lastEvent.starsEarned, state.stars);
  assert.equal(state.ruledOut.length, level.size * (level.size - 1));
  assert.ok(!state.conflicts.length);
  sim.tick(1);
  assert.equal(sim.getState().elapsedSec, state.elapsedSec);
  assert.ok(sim.undo().accepted);
  assert.equal(sim.getState().status, 'playing');
  assert.equal(sim.getState().stars, 0);
  assert.equal(sim.getState().redoDepth, 1);
  assert.equal(sim.redo().event.kind, 'redo');
  assert.deepEqual(sim.getState(), { ...state, lastEvent: sim.getState().lastEvent });
  assert.ok(sim.undo().accepted);
  const { r, c } = order.at(-1);
  sim.placePig(r, c);
  assert.equal(sim.getState().harvest, expected);
  assert.ok(!sim.redo().accepted);
}

function checkHints(level) {
  const sim = simulation(level);
  for (let move = 0; move < level.size; move++) {
    const before = sim.getState();
    const first = sim.requestHint();
    assert.equal(first?.stage, 1);
    assert.ok(!('targetCell' in first));
    assert.ok(first.highlightCells.length);
    const second = sim.requestHint();
    assert.equal(second?.stage, 2);
    const p = second.targetCell;
    assert.deepEqual(second, { ...first, stage: 2, targetCell: p });
    for (const excluded of second.eliminated ?? []) {
      assert.ok(keys(first.highlightCells).includes(key(excluded)));
      assert.ok(!keys(level.solution).includes(key(excluded)));
    }
    assert.ok(keys(second.highlightCells).includes(key(p)));
    assert.ok(keys(level.solution).includes(key(p)) && !keys(before.pigs).includes(key(p)));
    assert.ok(sim.placePig(p.r, p.c).accepted);
    assert.equal(sim.getState().hint, null);
  }
  assert.equal(sim.getState().status, 'won');
  if (!level.isDaily) assert.ok(sim.getState().stars >= 2, 'Hints should teach good harvest order');
  assert.equal(sim.requestHint(), null);
}

function monteCarlo(level) {
  const { solution, size: n } = level;
  const sim = simulation(level);
  let seed = 0x6d2b79f5 ^ level.id;
  let total = 0, deadEnds = 0;
  const stars = [0, 0, 0, 0];
  for (let t = 0; t < trials; t++) {
    sim.reset();
    const order = solution.slice();
    for (let i = n - 1; i > 0; i--) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const j = Math.floor((seed / 2 ** 32) * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const { r, c } of order) assert.ok(sim.placePig(r, c).accepted);
    const state = sim.getState();
    if (state.status !== 'won' || state.conflicts.length) deadEnds++;
    assert.ok(state.harvest >= level.minScore && state.harvest <= level.maxScore);
    const [, two, three] = level.starThresholds;
    assert.equal(state.stars, state.harvest >= three ? 3 : state.harvest >= two ? 2 : 1);
    stars[state.stars]++;
    total += state.harvest;
  }
  assert.equal(deadEnds, 0);
  const pct = count => Number((count * 100 / trials).toFixed(1));
  return {
    avg: Number((total / trials).toFixed(2)), twoStarPct: pct(stars[2]),
    threeStarPct: pct(stars[3]), deadEndPct: pct(deadEnds),
  };
}

function regressions() {
  const first = LEVELS[0];
  const [a, b, c, d] = first.solution;
  assert.deepEqual(first.regions.map(row => row.join('')), ['2033', '2231', '2233', '2233']);
  assert.deepEqual(keys(first.solution), [1, 13, 20, 32]);
  assert.deepEqual(first.pinwheels, [b]);
  assert.deepEqual([first.minScore, first.maxScore, ...first.starThresholds], [12, 24, 0, 18, 22]);
  // A board with one field per row admits both 4x4 solutions.
  assert.equal(solveExact(first.regions.map((row, i) => row.map(() => i))).solutionCount, 2);
  assert.equal(solveExact(first.regions.map(row => row.map(() => 0))).solutionCount, 0);

  assert.equal(solveHuman(first, [a, a, a, a]).solved, false);
  assert.equal(solveHuman(first, [a, { r: 0, c: 3 }]).solved, false);
  assert.equal(solveHuman(first, [{ r: -1, c: 1 }]).solved, false);

  const sim = new GameSimulation();
  const state = () => sim.getState();
  const place = p => sim.placePig(p.r, p.c);
  const score = () => state().harvest;
  assert.deepEqual(first.optimalOrder, [a, d, b, c]);
  for (const [i, p] of first.optimalOrder.entries()) {
    assert.deepEqual(state().tutorialFocus, p);
    place(p);
    assert.equal(score(), [8, 12, 24, 24][i]);
  }
  assert.equal(state().tutorialFocus, null);
  assert.equal(state().stars, 3);
  for (const [order, expected] of [[[a, b, c, d], [8, 19, 20, 20]], [[b, a], [8, 11]]]) {
    sim.reset();
    for (const [i, p] of order.entries()) {
      const { event } = place(p);
      assert.equal(score(), expected[i]);
      if (p === b || i > 0) assert.equal(state().tutorialFocus, null);
      if (i === 1) assert.equal(event.baseGain, 3);
      if (i === 1 && p === b) assert.equal(event.crossedStar, 2);
    }
    if (order.length === 4) assert.equal(state().stars, 2);
  }
  sim.reset();
  for (const p of [a, c, b, d]) place(p);
  assert.equal(score(), 23);
  assert.equal(state().stars, 3);

  sim.reset();
  for (let i = 0; i < 20; i++) {
    sim.toggleMark(0, 0);
    assert.equal(score(), 0);
    assert.deepEqual(state().ruledOut, []);
  }
  sim.toggleMark(0, 0);
  sim.toggleMark(a.r, a.c);
  assert.equal(sim.requestHint().stage, 1);
  assert.deepEqual(sim.requestHint().targetCell, a);
  place(a);
  assert.equal(score(), 8);
  assert.deepEqual(keys(state().userMarks), [0]);
  assert.ok(keys(state().autoMarks).includes(0));
  sim.setAutoX(false);
  assert.equal(state().autoMarks.length, 0);
  assert.equal(state().ruledOut.length, 8);
  sim.setAutoX(true);
  const before = state();
  for (let i = 0; i < 10; i++) {
    place(b);
    assert.equal(score(), 19);
    if (i % 2) sim.undo();
    else sim.removePig(b.r, b.c);
    for (const field of ['harvest', 'combo', 'ruledOut', 'userMarks', 'pigs', 'placementOrder']) {
      assert.deepEqual(state()[field], before[field]);
    }
  }
  const preview = sim.previewPlacement(0, 0);
  assert.ok(preview.isConflict && !preview.canPlace);
  assert.deepEqual(preview.conflictKinds, ['row', 'adjacent']);
  assert.equal(sim.placePig(0, 0).event.kind, 'pig_conflict');
  assert.deepEqual(state().ruledOut, before.ruledOut);
  assert.deepEqual(state().placementOrder, before.placementOrder);
  assert.equal(score(), before.harvest);
  assert.equal(state().combo, before.combo);
  assert.deepEqual(keys(state().conflicts), [0, 1]);
  assert.deepEqual(state().conflicts[0].relatedCells, [{ r: 0, c: 0 }]);
  assert.equal(sim.requestHint().badgeText, 'FIX CONFLICT');
  assert.deepEqual(sim.requestHint().targetCell, { r: 0, c: 0 });
  sim.removePig(0, 0);
  assert.equal(state().conflicts.length, 0);
  assert.equal(score(), before.harvest);
  sim.undo();
  assert.equal(state().conflicts.length, 2);
  sim.undo();
  assert.deepEqual(state().userMarks, before.userMarks);

  // A removal can complete the board while lowering the score.
  sim.reset();
  sim.placePig(0, 0);
  for (const p of [a, b, c, d]) place(p);
  assert.equal(state().status, 'playing');
  const win = sim.removePig(0, 0).event;
  assert.ok(win.deltaHarvest < 0);
  assert.equal(win.kind, 'win');
  assert.equal(win.crossedStar, 1);
  assert.equal(win.starsEarned, 1);
  assert.deepEqual(state().placementOrder, [b, d, a, c]);
  sim.undo();
  assert.equal(state().status, 'playing');
  assert.equal(score(), win.preHarvest);

  // Removing the original pig promotes B only after its last conflict clears.
  sim.reset();
  sim.placePig(1, 0);
  place(b);
  sim.placePig(0, 3);
  sim.removePig(1, 0);
  assert.equal(score(), 0);
  assert.equal(state().conflicts.length, 2);
  sim.removePig(0, 3);
  assert.deepEqual(state().placementOrder, [b]);
  assert.equal(score(), 8);
  sim.reset();
  for (const p of [a, b, c]) place(p);
  sim.removePig(a.r, a.c);
  const fresh = new GameSimulation();
  for (const p of [b, c]) fresh.placePig(p.r, p.c);
  assert.equal(score(), fresh.getState().harvest);
  assert.deepEqual(state().ruledOut, fresh.getState().ruledOut);

  sim.reset();
  assert.ok(!sim.placePig(-1, 0).accepted && !sim.toggleMark(1.5, 0).accepted);
  assert.ok(!sim.previewPlacement(5, 0).canPlace);
  sim.setInputMode('cycle');
  sim.tapCell(0, 1);
  assert.deepEqual(state().userMarks, [a]);
  sim.tapCell(0, 1);
  assert.equal(score(), 8);
  sim.tapCell(0, 0);
  assert.equal(state().conflicts.length, 2);
  sim.tapCell(0, 0);
  sim.tapCell(0, 1);
  assert.equal(score(), 0);
  sim.setInputMode('pig');
  sim.toggleMark(0, 1);
  sim.tapCell(0, 1);
  assert.deepEqual(state().pigs, [a]);
  sim.setInputMode('mark');
  assert.ok(!sim.tapCell(0, 1).accepted);
  assert.ok(!sim.previewPlacement(0, 1).canPlace);
  const depth = state().undoDepth;
  assert.ok(sim.applyDragMark([a, b, b, c, d], true).accepted);
  assert.deepEqual(state().userMarks, [b, c, d]);
  assert.deepEqual(state().pigs, [a]);
  assert.equal(state().undoDepth, depth + 1);
  assert.ok(!sim.applyDragMark([b, d], true).accepted);
  sim.undo();
  assert.deepEqual(state().userMarks, []);
  assert.equal(state().undoDepth, depth);
  assert.ok(sim.redo().accepted);
  assert.deepEqual(state().userMarks, [b, c, d]);
  assert.equal(state().undoDepth, depth + 1);
  sim.undo();
  sim.applyDragMark([b, c], true);
  assert.ok(!sim.redo().accepted);
  sim.tick(.04);
  assert.equal(state().elapsedSec, .04);
  sim.loadDaily('2026-12-28');
  sim.reset();
  assert.equal(state().dailyDate, '2026-12-28');
  sim.loadLevel(20);
  assert.equal(state().dailyDate, null);
  assert.equal(state().undoDepth, 0);
  assert.equal(state().redoDepth, 0);
  assert.equal(state().elapsedSec, 0);

  // A new branch discards redo, whereas an ignored action preserves it.
  for (const change of [
    () => place(c), () => sim.removePig(a.r, a.c), () => sim.toggleMark(0, 0),
    () => sim.reset(), () => sim.loadLevel(2), () => sim.loadDaily('2026-12-28'),
  ]) {
    sim.loadLevel(1);
    place(a);
    place(b);
    sim.undo();
    assert.ok(!place(a).accepted);
    assert.equal(state().redoDepth, 1);
    change();
    assert.ok(!sim.redo().accepted);
  }
}

function verify(level) {
  const proof = validatePuzzle(level);
  replay(level, level.optimalOrder, level.maxScore);
  replay(level, level.worstOrder, level.minScore);
  checkHints(level);
  return proof;
}

function checkDailies() {
  const daily = [];
  const seen = new Set();
  const scores = new Map();
  // Cover all nine dedicated layouts and every rotation/reflection, including
  // the requested seven dates and the December/January boundary.
  for (let day = 0; day < 72; day++) {
    const date = new Date(Date.UTC(2026, 11, 25 + day)).toISOString().slice(0, 10);
    const level = getDailyLevel(date);
    assert.deepEqual(level, getDailyLevel(date));
    assert.ok(level.isDaily && level.dailyDate === date);
    assert.ok([6, 7, 8].includes(level.size));
    const color = new Map();
    const shape = level.regions.flat().map(id => {
      if (!color.has(id)) color.set(id, color.size);
      return color.get(id);
    }).join('');
    assert.ok(!seen.has(shape), `Repeat puzzle on ${date}`);
    seen.add(shape);
    const proof = verify(level);
    const { size, minScore, maxScore, starThresholds } = level;
    const result = { size, minScore, maxScore, starThresholds };
    if (scores.has(day % 9)) assert.deepEqual(result, scores.get(day % 9));
    scores.set(day % 9, result);
    if (day < 7) {
      enumerateOrders(level);
      daily.push({ date, ...result, ...proof });
    }
  }
  return { rotationsVerified: seen.size, daily };
}

assert.equal(LEVELS.length, 20);
assert.equal(new Set(LEVELS.map(level => keys(level.solution).join(','))).size, 20);
regressions();
const summary = LEVELS.map((level, i) => {
  const { id, size, minScore, maxScore, starThresholds } = level;
  assert.equal(id, i + 1);
  assert.equal(level.tier, id <= 4 ? 'tutorial' : id <= 10 ? 'meadow' : id <= 16 ? 'orchard' : 'harvest');
  assert.deepEqual([size, level.pinwheels.length, level.goldenCells.length], [sizes[i], wheels[i], gold[i]]);
  const proof = verify(level);
  const orders = enumerateOrders(level);
  return { id, size, ...proof, minScore, maxScore, starThresholds, orders, ...monteCarlo(level) };
});
const dailies = checkDailies();

console.log('| Lv | Grid | Rule tier | Steps | Min | Max | 2★ / 3★ goals | Mean | 2★ | 3★ | Dead ends |');
console.log('|---:|:----:|----------:|------:|----:|----:|--------------:|-----:|---:|---:|----------:|');
for (const s of summary) {
  console.log('| ' + [s.id, s.size + '×' + s.size, s.tier, s.steps, s.minScore, s.maxScore,
    s.starThresholds.slice(1).join(' / '), s.avg.toFixed(2), s.twoStarPct + '%', s.threeStarPct + '%',
    s.deadEndPct + '%'].join(' | ') + ' |');
}
console.log();
console.log(JSON.stringify({
  passed: true, unique: summary.length, zeroGuess: summary.length,
  trialsPerLevel: trials, totalTrials: trials * summary.length,
  campaignOrders: summary.reduce((sum, s) => sum + s.orders, 0),
  tutorial: { AB: 19, BA: 11 }, levels: summary, ...dailies,
}));
