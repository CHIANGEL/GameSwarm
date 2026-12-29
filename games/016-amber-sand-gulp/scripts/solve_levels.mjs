// Replay only real dig inputs, through the very same core used by the browser.
import { build } from 'esbuild'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { mkdir, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const trials = 500
const seed = 160029
const root = new URL('../', import.meta.url)
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('src/core/simulation.ts', root))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
})
const { GameSimulation } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
)

function attempt(sim, hz, jitter, cuts, random, wrongOrder = false, paths = sim.map.paths) {
  const run = (steps) => {
    for (let t = 0; t < steps; t++) sim.tick(1 / hz)
  }
  const s = sim.state
  const stages = []
  for (let i = 0; i < 5 && s.status === 'playing'; i++) {
    const original = sim.route
    const route = wrongOrder && !i ? 'egg' : original
    const path = paths[route].map(({ x, y }) => ({
      x: x + jitter * (random() * 2 - 1),
      y: y + jitter * (random() * 2 - 1),
    }))
    stages.push(route)
    sim.beginStroke(path[0])
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1],
        b = path[j]
      for (let n = 1; n <= cuts; n++) {
        sim.dig({ x: a.x + ((b.x - a.x) * n) / cuts, y: a.y + ((b.y - a.y) * n) / cuts })
        run(hz / 30)
      }
    }
    sim.endStroke()
    let frames = 0
    while (sim.route === original && s.status === 'playing' && frames++ < 30 * 4.5) run(hz / 30)
    if (sim.route === original) break
    run(hz * 0.4)
  }
  assert.ok(sim.balls.every((b) => [b.x, b.y, b.vx, b.vy].every(Number.isFinite)))
  return {
    status: s.status,
    stages,
    eggs: s.eggs,
    missed: s.missed,
    timeSec: +s.elapsedSec.toFixed(4),
    score: s.score,
  }
}

// Enumerate controlled trajectories, not arbitrary pixel masks. Prefer
// preserving every collectible, then the shortest exact time. The result
// is a constructive witness, not a claim of global optimality.
function search(level, base) {
  const options = [base.map.paths]
  if (base.map.stone) {
    for (const y of [420, 430, 440]) {
      const [start, bend, ...tail] = base.map.paths.medium
      options.push({ ...base.map.paths, medium: [start, { ...bend, y }, ...tail] })
    }
  }
  const candidates = []
  for (const paths of options) {
    for (const cuts of [1, 2, 3, 4, 5]) {
      const result = attempt(new GameSimulation(level), 60, 0, cuts, () => 0.5, false, paths)
      if (result.status === 'won') candidates.push({ result, cuts, paths })
    }
  }
  assert.ok(candidates.length, 'No exact solution at level ' + level)
  candidates.sort(
    (a, b) =>
      a.result.missed - b.result.missed ||
      b.result.score - a.result.score ||
      a.result.timeSec - b.result.timeSec,
  )
  const { result, cuts, paths } = candidates[0]
  for (const hz of [30, 60, 120]) {
    const sim = new GameSimulation(level)
    assert.deepEqual(
      attempt(sim, hz, 0, cuts, () => 0.5, false, paths),
      result,
    )
    assert.equal(sim.state.eggs, sim.state.eggGoal)
  }
  return {
    solution: { ...result, cuts, tested: options.length * 5, solved: candidates.length },
    paths: Object.fromEntries(result.stages.map((name) => [name, paths[name]])),
  }
}

function solve(level) {
  let value = seed + level
  const rng = () => (value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296
  const base = new GameSimulation(level)
  const { solution, paths } = search(level, base)
  // Keep the displayed route playable even if search finds a better one.
  for (const hz of [30, 60, 120]) {
    const sim = hz === 60 ? base : new GameSimulation(level)
    assert.equal(attempt(sim, hz, 0, 3, rng).status, 'won')
  }
  const jitter = level <= 4 ? 9 : level <= 12 ? 19 : 24
  let wins = 0,
    losses = 0,
    incomplete = 0,
    deadlocks = 0,
    orderErrors = 0
  for (let i = 0; i < trials; i++) {
    const sim = new GameSimulation(level)
    const start = sim.snapshot()
    const wrong = rng() < (level < 5 ? 0.025 : 0.1)
    if (wrong) orderErrors++
    const result = attempt(sim, 30, jitter, 1 + Math.floor(rng() * 5), rng, wrong)
    if (result.status === 'won') {
      wins++
      continue
    }
    if (result.status === 'lost') losses++
    else incomplete++
    // Do not equate a missed shot with a deadlock. Exercise the actual
    // rollback used by Undo and require a full successful recovery.
    sim.restore(start)
    const retry = attempt(sim, 30, 0, solution.cuts, rng, false, paths)
    if (retry.status !== 'won') deadlocks++
  }
  return {
    level,
    solution,
    paths,
    monteCarlo: {
      jitter,
      orderErrors,
      wins,
      losses,
      incomplete,
      firstTryPct: +((wins / trials) * 100).toFixed(1),
      recovered: trials - wins - deadlocks,
      deadlocks,
    },
  }
}

if (!isMainThread) {
  for (const level of workerData) parentPort.postMessage(solve(level))
} else {
  const levels = [],
    n = Math.min(8, availableParallelism())
  const count = new GameSimulation().state.maxLevels
  await Promise.all(
    Array.from(
      { length: n },
      (_, i) =>
        new Promise((resolve, reject) => {
          const workerData = Array.from({ length: count }, (_, j) => j + 1).filter((l) => l % n === i)
          const w = new Worker(new URL(import.meta.url), { workerData })
          w.on('message', (r) => {
            levels.push(r)
            console.log(
              'Level',
              r.level,
              r.monteCarlo.firstTryPct.toFixed(1) + '%',
              r.monteCarlo.deadlocks,
              'deadlocks',
            )
          })
          w.on('error', reject)
          w.on('exit', (code) => (code ? reject(Error('Worker failed')) : resolve()))
        }),
    ),
  )
  levels.sort((a, b) => a.level - b.level)
  assert.equal(levels.length, count)
  const bands = [
    [1, 4],
    [5, 12],
    [13, 20],
  ].map(([from, to]) => ({
    from,
    to,
    firstTryPct: +(
      levels.slice(from - 1, to).reduce((sum, l) => sum + l.monteCarlo.firstTryPct, 0) /
      (to - from + 1)
    ).toFixed(2),
  }))
  const totals = Object.fromEntries(
    ['wins', 'losses', 'incomplete', 'recovered'].map((key) => [
      key,
      levels.reduce((sum, l) => sum + l.monteCarlo[key], 0),
    ]),
  )
  const report = {
    seed,
    totals,
    exactWins: count,
    replayHz: [30, 60, 120],
    physicsHz: 120,
    trialsPerLevel: trials,
    total: count * trials,
    deadlocks: levels.reduce((sum, r) => sum + r.monteCarlo.deadlocks, 0),
    bands,
    method:
      'Search enumerates 1–5 equal cuts per segment and alternative medium bends on stone levels. Play each cut for 1/30s, wait until the next stage plus 0.4s, then start its stroke. A second check replays the on-screen hints at 3 cuts. Random trials perturb each vertex independently (uniform ±jitter world units), 1–5 cuts per segment, occasional egg-first attempts. Incomplete means still playing after a stage wait of 4.5s. A deadlock means a failed or incomplete run cannot be solved by restoring the initial stroke snapshot and replaying the witness. Rates are simulated, not player data.',
    levels,
  }
  console.log(bands)
  await mkdir(new URL('qa_report/', root), { recursive: true })
  await writeFile(new URL('qa_report/solver_report.json', root), JSON.stringify(report, null, 2) + '\n')
  assert.equal(report.deadlocks, 0)
}
