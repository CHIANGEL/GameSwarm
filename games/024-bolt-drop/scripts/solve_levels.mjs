// Run with Node 22.18+ after sourcing the shared environment.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { GameSimulation, position, targets } from '../src/core/simulation.ts';
import { chapters } from '../src/core/levels.ts';
import { seeded, choose } from './strategies.mjs';
import { retryTip } from '../src/core/plan.ts';
const seed = 240030;
function verify(sim) {
  const s = sim.state;
  assert(s.spare.length <= 5 && s.boxes.length === 2);
  assert.equal(
    s.removed,
    3 * s.packed + s.spare.length + s.boxes.reduce((sum, b) => sum + (b?.count || 0), 0),
  );
  const balance = [0, 0, 0, 0, 0];
  for (const p of s.plates) {
    assert(Number.isFinite(p.x + p.y + p.angle + p.vy + p.vx + p.omega));
    for (const b of p.bolts)
      if (!b.removed) {
        balance[b.color]++;
        if (p.left === 1) {
          const t = position(p, b);
          assert(Math.hypot(t.x - p.pivot.x, t.y - p.pivot.y) < 1e-7);
        }
      }
  }
  for (const c of s.spare) balance[c]++;
  for (const c of s.queue) balance[c] -= 3;
  for (const b of s.boxes) if (b) balance[b.color] -= 3 - b.count;
  assert(balance.every((v) => v === 0));
}
function play(level, style, hz, random, path) {
  const sim = new GameSimulation(level),
    s = sim.state;
  const history = [],
    moves = [],
    openings = [];
  let peak = 0,
    auto = 0;
  const sample = style === 'weak' || style === 'smart';
  const timing = seeded(7800 + level);
  verify(sim);
  while (s.status === 'playing') {
    const ts = targets(s);
    assert(ts.length > 0 && s.removed < s.total, 'no valid moves while playing');
    const pick = path ? ts.find((t) => t.id === path[moves.length]) : choose(s, ts, style !== 'weak', random);
    assert(pick);
    const hit = sim.tap(pick.id);
    assert(hit && !sim.tap(pick.id));
    moves.push(pick.id);
    auto += hit.route.filter((r) => r.from !== undefined).length;
    peak = Math.max(peak, s.spare.length);
    if (!sample && hit.drop) {
      const revealed = targets(s).filter(
        (t) => !ts.some((v) => v.id === t.id) && s.boxes.some((b) => b?.color === t.color),
      );
      if (revealed.length) openings.push({ afterBolt: pick.id, matchingBolts: revealed.map((t) => t.id) });
    }
    const ticks = sample ? Math.floor(timing() * 13) : 23 + (s.removed % 4) * 2;
    for (let f = 0; f < ticks * (hz / 30); f++) sim.tick(1 / hz);
    verify(sim);
    if (!sample)
      history.push([
        pick.id,
        s.status,
        s.removed,
        s.packed,
        s.combo,
        s.bestCombo,
        s.drops,
        [...s.spare],
        [...s.queue],
        s.boxes.map((b) => (b ? [b.color, b.count] : null)),
        ...s.plates.flatMap((p) => [p.x, p.y, p.angle, p.omega, p.vx, p.vy, p.left]),
      ]);
  }
  if (s.status === 'full') {
    assert.equal(s.spare.length, 5);
    assert(!sim.tap(targets(s)[0].id));
    const tip = retryTip(level, moves);
    assert(tip && tip.skipped.id === moves[tip.index] && tip.pick.id !== tip.skipped.id);
    const fresh = new GameSimulation(level);
    assert(fresh.state.removed === 0 && fresh.state.spare.length === 0 && targets(fresh.state).length);
    return { won: false, moves, peak, auto, history, tip };
  }
  assert(
    s.status === 'won' &&
      s.packed === s.total / 3 &&
      s.drops === s.plates.length &&
      !s.spare.length &&
      !s.boxes.some(Boolean) &&
      !s.queue.length,
  );
  for (let f = 0; f < hz * 2; f++) sim.tick(1 / hz);
  assert(s.plates.every((p) => p.y > 720));
  return {
    won: true,
    moves,
    history,
    auto,
    peak,
    openings,
    bolts: s.total,
    plates: s.drops,
    layers: s.layers,
    waveTier: s.waveTier,
    seconds: +(s.time - 2).toFixed(2),
  };
}
const trials = 500,
  levels = [],
  pairedChecks = [];
const bands = { intro: [0, 1], peaked: [0.1, 0.35], threshold: [0.35, 0.55], breather: [0.5, 0.65] };
for (let level = 1; level <= 30; level++) {
  const first = play(level, 'plan', 30);
  assert(first.won);
  const weak = seeded(seed + 31 * level + 1),
    smart = seeded(seed + 31 * level + 2);
  let weakWins = 0,
    smartWins = 0,
    pressurePath,
    failPath,
    peak = 0,
    transfers = 0;
  const weakPaths = new Set(),
    smartPaths = new Set();
  for (let i = 0; i < trials; i++) {
    const hz = [30, 60, 120][i % 3];
    const a = play(level, 'weak', hz, weak),
      b = play(level, 'smart', hz, smart);
    weakPaths.add(a.moves.join(','));
    smartPaths.add(b.moves.join(','));
    weakWins += +a.won;
    smartWins += +b.won;
    peak = Math.max(peak, a.peak, b.peak);
    transfers += a.auto + b.auto;
    if (!a.won) failPath ??= a.moves;
    if (a.won && (!pressurePath || a.peak > pressurePath.peak)) pressurePath = a;
  }
  const alt = play(level, 'replay', 30, null, pressurePath.moves);
  assert(alt.won);
  const fail = failPath && play(level, 'replay', 30, null, failPath);
  for (const hz of [60, 120]) {
    assert.deepEqual(play(level, 'replay', hz, null, first.moves), first);
    assert.deepEqual(play(level, 'replay', hz, null, alt.moves), alt);
    if (fail) assert.deepEqual(play(level, 'replay', hz, null, failPath), fail);
  }
  const weakWinRate = weakWins / trials,
    smartWinRate = smartWins / trials;
  const [lo, hi] = bands[first.waveTier];
  console.log(level, first.waveTier, weakWinRate, smartWinRate, first.openings.length, smartPaths.size);
  assert(
    weakWinRate >= lo && weakWinRate <= hi && smartWinRate >= (first.waveTier === 'peaked' ? 0.85 : 0.95),
  );
  assert(first.openings.length > 0 && (level === 1 || fail));
  if ([1, 10, 18, 30].includes(level)) {
    const differences = first.moves.filter((x, j) => x !== alt.moves[j]).length;
    assert(differences > first.bolts / 2);
    pairedChecks.push({
      level,
      differentPositions: differences,
      total: first.bolts,
      sparePeakByPolicy: [first.peak, alt.peak],
      transfersByPolicy: [first.auto, alt.auto],
    });
  }
  levels.push({
    level,
    chapter: chapters[Math.floor((level - 1) / 10)],
    waveTier: first.waveTier,
    bolts: first.bolts,
    plates: first.plates,
    layers: first.layers,
    pacedSeconds: first.seconds,
    deterministicSolution: first.moves,
    pressureSolution: alt.moves,
    openingExamples: first.openings.slice(0, 3),
    fullShelfExample: fail && { taps: failPath, step: fail.tip.index + 1, takeInstead: fail.tip.pick.id },
    frameRatesIdentical: true,
    weakRuns: trials,
    weakWins,
    weakWinRate,
    smartRuns: trials,
    smartWins,
    smartWinRate,
    distinctPaths: [weakPaths.size, smartPaths.size],
    recoverableFull: 2 * trials - weakWins - smartWins,
    peakSpareAfterTap: peak,
    automaticTransfers: transfers,
  });
}
const rates = levels.slice(1).map((l) => l.weakWinRate);
const turns = [];
for (let i = 1; i < rates.length - 1; i++) {
  const a = rates[i] - rates[i - 1],
    b = rates[i + 1] - rates[i];
  if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) >= 0.05) turns.push(i + 2);
}
const avg = +(rates.slice(0, 9).reduce((a, b) => a + b, 0) / 9).toFixed(6);
assert(turns.length >= 8 && avg <= 0.48);
const report = {
  seed,
  solved: levels.length,
  deterministicSolvable: levels.length,
  weakRuns: trials * 30,
  smartRuns: trials * 30,
  weakWins: levels.reduce((a, l) => a + l.weakWins, 0),
  smartWins: levels.reduce((a, l) => a + l.smartWins, 0),
  recoverableFull: levels.reduce((a, l) => a + l.recoverableFull, 0),
  pairedChecks,
  deadlocks: 0,
  crashes: 0,
  physicsHz: 120,
  frameRates: [30, 60, 120],
  frameRatesIdentical: true,
  comparison:
    'Identical timed moves and exact plate, tray, combo and outcome states at all rates on two wins and a tray overflow where possible. Replay intervals in 30 Hz ticks: 23 + 2 * (one-based tap index % 4).',
  strategies: {
    weak: 'Uniform among all exposed caps, no colour filter.',
    smart:
      'Rank open box matches, next colour, imminent drops and one layer of reveals, with random variation up to two points. No search or stored solutions.',
    sampling:
      'Independent streams seeded with seed + 31 * level + 1 (weak) or + 2 (smart). Five occupied slots ends an attempt. Each such loss verifies a winning alternative at a fork and a fresh playable reset.',
  },
  tierCounts: Object.fromEntries(
    Object.keys(bands).map((t) => [t, levels.filter((l) => l.waveTier === t).length]),
  ),
  waveReversals: turns.length,
  reversalLevels: turns,
  minReversalDelta: 0.05,
  lv2_10_weak_avg: avg,
  levels,
};
mkdirSync('qa_report', { recursive: true });
writeFileSync('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n');
console.log(
  '30/30 deterministic, 30,000 trials, 30/60/120 Hz exact.',
  report.weakWins,
  report.smartWins,
  report.recoverableFull,
  turns.length,
  avg,
);
