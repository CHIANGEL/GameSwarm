// Deterministic witnesses and two policies, both using the shipped fixed-step core.
import { build } from 'esbuild'
import { writeFile, mkdir } from 'node:fs/promises'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import assert from 'node:assert/strict'

const seed = 20261229
if (isMainThread) {
  const {
    outputFiles: [{ text }],
  } = await build({
    stdin: {
      contents:
        "export * from './src/core/simulation';export * from './src/core/physics';export * from './src/core/levels'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  })
  const module = 'data:text/javascript;base64,' + Buffer.from(text).toString('base64')
  const { charts, LIMIT, GameSimulation } = await import(module)
  assert.equal(charts.length, LIMIT)
  for (const [, , pins, rows] of charts) {
    assert.match(pins, /^[*RZ.]{10}$/)
    assert.match(rows, /^!?[.1-9CXABD<>I]{7}(\/[.1-9CXABD<>I]{7}){3,4}$/)
  }
  const count = Number(process.argv[2] || 250)
  assert(Number.isSafeInteger(count) && count > 0)
  const levels = []
  let next = 1
  async function work() {
    while (next <= LIMIT) {
      const level = next++
      const x = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: { level, module, count } })
        worker.once('message', resolve)
        worker.once('error', reject)
      })
      levels.push(x)
      console.log(level, x.weak.winRate, x.smart.winRate, x.badge || '-', x.witness.join(' '))
    }
  }
  await Promise.all(Array.from({ length: 8 }, work))
  levels.sort((a, b) => a.level - b.level)
  const bands = [
    [1, 2, 0.7, 1, 1, 1],
    [3, 10, 0.25, 0.55, 0.85, 1],
    [11, 30, 0.1, 0.35, 0.75, 0.95],
    [31, LIMIT, 0, 0.2, 0.65, 0.9],
  ].map(([from, to, wMin, wMax, sMin, sMax]) => {
    const group = levels.slice(from - 1, to)
    const rate = (key) => group.reduce((sum, l) => sum + l[key].wins, 0) / (group.length * count)
    const weak = rate('weak'),
      smart = rate('smart')
    return {
      from,
      to,
      weak,
      smart,
      pass: weak >= wMin && (from === 31 ? weak < wMax : weak <= wMax) && smart >= sMin && smart <= sMax,
    }
  })
  const outliers = levels
    .filter((x) => x.smart.winRate < 0.55 || (x.level > 2 && x.badge !== 'BONUS' && x.weak.winRate > 0.75))
    .map((x) => x.level)
  console.log(bands, { outliers })
  const deadlocks = levels.reduce(
    (sum, l) => sum + 2 * count - l.weak.wins - l.smart.wins - l.weak.losses - l.smart.losses,
    0,
  )
  assert.equal(deadlocks, 0)
  if (count === 250) {
    assert(bands.every((b) => b.pass) && !outliers.length, 'Difficulty tuning required')
    // Follow a full campaign plus one complete repeat cycle, carrying the score.
    let score = 0
    const cycleStart = 21
    const repeat = LIMIT - cycleStart + 1
    for (let wave = 1; wave <= LIMIT + repeat; wave++) {
      const chart = levels[(wave <= LIMIT ? wave : wave - repeat) - 1]
      const sim = new GameSimulation(wave, true, score)
      for (const a of chart.witness) {
        assert(sim.fire(a))
        for (let frame = 0; frame < 480 && sim.state.firing; frame++) sim.tick(1 / 60)
        assert(!sim.state.firing)
      }
      score += chart.score
      assert.equal(sim.state.status, 'won')
      assert.equal(sim.state.score, score)
    }
    const report = {
      aimPreview: {
        openingAnglesVerified: levels.reduce((sum, l) => sum + l.previewChecks, 0),
        method:
          'Every half-degree opening angle on shot-limited boards. Compare the HUD prediction against a real 30 Hz volley, ignoring only wall time. Check that the input board is unchanged and locks prevent damage.',
      },
      endless: { wavesReplayed: LIMIT + repeat, cycleStart, cycleLength: repeat, score },

      seed,
      solved: levels.length,
      frequenciesHz: [30, 60, 120],
      trialsPerStrategy: count,
      trialsPerLevel: 2 * count,
      simulations: 2 * count * LIMIT,
      deadlocks,
      bands,
      weak: 'One uninformed shot. 40% random angle, 35% live objective, 25% any live key. Direct aim jitters by up to four degrees.',
      smart:
        'One-volley lookahead. Compare direct, mirrored, pin, gap and free shots using remaining health, plates, locks and ammo. No access to witnesses. These are bot results, not human pass rates.',
      method:
        'Witness angles clockwise from vertical. Re-run from scratch at all three frequencies. Ordered contacts and settled state must agree. Rejected shots, nonfinite or out-of-bounds trajectories, no winning witness, or unresolved games abort verification. Exhausted shots and line crossings are losses.',
      levels,
    }
    await mkdir('qa_report', { recursive: true })
    await writeFile('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n')
  }
} else {
  const { level, module, count } = workerData
  const { GameSimulation, remaining, aimAt, snap, LEFT, RIGHT, R, TOP, FLOOR, charts, forecast, MAX_ANGLE } =
    await import(module)
  let value = seed + level
  const rand = () => (value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  function shoot(sim, a, rate = 30) {
    const s = sim.state
    assert(sim.fire(a))
    let frames = 0
    while (s.firing) {
      sim.tick(1 / rate)
      if (++frames > rate * 8) throw Error('volley timeout')
      for (const b of s.balls)
        if (!(b.x >= LEFT + R - 0.01 && b.x <= RIGHT - R + 0.01 && b.y >= TOP + R - 0.01 && b.y <= FLOOR))
          throw Error('invalid trajectory ' + JSON.stringify({ level, a, b }))
    }
  }
  const initial = new GameSimulation(level).state
  const cache = new WeakMap()
  function next(s, a) {
    let map
    if (s.moves < 2) {
      map = cache.get(s)
      if (!map) cache.set(s, (map = new Map()))
      if (map.has(a)) return map.get(a)
    }
    const sim = new GameSimulation(level)
    sim.state = {
      ...s,
      bricks: s.bricks.map((b) => ({ ...b })),
      pegs: s.pegs.map((p) => ({ ...p })),
      balls: [],
    }
    shoot(sim, a)
    map?.set(a, sim.state)
    return sim.state
  }
  const randomAngle = () => 144 * rand() - 72
  function naive(s) {
    const r = rand()
    return snap(
      s,
      r < 0.4
        ? randomAngle()
        : aimAt(pick(r < 0.75 ? remaining(s) : s.bricks.filter((k) => k.hp))) + rand() * 8 - 4,
    )
  }
  function utility(s) {
    return (
      (s.status === 'won' ? 1e6 : 0) -
      (s.locked ? 2 * s.ammo : 0) -
      remaining(s).reduce((v, b) => v + 5 * b.hp + (b.plate ? s.ammo : 0), 0) -
      s.bricks.reduce((v, b) => v + b.hp, 0) +
      2 * s.ammo
    )
  }
  function plan(s) {
    const goal = pick(remaining(s))
    const mirror = 2 * (rand() < 0.5 ? LEFT + R : RIGHT - R) - goal.x
    const pins = s.pegs.filter((p) => p.active && (!s.locked || p.kind === 'refresh'))
    const angles = [
      aimAt(goal) + rand() * 4 - 2,
      aimAt({ ...goal, x: mirror }) + rand() * 4 - 2,
      pins.length ? aimAt(pick(pins)) + rand() * 9 - 4.5 : randomAngle(),
      aimAt({ x: LEFT + rand() * (RIGHT - LEFT), y: 600 }),
      randomAngle(),
      randomAngle(),
    ]
    let best = -Infinity,
      choice
    for (const a of angles) {
      const angle = snap(s, a)
      const score = utility(next(s, angle))
      if (score > best) {
        best = score
        choice = angle
      }
    }
    return choice
  }
  let witness
  function sample(policy) {
    let wins = 0,
      losses = 0,
      total = 0
    for (let i = 0; i < count; i++) {
      let s = initial
      const moves = []
      while (s.status === 'playing') {
        if (s.moves >= 45) throw Error('level timeout')
        const a = policy(s)
        moves.push(a)
        s = next(s, a)
      }
      if (s.status === 'won') {
        wins++
        total += s.moves
        if (!witness || moves.length < witness.length) witness = moves
      } else if (s.status === 'lost') losses++
    }
    return { wins, losses, winRate: wins / count, avgWinningMoves: wins ? +(total / wins).toFixed(2) : null }
  }
  const weak = sample(naive)
  value = seed + level + 10000
  const smart = sample(plan)
  if (!witness && count !== 250) {
    parentPort.postMessage({ level, weak, smart, witness: [] })
  } else {
    assert(witness, 'unsolved level ' + level)
    let reference, last, firstVolley
    for (const rate of [30, 60, 120]) {
      const trace = []
      let launched = 0
      const sim = new GameSimulation(level, false, 0, (e) => {
        if (e.type === 'fire' || e.type === 'launch') launched++
        trace.push(e)
      })
      for (const angle of witness) {
        const ammo = sim.state.ammo
        launched = 0
        shoot(sim, angle, rate)
        if (sim.state.moves === 1) firstVolley = launched
        // Early wins end the stream immediately. Every other volley must fully discharge.
        if (sim.state.status !== 'won') assert.equal(launched, ammo)
        assert(launched > 0 && launched <= ammo)
        const { elapsedSec, ...settled } = sim.state
        trace.push(structuredClone(settled))
      }
      assert.equal(sim.state.status, 'won')
      if (reference) assert.deepEqual(trace, reference)
      reference = trace
      last = sim.state
    }
    // Exhaust all legal opening directions on the snapped boards. Never expose
    // these transitions to the two policies or the witness selection above.
    let previewChecks = 0
    if (initial.shots && count === 250) {
      const snapshot = structuredClone(initial)
      for (let a = -MAX_ANGLE; a <= MAX_ANGLE; a += 0.5) {
        const predicted = forecast(initial, a)
        const actual = next(initial, a)
        assert.deepEqual({ ...predicted, elapsedSec: 0 }, { ...actual, elapsedSec: 0 })
        if (actual.locked) assert.deepEqual(remaining(actual), remaining(initial))
        previewChecks++
      }
      assert.deepEqual(initial, snapshot)
    }
    const straight = new GameSimulation(level)
    while (straight.state.status === 'playing' && straight.state.moves < 45) shoot(straight, 0)
    assert.notEqual(straight.state.status, 'playing')
    if (level >= 3 && level <= 5) assert.equal(straight.state.status, 'lost')
    parentPort.postMessage({
      level,
      previewChecks,
      firstVolley,
      repeatedStraight: straight.state.status,
      badge: last.badge,
      shots: charts[level - 1][0] || 'line',
      weak,
      smart,
      witness,
      score: last.score,
      stars: last.stars,
      bankHits: last.bankHits,
      refreshes: last.refreshes,
      bolts: last.bolts,
    })
  }
}
