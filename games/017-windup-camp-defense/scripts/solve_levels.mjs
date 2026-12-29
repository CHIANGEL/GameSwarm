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
const LEVELS = 20,
  WAVES = 8,
  TRIALS = 500,
  STEP = 1 / 30
const chapters = [
  [1, 5, 90, 100],
  [6, 12, 65, 80],
  [13, 20, 35, 55],
]
const digest = () => createHash('sha256').update(readFileSync(core)).digest('hex')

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
const { GameSimulation, cells, isAttack, pointsAt, PRICE, difficulty, attack } = await import(moduleURL)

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
  move(sim, sim.s.dice[0].id, 1, 1, 'put', trace)
}
function pack(sim, item, grid, policy, trace) {
  const match = sim.s.items.find(
    (i) => i.x >= 0 && i.kind === item.kind && i.rank === item.rank && sim.check(item.id, i.x, i.y) === 'merge',
  )
  if (match) {
    move(sim, item.id, match.x, match.y, 'merge', trace)
    // Only the constructive search also moves gear already on the board.
    if (policy.optimize && match.rank < 3) pack(sim, match, grid, policy, trace)
  } else if (item.x < 0) {
    const p = shuffle(grid, policy.random).find((p) => sim.check(item.id, p.x, p.y) === 'put')
    if (p) move(sim, item.id, p.x, p.y, 'put', trace)
  }
}
function placeDice(sim, grid, { random, optimize }, trace) {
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
            score = 1
            break
          }
          // A search ordering heuristic only. All outcomes come from tick().
          const [power, delay] = attack[item.kind]
          const resonance = item.rank === 3 && sim.links(item).length > 0
          score += (power / delay) * item.rank ** 2 * (resonance ? 3 : 1)
        }
        if (score) choices.push({ d, score: score * d.pips * (d.effect === 'speed' ? 1.3 : 1) })
      }
    }
    if (!choices.length) break
    const { d } = optimize
      ? choices.reduce((a, b) => (a.score >= b.score ? a : b))
      : choices[Math.floor(random() * choices.length)]
    move(sim, d.id, d.x, d.y, 'put', trace)
    assert.ok(weapons.some(({ item }) => sim.links(item).some((link) => link.id === d.id)))
  }
}
function prepare(sim, policy, trace) {
  const { random, optimize } = policy
  const s = sim.s
  if (s.wave === 1) return opening(sim, trace)
  const grid = Array.from({ length: s.rows * s.cols }, (_, k) => ({
    x: k % s.cols,
    y: Math.floor(k / s.cols),
  })).filter(({ x, y }) => sim.valid(x, y))
  assert.equal(grid.length, s.capacity)
  for (const toy of s.items) if (toy.x >= 0) assert.ok(cells(toy).every((p) => sim.valid(p.x, p.y)))
  if (s.coins >= PRICE && (optimize || random() < 0.6)) buy(sim, trace)
  for (const item of shuffle(
    s.items.filter((i) => i.x < 0),
    random,
  ))
    pack(sim, item, grid, policy, trace)
  if (optimize && s.coins >= PRICE && sim.buy()) {
    trace?.push(['buy'])
    pack(sim, s.items.at(-1), grid, policy, trace)
  }
  placeDice(sim, grid, policy, trace)
}
function fight(sim) {
  assert.ok(sim.start(), 'Failed to start a wave')
  let ticks = 0
  while (sim.s.status === 'battle' && ticks < 90 * 30) {
    sim.tick(STEP)
    ++ticks
  }
  assert.ok(['won', 'lost'].includes(sim.s.status), 'Battle timeout')
  return ticks
}
function result(sim, ticks) {
  const { wave, status, kills, hearts, coins, score, moves } = sim.s
  return { wave, status, ticks, kills, hearts, coins, score, moves }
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
function replay(level, solution) {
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
    const ticks = fight(sim)
    assert.equal(sim.s.status, 'won')
    assert.deepEqual(result(sim, ticks), expected)
  }
}
function solve(level, seed) {
  // Keep the actual game seed fixed while exploring alternative legal layouts.
  // A win proves existence. Exhausting this search budget is inconclusive.
  for (let attempt = 1; attempt <= 64; ++attempt) {
    const waves = []
    const policy = { optimize: true, random: randomStream(mix(attempt)) }
    if (play(level, seed, policy, waves) === 0) {
      const solution = { seed, attempt, waves }
      replay(level, solution)
      return solution
    }
  }
  throw Error('No witness found within search budget for level ' + level + ', seed ' + seed)
}

function stats(wins, runs, min, max) {
  const winRate = wins / runs
  return {
    runs,
    wins,
    losses: runs - wins,
    winRate,
    winRatePct: Number((winRate * 100).toFixed(4)),
    inTarget: wins * 100 >= min * runs && wins * 100 <= max * runs,
  }
}
function evaluate(level, trials, pilot) {
  const [, , min, max] = chapters.find(([first, last]) => first <= level && level <= last)
  const solution = pilot ? undefined : solve(level, 1)
  const lossesByWave = Array(WAVES).fill(0)
  const failures = []
  let outcomes = ''
  for (let index = 0; index < trials; ++index) {
    const key = (pilot ? 1_000_000 : 0) + level * 1000 + index
    const seed = mix(key * 2)
    const policy = { optimize: false, random: randomStream(mix(key * 2 + 1)) }
    const lostAt = play(level, seed, policy)
    outcomes += lostAt
    if (lostAt) {
      ++lossesByWave[lostAt - 1]
      failures.push(seed)
    }
  }
  const summary = stats(trials - failures.length, trials, min, max)
  const row = { level, difficulty: Number(difficulty(level).toFixed(5)), ...summary, lossesByWave }
  if (pilot) return row

  // The sample is final before this pass. A lost run always remains a loss.
  let replayed = 0,
    maxAttempts = 0
  for (const seed of failures) {
    const alternative = solve(level, seed)
    ++replayed
    maxAttempts = Math.max(maxAttempts, alternative.attempt)
  }
  return {
    ...row,
    outcomes,
    alternativeWinsReplayed: replayed,
    maxSearchAttempts: maxAttempts,
    deadlocks: summary.losses - replayed,
    solution,
  }
}

function summarize(levels) {
  return chapters.map(([first, last, min, max], i) => {
    const group = levels.slice(first - 1, last)
    const wins = group.reduce((n, r) => n + r.wins, 0)
    const runs = group.reduce((n, r) => n + r.runs, 0)
    const lossesByWave = Array.from({ length: WAVES }, (_, wave) =>
      group.reduce((n, r) => n + r.lossesByWave[wave], 0),
    )
    return { chapter: i + 1, first, last, targetPct: [min, max], ...stats(wins, runs, min, max), lossesByWave }
  })
}
function report(levels) {
  const sum = (key) => levels.reduce((n, r) => n + r[key], 0)
  const chapterResults = summarize(levels)
  return {
    game: 'Windup Camp',
    coreSHA256: coreHash,
    levelsTested: levels.length,
    wavesPerLevel: WAVES,
    trialsPerLevel: TRIALS,
    dt: STEP,
    totalRuns: sum('runs'),
    wins: sum('wins'),
    losses: sum('losses'),
    levelsSolvedAndReplayed: levels.filter((r) => r.solution.waves.length === WAVES).length,
    alternativeWinsReplayed: sum('alternativeWinsReplayed'),
    deadlocks: sum('deadlocks'),
    allChaptersInTarget: chapterResults.every((r) => r.inTarget),
    allLevelsInTarget: levels.every((r) => r.inTarget),
    method: {
      win: 'Win wave 8 from a fresh game. Stop on first lost wave. No retries or discarded trials.',
      policy:
        'Tutorial opening. Thereafter buy one item with probability 0.6 if affordable. Shuffle shelf items, merge when possible, otherwise pick a uniform legal placement. For each die slot sample uniformly among unused die and free cell pairs linking at least one weapon. No board rearrangement.',
      seeds:
        'i = 0..499, k = 1000 * level + i. Game seed mix(2*k), policy seed mix(2*k+1). See scripts/solve_levels.mjs.',
      outcomes:
        'One digit per trial in index order. 0 = win, 1..8 = first wave lost. lossesByWave starts at wave 1.',
      solver:
        'Buy when affordable, search shuffled layouts, chain merges and rank dice by linked weapon power and resonance. Accept only actual wins replayed in fresh simulations.',
      proof:
        'A legal win exists for each level at seed 1 and for each sampled (level, seed). For losses, search other layouts on that same seed and replay a win independently. These extra runs never change the sample. Scope excludes untested seeds and arbitrary intermediate positions.',
      replay:
        'Each wave lists [id, x, y, put|merge] or [buy] in order. Call start, tick(dt) until won, then next except after wave 8. Verify with node scripts/solve_levels.mjs --replay.',
    },
    chapters: chapterResults,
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
  console.table(
    levels.map(({ level, difficulty, wins, losses, winRatePct, inTarget, lossesByWave }) => ({
      level,
      difficulty,
      wins,
      losses,
      winRatePct,
      inTarget,
      lossesByWave: lossesByWave.join(' '),
    })),
  )
  console.table(summarize(levels).map((r) => ({ ...r, lossesByWave: r.lossesByWave.join(' ') })))
  if (pilot) return
  const data = report(levels)
  assert.equal(data.totalRuns, LEVELS * TRIALS)
  assert.equal(data.levelsSolvedAndReplayed, LEVELS)
  assert.equal(data.deadlocks, 0)
  // Keep each move tuple and histogram on one line.
  const json = JSON.stringify(data, null, 2).replace(/\[\n[^\[\]]+\n *\]/g, (a) => JSON.stringify(JSON.parse(a)))
  writeFileSync(reportFile, json + '\n')
  console.log(
    data.levelsSolvedAndReplayed,
    'solutions,',
    data.alternativeWinsReplayed,
    'alternate wins replayed,',
    data.deadlocks,
    'deadlocks. Wrote qa_report/solver_report.json',
  )
  if (!data.allChaptersInTarget) process.exitCode = 1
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
    for (const [i, row] of saved.levels.entries()) {
      assert.equal(row.level, i + 1)
      assert.equal(row.solution.seed, 1)
      replay(row.level, row.solution)
    }
    console.log('Replayed all', LEVELS * WAVES, 'waves successfully.')
  } else if (args.length === 2 && args[0] === '--sample' && /^[1-9]\d{0,2}$/.test(args[1])) {
    await run(Number(args[1]), true)
  } else {
    throw Error('Use node scripts/solve_levels.mjs [--sample 1..999 | --replay]')
  }
}
