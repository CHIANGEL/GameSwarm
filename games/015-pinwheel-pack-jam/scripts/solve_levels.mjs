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
const { levelBoard, play, outcomes, maxLevels } = rules;
const { levels: designs, badge, chapters, chapter } = await load('src/core/levels.ts');
const futurePieces = (b) => designs[b.level - 1].waves.slice(b.wave).flatMap((w) => w.cells.flat());

function verify(b, n) {
  assert.equal(
    b.packed * 6 + b.stock.reduce((a, n) => a + n, 0) + b.cells.flat().length + futurePieces(b).length,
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
  // The bounded search orders the branches. Even if the heuristic misses,
  // fall back to the complete legal move set and accept only a replayed win.
  const first = rules.route(b);
  if (first) {
    const preferred = search(first.next, [...path, first.move], seen);
    if (preferred) return preferred;
  }
  for (const a of outcomes(b)) {
    const sol = search(a.next, [...path, a.move], seen);
    if (sol) return sol;
  }
  return null;
}
function advance(sim, hz, seconds) {
  for (let n = 0; n < hz * seconds; n++) sim.tick(1 / hz);
}

// Compare the whole displacement and the two remaining targets. This
// catches frame-dependent kicks even if the pieces subsequently settle.
function opening(hz) {
  const sim = new GameSimulation(1);
  const stars = sim.pile.visible().filter((p) => p.kind === 0);
  const distance = (p) => Math.hypot(p.x - 171, p.y - 97);
  stars.sort((a, b) => distance(a) - distance(b));
  const [at, ...others] = stars;
  const held = others.slice(0, 2);
  const before = structuredClone(held);
  assert(sim.pick(at));
  sim.pile.part(at, held.map((p) => p.id));
  advance(sim, hz, 0.2);
  assert(sim.pile.pieces.some((p) => p.z > 10));
  assert.deepEqual(held, before);
  const midair = structuredClone(sim.pile.pieces);
  advance(sim, hz, 0.8);
  assert(!sim.pile.moving);
  assert.deepEqual(held, before);
  return { midair, settled: sim.pile.pieces };
}
const openingProof = opening(120);
for (const hz of [30, 60]) assert.deepEqual(opening(hz), openingProof);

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
    const before = sim.events.length;
    assert(sim.place(move.cell));
    assert.equal(sim.place(move.cell), false);
    for (let frame = 0; sim.settling && frame < hz * 8; frame++) sim.tick(1 / hz);
    assert.equal(sim.settling, null);
    const arrivals = sim.events.slice(before).filter((e) => e.type === 'land');
    const transfers = expected.events.filter((e) => e.type === 'fly');
    assert.deepEqual(
      arrivals.map((e) => e.cell),
      [...Array(3).fill(move.cell), ...transfers.flatMap((e) => Array(e.count).fill(e.to))],
    );
    assert.deepEqual(
      arrivals.slice(0, 3).map((e) => e.pitch),
      [1, 2, 3],
    );
    assert(arrivals.every((e) => e.slot >= 0 && e.slot < 6));
    assert.deepEqual(sim.board, expected.next);
    const drop = sim.history.at(-1);
    assert.equal(drop.cell, move.cell);
    assert.deepEqual(drop.shipments, expected.events.filter((e) => e.type === 'pack'));
    assert.equal(
      sim.pile.pieces.length,
      sim.board.stock.reduce((a, n) => a + n, 0),
    );
  }
  assert.equal(sim.board.status, 'won');
  const result = {
    landings: sim.events.filter((e) => e.type === 'land'),
    shakes,
    score: sim.score,
    afterSwipe,
    finalPile: sim.pile.pieces,
  };
  for (let n = 0; n < solution.length; n++) {
    const peak = Math.max(...sim.history.map((drop) => drop.shipments.length));
    assert.equal(sim.bestDrop, sim.history.find((drop) => drop.shipments.length === peak));
    assert(sim.undo());
  }
  assert.equal(sim.bestDrop, undefined);
  assert.deepEqual(sim.board, levelBoard(level));
  assert(!sim.undo());
  return result;
}

function audit(level) {
  const start = levelBoard(level);
  const counts = start.stock.map(
    (n, k) => n + [...start.cells.flat(), ...futurePieces(start)].filter((x) => x === k).length,
  );
  assert(counts.every((n) => n % 6 === 0));
  const total = counts.reduce((a, n) => a + n, 0);
  const seen = new Set();
  const solution = search(start, [], seen);
  assert(solution, 'Unsolvable level ' + level);
  let state = start;
  const chains = [];
  let alternatePickOrders = 0;
  for (const move of solution) {
    const { next, events } = play(state, move);
    // Mixed scoops can be collected in any order. Searching only the
    // canonical order is sound if both preview events and the state agree.
    const [a, b, c] = move.hand;
    const permutations = new Set(
      [
        [a, c, b],
        [b, a, c],
        [b, c, a],
        [c, a, b],
        [c, b, a],
      ].map((hand) => hand.join('')),
    );
    permutations.delete(move.hand.join(''));
    for (const key of permutations) {
      const result = play(state, { cell: move.cell, hand: [...key].map(Number) });
      assert.deepEqual(result.next, next);
      assert.deepEqual(result.events, events);
      alternatePickOrders++;
    }
    chains.push(next.packed - state.packed);
    state = next;
    verify(state, total);
  }
  assert.equal(state.status, 'won');
  assert.equal(state.wave, start.waves);
  assert(state.cells.every((c) => !c.length));
  const proof = replay(level, solution, 120);
  for (const hz of [30, 60]) assert.deepEqual(replay(level, solution, hz), proof);
  const weak = bots(start, 500, 'weak', total);
  const smart = bots(start, 500, 'smart', total);
  const deadlocks = weak.deadlocks + smart.deadlocks;
  console.log(level, chains.join(''), weak.winPercent, smart.winPercent, deadlocks);
  return {
    level,
    chapter: chapters[chapter(level)],
    badge: badge(level),
    goal: start.goal,
    waves: start.waves,
    maxMoves: start.limit || null,
    counts,
    solved: true,
    solution,
    chains,
    alternatePickOrders,
    replayShakes: proof.shakes,
    replayLandings: proof.landings.length,
    replayScore: proof.score,
    replayHz: [30, 60, 120],
    searchedStates: seen.size,
    weak,
    smart,
    runs: weak.runs + smart.runs,
    deadlocks,
  };
}

// Uniform ties. The greedy player chases immediate packs. The planner looks
// ahead through the next two orders and weighs future shipments. Neither
// receives hints, a solution, undo, a target win rate or a level number.
function leaders(options, score) {
  let peak = -Infinity,
    top = [];
  for (const action of options) {
    const rank = score(action);
    if (rank > peak) {
      peak = rank;
      top = [];
    }
    if (rank === peak) top.push(action);
  }
  return top;
}
function greedy(options) {
  return leaders(options, (a) => a.next.packed);
}
function planner(b, options, depth) {
  const candidates = greedy(options);
  if (candidates.length === 1) return candidates;
  const future = (a, depth) => {
    const z = a.next;
    if (z.status === 'lost') return -100;
    if (z.status === 'won' || z.wave !== b.wave) return 100;
    if (!depth) return z.packed;
    const pool = greedy(outcomes(z));
    return Math.max(...pool.map((x) => future(x, depth - 1)));
  };
  return leaders(candidates, (a) => future(a, depth));
}
function bots(start, runs, strategy, total) {
  let seed = 0x15ca11 + start.level;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const cache = new Map();
  let wins = 0,
    full = 0,
    budget = 0,
    depleted = 0,
    deadlocks = 0;
  for (let i = 0; i < runs; i++) {
    let b = start;
    while (b.status === 'playing') {
      const key = [
        b.moves,
        b.packed,
        b.wave,
        b.waveStart,
        b.cells.join('/'),
        b.hidden,
        b.locks,
        b.stock,
        b.priority,
      ].join('|');
      let node = cache.get(key);
      if (!node) {
        const options = outcomes(b);
        if (!options.length || b.moves > total / 3) {
          deadlocks++;
          break;
        }
        const top = greedy(options);
        node = { options, top };
        if (strategy === 'smart') {
          node.short = planner(b, top, 1);
          node.long = planner(b, top, 2);
        }
        // Preserve common prefixes, not the long tail of blunders.
        if (cache.size < 800) cache.set(key, node);
      }
      const pool =
        strategy === 'weak'
          ? random() < 0.1
            ? node.options
            : node.top
          : random() < 0.65
            ? node.long
            : random() < 0.8
              ? node.short
              : node.top;
      b = pool[Math.floor(random() * pool.length)].next;
      verify(b, total);
    }
    if (b.status === 'won') wins++;
    else if (b.limit && b.moves >= b.limit) budget++;
    else if (!rules.choices(b).length) depleted++;
    else full++;
  }
  assert.equal(wins + full + budget + depleted, runs);
  return {
    runs,
    wins,
    winPercent: +((100 * wins) / runs).toFixed(2),
    losses: { full, budget, depleted },
    deadlocks,
  };
}

const levels = designs.map((design, i) => {
  for (const w of design.waves) {
    assert(w.cells.length === 9 && Number.isInteger(w.cost));
    assert(w.hidden.every((idx) => w.cells[idx].length > 0));
    assert(w.locks.every((idx) => !w.cells[idx].length));
  }
  return audit(i + 1);
});
const bands = [
  [1, 2, [70, 100], [100, 100]],
  [3, 10, [25, 55], [85, 100]],
  [11, 30, [10, 35], [75, 95]],
  [31, maxLevels, [0, 20], [65, 90]],
].map(([start, end, weakTarget, smartTarget]) => {
  const group = levels.slice(start - 1, end);
  const pct = (key) =>
    +(
      (100 * group.reduce((s, r) => s + r[key].wins, 0)) /
      group.reduce((s, r) => s + r[key].runs, 0)
    ).toFixed(2);
  const weak = pct('weak'),
    smart = pct('smart');
  return {
    start,
    end,
    weak,
    smart,
    weakTarget,
    smartTarget,
    pass:
      weak >= weakTarget[0] &&
      weak <= weakTarget[1] &&
      (start !== 31 || weak < 20) &&
      smart >= smartTarget[0] &&
      smart <= smartTarget[1],
  };
});
const failures = levels.filter(
  (l) =>
    l.deadlocks || l.smart.winPercent < 55 || (l.level > 2 && l.badge !== 'BONUS' && l.weak.winPercent > 75),
);
const report = {
  method:
    'Exact DFS witnesses for every level, 500 seeded trials per strategy per level. Both policies break ties uniformly, have access to rule transitions (including lid reveals), and never undo, retry or consult the solution. Simulated rates are not human win rates.',
  weak: '90% most boxes this turn, 10% uniformly random legal drop.',
  smart:
    'Chase shipments, compare greedy continuations with a 3-turn horizon 65% of the time, 2 turns 28%, immediate 7%. Stop planning at a fresh wave. Policy is identical on every level.',
  physicalReplay:
    'Each witness through live pick, preview, place, settle and undo at 30, 60, 120 Hz. Fixed 1/120 second physics. Compare post-stir positions, end pile, shake count, score, every resolved table and every drop/transfer landing (tray, slot and semitone).',
  opening: 'After the first pickup, two lit targets remain anchored and the rest of the pile matches at 30/60/120 Hz, both midair and settled. Best shipment and source cell checked after each drop and undo.',
  randomSeed: '0x15ca11 + level, LCG 1664525/1013904223',
  deadlockDefinition:
    'A playing state without a legal move or progress. Finite inventory bounds every trace. Explicit turn, space and supply losses are recoverable via undo or retry.',
  levelsSolved: levels.length,
  landingCuesPerReplay: levels.reduce((n, l) => n + l.replayLandings, 0),
  runs: levels.reduce((n, l) => n + l.runs, 0),
  deadlocks: levels.reduce((n, l) => n + l.deadlocks, 0),
  bands,
  levels,
};
console.table(bands);
assert.equal(levels.length, 50);
assert.deepEqual(
  failures.map((l) => l.level),
  [],
);
assert(bands.every((b) => b.pass));
mkdirSync('qa_report', { recursive: true });
writeFileSync('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n');
