import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { core, coreUrl, project } from './load_core.mjs';

const { COLORS, GameSimulation, LEVELS, proveSolvable, simulateMonteCarlo } = core;
const runs = 500, seed = 42;
const targets = [
  [1, 3, 0.85, 1],
  [4, 10, 0.55, 0.75],
  [11, 15, 0.35, 0.52],
  [16, 20, 0.22, 0.38],
];
const percent = x => (x * 100).toFixed(1) + '%';

function mechanics(def) {
  return [
    def.blocks.some(b => b.cells.length > 2) && 'poly',
    def.blocks.some(b => b.iceCount) && 'ice',
    def.blocks.some(b => b.hasKey) && 'key',
    def.blocks.some(b => b.axisLock) && 'rail',
    def.golemVoxels.some(v => v.depthFromSurface > 0) && '3D',
  ].filter(Boolean);
}

function verifyProof(def, proof, heading) {
  const game = new GameSimulation(def.level);
  game.setAutoRotate(false);
  const fourAngles = heading !== undefined;
  let quarter = heading ?? 0, shots = 0, spawned = 0;
  game.setTurntableAngle(quarter * Math.PI / 2);
  for (const action of proof.moves) {
    assert.ok(game.applyAction(action).accepted, 'Lv ' + def.level + ' rejected ' + action);
    assert.ok(game.getWaveQueueState().exact1to1Verified);
    spawned += game.drainEvents().filter(e => e.type === 'block_spawned').length;
    if (!fourAngles) {
      game.flushAnimations();
      shots += game.drainEvents().filter(e => e.type === 'cannon_fire').length;
      continue;
    }
    // Use real cooldowns and the actual sight lines at each stop. After a
    // hit a previously checked side may be open, so try a full turn again.
    let quiet = 0;
    while (quiet < 4) {
      game.setTurntableAngle(quarter * Math.PI / 2);
      const before = game.get3DVoxelStats().remaining;
      // Wait for charge and fire deadlines in real frames, including merged volleys.
      for (let burst = 0; ; burst++) {
        assert.ok(burst <= before, 'Non-terminating volley');
        for (let frame = 0; frame < 30; frame++) game.tick(1 / 60);
        if (!game.getState().cannons.some(c => c?.state === 'firing')) break;
      }
      const after = game.get3DVoxelStats();
      shots += game.drainEvents().filter(e => e.type === 'cannon_fire').length;
      if (!after.needsRotate || !after.remaining) break;
      quiet = before === after.remaining ? quiet + 1 : 0;
      quarter = (quarter + 1) % 4;
    }
  }
  const s = game.getState();
  assert.equal(s.status, 'won', 'Lv ' + def.level + ' failed ' + (fourAngles ? 'four-angle' : 'instant') + ' replay');
  assert.equal(shots, def.golemVoxels.length);
  assert.equal(s.moves, proof.minSteps);
  assert.equal(s.blocks.length, 0);
  assert.equal(s.spawnQueue.length, 0);
  assert.equal(spawned, def.spawnQueue.length);
  assert.equal(s.totalSpawnedCount, spawned);
  assert.ok(game.getWaveQueueState().exact1to1Verified);
  assert.equal(s.remainingVoxels, 0);
  assert.ok(s.cannons.every(c => c === null));
}

function solve(def, index) {
  assert.equal(def.level, index + 1);
  const all = [...def.blocks, ...def.spawnQueue];
  const expected = [72, 84, 96, 104, 112, 120, 132, 140, 144, 148, 156, 164, 172, 180, 186, 192, 196, 208, 220, 232];
  assert.equal(def.golemVoxels.length, expected[index]);
  assert.ok(all.every(b => b.ammo === b.cells.length));
  for (const color of COLORS) {
    const ammo = all.reduce((n, b) => n + (b.color === color ? b.ammo : 0), 0);
    assert.equal(ammo, def.golemVoxels.filter(v => v.color === color).length, 'Lv ' + def.level + ' ' + color);
  }
  const proof = proveSolvable(def);
  if (proof.solvable) {
    verifyProof(def, proof);
    for (let heading = 0; heading < 4; heading++) verifyProof(def, proof, heading);
  }
  const stats = simulateMonteCarlo(def, runs, seed);
  assert.equal(stats.wins + stats.lateClears + stats.jams + stats.stuck, runs);
  // A jam is possible only when a fifth color can surround four others.
  assert.equal(stats.jams > 0, def.level >= 11, 'Jam coverage on Lv ' + def.level);
  return {
    level: def.level, name: def.name, theme: def.sculptureTheme, grid: def.rows + 'x' + def.cols,
    voxels: def.golemVoxels.length, blocks: all.length, initialBlocks: def.blocks.length,
    queued: def.spawnQueue.length, waves: new Set(def.spawnQueue.map(b => b.waveIndex)).size, mechanics: mechanics(def),
    ...proof, ...stats,
  };
}

// Each board owns its seed and search cache. Spread the dense final chapter
// across workers and assemble the report in level order, independent of timing.
if (isMainThread) {
  assert.equal(LEVELS.length, 20);
  const start = performance.now();
  const count = Math.min(availableParallelism(), 10);
  const batches = await Promise.all(Array.from({ length: count }, (_, i) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { i, count, coreUrl } });
      worker.once('message', resolve);
      worker.once('error', reject);
      worker.once('exit', code => { if (code) reject(new Error('Solver worker exited with code ' + code)); });
    })));
  await reportResults(batches.flat().sort((a, b) => a.level - b.level), performance.now() - start);
} else {
  const batch = [];
  for (let i = workerData.i; i < LEVELS.length; i += workerData.count) batch.push(solve(LEVELS[i], i));
  parentPort.postMessage(batch);
}

async function reportResults(levels, duration) {
  assert.equal(levels.length, LEVELS.length);
  console.log('| Lv | Name | Theme | Grid | 3D Voxels | Blocks | Mechanics | Proof | Min steps | Within pace | Late clears | Jam | Stuck | Avg moves |');
  console.log('|---:|:-----|:------|:----:|----------:|-------:|:----------|:-----:|----------:|----:|----:|----:|------:|----------:|');
  for (const row of levels) {
    console.log('| ' + [
      row.level, row.name, row.theme, row.grid, row.voxels, row.blocks, row.mechanics.join(' + ') || 'slide',
      row.solvable ? 'PASS' : 'FAIL', row.minSteps ?? '-', percent(row.winRate), row.lateClears, percent(row.jamRate),
      row.stuck, row.avgMoves.toFixed(2),
    ].join(' | ') + ' |');
  }

  const solvableCount = levels.filter(x => x.solvable).length;
  const stuck = levels.reduce((n, row) => n + row.stuck, 0);
  console.log('\nExact proof + instant and four-angle replays: ' + solvableCount + '/20 ' + (solvableCount === 20 ? 'PASS' : 'FAIL'));
  console.log('Monte Carlo: 20 × ' + runs + ', seed ' + seed + ', stuck ' + stuck + ', proof + simulation ' + duration.toFixed(0) + ' ms');
  console.log('Paced trials use a simulated input budget of min(95, 15 + 1.25 × pieces) seconds.');
  console.log('Unlimited results include late clears. With four or fewer colors, the merge rule prevents a full rail jam.');
  const tiers = targets.map(([first, last, min, max]) => {
    const rows = levels.slice(first - 1, last);
    const winRate = rows.reduce((n, row) => n + row.wins, 0) / (runs * rows.length);
    const completionRate = rows.reduce((n, row) => n + row.wins + row.lateClears, 0) / (runs * rows.length);
    const pacedInBand = winRate >= min && winRate <= max;
    const unlimitedInBand = completionRate >= min && completionRate <= max;
    // Check the unrestricted result as well wherever slot selection can cause a loss.
    const pass = pacedInBand && (first >= 11 ? unlimitedInBand : completionRate === 1);
    console.log('Lv ' + first + '–' + last + '  paced ' + percent(winRate)
      + '  [' + percent(min) + '–' + percent(max) + ']  ' + (pacedInBand ? 'PASS' : 'FAIL')
      + '   unlimited ' + percent(completionRate) + (unlimitedInBand ? '' : ' (outside band)'));
    return { first, last, min, max, winRate, completionRate, pacedInBand, unlimitedInBand, pass };
  });

  const passed = solvableCount === 20 && tiers.every(tier => tier.pass) && stuck === 0;
  const report = {
    passed, solvableCount, runsPerLevel: runs, seed, stuck,
    winRateDefinition: 'Cleared within simulated input budgetSec. completionRate also includes late clears.',
    tiers, levels,
  };
  const dir = resolve(project, process.env.SOLVER_REPORT_DIR || 'qa_report');
  const file = join(dir, 'solver_report.json');
  await mkdir(dir, { recursive: true });
  await writeFile(file, JSON.stringify(report, null, 2) + '\n');
  console.log('Report: ' + relative(project, file));
  if (!passed) process.exitCode = 1;
}
