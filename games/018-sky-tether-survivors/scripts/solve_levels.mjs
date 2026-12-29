// The solver and browser share the exact fixed-step simulation. Both pilots
// start with zero permanent talents and run the same stage/seed pairs.
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
if (isMainThread) process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const trials = Number(process.env.TRIALS || 500)
const campaign = Array.from({ length: 41 }, (_, i) => (i + 1) % 41)
const stages = process.env.STAGES ? process.env.STAGES.split(',').map(Number) : campaign
const median = (values) => values.sort((a, b) => a - b)[values.length >> 1] ?? null
const digest = (data) => createHash('sha256').update(data).digest('hex')
const fixed = (n) => +n.toFixed(2)
const fingerprint = (s) =>
  digest(JSON.stringify(s, (k, v) => (k === 'carry' || k === 'events' ? undefined : v)))
function pilot(seed, smart) {
  let state = seed
  const rnd = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const style = rnd(),
    omega = 0.36 + rnd() * 0.9,
    bearing = rnd() * 6.28
  const delay = 6 * (smart ? 2 + Math.floor(style * 11) : 5 + Math.floor(rnd() * 6))
  const swing = 0.18 + rnd() * 0.63
  return (s) => {
    if (s.status === 'choice') {
      assert.equal(s.choices.length, 3)
      assert.equal(new Set(s.choices.map((c) => c.id)).size, 3)
      if (!smart) return [0, Math.floor(rnd() * 3)]
      const value = ({ id, tier }) =>
        id === 6 && s.hp <= 3 ? 100 : id >= 6 ? -id : tier === 4 ? 90 : 10 - id + tier * 2
      let idx = 0
      for (let k = 1; k < 3; k++) if (value(s.choices[k]) > value(s.choices[idx])) idx = k
      return [0, idx]
    }
    let angle = bearing + omega * s.time
    const goals = smart || style > 0.6 ? s.anchors : style < 0.38 ? s.drops : []
    let best = Infinity
    for (const a of goals) {
      const x = a.x - s.x,
        y = a.y - s.y
      const d = x * x + y * y
      if (d < best) {
        angle = Math.atan2(y, x)
        best = d
      }
    }
    angle += (rnd() - 0.5) * (smart ? 0.18 + style * 1.84 : 1.1)
    const hold = smart ? !s.hook || s.held < swing : rnd() > 0.16
    return [delay, Math.round(angle * 1000), Number(hold)]
  }
}
function play(Core, stage, seed, smart, hz = 20, record = false, replay = null) {
  const s = new Core(stage, seed)
  const choose = pilot(seed, smart)
  const trace = []
  const limit = stage ? s.plan.bossAt + 75 : 180
  let peak = 0,
    i = 0
  s.start()
  while (s.time < limit && (s.status === 'playing' || s.status === 'choice')) {
    const action = replay ? replay[i++] : choose(s)
    if (record) trace.push(action)
    const [ticks, a, hold] = action
    if (!ticks) {
      assert.equal(s.status, 'choice')
      s.choose(a)
      assert.equal(s.status, 'playing')
      continue
    }
    assert.equal(s.status, 'playing')
    const input = { x: Math.cos(a / 1000), y: Math.sin(a / 1000), hold: !!hold, release: false }
    const end = s.ticks + ticks
    let frames = 0
    while (s.status === 'playing' && s.ticks < end) {
      assert(++frames <= Math.ceil((ticks * hz) / 60) + 1, 'Simulation stalled at stage ' + stage)
      s.tick(1 / hz, input)
      peak = Math.max(peak, s.mobs.length)
      s.events.length = 0
    }
    assert(Number.isFinite(s.x + s.y + s.hp + s.score + s.xp))
  }
  if (replay) assert.equal(i, replay.length)
  const end = !stage && s.time >= limit && s.status !== 'lost' ? 'survived' : s.status
  const win = end === (stage ? 'won' : 'survived')
  assert(s.shots >= Math.floor(s.ticks / 6) - 1, 'Auto-fire stalled on ' + stage)
  return {
    seed,
    end,
    win,
    deadlock: !win && end !== 'lost',
    ticks: s.ticks,
    hp: s.hp,
    slings: s.slings,
    shots: s.shots,
    impacts: s.impacts,
    chain: s.maxChain,
    breaks: s.breaks,
    peak,
    kills: s.kills,
    stars: s.stars,
    firstKill: s.firstKill,
    rank: s.firstRank,
    evo: s.firstEvo,
    ...(record || replay ? { fingerprint: fingerprint(s) } : {}),
    ...(record ? { trace } : {}),
  }
}
if (!isMainThread) {
  const { GameSimulation: Core } = await import(workerData.code)
  parentPort.on('message', ({ stage, offset, count }) => {
    const rows = []
    for (let i = offset; i < offset + count; i++) {
      const seed = (Math.imul(i + 1, 2654435761) + Math.imul(stage + 22, 197567)) >>> 0
      rows.push([play(Core, stage, seed, false), play(Core, stage, seed, true)])
    }
    parentPort.postMessage({ stage, rows })
  })
} else {
  assert(trials > 0 && trials % 2 === 0)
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
  const hz = [30, 60, 120]
  if (process.argv.includes('--replay')) {
    // Decode the published witnesses without regenerating decisions from the pilot.
    const report = JSON.parse(readFileSync('qa_report/solver_report.json', 'utf8'))
    assert.equal(report.coreSHA256, digest(code), 'The report was recorded on a different core')
    assert.deepEqual(report.frameEquivalenceHz, hz)
    assert.deepEqual(
      report.results.map((r) => r.stage),
      campaign.map((n) => n || 'endless'),
    )
    for (const r of report.results) {
      const stage = r.stage === 'endless' ? 0 : r.stage
      const w = r.witness
      const trace = w.controls.split('|').map((str) => str.split(',').map(Number))
      assert.equal(new Set(w.stateSHA256).size, 1)
      for (const [i, f] of hz.entries()) {
        const run = play(Core, stage, w.seed, true, f, false, trace)
        assert(run.win && run.ticks === w.ticks && run.hp === w.hp && run.kills === w.kills)
        assert.equal(run.fingerprint, w.stateSHA256[i], 'Invalid replay at ' + stage + ' / ' + f + ' Hz')
      }
    }
    console.log('PASS', campaign.length * hz.length, 'recorded replays at', hz, 'Hz')
    process.exit(0)
  }
  const tasks = [],
    rows = {}
  const stats = (r) => {
    const times = (k) => fixed(median(r.map((x) => x[k]).filter((x) => x >= 0)) ?? -1)
    const wins = r.filter((x) => x.win).length
    return {
      trials: r.length,
      wins,
      winPct: fixed((100 * wins) / r.length),
      deadlocks: r.filter((x) => x.deadlock).length,
      medianSec: fixed(times('ticks') / 60),
      medianHP: times('hp'),
      medianSlings: times('slings'),
      medianShotsPerSec: fixed(median(r.map((x) => (60 * x.shots) / x.ticks))),
      medianImpacts: times('impacts'),
      medianBestChain: times('chain'),
      medianBreaks: times('breaks'),
      medianFirstKillSec: times('firstKill'),
      medianFirstUpgradeSec: times('rank'),
      medianFirstEvolutionSec: times('evo'),
      evolvePct: fixed((100 * r.filter((x) => x.evo >= 0).length) / r.length),
    }
  }
  const compare = (pairs) => ({
    naive: stats(pairs.map((p) => p[0])),
    smart: stats(pairs.map((p) => p[1])),
  })
  for (const stage of stages) {
    rows[stage] = []
    for (let offset = 0; offset < trials / 2; offset += 10)
      tasks.push({ stage, offset, count: Math.min(10, trials / 2 - offset) })
  }
  await Promise.all(
    Array.from(
      { length: Math.min(Number(process.env.WORKERS || 12), availableParallelism(), tasks.length) },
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
            if (rows[stage].length === trials / 2) {
              const { naive: n, smart: b } = compare(rows[stage])
              console.log(
                stage,
                '%',
                n.winPct,
                b.winPct,
                'time',
                n.medianSec,
                b.medianSec,
                'slings',
                n.medianSlings,
                b.medianSlings,
                'breaks',
                b.medianBreaks,
                'evo%',
                b.evolvePct,
                'stalls',
                n.deadlocks + b.deadlocks,
              )
            }
            go()
          })
          go()
        }),
    ),
  )
  const full = trials === 500 && stages.join() === campaign.join()
  const results = stages.map((stage) => {
    const pairs = rows[stage].sort((a, b) => a[0].seed - b[0].seed)
    const { naive, smart } = compare(pairs)
    const plan = new Core(stage).plan
    let witness
    if (full || process.env.REPLAY) {
      for (let seed = 1; seed <= 100; seed++) {
        const r = play(Core, stage, seed, true, 20, true)
        if (!r.win) continue
        const stateSHA256 = hz.map((f) => play(Core, stage, seed, true, f, false, r.trace).fingerprint)
        assert(
          stateSHA256.every((h) => h === r.fingerprint),
          'Frame divergence at ' + stage,
        )
        witness = {
          seed,
          ticks: r.ticks,
          hp: r.hp,
          kills: r.kills,
          stateSHA256,
          controls: r.trace.map((a) => a.join(',')).join('|'),
        }
        break
      }
      assert(witness, 'Missing witness ' + stage)
    }
    return {
      stage: stage || 'endless',
      plan,
      naive,
      smart,
      peakEnemies: Math.max(...pairs.flat().map((x) => x.peak)),
      outcomesSHA256: digest(JSON.stringify(pairs)),
      witness,
    }
  })
  const bands = [
    [1, 2, 70, 100, 100, 100],
    [3, 10, 25, 55, 85, 100],
    [11, 30, 10, 35, 75, 95],
    [31, 40, 0, 20, 65, 90],
  ]
  const groups = bands.flatMap(([lo, hi, nmin, nmax, smin, smax]) => {
    const data = stages.filter((n) => n >= lo && n <= hi).flatMap((n) => rows[n])
    if (!data.length) return []
    const { naive, smart } = compare(data)
    const n = naive.winPct,
      b = smart.winPct
    const pass = n >= nmin && (lo === 31 ? n < nmax : n <= nmax) && b >= smin && b <= smax
    console.log(lo, hi, n, b, pass)
    return [{ levels: [lo, hi], naive, smart, pass }]
  })
  const outliers = results
    .filter(
      (r) =>
        r.stage !== 'endless' &&
        ((!r.plan.warmup && !r.plan.reward && r.naive.winPct > 75) || r.smart.winPct < 55),
    )
    .map((r) => r.stage)
  const report = {
    coreSHA256: digest(code),
    stepHz: 60,
    frameEquivalenceHz: hz,
    method:
      'Unmodified production simulation. Zero talents. Paired seeds per stage. Naive pursues nearby XP, gold rings or drifts in a noisy arc, intermittent grabs and random cards. Smart targets nearest anchors with steering error and varying reaction times, releases after a short swing, favors tier progression and emergency repairs. Same policies at every difficulty.',
    replay:
      'Read controls separated by |. ticks,milliradians,hold applies until the tick budget, choice or terminal event. 0,index selects a card. Replay with fresh stage and seed, call start and drain events. Compare final complete state except frame accumulator and event queue in 30,60,120 Hz order.',
    deadlockDefinition:
      'Stalled or nonfinite simulation, invalid card set or no win/loss by boss time + 75s. Endless success means surviving 180s. Median milestones exclude unreached events (-1 if none).',
    total: trials * stages.length,
    deadlocks: results.reduce((n, r) => n + r.naive.deadlocks + r.smart.deadlocks, 0),
    outliers,
    groups,
    results,
  }
  const dest = full ? 'qa_report' : 'test-results'
  mkdirSync(dest, { recursive: true })
  writeFileSync(dest + '/solver_report.json', JSON.stringify(report, null, 2) + '\n')
  console.log({ deadlocks: report.deadlocks, outliers })
  if (full) {
    assert.equal(report.deadlocks, 0)
    assert.deepEqual(outliers, [])
    assert(groups.every((g) => g.pass))
  }
}
