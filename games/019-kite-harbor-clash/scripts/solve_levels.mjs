import assert from 'node:assert/strict'
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, workerData, Worker } from 'node:worker_threads'
import { writeFileSync, mkdirSync } from 'node:fs'
import { GameSimulation, LEVELS, HZ } from '../src/core/simulation.ts'
import { sample, play, limit, randomTrial } from './policies.mjs'

const seed = 190250
const count = 500
const rates = [30, 60, 120]
// Keep independent cadence columns. Pooling them can conceal a weak stage.
const cadences = [84, 117, 150, 190]
const variants = ['weak', 'smart', 'mash', 'randomReady', ...cadences.map((t) => 'ready' + t)]
const pct = (a, n) => Math.round((10000 * a) / n) / 100
const sum = (xs) => xs.reduce((a, b) => a + b, 0)

function replay(level, actions, rate) {
  const g = new GameSimulation(level)
  let j = 0
  for (let frame = 0; frame < (limit * rate) / HZ && g.status === 'playing'; frame++) {
    while (j < actions.length && actions[j][0] === g.ticks) {
      const [, verb, lane] = actions[j++]
      assert(g[verb](lane))
    }
    g.tick(1 / rate)
  }
  assert.equal(j, actions.length)
  assert.equal(g.status, 'won')
  return [g.getState(), g.effects]
}

function solve(level) {
  const trials = []
  for (const plan of [false, true])
    for (const cadence of [30, 42, 60, 72, 84, 96, 108, 120]) {
      const result = play(level, plan, cadence, null, true)
      if (result.g.status === 'won') trials.push(result)
    }
  assert(trials.length, 'No win for ' + level)
  // Prefer repeatable actions with larger human timing margins.
  const { g, actions } = trials.sort(
    (a, b) => b.g.stars - a.g.stars || a.actions.length - b.actions.length || b.g.hull - a.g.hull,
  )[0]
  assert.equal(g.stars, 3, 'No 3-star path on ' + level)
  const baseline = replay(level, actions, 60)
  assert.deepEqual(baseline[0], g.getState())
  for (const hz of [30, 120]) assert.deepEqual(replay(level, actions, hz), baseline)
  return {
    status: g.status,
    ticks: g.ticks,
    hull: g.hull,
    stars: g.stars,
    gusts: g.gusts,
    early: g.earlyMoves,
    actions,
  }
}

function analyze(level) {
  const exact = solve(level)
  const paired = sample(level, count, seed)
  function stats(attempts) {
    const wins = attempts.filter((g) => g.status === 'won').length
    const losses = attempts.filter((g) => g.status === 'lost').length
    return {
      wins,
      losses,
      deadlocks: count - wins - losses,
      winPct: pct(wins, count),
      avgStars: sum(attempts.map((g) => g.stars)) / count,
      medianSeconds: Math.round(attempts.map((g) => g.elapsedSec).sort((a, b) => a - b)[count / 2] * 10) / 10,
    }
  }
  const badge = paired[0][0].badge
  const weak = stats(paired.map((pair) => pair[0])),
    smart = stats(paired.map((pair) => pair[1]))
  const noise = (ready, interval) =>
    stats(Array.from({ length: count }, (_, i) => randomTrial(level, seed, i, ready, interval)))
  const mash = noise(false),
    randomReady = noise(true)
  const sweep = Object.fromEntries(cadences.map((t) => ['ready' + t, noise(true, t)]))

  console.log(
    level,
    badge || '-',
    weak.winPct,
    smart.winPct,
    mash.winPct,
    randomReady.winPct,
    ...Object.values(sweep).map((g) => g.winPct),
    'win',
    exact.actions.length,
    'inputs',
  )
  return { level, badge, exact, weak, smart, mash, randomReady, ...sweep }
}

// Shard by stage. Every sample is seeded from the stage and trial index,
// so host CPU count and scheduling never change the serialized report.
if (isMainThread) {
  const threads = Math.min(4, availableParallelism())
  const jobs = Array.from({ length: threads }, (_, first) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { first, threads } })
      worker.once('error', reject)
      worker.once('message', resolve)
      worker.once('exit', (code) => {
        if (code) reject(new Error('Solver worker exited with ' + code))
      })
    }),
  )
  const rows = (await Promise.all(jobs)).flat().sort((a, b) => a.level - b.level)
  assert.deepEqual(rows.map((r) => r.level), Array.from({ length: LEVELS }, (_, i) => i + 1))
  publish(rows)
} else {
  const rows = []
  for (let i = workerData.first + 1; i <= LEVELS; i += workerData.threads) rows.push(analyze(i))
  parentPort.postMessage(rows)
}

function publish(levels) {
  const bands = [
    [1, 2, 70, 100, 100, 100],
    [3, 10, 25, 55, 85, 100],
    [11, 30, 10, 35, 75, 95],
    [31, 50, 0, 20, 65, 90],
  ].map(([from, to, wl, wh, sl, sh]) => {
    const rows = levels.slice(from - 1, to)
    const rate = (key) => pct(sum(rows.map((l) => l[key].wins)), count * rows.length)
    const weak = rate('weak'),
      smart = rate('smart')
    return {
      from,
      to,
      weak,
      smart,
      mash: rate('mash'),
      randomReady: rate('randomReady'),
      ...Object.fromEntries(cadences.map((t) => ['ready' + t, rate('ready' + t)])),
      pass: weak >= wl && (from === 31 ? weak < wh : weak <= wh) && smart >= sl && smart <= sh,
    }
  })
  const deadlocks = sum(levels.map((l) => sum(variants.map((k) => l[k].deadlocks))))
  const report = {
    solved: levels.length,
    total: LEVELS,
    seed,
    hz: HZ,
    replayHz: rates,
    runsPerStagePerStrategy: count,
    pairedRuns: count * 2 * levels.length,
    runs: count * variants.length * levels.length,
    variants,
    additionalTests: {
      cadenceSweep:
        'Repeat randomReady at minimum pin move intervals of 84, 117, 150 and 190 ticks. Poll after 15–18 ticks for 84, 18–21 for the slower intervals. Each column has its own 500 games and must pass the 75% single-stage ceiling.',
      mash: 'Blind hits across all tower and pin positions, including invalid ones. One tap per 25, 43, 61 or 33 ticks.',
      randomReady:
        'Random live targets. Check every 15–18 ticks. Spend every available gust at once and attempt a random pin move after 59 ticks. No wind or danger information.',
    },
    deadlocks,
    exactPolicy:
      'Search both policies at eight fixed cadences. Replay [tick, verb, zero-based lane] commands in fresh simulations and compare complete final state and event order. Existence, not shortest path.',
    monteCarlo:
      'Paired observations, identical seeded timing for both agents. First move to gold at tick 0. Base interval uniform 24–175 ticks per trial, jitter 70–130% each action. Both take at most one action per observation. No changes to production simulation.',
    weakPolicy: 'Greedy. Follow current x3. Spend gust offensively on that tower as soon as possible.',
    smartPolicy:
      'Use visible next wind in the last 1.15 s. Prioritize gust on the highest lane risk (raid size + proximity-weighted birds, threshold 8). Save spare gust until the last tower.',
    deadlockCheck:
      'Any nonterminal game at 120 s, missing live target or rejected policy action fails validation. Running out of hull is a loss.',
    bands,
    levels,
  }
  mkdirSync('qa_report', { recursive: true })
  writeFileSync('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n')
  console.table(bands)
  assert.equal(deadlocks, 0)
  for (const l of levels) {
    assert(
      variants.every((k) => k === 'smart' || l[k].winPct <= 75) || l.level <= 2 || l.badge === 'BONUS',
      'Weak or random policy rate ' + l.level,
    )
    assert(l.smart.winPct >= 55, 'Planner rate ' + l.level)
  }
  assert(bands.every((b) => b.pass))
}
