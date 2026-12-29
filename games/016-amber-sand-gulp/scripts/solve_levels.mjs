// Replay only real dig inputs, through the very same core used by the browser.
import { build } from 'esbuild'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const probe = process.argv.includes('--probe')
const trials = probe ? Number(process.argv.at(-1)) : 250
const jitter = 16
const rates = [30, 60, 120]
const seed = 160029
const root = new URL('../', import.meta.url)
const bundle = await build({
  stdin: {
    contents: "export { GameSimulation } from './simulation'; export { touchBrush } from './brush'",
    resolveDir: fileURLToPath(new URL('src/core/', root)),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
})
const { GameSimulation, touchBrush } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
)

// This short-sighted bot can read the current goal and follow the two
// guided levels. Later it aims at the mouth or a single visible pickup,
// without testing routes or reasoning about the terrain.
function greedy(sim, stage, rng) {
  const { map: m } = sim
  const { egg, medium, amber, second, pearl, white, stone } = m.sources
  const end = { x: 200, y: 580 }
  if (stage === 'egg') {
    if (rng() < 0.35) return [egg, end]
    const d = m.flip ? -1 : 1
    return [{ x: 350 * d + (m.flip ? 400 : 0), y: 145 }, { x: egg.x - d * 64, y: 201 }, end]
  }
  if (stage === 'stone') return [stone, m.plug]
  if (stage === 'medium') return [medium, end]
  const other = stage === 'second'
  const via = rng()
  const target =
    via < 0.5
      ? other
        ? white
        : pearl
      : via < 0.68 && !other
        ? m.ring
        : via < 0.8
          ? m.mills.filter((w) => !w.teal)[+other]
          : null
  return [other ? second : amber, target, end].filter(Boolean)
}

function attempt(sim, hz, noise, cuts, random, policy = 'smart', paths = sim.map.paths) {
  const run = (steps) => {
    for (let t = 0; t < steps; t++) sim.tick(1 / hz)
  }
  const s = sim.state
  const stages = []
  for (let i = 0; i < 5 && s.status === 'playing'; i++) {
    const original = sim.route,
      size = s.size
    let route = original
    if (policy === 'naive' && s.level > 2) {
      // Pick by the food gauge, ignoring closed gates. A greedy
      // player may chase the biggest visible item immediately.
      if (!i && random() < 0.2) route = 'egg'
      else if (s.size === 1) route = sim.map.split && stages.includes('amber') ? 'second' : 'amber'
      else route = s.size === sim.map.maxSize ? 'egg' : 'medium'
      if (sim.map.stone && !sim.plugged && random() < 0.5) route = 'stone'
    }
    const waypoints =
      policy === 'naive' && sim.state.level > 2 ? greedy(sim, route, random) : paths[route]
    const path = waypoints.map(({ x, y }) => ({
      x: x + noise * (random() * 2 - 1),
      y: y + noise * (random() * 2 - 1),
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
    while (sim.route === original && s.size === size && s.status === 'playing' && frames++ < 30 * 4.5)
      run(hz / 30)
    if (sim.route === original && s.size === size) break
    run(hz * 0.4)
  }
  assert.ok(sim.balls.every((b) => [b.x, b.y, b.vx, b.vy].every(Number.isFinite)))
  return {
    status: s.status,
    reason: s.reason,
    stars: s.stars,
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
      const result = attempt(new GameSimulation(level), 60, 0, cuts, () => 0.5, 'smart', paths)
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
  let trace
  let impacts = 0
  for (const hz of rates) {
    const sim = new GameSimulation(level)
    assert.deepEqual(
      attempt(sim, hz, 0, cuts, () => 0.5, 'smart', paths),
      result,
    )
    assert.equal(sim.state.eggs, sim.state.eggGoal)
    impacts = sim.events.filter((event) => event.type === 'clink').length
    const state = [sim.state, sim.balls, sim.charge, sim.plugged, sim.terrain.mask, sim.events]
    if (trace) assert.deepEqual(state, trace)
    trace = state
  }
  return {
    solution: { ...result, impacts, cuts, tested: options.length * 5, solved: candidates.length },
    paths: Object.fromEntries(result.stages.map((name) => [name, paths[name]])),
  }
}

function measure(level, policy, solution, paths) {
  let wins = 0,
    losses = 0,
    incomplete = 0,
    deadlocks = 0,
    elapsed = 0
  const failures = {}
  const noise = level <= 2 ? 4 : jitter
  for (let i = 0; i < trials; i++) {
    let value = (seed + level * 1000003 + i * 997) >>> 0
    const rng = () => (value = (Math.imul(1664525, value) + 1013904223) >>> 0) / 4294967296
    const sim = new GameSimulation(level)
    const start = sim.snapshot()
    const result = attempt(sim, 30, noise, 1 + Math.floor(rng() * 5), rng, policy)
    if (result.status === 'won') {
      wins++
      elapsed += result.timeSec
      continue
    }
    if (result.status === 'lost') losses++
    else incomplete++
    const reason = result.reason || 'unfinished ' + result.stages.at(-1)
    failures[reason] = (failures[reason] || 0) + 1
    sim.restore(start)
    if (attempt(sim, 30, 0, solution.cuts, rng, 'smart', paths).status !== 'won') deadlocks++
  }
  return {
    wins,
    losses,
    incomplete,
    firstTryPct: +((100 * wins) / trials).toFixed(2),
    avgWinSec: wins ? +(elapsed / wins).toFixed(2) : null,
    recovered: trials - wins - deadlocks,
    deadlocks,
    failures,
  }
}
// Apply the production brush offset to raw finger positions. Exercise
// sparse waypoint delivery and dense 60 Hz samples at three drag speeds.
const speeds = ['48ms/waypoint', 900, 600, 360]
function verifyTouch(level, speed) {
  const sim = new GameSimulation(level)
  const { state: s, map } = sim
  const advance = (dt) => {
    while (dt > 1 / 30) {
      sim.tick(1 / 30)
      dt -= 1 / 30
    }
    if (dt > 0) sim.tick(dt)
  }
  for (let i = 0; i < 5 && s.status === 'playing'; i++) {
    const { route } = sim,
      size = s.size,
      path = map.paths[route]
    let last = touchBrush(map, path[0])
    assert.ok(sim.beginStroke(last))
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1],
        b = path[j],
        dx = b.x - a.x,
        dy = b.y - a.y
      const seconds = typeof speed === 'number' ? Math.hypot(dx, dy) / speed : 0
      const samples = Math.max(1, Math.ceil(60 * seconds))
      for (let k = 1; k <= samples; k++) {
        if (seconds) advance(seconds / samples)
        const p = touchBrush(map, { x: a.x + (dx * k) / samples, y: a.y + (dy * k) / samples })
        if (Math.hypot(p.x - last.x, p.y - last.y) >= 0.5) {
          sim.dig(p)
          last = p
        }
        if (!seconds) advance(0.048)
      }
    }
    sim.endStroke()
    for (let n = 0; n < 135 && sim.route === route && s.size === size && s.status === 'playing'; n++)
      advance(1 / 30)
    advance(typeof speed === 'number' ? 0.4 : 0.37)
  }
  assert.deepEqual(
    [s.status, s.stars, s.missed],
    ['won', 3, 0],
    'Touch replay L' + level + ' @ ' + speed,
  )
  return true
}

function solve(level) {
  const base = new GameSimulation(level)
  const { solution, paths } = search(level, base)
  const { map: m } = base
  // Try a continuous, full-height vertical cut from each visible bank
  // and the center. A single trench cannot replace staged feeding.
  let verticalWins = 0
  for (const x of new Set([200, ...base.balls.filter((b) => b.kind !== 'pearl').map((b) => b.x)])) {
    const run = new GameSimulation(level)
    run.beginStroke({ x, y: 118 })
    run.dig({ x, y: 590 })
    run.endStroke()
    for (let frame = 0; frame < 150 && run.state.status === 'playing'; frame++) run.tick(1 / 30)
    if (run.state.status === 'won') verticalWins++
  }
  if (level >= 3) assert.equal(verticalWins, 0, 'vertical shortcut at level ' + level)
  const naive = measure(level, 'naive', solution, paths)
  const smart = measure(level, 'smart', solution, paths)
  return {
    level,
    verticalWins,
    touchWins: speeds.filter((speed) => verifyTouch(level, speed)).length,
    chapter: m.chapter,
    type: m.hard ? 'HARD' : m.boss ? 'BOSS' : m.bonus ? 'BONUS' : 'regular',
    solution,
    paths,
    naive,
    smart,
  }
}
if (!isMainThread) {
  for (const level of workerData) parentPort.postMessage(solve(level))
} else {
  const levels = [],
    n = Math.min(12, availableParallelism())
  const count = new GameSimulation().state.maxLevels
  await Promise.all(
    Array.from(
      { length: n },
      (_, i) =>
        new Promise((resolve, reject) => {
          const workerData = Array.from({ length: count }, (_, j) => j + 1).filter((l) => l % n === i)
          const w = new Worker(new URL(import.meta.url), { workerData, argv: process.argv.slice(2) })
          w.on('message', (r) => {
            levels.push(r)
            if (!probe) console.log(r.level, r.naive.firstTryPct, r.smart.firstTryPct)
          })
          w.on('error', reject)
          w.on('exit', (code) => (code ? reject(Error('Worker failed')) : resolve()))
        }),
    ),
  )
  levels.sort((a, b) => a.level - b.level)
  assert.equal(levels.length, count)
  const sum = (rows, policy, key) => rows.reduce((count, r) => count + r[policy][key], 0)
  const bands = [
    [1, 2, 70, 100, 100, 100],
    [3, 10, 25, 55, 85, 100],
    [11, 30, 10, 35, 75, 95],
    [31, count, 0, 19.999, 65, 90],
  ].map(([from, to, a, b, c, d]) => {
    const rows = levels.slice(from - 1, to)
    const pct = (policy) => +((100 * sum(rows, policy, 'wins')) / (trials * rows.length)).toFixed(3)
    const naive = pct('naive'),
      smart = pct('smart')
    return { from, to, naive, smart, pass: naive >= a && naive <= b && smart >= c && smart <= d }
  })
  const exceptions = levels
    .filter(
      (l) => l.smart.firstTryPct < 55 || (l.level > 2 && l.type !== 'BONUS' && l.naive.firstTryPct > 75),
    )
    .map((l) => l.level)
  const report = {
    seed,
    exactWins: count,
    touch: {
      speeds,
      unit: 'world units/s unless specified, adaptive lift at each sample',
      trials: count * speeds.length,
      perfect: levels.reduce((sum, level) => sum + level.touchWins, 0),
    },
    replayHz: rates,
    physicsHz: 120,
    trialsPerLevel: 2 * trials,
    trialsPerPolicy: trials,
    total: count * 2 * trials,
    deadlocks: sum(levels, 'naive', 'deadlocks') + sum(levels, 'smart', 'deadlocks'),
    bands,
    exceptions,
    method:
      'Enumerate 1–5 cuts per segment and alternative teal bends on stone levels. Each cut lasts 1/30 s. Wait for a stage change plus 0.4 s. Compare exact final state, balls, terrain mask, gate, stone and the complete ordered impact/event stream at 30/60/120 Hz. Simulated first attempts use identical seeded 1–5 cuts, uniform independent ±' +
      jitter +
      ' px vertex noise (±4 in the two guided levels). Greedy follows the HUD and aims directly or via one visible pickup, sometimes trying eggs first (20%) or prioritizing a visible stone (50%). Planner follows staged waypoints around hazards, through banks and devices. Incomplete means no stage/size change within 4.5s or no win within five strokes. Every failed or unfinished run must be recoverable by restoring its initial snapshot and replaying the exact solution. Rates are simulations, not human data.',
    levels,
  }
  if (probe)
    for (const r of levels)
      console.log(
        r.level,
        r.naive.firstTryPct,
        r.smart.firstTryPct,
        JSON.stringify(r.smart.failures),
        r.solution.stars,
      )
  console.log(bands, exceptions, 'deadlocks', report.deadlocks)
  if (!probe) {
    assert.equal(report.deadlocks, 0)
    assert.deepEqual(exceptions, [])
    assert.ok(bands.every((b) => b.pass))
    await writeFile(
      new URL('qa_report/solver_report.json', root),
      JSON.stringify(report, null, 2) + '\n',
    )
  }
}
