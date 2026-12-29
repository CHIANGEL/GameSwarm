// Regression checks for game rules independently of the browser and random policy.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = new URL('../', import.meta.url)
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('src/core/simulation.ts', root))],
  platform: 'node',
  format: 'esm',
  bundle: true,
  write: false,
})
const { GameSimulation, cells, unlocked, pointsAt } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
)
const report = JSON.parse(readFileSync(new URL('qa_report/solver_report.json', root)))
const count = { battles: 0, ticks: 0, resonance: 0 }
function boundary(s) {
  const seen = new Set()
  for (const item of [...s.items, ...s.dice]) {
    if (item.x < 0) continue
    for (const { x, y } of item.kind ? cells(item) : [item]) {
      assert.ok(unlocked(s, x, y))
      assert.ok(!seen.has(x + ',' + y))
      seen.add(x + ',' + y)
    }
  }
}
function replay(level, seed, waves, rate) {
  const sim = new GameSimulation(level, seed)
  let last = []
  const timeline = []
  sim.onEvent = (e) => timeline.push(e)
  for (const wave of waves) {
    if (wave.wave > 1) assert.ok(sim.next())
    const s = sim.s
    const open = []
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) if (unlocked(s, x, y)) open.push({ x, y })
    assert.equal(open.length, s.capacity)
    for (const { x, y } of last) assert.ok(sim.valid(x, y), 'Expansion relocked a slot')
    last = open
    for (const [id, x, y, move] of wave.actions) {
      if (id === 'buy') assert.ok(sim.buy())
      else assert.equal(sim.place(id, x, y), move)
      boundary(s)
    }
    if (s.items.some((i) => i.rank === 3 && sim.links(i).length === 2)) count.resonance++
    const snap = sim.snapshot()
    const hydrated = new GameSimulation()
    hydrated.restoreProgress(snap)
    assert.equal(hydrated.snapshot(), snap, 'Rebuilt loadout differs from prep')
    assert.ok(sim.start())
    assert.ok(!sim.start())
    assert.equal(sim.place('die0', 0, 0), 'bad')
    assert.ok(!sim.buy())
    assert.ok(!sim.next())
    sim.tick(0)
    assert.equal(s.elapsedSec, 0)
    for (let i = 0; s.status === 'battle' && i < rate * 90; i++) sim.tick(1 / rate)
    assert.equal(s.status, 'won')
    assert.equal(s.coins, wave.coins)
    assert.equal(s.hearts, wave.hearts)
    assert.equal(s.score, wave.score)
    assert.equal(Math.round(s.elapsedSec * 30), wave.ticks)
    count.battles++
    count.ticks += wave.ticks
    sim.retry()
    assert.equal(sim.snapshot(), snap)
    assert.ok(sim.start())
    while (sim.s.status === 'battle') sim.tick(1 / 30)
    assert.deepEqual(sim.s, s, 'Retry changed deterministic battle result')
  }
  assert.ok(sim.next())
  assert.equal(sim.s.wave, 1)
  assert.equal(sim.s.level, level + 1)
  return timeline
}
for (const { level, solution } of report.levels) {
  const { seed, waves } = solution
  const baseline = replay(level, seed, waves, 30)
  for (const hz of [60, 120, 144]) assert.deepEqual(replay(level, seed, waves, hz), baseline)
}
assert.ok(count.resonance > 0)
const full = new GameSimulation(5)
assert.equal(full.s.items.filter((i) => i.x < 0).length, 2)
assert.equal(full.buy(), true)
const shield = full.s.items.find((i) => i.kind === 'shield')
assert.equal(full.place(shield.id, -1, -1), 'bad')
assert.equal(full.place('gear1-0', 2, 1), 'put')
assert.equal(full.place(shield.id, -1, -1), 'return')
boundary(full.s)
const sim = new GameSimulation(40)
assert.equal(sim.start(), false)
assert.equal(sim.place('gear1-0', 3, 1), 'bad')
assert.equal(sim.place('gear1-0', 0, 2), 'bad')
assert.equal(sim.place('gear1-1', 0, 0), 'put')
assert.equal(sim.place('die0', 1, 1), 'put')
assert.equal(sim.place('die1', 2, 1), 'put')
assert.equal(sim.displacedDie('die2', 3, 1).id, 'die0')
assert.equal(sim.displacedDie('die2', 2, 1).id, 'die1')
assert.equal(sim.displacedDie('die0', 3, 1), undefined)
assert.equal(sim.place('die2', 3, 1), 'put')
assert.deepEqual(
  sim.s.dice.map((d) => d.x),
  [-1, 2, 3],
)
assert.equal(sim.displacedDie('die2', 2, 1).id, 'die1')
assert.equal(sim.place('die2', 2, 1), 'put')
assert.deepEqual(
  sim.s.dice.map((d) => d.x),
  [-1, -1, 2],
)
boundary(sim.s)
const before = sim.snapshot()
assert.ok(sim.start())
sim.tick(5)
assert.equal(sim.s.elapsedSec, 1 / 30)
while (sim.s.status === 'battle') sim.tick(1 / 30)
assert.equal(sim.s.status, 'lost')
sim.retry()
assert.equal(sim.snapshot(), before)
for (const [pattern, expected] of Object.entries({
  cross: 4,
  row: 4,
  vertical: 2,
  horizontal: 2,
  diagonal: 4,
})) {
  let matches = 0
  for (let x = 0; x < 5; x++)
    for (let y = 0; y < 5; y++) {
      if (pointsAt({ x: 2, y: 2, pattern }, { x, y })) matches++
    }
  assert.equal(matches, expected)
}
console.log(
  'PASS: 30/60/120/144 Hz event equality, retries, unlocks, occupied tiles, dual dice, endless transition',
  count,
)
