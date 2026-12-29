// node scripts/solve_levels.mjs             Full audit, writes qa_report/solver_report.json
// node scripts/solve_levels.mjs --sample 40  Pilot on disjoint seeds, no report writes
// node scripts/solve_levels.mjs --replay     Check saved solutions against the current core
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Worker, parentPort, workerData } from 'node:worker_threads'
import { build } from 'esbuild'

const core = new URL('../src/core/simulation.ts', import.meta.url)
const reportFile = new URL('../qa_report/solver_report.json', import.meta.url)
const LEVELS = 40,
  WAVES = 8,
  TRIALS = 500,
  STEP = 1 / 30
const bands = [
  [1, 2, 70, 100, 100, 100],
  [3, 10, 25, 55, 85, 100],
  [11, 30, 10, 35, 75, 95],
  [31, 40, 0, 20, 65, 90],
]
function digest() {
  const hash = createHash('sha256')
  for (const file of ['types.ts', 'campaign.ts', 'simulation.ts'])
    hash.update(readFileSync(new URL(file, core)))
  return hash.digest('hex')
}
// Compile once in memory. All workers see exactly the same game build.
async function compile() {
  const result = await build({
    entryPoints: [fileURLToPath(core)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  })
  return 'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
}
const coreHash = workerData?.coreHash ?? digest()
const moduleURL = workerData?.moduleURL ?? (await compile())
const { GameSimulation, cells, isAttack, pointsAt, PRICE, difficulty, attack, counter, mission } =
  await import(moduleURL)

// Bijective 32-bit mixer. Even and odd keys separate game seeds from policy seeds.
function mix(n) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}
function randomStream(seed) {
  return () => mix((seed = (seed + 0x9e3779b9) >>> 0)) / 2 ** 32
}
function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1))
    const t = list[i]
    list[i] = list[j]
    list[j] = t
  }
  return list
}

// Every action (including solver proposals) must pass the game's public API.
function move(sim, id, x, y, expected, trace) {
  assert.ok(expected === 'put' || expected === 'merge')
  assert.equal(sim.check(id, x, y), expected)
  assert.equal(sim.place(id, x, y), expected)
  trace?.push([id, x, y, expected])
}
function buy(sim, trace) {
  assert.ok(sim.buy())
  trace?.push(['buy'])
}
function opening(sim, trace) {
  const id = (kind) => sim.s.items.find((i) => i.kind === kind && i.x < 0).id
  move(sim, id('fan'), 0, 0, 'put', trace)
  move(sim, id('cannon'), 2, 1, 'put', trace)
}
function pack(sim, item, grid, policy, trace) {
  const match = sim.s.items.find(
    (i) =>
      i.x >= 0 && i.kind === item.kind && i.rank === item.rank && sim.check(item.id, i.x, i.y) === 'merge',
  )
  if (match) {
    move(sim, item.id, match.x, match.y, 'merge', trace)
    // Carry merges up to the next rank.
    if (match.rank < 3) pack(sim, match, grid, policy, trace)
  } else if (item.x < 0) {
    const p = shuffle(grid, policy.random).find((p) => sim.check(item.id, p.x, p.y) === 'put')
    if (p) move(sim, item.id, p.x, p.y, 'put', trace)
  }
}
function placeDice(sim, grid, { random, optimize, search }, trace) {
  const s = sim.s
  const weapons = s.items.filter((i) => i.x >= 0 && isAttack(i)).map((item) => ({ item, tiles: cells(item) }))
  const open = grid.filter((p) => !sim.itemAt(p.x, p.y))
  for (let slot = 0; slot < s.slots; ++slot) {
    const choices = []
    for (const die of s.dice) {
      if (die.x >= 0) continue
      for (const p of open) {
        if (s.dice.some((d) => d.x === p.x && d.y === p.y)) continue
        const d = { ...die, ...p }
        let score = 0
        for (const { item, tiles } of weapons) {
          if (!tiles.some((t) => pointsAt(d, t))) continue
          if (!optimize) {
            score = d.pips
            break
          }
          // A search ordering heuristic only. All outcomes come from tick().
          const [power, delay] = attack[item.kind]
          const resonance = item.rank === 3 && sim.links(item).length > 0
          score += (power / delay) * [0, 1, 2.3, 5.2][item.rank] * (resonance ? 2.8 : 1)
        }
        if (!score) continue
        if (optimize) {
          score *= (d.pips + 3) * (d.effect === counter(s) ? 2.4 : 1) * (d.effect === 'speed' ? 1.16 : 1)
          if (search) score *= 0.6 + random()
        }
        choices.push({ d, score })
      }
    }
    if (!choices.length) break
    const { d } = shuffle(choices, random).reduce((a, b) => (a.score >= b.score ? a : b))
    move(sim, d.id, d.x, d.y, 'put', trace)
    assert.ok(weapons.some(({ item }) => sim.links(item).some((link) => link.id === d.id)))
  }
}
function prepare(sim, policy, trace) {
  const { random } = policy
  const s = sim.s
  if (s.wave === 1 && !policy.search) opening(sim, trace)
  const grid = Array.from({ length: s.rows * s.cols }, (_, k) => ({
    x: k % s.cols,
    y: Math.floor(k / s.cols),
  })).filter(({ x, y }) => sim.valid(x, y))
  assert.equal(grid.length, s.capacity)
  for (const toy of s.items) if (toy.x >= 0) assert.ok(cells(toy).every((p) => sim.valid(p.x, p.y)))
  if (s.coins >= PRICE) buy(sim, trace)
  for (const item of shuffle(
    s.items.filter((i) => i.x < 0),
    random,
  ))
    pack(sim, item, grid, policy, trace)
  if (policy.search && s.coins >= PRICE && sim.buy()) {
    trace?.push(['buy'])
    pack(sim, s.items.at(-1), grid, policy, trace)
  }
  placeDice(sim, grid, policy, trace)
}
function fight(sim, hz = 30) {
  assert.ok(sim.start(), 'Failed to start a wave')
  let ticks = 0
  while (sim.s.status === 'battle' && ticks < 90 * hz) {
    sim.tick(1 / hz)
    ++ticks
  }
  assert.ok(['won', 'lost'].includes(sim.s.status), 'Battle timeout')
  return Math.round(sim.s.elapsedSec * 30)
}
function result(sim, ticks) {
  const { wave, status, kills, shots, hits, hearts, coins, score, moves } = sim.s
  return { wave, status, ticks, kills, shots, hits, hearts, coins, score, moves }
}
function play(level, seed, policy, path) {
  const sim = new GameSimulation(level, seed)
  for (let wave = 1; wave <= WAVES; wave++) {
    assert.equal(sim.s.level, level)
    assert.equal(sim.s.wave, wave)
    assert.equal(sim.s.status, 'prep')
    const actions = path ? [] : undefined
    prepare(sim, policy, actions)
    const ticks = fight(sim)
    if (sim.s.status === 'lost') return wave
    path?.push({ actions, ...result(sim, ticks) })
    if (wave < WAVES) assert.ok(sim.next())
  }
  return 0
}

// Replay reads only the stored action list, never the search heuristic or its RNG.
function replay(level, solution, hz = 30) {
  const sim = new GameSimulation(level, solution.seed)
  assert.equal(solution.waves.length, WAVES)
  for (const [index, { actions, ...expected }] of solution.waves.entries()) {
    if (index) assert.ok(sim.next())
    assert.equal(sim.s.level, level)
    assert.equal(sim.s.wave, index + 1)
    assert.equal(sim.s.status, 'prep')
    for (const action of actions) {
      if (action[0] === 'buy') {
        assert.equal(action.length, 1)
        buy(sim)
      } else {
        assert.equal(action.length, 4)
        move(sim, ...action)
      }
    }
    const ticks = fight(sim, hz)
    assert.equal(sim.s.status, 'won')
    assert.deepEqual(result(sim, ticks), expected)
  }
}
function solve(level, seed) {
  // Keep the actual game seed fixed while exploring alternative legal layouts.
  // A win proves existence. Exhausting this search budget is inconclusive.
  for (let attempt = 1; attempt <= 160; ++attempt) {
    const waves = []
    const policy = { optimize: true, search: attempt > 2, random: randomStream(mix(attempt)) }
    if (play(level, seed, policy, waves) === 0) {
      const solution = { seed, attempt, waves }
      replay(level, solution)
      return solution
    }
  }
  throw Error('No witness found within search budget for level ' + level + ', seed ' + seed)
}

function evaluate(level, trials, pilot) {
  const solution = pilot ? undefined : solve(level, 1)
  if (solution) for (const hz of [60, 120]) replay(level, solution, hz)
  const row = {
    level,
    tag: mission(level).tag,
    difficulty: difficulty(level),
    trials,
    weak: '',
    smart: '',
    alternativeWinsReplayed: 0,
    maxSearchAttempts: 0,
    deadlocks: 0,
    solution,
  }
  const failures = []
  for (let index = 0; index < trials; ++index) {
    const key = (pilot ? 1_000_000 : 0) + level * 1000 + index
    const seed = mix(key * 2)
    const run = (optimize) => play(level, seed, { optimize, random: randomStream(mix(key * 2 + 1)) })
    const weak = run(false),
      smart = run(true)
    row.weak += weak
    row.smart += smart
    if (weak || smart) failures.push(seed)
  }
  for (const k of ['weak', 'smart']) {
    const results = row[k]
    const wins = results.split('0').length - 1
    row[k] = {
      wins,
      winRatePct: (100 * wins) / trials,
      lossesByWave: Array.from({ length: 8 }, (_, i) => results.split(String(i + 1)).length - 1),
      outcomes: results,
    }
  }
  if (!pilot)
    for (const seed of failures) {
      const alt = solve(level, seed)
      row.alternativeWinsReplayed++
      row.maxSearchAttempts = Math.max(row.maxSearchAttempts, alt.attempt)
    }
  row.failedSeeds = failures.length
  row.deadlocks = failures.length - row.alternativeWinsReplayed
  return row
}
function summary(levels) {
  const sum = (rows, key) => rows.reduce((n, r) => n + r[key].wins, 0)
  const group = (rows, label, a, b, c, d) => {
    const runs = rows.reduce((n, r) => n + r.trials, 0)
    const weakWins = sum(rows, 'weak'),
      smartWins = sum(rows, 'smart')
    const weakPct = (100 * weakWins) / runs,
      smartPct = (100 * smartWins) / runs
    return {
      label,
      runsPerPolicy: runs,
      weakWins,
      smartWins,
      weakPct,
      smartPct,
      targets: [a, b, c, d],
      pass: weakPct >= a && (b === 20 ? weakPct < b : weakPct <= b) && smartPct >= c && smartPct <= d,
    }
  }
  return [
    ...bands.map(([lo, hi, ...target]) => group(levels.slice(lo - 1, hi), lo + '-' + hi, ...target)),
    group(
      levels.filter((r) => ['HARD', 'BOSS'].includes(r.tag)),
      'HARD+BOSS',
      0,
      20,
      65,
      90,
    ),
  ]
}
function report(levels) {
  const waves = levels.flatMap((r) => r.solution.waves)
  const sum = (key) => levels.reduce((n, r) => n + r[key], 0)
  return {
    game: 'Windup Camp',
    coreSHA256: coreHash,
    levelsTested: levels.length,
    wavesPerLevel: WAVES,
    trialsPerLevelPerPolicy: TRIALS,
    totalRuns: sum('trials') * 2,
    distinctSeeds: sum('trials'),
    levelsSolvedAndReplayed: levels.filter((r) => r.solution.waves.length === WAVES).length,
    wavesReplayedPerRate: levels.reduce((sum, row) => sum + row.solution.waves.length, 0),
    actionsPerRate: levels.flatMap((r) => r.solution.waves).reduce((n, w) => n + w.actions.length, 0),
    fire: {
      shots: waves.reduce((n, w) => n + w.shots, 0),
      hitsIncludingSplash: waves.reduce((n, w) => n + w.hits, 0),
      minShotsPerWave: Math.min(...waves.map((w) => w.shots)),
      maxShotsPerWave: Math.max(...waves.map((w) => w.shots)),
    },
    replayHz: [30, 60, 120],
    fixedStepSec: STEP,
    failedSeeds: sum('failedSeeds'),
    alternativeWinsReplayed: sum('alternativeWinsReplayed'),
    deadlocks: sum('deadlocks'),
    bands: summary(levels),
    allLevelsInBounds: levels.every(
      (r) => r.smart.winRatePct >= 55 && (r.level < 3 || r.tag === 'BONUS' || r.weak.winRatePct <= 75),
    ),
    method: {
      win: 'Win wave 8 from a fresh game. Stop on first lost wave. No retries or discarded trials.',
      common:
        'Tutorial toy positions. Buy one if affordable each wave. Shuffle loose toys, chain matching merges, else random legal placement. Place dice only where they link at least one weapon.',
      weak: 'Greedy highest pips, uniformly break ties over legal placements. No repacking.',
      smart:
        'Rank positions by weapon DPS, rank, die pips, matching counter and double-link resonance. No battle lookahead.',
      seeds: 'Paired i=0..499, k=1000*level+i. Game seed mix(2*k), policy seed mix(2*k+1).',
      outcomes:
        'One digit per trial. 0 = win, 1..8 = first wave lost. Targets list weak min/max, smart min/max in percent. Weak upper bound 20 is exclusive.',
      proof:
        'Seed 1 solutions replayed at 30/60/120 Hz. Every seed with any loss separately solved and replayed on that same seed, using shuffled layouts, alternate dice priorities and optional second purchases. Extra runs do not change raw outcomes. No claims for untested seeds or every intermediate position.',
      replay:
        'Actions [id,x,y,put|merge] or [buy]. Start and tick to won, next between waves. Run node scripts/solve_levels.mjs --replay.',
    },
    levels,
  }
}
async function run(trials, pilot) {
  const ids = Array.from({ length: LEVELS }, (_, i) => i + 1)
  const count = Math.min(8, availableParallelism())
  const batches = await Promise.all(
    Array.from({ length: count }, async (_, i) => {
      const assigned = ids.filter((_, j) => j % count === i)
      const worker = new Worker(new URL(import.meta.url), {
        workerData: { moduleURL, coreHash, assigned, trials, pilot },
      })
      const [rows] = await once(worker, 'message')
      return rows
    }),
  )
  const levels = batches.flat().sort((a, b) => a.level - b.level)
  assert.deepEqual(
    levels.map((r) => r.level),
    ids,
  )
  assert.equal(digest(), coreHash, 'Game core changed during audit. Please rerun.')
  for (const r of levels)
    console.log(
      r.level,
      r.tag,
      r.difficulty,
      r.weak.winRatePct,
      r.smart.winRatePct,
      '|',
      r.weak.lossesByWave.join(' '),
      '|',
      r.smart.lossesByWave.join(' '),
    )
  console.table(summary(levels))
  if (pilot) return
  const data = report(levels)
  assert.equal(data.totalRuns, LEVELS * TRIALS * 2)
  assert.equal(data.levelsSolvedAndReplayed, LEVELS)
  assert.equal(data.deadlocks, 0)
  assert.ok(data.bands.every((g) => g.pass) && data.allLevelsInBounds)
  // Keep each move tuple and histogram on one line.
  const json = JSON.stringify(data, null, 2).replace(/\[\n[^\[\]]+\n *\]/g, (a) =>
    JSON.stringify(JSON.parse(a)),
  )
  writeFileSync(reportFile, json + '\n')
  console.log(
    data.levelsSolvedAndReplayed,
    'solutions,',
    data.alternativeWinsReplayed,
    'alternate wins replayed,',
    data.deadlocks,
    'deadlocks. Wrote qa_report/solver_report.json',
  )
}

if (parentPort) {
  const { assigned, trials, pilot } = workerData
  parentPort.postMessage(assigned.map((level) => evaluate(level, trials, pilot)))
} else {
  const args = process.argv.slice(2)
  if (!args.length) {
    await run(TRIALS, false)
  } else if (args.length === 1 && args[0] === '--replay') {
    const saved = JSON.parse(readFileSync(reportFile, 'utf8'))
    assert.equal(saved.coreSHA256, coreHash, 'Game core changed. Run the full audit again.')
    assert.equal(saved.levels.length, LEVELS)
    assert.equal(saved.deadlocks, 0)
    assert.deepEqual(saved.bands, summary(saved.levels))
    assert.ok(saved.bands.every((b) => b.pass))
    for (const row of saved.levels) {
      const failures = new Set()
      for (const { wins, winRatePct, outcomes, lossesByWave } of [row.weak, row.smart]) {
        assert.equal(outcomes.length, TRIALS)
        const histogram = Array(9).fill(0)
        for (let i = 0; i < outcomes.length; i++) {
          const wave = Number(outcomes[i])
          assert.ok(Number.isInteger(wave) && wave >= 0 && wave <= WAVES)
          if (wave) failures.add(i)
          histogram[wave]++
        }
        assert.deepEqual(histogram, [wins, ...lossesByWave])
        assert.equal(winRatePct, (wins * 100) / TRIALS)
      }
      assert.equal(row.failedSeeds, failures.size)
      assert.equal(row.alternativeWinsReplayed, failures.size)
    }
    for (const [i, row] of saved.levels.entries()) {
      assert.equal(row.level, i + 1)
      assert.equal(row.solution.seed, 1)
      for (const hz of [30, 60, 120]) replay(row.level, row.solution, hz)
    }
    console.log('Replayed all', LEVELS * WAVES, 'waves successfully.')
  } else if (args.length === 2 && args[0] === '--sample' && /^[1-9]\d{0,2}$/.test(args[1])) {
    await run(Number(args[1]), true)
  } else {
    throw Error('Use node scripts/solve_levels.mjs [--sample 1..999 | --replay]')
  }
}
