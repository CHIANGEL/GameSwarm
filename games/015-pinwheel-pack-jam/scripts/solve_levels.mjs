import { build } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';

async function load(entry) {
  const [bundle] = await build({
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      minify: false,
      lib: { entry, formats: ['es'], fileName: 'rules' },
    },
  });
  return import('data:text/javascript;base64,' + Buffer.from(bundle.output[0].code).toString('base64'));
}
const rules = await load('src/core/board.ts');
const { GameSimulation } = await load('src/core/simulation.ts');
const { levelBoard, play, outcomes, value, maxLevels } = rules;

function verify(b, n) {
  assert.equal(
    b.packed * 6 + b.stock.reduce((a, n) => a + n, 0) + b.cells.flat().length + b.reserve.flat().length,
    n,
  );
  assert(b.stock.every((n) => Number.isInteger(n) && n >= 0));
  assert(b.cells.every((a) => a.length <= 6));
}
function search(b, path, seen) {
  if (b.status === 'won') return path;
  if (b.status === 'lost') return null;
  const key = JSON.stringify(b);
  if (seen.has(key)) return null;
  seen.add(key);
  // Ordering is heuristic, acceptance requires replaying an actual win.
  for (const a of outcomes(b).sort((a, b) => value(b) - value(a))) {
    const sol = search(a.next, [...path, a.move], seen);
    if (sol) return sol;
  }
  return null;
}
function advance(sim, hz, seconds) {
  for (let n = 0; n < hz * seconds; n++) sim.tick(1 / hz);
}

// Reproduce the solution through the live simulation. Only exposed pieces may
// be picked, with a free shake when the requested color is underneath.
function replay(level, solution, hz) {
  const sim = new GameSimulation(level);
  sim.pile.stir({ x: 95, y: 80 }, { x: 32, y: 12 });
  advance(sim, hz, 1);
  const afterSwipe = structuredClone(sim.pile.pieces);
  let shakes = 0;
  for (const move of solution) {
    const expected = play(sim.board, move);
    for (const k of move.hand) {
      const find = () => sim.pile.visible().find((p) => p.kind === k && sim.canPick(p));
      if (!find()) {
        sim.pile.shake(k);
        advance(sim, hz, 2);
        shakes++;
      }
      const p = find();
      assert(p, 'No accessible toy at level ' + level);
      assert(sim.pick(p));
      advance(sim, hz, 0.2);
    }
    assert.deepEqual(sim.preview(move.cell), expected);
    assert(sim.place(move.cell));
    assert.equal(sim.place(move.cell), false);
    for (let frame = 0; sim.settling && frame < hz * 8; frame++) sim.tick(1 / hz);
    assert.equal(sim.settling, null);
    assert.deepEqual(sim.board, expected.next);
    assert.equal(
      sim.pile.pieces.length,
      sim.board.stock.reduce((a, n) => a + n, 0),
    );
  }
  assert.equal(sim.board.status, 'won');
  const result = { shakes, score: sim.score, afterSwipe, finalPile: sim.pile.pieces };
  for (let n = 0; n < solution.length; n++) assert(sim.undo());
  assert.deepEqual(sim.board, levelBoard(level));
  assert(!sim.undo());
  return result;
}

function audit(level) {
  const start = levelBoard(level);
  const counts = start.stock.map(
    (n, k) => n + [...start.cells.flat(), ...start.reserve.flat()].filter((x) => x === k).length,
  );
  assert(counts.every((n) => n % 6 === 0));
  const total = counts.reduce((a, n) => a + n, 0);
  const seen = new Set();
  const solution = search(start, [], seen);
  assert(solution, 'Unsolvable level ' + level);
  let state = start;
  for (const move of solution) {
    state = play(state, move).next;
    verify(state, total);
  }
  assert.equal(state.status, 'won');
  const proof = replay(level, solution, 120);
  for (const hz of [30, 60]) assert.deepEqual(replay(level, solution, hz), proof);
  let seed = 0x15ca11 + level;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const runs = 500;
  let wins = 0,
    full = 0,
    budget = 0,
    depleted = 0,
    deadlocks = 0,
    moves = 0;
  for (let i = 0; i < runs; i++) {
    let b = start;
    while (b.status === 'playing') {
      const options = outcomes(b);
      if (!options.length || b.moves > total / 3) {
        deadlocks++;
        break;
      }
      const best = Math.max(...options.map(value));
      const good = options.filter((a) => value(a) === best);
      const pool = random() < 0.27 ? options : good;
      const action = pool[Math.floor(pool.length * random())];
      b = action.next;
      verify(b, total);
    }
    if (b.status === 'won') {
      wins++;
      moves += b.moves;
    }
    if (b.status === 'lost') {
      if (b.limit && b.moves >= b.limit) budget++;
      else if (!rules.choices(b).length) depleted++;
      else full++;
    }
  }
  assert.equal(deadlocks, 0);
  assert.equal(wins + budget + depleted + full, runs);
  return {
    level,
    goal: start.goal,
    maxMoves: start.limit || null,
    counts,
    solved: true,
    solution,
    replayShakes: proof.shakes,
    replayScore: proof.score,
    searchedStates: seen.size,
    runs,
    wins,
    winPercent: wins / 5,
    meanWinningMoves: +(moves / wins).toFixed(2),
    losses: { full, budget, depleted },
    deadlocks,
  };
}
const levels = Array.from({ length: maxLevels }, (_, i) => audit(i + 1));
const bands = [
  [1, 4],
  [5, 12],
  [13, 20],
].map(([start, end]) => ({
  start,
  end,
  winPercent: +(
    levels.slice(start - 1, end).reduce((s, row) => s + row.wins, 0) /
    (5 * (end - start + 1))
  ).toFixed(2),
}));
const report = {
  method:
    'Exact legal-move DFS with replay witness per level. All colors accessible by free stirring. 500 seeded runs per level: 73% greedy with random tie break, 27% uniform legal placement. No undo or retries.',
  physicalReplay:
    'All DFS witnesses played with center hit tests and preview/resolve equality at 30, 60 and 120 Hz, including a swipe, free shakes as needed, fixed 1/120 s physics, and full undo to the initial board.',
  randomSeed: '0x15ca11 + level',
  deadlockDefinition:
    'Playing without a legal move or progress. Explicit losses (full, budget or no triple) allow undo and retry. Win rates describe the policy, not human players.',
  levelsSolved: levels.length,
  runs: 500 * maxLevels,
  deadlocks: levels.reduce((n, l) => n + l.deadlocks, 0),
  bands,
  levels,
};
mkdirSync('qa_report', { recursive: true });
writeFileSync('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n');
console.table(
  levels.map(({ level, goal, winPercent, meanWinningMoves, deadlocks }) => ({
    level,
    goal,
    winPercent,
    meanWinningMoves,
    deadlocks,
  })),
);
console.table(bands);
