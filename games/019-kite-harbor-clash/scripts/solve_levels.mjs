import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
import { GameSimulation, HZ, LEVELS } from '../src/core/simulation.ts'

const runs = 500
const limit = HZ * 150
const seed = 1901229
const sum = (a) => a.reduce((acc, n) => acc + n, 0)
const round = (n) => Math.round(n * 100) / 100
function randomGenerator(state) {
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
}

// Search a discrete family of reaction times. Record the actual accepted
// commands, then verify the winning path from fresh state without a policy.
function run(level, reaction, strategy) {
  const g = new GameSimulation(level)
  const actions = []
  let goAt = 0,
    peak = 0,
    seenWind = g.wind
  while (g.status === 'playing' && g.ticks < limit) {
    if (seenWind !== g.wind) {
      seenWind = g.wind
      goAt = g.ticks + reaction()
    }
    if (g.crossed && g.ticks >= goAt && g.move(g.wind)) actions.push([g.ticks, g.lane])
    // Optional spending policies are tested separately from the drag-only
    // baseline. Sample twice a second to avoid frame-perfect special moves.
    if (strategy && g.gustReady && g.ticks % 30 === 0) {
      const danger = g.hp.map((h) => (h ? 0 : -1))
      for (const f of g.flights) if (f.red) danger[f.lane] += f.count * (1 - f.p)
      const lane = strategy === 'attack' ? g.wind : danger.indexOf(Math.max(...danger))
      assert(g.gust(lane))
    }
    assert(g.started && g.hp[g.wind] > 0 && g.slots[g.wind] !== undefined)
    assert(g.hull > 0 && g.hp.every((v, i) => v >= 0 && v <= g.maxHp[i]))
    g.tick(1 / HZ)
    if (g.effects.length) {
      peak = Math.max(peak, sum(g.flights.map((f) => f.count)))
      g.effects.length = 0
    }
  }
  return {
    status: g.status,
    ticks: g.ticks,
    hp: g.hp,
    hull: g.hull,
    score: g.score,
    gusts: g.gusts,
    peak,
    actions,
  }
}

function solve(level) {
  const results = [0, 12, 24, 36, 48, 60, 72, 84, 96].map((delay) => run(level, () => delay))
  const best = results
    .filter((r) => r.status === 'won')
    .sort((a, b) => b.hull - a.hull || a.ticks - b.ticks)[0]
  assert(best, 'No verified solution, stage ' + level)
  const replay = new GameSimulation(level)
  for (const [tick, lane] of best.actions) {
    while (replay.ticks < tick && replay.status === 'playing' && replay.started) replay.tick(1 / HZ)
    assert.equal(replay.ticks, tick)
    assert(replay.move(lane))
  }
  while (replay.status === 'playing' && replay.ticks < limit) replay.tick(1 / HZ)
  assert.equal(replay.status, 'won')
  assert.equal(replay.score, best.score)
  assert.equal(replay.ticks, best.ticks)
  assert.equal(replay.hull, best.hull)
  assert.equal(sum(replay.hp), 0)
  return best
}

function sample(level) {
  const random = randomGenerator(seed + level)
  let wins = 0,
    losses = 0,
    deadlocks = 0,
    peak = 0
  const ticks = []
  for (let j = 0; j < runs; j++) {
    const base = 25 + random() * 205
    const reaction = () => Math.round(base * (0.75 + random() * 0.5) + (random() < 0.08 ? 120 : 0))
    const r = run(level, reaction)
    ticks.push(r.ticks)
    peak = Math.max(peak, r.peak)
    if (r.status === 'won') wins++
    else if (r.status === 'lost') losses++
    else deadlocks++
  }
  ticks.sort((a, b) => a - b)
  return {
    wins,
    losses,
    deadlocks,
    winPct: round((100 * wins) / runs),
    medianSec: round(ticks[runs / 2] / HZ),
    peak,
  }
}

const levels = []
for (let i = 1; i <= LEVELS; i++) {
  const exact = solve(i)
  const mc = sample(i)
  const strategies = {}
  if (i > 1)
    for (const policy of ['hold', 'attack', 'defend']) {
      const { status, ticks, hull, gusts, score } = run(i, () => 45, policy === 'hold' ? undefined : policy)
      assert.notEqual(status, 'playing')
      strategies[policy] = { status, ticks, hull, gusts, score }
    }
  levels.push({ level: i, exact, mc, strategies })
  console.log(
    'Stage',
    i,
    'won at',
    exact.ticks,
    'ticks,',
    exact.actions.length,
    'moves, MC',
    mc.winPct + '%, deadlocks',
    mc.deadlocks,
  )
}
const bands = [
  [1, 4],
  [5, 12],
  [13, 20],
].map(([from, to]) => ({
  from,
  to,
  winPct: round(sum(levels.slice(from - 1, to).map((l) => l.mc.winPct)) / (to - from + 1)),
}))
const deadlocks = sum(levels.map((l) => l.mc.deadlocks))
const report = {
  solved: levels.length,
  total: LEVELS,
  hz: HZ,
  seed,
  runsPerStage: runs,
  runs: runs * LEVELS,
  deadlocks,
  exactPolicy:
    'Search 0..96 ticks in steps of 12 after each shift. Replay accepted [tick, zero-based lane] pairs in the production engine. Existence witnesses, no shortest-path claim.',
  monteCarlo:
    'No gusts. First drag at t=0. Each run draws a base reaction uniformly from 25 to 230 ticks. Follow gold after each wind shift with 0.75–1.25x jitter and an independent 8% chance of missing another 2s. Synthetic, not human pass rates.',
  strategies:
    'Additional deterministic trials from stage 2 with 45 ticks of reaction time. Hold all gusts, spend on the current wind lane, or sweep the lane with the largest proximity-weighted red formation. Not part of MC.',
  deadlockCheck:
    'No terminal state in 150s or a missing live wind target. A destroyed harbor is a loss, not a deadlock.',
  bands,
  levels,
}
mkdirSync('qa_report', { recursive: true })
writeFileSync('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n')
console.log(bands)
assert.equal(deadlocks, 0)
