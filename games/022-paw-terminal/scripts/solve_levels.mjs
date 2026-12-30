// Run against the actual 120 Hz game. The two policies cannot read solution
// paths. Only certification and hint verification use an exhaustive search.
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { GameSimulation, HZ, TAXI } from '../src/core/simulation.ts';
import { levels, unpack } from '../src/core/levels.ts';
import { after, priorities, solve, nextBoarder } from '../src/core/boarding.ts';

const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const seed = 220311,
  trials = 500,
  ratesHz = [30, 60, 120];
const limits = {
  intro: [1, 1, 1],
  peaked: [0.1, 0.35, 0.85],
  threshold: [0.35, 0.55, 0.95],
  breather: [0.5, 0.65, 0.85],
};
const mean = (a) => a.reduce((a, b) => a + b, 0) / a.length;
const round = (n) => +n.toFixed(4);
function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function choose(s, smart, rand) {
  const ranks = smart ? priorities(s) : s.lanes.map((l) => (l.length ? 1 : -1));
  const top = Math.max(...ranks);
  const ties = [0, 1, 2, 3, 4].filter((i) => ranks[i] === top);
  return ties[Math.floor(rand() * ties.length)];
}

function play(level, hz, route, smart = false, rand = null) {
  const sim = new GameSimulation(level),
    s = sim.state;
  const log = [],
    pets = new Set(),
    sent = [],
    columns = [];
  let visible = s.queue.slice(0, 10);
  let at = 0,
    vip = 0;
  sim.onEvent = (e) => {
    if (e.kind === 'run') {
      if (s.level > 1) {
        // Runner.from is a render coordinate, so verify the actual ticket
        // against the previous bridge, not just the coordinate bounds.
        const pos = s.running.at(-1).from;
        assert.equal(e.pet, visible[pos]);
        visible.splice(pos, 1);
        for (let n = 0; n < visible.length; n++) assert.equal(s.queue[n], visible[n]);
        visible = s.queue.slice(0, 10);
      }
      assert(e.pet.color < 0 || e.pet.color === e.plane.color);
    }
    if (e.kind === 'seat') {
      assert(e.plane.seats <= e.plane.capacity && !pets.has(e.pet.id));
      pets.add(e.pet.id);
      if (e.pet.color < 0) vip++;
    }
    if (e.kind === 'launch') {
      assert.equal(e.plane.seats, e.plane.capacity);
      log.push([e.plane.id, s.time]);
    }
  };
  while (s.status === 'playing' && s.time < 120 * HZ) {
    if (s.time % 4 === 0 && s.time >= at && s.apron.length < 5 && s.history.length < s.fleet) {
      // Let the visible line advance before planning another move. Pending
      // passengers may still be running when the next plane is tapped.
      if (!smart || !nextBoarder(s)) {
        const lane = route ? route[s.history.length] : choose(s, smart, rand);
        const id = s.lanes[lane][0].id;
        assert(sim.dispatch(id));
        assert(!sim.dispatch(id));
        columns.push(lane);
        sent.push(s.time);
        at = s.time + (rand ? 48 + 4 * Math.floor(rand() * 20) : 84);
      } else at = s.time + 4;
    }
    sim.tick(1 / hz);
  }
  assert.notEqual(s.status, 'playing', 'no terminal outcome at level ' + level);
  assert.equal(pets.size, s.boarded);
  assert.equal(vip, s.vip);
  assert.equal(new Set(log.map((e) => e[0])).size, s.flights);
  assert.equal(s.boarded + s.running.length + s.queue.length, s.total);
  if (s.status === 'won') {
    assert.equal(s.boarded, s.total);
    assert.equal(s.flights, s.fleet);
    assert(vip > 0);
    assert.equal(s.apron.length + s.lanes.flat().length, 0);
  } else {
    assert.equal(level > 1, true);
    assert.equal(s.apron.length, 5);
    assert(s.apron.every((p) => s.time - p.sent >= TAXI && p.seats < p.capacity));
    assert.equal(s.running.length, 0);
    assert.equal(nextBoarder(s), undefined);
    assert.equal(sim.ready().length, 0);
    const { pick, before, instead, prefix } = s.review;
    assert.equal(prefix.length, pick - 1);
    assert.equal(s.history[pick - 1], before.lane);
    assert.notEqual(instead.lane, before.lane);
    // Independently replay the suggested fork from the same initial board.
    let b = unpack(levels[level - 1], level);
    for (const i of prefix) b = after(b, i);
    assert.equal(b.lanes[instead.lane][0].id, instead.id);
    assert(solve(after(b, instead.lane), 1000), 'bad recovery hint at ' + level);
    sim.reset();
    assert.equal(sim.state.status, 'playing');
    assert.equal(sim.state.history.length, 0);
    assert.equal(sim.ready().length, 5);
  }
  return {
    status: s.status,
    columns,
    sent,
    log,
    seconds: round(s.time / HZ),
    pets: s.total,
    vip,
    ...(s.review ? { replaceAt: s.review.pick, withLane: s.review.instead.lane } : {}),
  };
}

const rows = [],
  issues = [];
for (const [index, data] of levels.entries()) {
  const level = index + 1,
    start = unpack(data, level);
  assert.equal(start.lanes.length, 5);
  assert.equal(
    start.lanes.flat().reduce((n, p) => n + p.capacity, 0),
    start.queue.length,
  );
  assert(start.spare.every((n) => n >= 0));
  assert.match(data.line, /^[RBYGPV]+$/);
  if (level > 1) assert([4, 6, 8].every((c) => start.lanes.flat().some((p) => p.capacity === c)));
  const route =
    level === 1
      ? start.lanes
          .flat()
          .sort((a, b) => a.id - b.id)
          .map((p) => p.lane)
      : solve(start);
  assert(route);
  const result = play(level, 60, route);
  assert.equal(result.status, 'won');
  for (const hz of [30, 120]) assert.deepEqual(play(level, hz, route), result);
  const stats = {
    level,
    waveTier: data.waveTier,
    flights: route.length,
    pets: result.pets,
    seconds: result.seconds,
    solvable: true,
    solution: route,
    dispatchTicks: result.sent,
    launchTicks: result.log.map((e) => e[1]),
    consistentHz: true,
  };
  let failure;
  for (const smart of [false, true]) {
    const policy = smart ? 'smart' : 'weak';
    const rand = random(seed + level * 127 + (smart ? 99991 : 0));
    let wins = 0,
      elapsed = 0;
    for (let r = 0; r < trials; r++) {
      const test = play(level, ratesHz[r % 3], null, smart, rand);
      if (test.status === 'won') {
        wins++;
        elapsed += test.seconds;
      } else {
        if (!failure) failure = test;
      }
    }
    stats[policy + 'WinRate'] = wins / trials;
    stats[policy + 'Wins'] = wins;
    stats[policy + 'Retries'] = trials - wins;
    stats[policy + 'MeanWinSec'] = round(elapsed / wins);
  }
  if (level > 1) {
    assert(failure);
    const wrong = failure.columns;
    const jam = play(level, 60, wrong);
    for (const hz of [30, 120]) assert.deepEqual(play(level, hz, wrong), jam);
    assert.equal(jam.status, 'lost');
    const fork = [...wrong.slice(0, jam.replaceAt - 1), jam.withLane];
    let board = start;
    for (const i of fork) board = after(board, i);
    const repaired = [...fork, ...solve(board)];
    assert.equal(play(level, 60, repaired).status, 'won');
    stats.example = { failed: wrong, replaceAt: jam.replaceAt, recovered: repaired };
  }
  const [lo, hi, min] = limits[data.waveTier];
  if (
    stats.weakWinRate < lo ||
    stats.weakWinRate > hi ||
    stats.smartWinRate < min ||
    stats.seconds < 15 ||
    stats.seconds > 45
  )
    issues.push(level);
  console.log(
    level,
    data.waveTier,
    stats.weakWinRate,
    stats.smartWinRate,
    stats.seconds,
    stats.smartMeanWinSec,
  );
  rows.push(stats);
}
const series = rows.slice(1).map((r) => r.weakWinRate);
const turns = [];
for (let j = 1; j < series.length - 1; j++) {
  const left = series[j] - series[j - 1],
    right = series[j + 1] - series[j];
  if (left * right < 0 && Math.min(Math.abs(left), Math.abs(right)) >= 0.05) turns.push(j + 2);
}
const avg = mean(series.slice(0, 9));
console.log('reversals', turns.length, 'early avg', avg, 'issues', issues);
assert.deepEqual(issues, []);
assert.equal(rows.length, 30);
assert.deepEqual(
  Object.keys(limits).map((t) => rows.filter((r) => r.waveTier === t).length),
  [1, 13, 10, 6],
);
assert(turns.length >= 8 && avg <= 0.48);
const report = {
  version: '1.1',
  sourceSHA256: hash('src/core/simulation.ts'),
  levelsSHA256: hash('src/core/levels.ts'),
  boardingSHA256: hash('src/core/boarding.ts'),
  seed,
  trialsPerStrategy: trials,
  strategies: {
    weak: 'uniform random non-empty front column',
    smart:
      'wait for available hats to be called, prefer complete loads, then partials, then unlock visible second/third rows, random ties',
  },
  replay: 'zero-based columns, dispatchTicks and launchTicks in 1/120 s, replaceAt one-based',
  randomRuns: rows.length * trials * 2,
  ratesHz,
  solved: rows.length,
  deterministicSolvable: rows.length,
  consistentHz: true,
  deadlocks: 0,
  crashes: 0,
  recoverableLosses: rows.reduce((s, r) => s + r.weakRetries + r.smartRetries, 0),
  checks: [
    'same win and jam timelines across all three frame rates',
    'no hidden tickets called after intro',
    'each ticket once, matching hat or VIP',
    'every loss fully settled at five gates, verified alternative and playable reset',
    'successful replay of a repaired route for each level after intro',
  ],
  tierCounts: Object.fromEntries(
    Object.keys(limits).map((key) => [key, rows.filter((r) => r.waveTier === key).length]),
  ),
  reversalDefinition: 'local extrema with >=5 percentage points on each side, Lv2-30',
  waveReversals: turns.length,
  turns,
  lv2_10_weak_avg: round(avg),
  levels: rows,
};
writeFileSync('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n');
