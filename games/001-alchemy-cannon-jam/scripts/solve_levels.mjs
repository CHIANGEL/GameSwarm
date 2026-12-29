import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

// Bundled modules have very long data URLs. Keep the actual diagnostic.
function diagnostic(error) {
  return String(error.message ?? error).replace(/data:text\/javascript;base64,[\w+/=]+/g, 'core').slice(0, 400);
}

const start = performance.now();
const { core, coreUrl, project } = await import('./load_core.mjs').catch(error => {
  throw new Error('Core initialization failed. ' + diagnostic(error));
});
const { COLORS, SHOTS_PER_CELL, GameSimulation, LEVELS, proveSolvable, simulateMonteCarlo } = core;
const runs = 200, seed = 42;
const headings = [0, 90, 180, 270], rates = [30, 60, 120];
const strategies = ['naive', 'smart'];
const targets = [
  { first: 1, last: 2, naive: [0.70, 1], smart: [1, 1] },
  { first: 3, last: 10, naive: [0.25, 0.55], smart: [0.85, 1] },
  { first: 11, last: 30, naive: [0.10, 0.35], smart: [0.75, 0.95] },
  { first: 31, last: 50, naive: [0, 0.20], naiveMaxExclusive: true, smart: [0.65, 0.90] },
];
const percent = x => Number.isFinite(x) ? (100 * x).toFixed(2) + '%' : 'n/a';
const mark = ok => ok ? 'PASS' : 'FAIL';

function mechanics(def) {
  return [
    def.blocks.some(b => b.cells.length > 2) && 'poly',
    def.blocks.some(b => b.iceCount) && 'ice',
    def.blocks.some(b => b.hasKey) && 'key',
    def.blocks.some(b => b.axisLock) && 'rail',
    def.golemVoxels.some(v => v.depthFromSurface > 0) && '3D',
  ].filter(Boolean);
}

// Play the exact same public actions at every heading and rate. Hold a heading
// for whole half-second bursts until the current targets are exhausted. Hits
// can expose an earlier side again, so stop scanning only after a quiet turn.
function replay(def, moves, heading = 0, hz = 0, reference) {
  const game = new GameSimulation(def.level);
  game.setAutoRotate(false);
  let quarter = heading / 90, shots = 0, spawned = 0, bursts = 0;
  const trace = [];
  for (const [i, action] of moves.entries()) {
    const label = 'step ' + (i + 1) + ' ' + action;
    if (!game.applyAction(action).accepted) {
      const s = game.getState();
      throw new Error(label + ' rejected, ' + s.status + ' with ' + s.remainingVoxels + ' left. ' + (s.failTip ?? ''));
    }
    if (!hz) game.flushAnimations();
    else {
      let quiet = 0;
      while (quiet < 4) {
        game.setTurntableAngle(quarter * Math.PI / 2);
        const before = game.get3DVoxelStats().remaining;
        for (let n = 0; ; n++) {
          assert.ok(n <= before, label + ' non-terminating volley');
          for (let frame = 0; frame < hz / 2; frame++) game.tick(1 / hz);
          bursts++;
          if (!game.getState().cannons.some(c => c?.state === 'firing')) break;
        }
        const after = game.get3DVoxelStats();
        if (!after.needsRotate || !after.remaining) break;
        quiet = before === after.remaining ? quiet + 1 : 0;
        quarter = (quarter + 1) % 4;
      }
    }
    assert.ok(game.getWaveQueueState().exact1to1Verified, label + ' violates ammo balance');
    const events = game.drainEvents();
    for (const e of events) {
      if (e.type === 'cannon_fire') shots++;
      if (e.type === 'block_spawned') spawned++;
      if (e.type === 'level_lost') throw new Error(label + ' jam. ' + game.getState().failTip);
    }
    if (hz) {
      // Compare all emitted events (including exact target IDs) and elapsed
      // bursts at each action, without writing megabytes of traces to JSON.
      const signature = JSON.stringify([bursts, quarter, events]);
      if (reference) assert.ok(reference[i] === signature, label + ' diverges from ' + rates[0] + ' Hz');
      else trace.push(signature);
    }
  }
  const s = game.getState();
  const terminal = {
    status: s.status, remainingVoxels: s.remainingVoxels, blocks: s.blocks.length,
    spawnQueue: s.spawnQueue.length, totalSpawnedCount: s.totalSpawnedCount,
    exact1to1Verified: game.getWaveQueueState().exact1to1Verified,
    occupiedSlots: s.cannons.filter(Boolean).length, moves: s.moves, shots, spawned,
  };
  assert.deepEqual(terminal, {
    status: 'won', remainingVoxels: 0, blocks: 0, spawnQueue: 0, totalSpawnedCount: def.spawnQueue.length,
    exact1to1Verified: true, occupiedSlots: 0, moves: moves.length, shots: def.golemVoxels.length,
    spawned: def.spawnQueue.length,
  });
  return { trace, terminal };
}

function solve(def, index) {
  const all = [...def.blocks, ...def.spawnQueue];
  const row = {
    level: def.level, name: def.name, chapter: def.chapter, chapterName: def.chapterName, levelTag: def.levelTag,
    theme: def.sculptureTheme, grid: def.rows + 'x' + def.cols, voxels: def.golemVoxels.length,
    shotsPerCell: def.shotsPerCell, fireInterval: def.fireInterval,
    colors: new Set(def.golemVoxels.map(v => v.color)).size, blocks: all.length, initialBlocks: def.blocks.length,
    queued: def.spawnQueue.length, waves: new Set(def.spawnQueue.map(b => b.waveIndex)).size, mechanics: mechanics(def),
    solvable: false, verified: false, replays: { instant: null, realTime: [] }, errors: [],
  };
  let stage = 'level data';
  try {
    assert.equal(def.level, index + 1);
    assert.equal(def.maxSlots, 4);
    assert.equal(row.colors, def.level <= 2 ? def.level + 2 : def.level <= 10 ? 5 : 6);
    assert.equal(SHOTS_PER_CELL, 4);
    assert.equal(def.shotsPerCell, SHOTS_PER_CELL);
    assert.ok(all.every(b => b.ammo === b.cells.length * SHOTS_PER_CELL), 'Expected four shots per cell');
    for (const color of COLORS) {
      const ammo = all.reduce((n, b) => n + (b.color === color ? b.ammo : 0), 0);
      assert.equal(ammo, def.golemVoxels.filter(v => v.color === color).length, color + ' ammo mismatch');
    }
    stage = 'proof';
    Object.assign(row, proveSolvable(def));
    assert.ok(row.solvable, 'no winning route after ' + row.nodes + ' nodes');
    assert.equal(row.moves.length, row.minSteps);
    stage = 'instant';
    row.replays.instant = replay(def, row.moves).terminal;
    for (const heading of headings) {
      let reference;
      for (const hz of rates) {
        stage = heading + '° at ' + hz + ' Hz';
        const { trace, terminal } = replay(def, row.moves, heading, hz, reference);
        reference ??= trace;
        row.replays.realTime.push({ heading, hz, ...terminal });
      }
    }
    row.verified = true;
  } catch (error) {
    row.errors.push(stage + ' — ' + diagnostic(error));
  }

  // Even when a proof fails, collect both strategies so we can diagnose
  // multiple problematic levels in a single batch.
  for (const bot of strategies) {
    try {
      const stats = simulateMonteCarlo(def, runs, seed, bot);
      row[bot] = stats;
      assert.equal(stats.runs, runs);
      assert.equal(stats.seed, seed);
      assert.equal(stats.wins + stats.jams + stats.stuck, runs);
      assert.equal(stats.winRate, stats.wins / runs);
      assert.equal(stats.stuck, 0, stats.stuck + ' stuck');
    } catch (error) {
      row.errors.push(bot + ' — ' + diagnostic(error));
    }
  }
  row.stuck = (row.naive?.stuck ?? 0) + (row.smart?.stuck ?? 0);
  if (row.level >= 3 && row.levelTag !== 'relief' && row.naive?.winRate > 0.75) row.errors.push('Naive > 75%');
  if (row.smart?.winRate < 0.55) row.errors.push('Smart < 55%');
  row.pass = row.errors.length === 0;
  return row;
}

function aggregate(levels, bot) {
  const sum = key => levels.reduce((n, r) => n + (r[bot]?.[key] ?? 0), 0);
  const runs = sum('runs'), wins = sum('wins');
  return { runs, wins, jams: sum('jams'), stuck: sum('stuck'), winRate: runs ? wins / runs : null };
}

function tierResults(levels, target) {
  const { first, last } = target;
  const rows = levels.slice(first - 1, last);
  const tier = { first, last, pass: true };
  for (const bot of strategies) {
    const stats = aggregate(rows, bot);
    const [min, max] = target[bot];
    const maxExclusive = bot === 'naive' && !!target.naiveMaxExclusive;
    const pass = stats.runs === runs * rows.length && stats.winRate >= min
      && (maxExclusive ? stats.winRate < max : stats.winRate <= max);
    tier[bot] = { ...stats, min, max, maxExclusive, pass };
    tier.pass &&= pass;
  }
  return tier;
}

function reliefResults(levels, relief) {
  const peak = levels[relief - 2], next = levels[relief - 1];
  const delta = bot => next[bot]?.winRate - peak[bot]?.winRate;
  const naiveDelta = delta('naive'), smartDelta = delta('smart');
  return {
    hard: peak.level, relief, naiveDelta, smartDelta,
    pass: peak.levelTag === 'hard' && next.levelTag === 'relief' && naiveDelta > 0 && smartDelta > 0,
  };
}

function band(stats) {
  const range = stats.maxExclusive ? '< ' + percent(stats.max)
    : stats.min === stats.max ? percent(stats.min) : percent(stats.min) + '–' + percent(stats.max);
  return percent(stats.winRate) + ' [' + range + '] ' + mark(stats.pass);
}

async function reportResults(levels, workers) {
  assert.equal(levels.length, LEVELS.length);
  const durationMs = Math.round(performance.now() - start);
  const solvableCount = levels.filter(row => row.verified).length;
  const replayCount = levels.reduce((n, row) => n + Number(!!row.replays.instant) + row.replays.realTime.length, 0);
  const expectedReplays = levels.length * (1 + headings.length * rates.length);
  const tiers = targets.map(target => tierResults(levels, target));
  const reliefPairs = [5, 15, 25, 35, 45].map(n => reliefResults(levels, n));
  const totals = Object.fromEntries(strategies.map(bot => [bot, aggregate(levels, bot)]));
  const stuck = totals.naive.stuck + totals.smart.stuck;
  const totalRuns = totals.naive.runs + totals.smart.runs;
  const perLevelPass = levels.every(r => r.pass);
  const passed = solvableCount === 50 && replayCount === expectedReplays && perLevelPass && tiers.every(t => t.pass) && reliefPairs.every(t => t.pass)
    && strategies.every(bot => totals[bot].runs >= 10_000) && stuck === 0;

  console.log('| Lv | Tag | Theme | Voxels | Steps | Proof + replays | Naive | Smart | Jams N/S | Stuck | Checks |');
  console.log('|---:|:----|:------|-------:|------:|:---------------:|------:|------:|:--------:|------:|:------:|');
  for (const row of levels) {
    console.log('| ' + [
      row.level, row.levelTag, row.theme, row.voxels, row.minSteps ?? '-', mark(row.verified),
      percent(row.naive?.winRate), percent(row.smart?.winRate),
      (row.naive?.jams ?? '-') + '/' + (row.smart?.jams ?? '-'), row.stuck, mark(row.pass),
    ].join(' | ') + ' |');
    for (const error of row.errors) console.error('Lv ' + row.level + ' ' + error);
  }
  console.log('\nInstant + 4 headings × 30/60/120 Hz, identical event sequences across rates. '
    + solvableCount + '/50 ' + mark(solvableCount === 50) + ', ' + replayCount + '/' + expectedReplays + ' replays');
  console.log('Monte Carlo, seed ' + seed + ', ' + totalRuns + ' trials, stuck ' + stuck + ', per-level checks ' + mark(perLevelPass));
  for (const bot of strategies) {
    const s = totals[bot];
    console.log(bot + ' ' + s.runs + ' trials, ' + s.wins + ' won, ' + s.jams + ' jammed, ' + s.stuck + ' stuck');
  }
  for (const t of tiers) console.log('Lv ' + t.first + '–' + t.last + '  Naive ' + band(t.naive) + '  Smart ' + band(t.smart));
  for (const pair of reliefPairs) console.log('HARD ' + pair.hard + ' → RELIEF ' + pair.relief
    + '  Δ Naive ' + percent(pair.naiveDelta) + '  Δ Smart ' + percent(pair.smartDelta) + '  ' + mark(pair.pass));
  console.log(mark(passed) + ' in ' + durationMs + ' ms with ' + workers + ' workers');

  const report = {
    passed, solvableCount, replayCount, expectedReplays, perLevelPass, durationMs, workers, seed, runsPerLevelPerBot: runs,
    totalRuns, stuck, totals, headings, ratesHz: rates,
    winRateDefinition: 'Wins / trials. A loss requires a real tray jam. Unfinished runs count as stuck.',
    replayCheck: 'Same ordered events, burst count and angle per move at all frame rates for each starting heading.',
    tiers, reliefPairs, levels,
  };
  const dir = resolve(project, process.env.SOLVER_REPORT_DIR || 'qa_report');
  const file = join(dir, 'solver_report.json');
  await mkdir(dir, { recursive: true });
  await writeFile(file, JSON.stringify(report, null, 2) + '\n');
  console.log('Report saved to ' + relative(project, file));
  if (!passed) process.exitCode = 1;
}

// Claim the largest sculptures first. Each bot owns a deterministic per-level
// seed, so thread scheduling cannot affect the statistics or report ordering.
if (isMainThread) {
  assert.equal(LEVELS.length, 50);
  const count = Math.min(availableParallelism(), 16);
  const cursor = new Int32Array(new SharedArrayBuffer(4));
  const levels = [];
  await Promise.all(Array.from({ length: count }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { coreUrl, cursor } });
    worker.on('message', row => levels.push(row));
    worker.once('error', error => reject(new Error(diagnostic(error))));
    worker.once('exit', code => code ? reject(new Error('Solver worker exited with code ' + code)) : resolve());
  })));
  await reportResults(levels.sort((a, b) => a.level - b.level), count);
} else {
  for (;;) {
    const i = LEVELS.length - 1 - Atomics.add(workerData.cursor, 0, 1);
    if (i < 0) break;
    parentPort.postMessage(solve(LEVELS[i], i));
  }
}
