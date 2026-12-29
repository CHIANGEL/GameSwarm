// Bundle the production core in memory. A winning trace is an existence proof,
// not a claim that every sequence of controls wins a continuous action game.
import { build } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
process.chdir && isMainThread && process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const trials = Number(process.env.TRIALS || 500)
const stages = (process.env.STAGES || Array.from({ length: 21 }, (_, i) => (i + 1) % 21).join(','))
  .split(',')
  .map(Number)
const median = (values) => values.sort((a, b) => a - b)[values.length >> 1] ?? null
const digest = (data) => createHash('sha256').update(data).digest('hex')

function simulate(Core, stage, seed, expert = false, step = 0.05) {
  const s = new Core(stage, seed)
  let state = seed
  const rnd = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const style = expert ? 1 : rnd()
  const omega = 0.41 + rnd() * 0.55,
    bearing = rnd() * 6.28,
    hold = 0.29 + rnd() * 0.66
  const input = { x: 0, y: 0, hold: false, release: false }
  let next = 0,
    peak = 0,
    choices = '',
    hits = 0,
    patterns = 0
  s.start()
  while (s.time < (stage ? 240 : 245)) {
    if (s.status === 'choice') {
      assert.equal(s.choices.length, 3)
      assert.equal(new Set(s.choices.map((c) => c.id)).size, 3)
      const value = ({ id, tier }) =>
        id === 6 && s.hp < 3 ? 99 : id >= 6 ? -id : tier === 4 ? 90 : 10 - id + tier * 0.77
      let idx = 0
      for (let k = 1; k < 3; k++) if (value(s.choices[k]) > value(s.choices[idx])) idx = k
      if (!expert && rnd() < 0.37) idx = Math.floor(rnd() * 3)
      s.choose(idx)
      choices += idx
    }
    if (s.status !== 'playing') break
    if (s.ticks >= next) {
      next += 30
      let angle = bearing + omega * s.time
      if (style >= 0.73) {
        let best = Infinity
        for (const a of s.anchors) {
          const dx = a.x - s.x,
            dy = a.y - s.y,
            d = dx * dx + dy * dy
          if (d < best) {
            angle = Math.atan2(dy, dx)
            best = d
          }
        }
      } else if (style >= 0.36) angle += (rnd() - 0.5) * 1.7
      const speed = style < 0.1 ? 0.08 : style < 0.36 ? 0.75 : 1
      input.x = Math.cos(angle) * speed
      input.y = Math.sin(angle) * speed
      input.hold = true
    }
    if (s.hook && s.held > hold) input.hold = false
    const old = s.ticks
    s.tick(step, input)
    assert(s.ticks > old && Number.isFinite(s.x + s.y + s.hp + s.score + s.xp))
    peak = Math.max(peak, s.mobs.length)
    for (const e of s.events) {
      if (e.type === 'hit') hits++
      if (e.type === 'dash') patterns++
    }
    s.events.length = 0
  }
  const end = s.status
  const timed = stage === 0 && ['playing', 'choice'].includes(end) && s.time >= 245
  return {
    seed,
    end: timed ? 'survived' : end,
    deadlock: !timed && !['won', 'lost'].includes(end),
    ticks: s.ticks,
    peak,
    choices,
    hits,
    slings: patterns,
    kills: s.kills,
    stars: s.stars,
    firstKill: s.firstKill,
    rank: s.firstRank,
    evo: s.firstEvo,
  }
}
if (!isMainThread) {
  const { GameSimulation: Core } = await import(workerData.code)
  parentPort.on('message', ({ stage, offset, count }) => {
    const rows = []
    for (let i = offset; i < offset + count; i++) {
      const seed = (Math.imul(i + 1, 2654435761) + Math.imul(stage + 22, 197567)) >>> 0
      rows.push(simulate(Core, stage, seed))
    }
    parentPort.postMessage({ stage, rows })
  })
} else {
  const result = await build({
    entryPoints: ['src/core/simulation.ts'],
    platform: 'node',
    bundle: true,
    format: 'esm',
    write: false,
  })
  const code =
    'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
  const { GameSimulation: Core } = await import(code)
  const proof = {}
  for (const stage of stages) {
    let run
    for (let seed = 1; seed <= 100; seed++) {
      run = simulate(Core, stage, seed, true)
      if (run.end === (stage ? 'won' : 'survived')) break
    }
    assert.equal(run.end, stage ? 'won' : 'survived')
    proof[stage] = run
  }
  // Partitioning a fixed input stream must not change any physical state.
  const sample = (hz) => {
    const s = new Core(3, 167)
    s.start()
    for (let i = 0; i < hz * 6; i++) s.tick(1 / hz, { x: 0.6, y: -0.8, hold: true, release: false })
    return [s.x, s.y, s.time, s.kills, s.hp, s.mobs, s.drops, s.bullets]
  }
  assert.deepEqual(sample(30), sample(60))
  assert.deepEqual(sample(120), sample(60))
  const tasks = [],
    rows = {}
  for (const stage of stages) {
    rows[stage] = []
    for (let offset = 0; offset < trials; offset += 25)
      tasks.push({ stage, offset, count: Math.min(25, trials - offset) })
  }
  await Promise.all(
    Array.from(
      { length: Math.min(Number(process.env.WORKERS || 10), availableParallelism(), tasks.length) },
      () =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: { code } })
          worker.on('error', reject)
          function go() {
            if (tasks.length) worker.postMessage(tasks.shift())
            else worker.terminate().then(resolve)
          }
          worker.on('message', ({ stage, rows: r }) => {
            rows[stage].push(...r)
            if (rows[stage].length === trials)
              console.log(
                'Stage',
                stage,
                'wins / survived',
                rows[stage].filter((x) => ['won', 'survived'].includes(x.end)).length,
                '/',
                trials,
              )
            go()
          })
          go()
        }),
    ),
  )
  const results = stages.map((stage) => {
    const all = rows[stage].sort((a, b) => a.seed - b.seed)
    const times = (key) =>
      Number(median(all.map((x) => x[key]).filter((x) => x >= 0))?.toFixed(2)) || null
    const successes = all.filter((x) => x.end === (stage ? 'won' : 'survived')).length
    return {
      stage: stage || 'endless',
      trials,
      successes,
      losses: all.filter((x) => x.end === 'lost').length,
      successPct: Number(((successes / trials) * 100).toFixed(2)),
      deadlocks: all.filter((x) => x.deadlock).length,
      peakEnemies: Math.max(...all.map((x) => x.peak)),
      medianFirstKillSec: times('firstKill'),
      medianFirstUpgradeSec: times('rank'),
      medianFirstEvolutionSec: times('evo'),
      outcomesSHA256: digest(JSON.stringify(all)),
      witness: proof[stage],
    }
  })
  const report = {
    coreSHA256: digest(code),
    stepHz: 60,
    frameEquivalenceHz: [30, 60, 120],
    method:
      'Exact replay of a winning control policy per stage, then independent seeded Monte Carlo runs with no talents. Witness uses nearest-anchor steering every 30 ticks, release and card choice from simulate(..., true). Cards indexed from 0. No invulnerability or time skips.',
    population:
      '10% minimal drift, 26% wide turns, 37% uneven steering, 27% anchor-seeking. 37% random cards. Medians among runs reaching each milestone.',
    deadlockDefinition:
      'No win or loss in 240 s, invalid upgrade, nonfinite or stalled state. Endless survival at 245 s is a successful stress sample.',
    total: trials * stages.length,
    deadlocks: results.reduce((n, r) => n + r.deadlocks, 0),
    results,
  }
  for (const stage of stages) for (const row of rows[stage]) if (row.deadlock) console.error(stage, row)
  assert.equal(report.deadlocks, 0)
  const dest = trials === 500 && stages.length === 21 ? 'qa_report' : 'test-results'
  mkdirSync(dest, { recursive: true })
  writeFileSync(dest + '/solver_report.json', JSON.stringify(report, null, 2) + '\n')
}
