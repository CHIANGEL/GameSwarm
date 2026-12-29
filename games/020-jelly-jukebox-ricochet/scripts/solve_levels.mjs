// Run the exact same fixed-step simulation as the browser, without a renderer.
import { build } from 'esbuild'
import { writeFile, mkdir } from 'node:fs/promises'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import assert from 'node:assert/strict'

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
  const count = Number(process.argv[2] || 500)
  assert(Number.isSafeInteger(count) && count > 0, 'Specify a positive number of trials')
  const levels = []
  let next = 1
  async function work() {
    while (next <= 20) {
      const level = next++
      const stats = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: { level, module, count } })
        worker.once('message', resolve)
        worker.once('error', reject)
      })
      levels.push(stats)
      console.log(
        level,
        stats.winRate,
        stats.witness.join(' '),
        'spare',
        stats.spare,
        'margin',
        stats.marginWins,
      )
    }
  }
  await Promise.all(Array.from({ length: 6 }, work))
  levels.sort((a, b) => a.level - b.level)
  const bands = [
    [1, 5],
    [6, 14],
    [15, 20],
  ].map(([from, to]) => ({
    from,
    to,
    winRate: levels.slice(from - 1, to).reduce((sum, l) => sum + l.wins, 0) / ((to - from + 1) * count),
  }))
  console.log(bands)
  const deadlocks = levels.reduce((sum, l) => sum + count - l.wins - l.losses, 0)
  assert.equal(deadlocks, 0, 'Unfinished Monte Carlo games')
  const report = {
    method:
      'Swept-circle witnesses replayed from clean state at 30/60/120 Hz. Degrees clockwise from vertical. Spare is unused shots or extra drops available to the lowest surviving key before the final shot. The ordered impact log and settled board must match at all three rates.',
    trials:
      'Seeded aim at live objectives or keys with jitter, occasional banks and refresh attempts. No search assistance. Losses count separately from stuck simulations.',
    margin:
      'Best of up to 32 winning sequences. Successful replays out of 20 with ±0.8° aim jitter and spare shots at surviving objectives.',
    deadlockDefinition:
      'No winning witness for a level, rejected legal input, non-finite trajectory, wall escape, or unresolved simulation at timeout fails the run.',
    seed: 20261229,
    solved: levels.length,
    trialsPerLevel: count,
    simulations: count * levels.length,
    deadlocks,
    bands,
    levels,
  }
  if (count === 500) {
    await mkdir('qa_report', { recursive: true })
    await writeFile('qa_report/solver_report.json', JSON.stringify(report, null, 2) + '\n')
  }
} else {
  const { level, module, count } = workerData
  const { GameSimulation, remaining, turnsLeft, aimAt, LEFT, RIGHT, R, TOP, FLOOR } = await import(module)
  let seed = 20261229 + level
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(rand() * a.length)]
  function shoot(sim, a, rate = 30) {
    const s = sim.state
    assert(sim.fire(a))
    let n = 0
    while (s.firing) {
      sim.tick(1 / rate)
      if (++n > rate * 8) throw Error('volley timeout')
      for (const b of s.balls) {
        if (!(b.x >= LEFT + R - 0.01 && b.x <= RIGHT - R + 0.01 && b.y >= TOP + R - 0.01 && b.y <= FLOOR))
          throw Error('invalid trajectory ' + JSON.stringify({ level, a, b }))
      }
    }
  }
  function play(angles = null, rate = 30, trace = null) {
    const sim = new GameSimulation(level, false, 0, trace ? (event) => trace.push(event) : undefined)
    const s = sim.state,
      sequence = []
    let spare = 0
    while (s.status === 'playing' && (!angles || sequence.length < angles.length)) {
      if (s.moves > 45) throw Error('level timeout')
      const targets = remaining(s)
      const keys = s.bricks.filter((k) => k.hp)
      const r = rand()
      const a = angles
        ? angles[sequence.length]
        : Math.round(
            10 *
              (r < 0.08
                ? (rand() - 0.5) * 144
                : r < 0.16 && s.pegs.some((p) => p.kind === 'star' && !p.active)
                  ? aimAt(s.pegs[9]) + rand() * 6 - 3
                  : aimAt(pick(r < 0.7 ? targets : keys)) + rand() * 8 - 4),
          ) / 10
      spare = turnsLeft(s) - 1
      shoot(sim, a, rate)
      if (trace)
        trace.push(
          structuredClone({ pegs: s.pegs, bricks: s.bricks, ammo: s.ammo, combo: s.combo, score: s.score }),
        )
      sequence.push(a)
    }
    return { won: s.status === 'won', lost: s.status === 'lost', sequence, score: s.score, spare }
  }
  const pool = []
  let wins = 0,
    losses = 0,
    total = 0
  for (let i = 0; i < count; i++) {
    const result = play()
    if (result.lost) losses++
    if (!result.won) continue
    wins++
    total += result.sequence.length
    pool.push(result)
  }
  // Search exact action transitions and rank by removed objective health and opened lanes.
  function search() {
    let sim = new GameSimulation(level)
    const angles = []
    for (let i = 0; i < 20; i++) {
      let top = -Infinity,
        choice
      const candidates = Array.from({ length: 45 }, (_, i) => -66 + 3 * i)
      for (const b of remaining(sim.state))
        for (const offset of [-1, 0, 1]) candidates.push(Math.round(aimAt(b) * 10) / 10 + offset)
      for (const a of candidates) {
        const child = new GameSimulation(level)
        child.state = structuredClone(sim.state)
        shoot(child, a)
        const s = child.state,
          weight =
            -remaining(s).reduce((n, b) => n + b.hp, 0) * 3 -
            s.bricks.reduce((n, b) => n + b.hp, 0) +
            s.ammo * 2
        if (s.status === 'won') return play(angles.concat(a))
        if (weight > top) {
          top = weight
          choice = { child, a }
        }
      }
      sim = choice.child
      angles.push(choice.a)
      if (sim.state.status !== 'playing') break
    }
  }
  const exact = search()
  if (exact) pool.unshift(exact)
  function stress(candidate) {
    let passed = 0
    for (let i = 0; i < 20; i++) {
      const sim = new GameSimulation(level)
      for (const angle of candidate.sequence) {
        if (sim.state.status !== 'playing') break
        shoot(sim, angle + rand() * 1.6 - 0.8)
      }
      // Use spare shots on surviving objectives, still with inaccurate aim.
      while (sim.state.status === 'playing' && sim.state.moves < 45)
        shoot(sim, aimAt(remaining(sim.state)[0]) + rand() * 1.6 - 0.8)
      if (sim.state.status === 'won') passed++
    }
    return passed
  }
  let best,
    marginWins = -1
  for (const witness of pool.sort((a, b) => b.spare - a.spare).slice(0, 32)) {
    const margin = stress(witness)
    if (margin > marginWins) {
      best = witness
      marginWins = margin
    }
    if (marginWins === 20) break
  }
  assert(best?.won, 'unsolved level ' + level)
  let reference
  for (const hz of [30, 60, 120]) {
    const trace = []
    assert.deepEqual(play(best.sequence, hz, trace), best)
    if (reference) assert.deepEqual(trace, reference)
    reference = trace
  }
  parentPort.postMessage({
    level,
    wins,
    losses,
    winRate: wins / count,
    avgWinningMoves: wins ? +(total / wins).toFixed(2) : null,
    witness: best.sequence,
    score: best.score,
    spare: best.spare,
    marginWins,
  })
}
