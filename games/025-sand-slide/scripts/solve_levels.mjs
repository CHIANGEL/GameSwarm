import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { GameSimulation, maxLevels } from '../src/core/simulation.ts';
import { delta, fits, matches, pos, routes } from '../src/core/geometry.ts';
import { levelBoard, levels } from '../src/core/levels.ts';
import { key, plan, harvest } from '../src/core/planner.ts';
import { patience, randomStream, slides, choose } from './policy.mjs';

const samples = 500,
  seed = 25001;
const center = (p) => ({ x: p.x + p.cells[0].x + 0.5, y: p.y + p.cells[0].y + 0.5 });
const rows = [];
function check(b) {
  for (const p of b.pieces) {
    assert(fits(b, p, p.x, p.y) && !matches(b, p, p));
    const connected = new Set([p.cells[0]]);
    for (const a of connected) for (const c of p.cells) if (delta(a, c) === 1) connected.add(c);
    assert.equal(connected.size, p.cells.length);
  }
}
function play(sim, route, hz = 0, fast = 1) {
  const p = sim.state.pieces.find((q) => q.id === route.id),
    start = center(p),
    origin = pos(p);
  assert.equal(sim.begin(start), p);
  let e;
  const o = route.path[0];
  for (let i = 1; i < route.path.length && !e; i++) {
    const a = route.path[i - 1],
      b = route.path[i];
    const n = hz ? Math.round(0.3 * 30 * delta(a, b)) : 1;
    for (let j = 1; j <= n; j++) {
      if (!e)
        e = sim.move({
          x: start.x + a.x - o.x + ((b.x - a.x) * j) / n,
          y: start.y + a.y - o.y + ((b.y - a.y) * j) / n,
        });
      for (let step = 0; step < hz / 30; step++) sim.tick(1 / hz, fast);
    }
  }
  assert.deepEqual(o, origin);
  if (route.park) {
    assert(!e);
    assert.equal(sim.release(), 'park');
    assert.deepEqual(pos(p), route.path.at(-1));
  } else assert(e && e.piece === p);
  if (!hz) for (let j = 0; j < 20; j++) sim.tick(0.05, fast);
}
function solve(level, solution, hz, speed) {
  const sim = new GameSimulation(level),
    s = sim.state,
    trace = [];
  for (const r of solution) {
    trace.push(r.id);
    play(sim, r, hz, speed);
  }
  for (let i = 0; i < hz; i++) sim.tick(1 / hz, speed);
  assert.equal(s.status, 'won');
  return {
    trace,
    score: s.score,
    combo: s.bestCombo,
    moves: s.moves,
    elapsedMs: Math.round(s.elapsed * 1000),
  };
}
// The two policies get the same patience budget. A miss in this benchmark
// means the agent gave up. No timer or move budget exists in the game.
function experiment(level, smart, solution) {
  const rng = randomStream(seed + level * 1009 + Number(smart) * 300001);
  const cache = new Map();
  let wins = 0,
    recovered = 0,
    parks = 0,
    drags = 0;
  for (let i = 0; i < samples; i++) {
    const sim = new GameSimulation(level),
      b = sim.state,
      history = [];
    let streak = 0;
    while (b.pieces.length) {
      const k = key(b);
      let opts = cache.get(k);
      if (!opts) {
        const clear = routes(b);
        if (clear.length) opts = clear;
        else if (smart) opts = [plan(b).actions[0]];
        else opts = slides(b).map((r) => ({ ...r, park: true }));
        cache.set(k, opts);
      }
      assert(opts.length);
      if (streak === patience && opts[0].park) break;
      const route = smart
        ? opts[Math.floor(rng() * opts.length)]
        : opts[0].park
          ? choose(opts, rng)
          : opts[0];
      play(sim, route);
      drags++;
      if (route.park) {
        history.push(route);
        streak++;
        parks++;
      } else streak = 0;
    }
    if (!b.pieces.length) {
      assert.equal(b.status, 'won');
      wins++;
      continue;
    }
    // Verify that even an abandoned board still has a legal winning route
    // without resetting. Each surviving block can retrace its parking slides.
    for (const r of history.reverse()) {
      if (b.pieces.some((p) => p.id === r.id)) play(sim, { ...r, path: r.path.toReversed() });
    }
    for (const r of solution) if (b.pieces.some((p) => p.id === r.id)) play(sim, r);
    assert.equal(b.status, 'won');
    recovered++;
  }
  assert.equal(wins + recovered, samples);
  return { wins, recovered, parks, drags };
}
const bands = { intro: [0, 1], peaked: [0.1, 0.35], threshold: [0.35, 0.55], breather: [0.5, 0.65] };
assert.equal(new Set(levels.map((r) => r.layout.join('|'))).size, 30);
for (let level = 1; level <= maxLevels; level++) {
  const initial = levelBoard(level),
    waveTier = levels[level - 1].waveTier;
  check(initial);
  const best = plan(initial);
  assert(best);
  const solution = best.actions;
  const result = solve(level, solution, 60, 1);
  for (const hz of [30, 60, 120])
    for (const speed of [1, 2]) assert.deepEqual(solve(level, solution, hz, speed), result);
  const weak = experiment(level, false, solution),
    smart = experiment(level, true, solution);
  const weakWinRate = weak.wins / samples,
    smartWinRate = smart.wins / samples;
  const [low, high] = bands[waveTier];
  assert(smartWinRate >= (waveTier === 'peaked' ? 0.85 : 0.95));
  const inBand = weakWinRate >= low && weakWinRate <= high;
  const streak = solution.length - solution.findLastIndex((r) => r.park) - 1;
  if (level > 1) {
    assert(best.parks >= 1);
    assert(streak >= 4);
  }
  const pieces = initial.pieces;
  if (level > 1) {
    assert(
      pieces.some(
        (p) =>
          p.cells.length === 4 && p.cells.some((c) => p.cells.filter((d) => delta(c, d) === 1).length === 3),
      ),
    );
    assert(pieces.some((p) => p.cells.length === 3 && p.w === 2 && p.h === 2));
    assert(pieces.some((p) => p.cells.length === 3 && (p.w === 3 || p.h === 3)));
  }
  rows.push({
    level,
    waveTier,
    grid: [initial.cols, initial.rows],
    pieces: initial.pieces.length,
    weakWinRate,
    smartWinRate,
    inBand,
    weak,
    smart,
    deterministicSolvable: true,
    deadlocks: 0,
    crashes: 0,
    openingDrains: harvest(initial).actions.length,
    minimumParkingDrags: best.parks,
    finalDrainRun: streak,
    shortestDrags: result.moves,
    solution: solution.map((r) => ({
      id: r.id,
      action: r.park ? 'park' : 'drain',
      path: r.path.map((p) => [p.x, p.y]),
    })),
    replay: result,
  });
  console.log(level, waveTier, weakWinRate, smartWinRate, inBand ? 'OK' : 'OUTSIDE BAND', best.parks, streak);
}
const series = rows.slice(1).map((r) => r.weakWinRate);
const slopes = series.slice(1).map((x, i) => x - series[i]);
const waveReversals = slopes
  .slice(1)
  .filter((v, i) => v * slopes[i] < 0 && Math.min(Math.abs(v), Math.abs(slopes[i])) >= 0.05).length;
const lv2_10_weak_avg = series.slice(0, 9).reduce((a, b) => a + b, 0) / 9;
const comparison = [1, 10, 20, 30].map((level) => {
  const solution = plan(levelBoard(level)).actions;
  const relaxed = new GameSimulation(level);
  for (const step of solution) {
    play(relaxed, step);
    relaxed.tick(3.25, 1);
  }
  const quick = solve(level, solution, 60, 1).score;
  assert(quick > relaxed.state.score && relaxed.state.status === 'won');
  return { level, quick, relaxed: relaxed.state.score };
});
const report = {
  comparison,
  levels: rows.length,
  solved: rows.length,
  deterministicSolvable: rows.length,
  deadlocks: 0,
  crashes: 0,
  waveReversals,
  lv2_10_weak_avg,
  weakWinRates: series,
  frameHz: [30, 60, 120],
  speeds: [1, 2],
  consistent: true,
  tierCounts: Object.fromEntries(
    Object.keys(bands).map((t) => [t, rows.filter((r) => r.waveTier === t).length]),
  ),
  samplesPerPolicyPerLevel: samples,
  runs: 2 * samples * rows.length,
  seed,
  recoveredStalls: rows.reduce((n, r) => n + r.weak.recovered + r.smart.recovered, 0),
  method: {
    shapes: 'Lv2-30 each checked for an L triomino, a T tetromino and a straight bar of length three.',
    weak: 'Take a reachable drain, preferring straight routes and large pieces. If none, choose a random legal straight translation, weight 3 toward the matching port, 1 otherwise. No lookahead.',
    smart:
      'Choose a random available drain. With none available, breadth-first search to minimize non-clearing drags. Play the first move and replan.',
    scoring:
      'Each policy stops after ' +
      patience +
      ' consecutive parking slides without opening a drain. The same evaluation rule is used for every level. These are simulated policy completion rates, not human win probabilities. In play there is no limit.',
    proof:
      'Removing a drainable piece only frees cells. Commute all removals ahead of parking; BFS on remaining placements is exact. Any park can be reversed after undoing later parks of surviving pieces, since removed pieces never obstruct their old paths. Every stalled trial replays this recovery and the initial witness without restart.',
    paths:
      'Piece ids in first appearance order. Zero-based [x,y] top-left anchors, including turns. Replay through GameSimulation.begin/move/release. Compare score, best combo, trace, moves, elapsed ms and win state using identical 30 Hz pointer input at all frame rates and speeds.',
    reversals: 'Local extrema of Lv2-30 with both adjacent differences at least 5 percentage points.',
  },
  rows,
};
console.log(report.tierCounts, { waveReversals, lv2_10_weak_avg, recovered: report.recoveredStalls });
assert(waveReversals >= 8 && lv2_10_weak_avg <= 0.48 && rows.every((r) => r.inBand));
writeFileSync('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n');
