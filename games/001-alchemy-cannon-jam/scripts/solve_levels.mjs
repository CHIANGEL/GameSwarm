import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { core, project } from './load_core.mjs';

const { GameSimulation, LEVELS, proveSolvable, simulateMonteCarlo } = core;
const runs = 500, seed = 42;
const targets = [
  [1, 3, 0.95, 1],
  [4, 10, 0.65, 0.80],
  [11, 15, 0.35, 0.55],
  [16, 20, 0.25, 0.40],
];
const percent = x => (x * 100).toFixed(1) + '%';

function mechanics(def) {
  return [
    def.blocks.some(b => b.cells.length > 2) && 'poly',
    def.blocks.some(b => b.iceCount) && 'ice',
    def.blocks.some(b => b.hasKey) && 'key',
    def.blocks.some(b => b.axisLock) && 'rail',
    def.golemVoxels.some(v => v.gz === 2) && '3D',
  ].filter(Boolean);
}

function verifyProof(def, proof) {
  const game = new GameSimulation(def.level);
  for (const action of proof.moves) {
    assert.ok(game.applyAction(action).accepted, 'Lv ' + def.level + ' rejected ' + action);
    game.flushAnimations();
  }
  const s = game.getState();
  assert.equal(s.status, 'won', 'Lv ' + def.level + ' proof failed replay');
  assert.equal(s.moves, proof.minSteps);
  assert.equal(s.blocks.length, 0);
  assert.equal(s.remainingVoxels, 0);
  assert.ok(s.cannons.every(c => c === null));
}

assert.equal(LEVELS.length, 20);
const start = performance.now();
const levels = LEVELS.map((def, index) => {
  assert.equal(def.level, index + 1);
  for (const color of ['red', 'green', 'blue', 'amber']) {
    const ammo = def.blocks.reduce((n, b) => n + (b.color === color ? b.ammo : 0), 0);
    const targets = def.golemVoxels.filter(v => v.color === color).length;
    assert.equal(ammo, targets, 'Lv ' + def.level + ' ' + color + ' ammo');
  }
  const proof = proveSolvable(def);
  if (proof.solvable) verifyProof(def, proof);
  const stats = simulateMonteCarlo(def, runs, seed);
  return {
    level: def.level, name: def.name, grid: def.rows + 'x' + def.cols,
    voxels: def.golemVoxels.length, blocks: def.blocks.length, mechanics: mechanics(def),
    ...proof, ...stats,
  };
});
const duration = performance.now() - start;

console.log('| Lv | Name | Grid | Voxels | Blocks | Mechanics | Proof | Min steps | Win | Jam | Stuck | Avg moves |');
console.log('|---:|:-----|:----:|-------:|-------:|:----------|:-----:|----------:|----:|----:|------:|----------:|');
for (const row of levels) {
  console.log('| ' + [
    row.level, row.name, row.grid, row.voxels, row.blocks, row.mechanics.join(' + ') || 'slide',
    row.solvable ? 'PASS' : 'FAIL', row.minSteps ?? '-', percent(row.winRate), percent(row.jamRate),
    row.stuck, row.avgMoves.toFixed(2),
  ].join(' | ') + ' |');
}

const solvableCount = levels.filter(x => x.solvable).length;
const stuck = levels.reduce((n, row) => n + row.stuck, 0);
console.log('\nExact proof + replay: ' + solvableCount + '/20 ' + (solvableCount === 20 ? 'PASS' : 'FAIL'));
console.log('Monte Carlo: 20 × ' + runs + ', seed ' + seed + ', stuck ' + stuck + ', proof + simulation ' + duration.toFixed(0) + ' ms');
const tiers = targets.map(([first, last, min, max]) => {
  const rows = levels.slice(first - 1, last);
  const winRate = rows.reduce((n, row) => n + row.wins, 0) / (runs * rows.length);
  const pass = winRate >= min && winRate <= max;
  console.log('Lv ' + first + '–' + last + '  ' + percent(winRate)
    + '  [' + percent(min) + '–' + percent(max) + ']  ' + (pass ? 'PASS' : 'FAIL'));
  return { first, last, min, max, winRate, pass };
});

const passed = solvableCount === 20 && tiers.every(tier => tier.pass) && stuck === 0;
const report = { passed, solvableCount, runsPerLevel: runs, seed, stuck, tiers, levels };
const dir = resolve(project, process.env.SOLVER_REPORT_DIR || 'qa_report');
const file = join(dir, 'solver_report.json');
await mkdir(dir, { recursive: true });
await writeFile(file, JSON.stringify(report, null, 2) + '\n');
console.log('Report: ' + relative(project, file));
if (!passed) process.exitCode = 1;
